import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { User } from '../models/user.js';
import { AuthChallenge } from '../models/auth-challenge.js';
import { ApiError } from '../utils/api-error.js';
import { hashToken } from '../utils/tokens.js';
import { auditAuth, revokeAllSessions } from './session-service.js';

let testTransport;
export function setResetMailTransportForTests(sender) {
  if (env.nodeEnv !== 'test') throw new Error('Test mail adapter is unavailable outside tests.');
  testTransport = sender;
}
function ensureProvider() {
  if (env.nodeEnv === 'test' && testTransport) return;
  if (env.mailProvider !== 'smtp' || !env.smtp?.host || !env.smtp?.from || !env.resetPublicUrl)
    throw new ApiError(503, 'Parola kurtarma e-posta servisi yapılandırılmamış. Sistem yöneticinize başvurun.', 'EMAIL_PROVIDER_REQUIRED');
}
async function sendReset(email, token) {
  if (env.nodeEnv === 'test' && testTransport) return testTransport({ email, token });
  const url = new URL(env.resetPublicUrl);
  if (url.protocol !== 'https:' && !(env.nodeEnv !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    throw new ApiError(503, 'Güvenli parola kurtarma bağlantısı yapılandırılmalı.', 'EMAIL_PROVIDER_REQUIRED');
  // Fragment sunucu/erişim loglarına aktarılmaz; reset formu kodu POST gövdesinde gönderir.
  url.hash = 'reset-token=' + encodeURIComponent(token);
  const smtp = env.smtp;
  const transport = nodemailer.createTransport({ host: smtp.host, port: smtp.port, secure: smtp.secure,
    requireTLS: true, auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
    tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000, logger: false, debug: false });
  try {
    const result = await transport.sendMail({ from: smtp.from, to: email, subject: 'Akıllı Bayat parola kurtarma',
      text: 'Parolanızı yenilemek için bağlantıyı açın veya aşağıdaki tek kullanımlık kodu uygulamaya girin.\n\n' +
        url.href + '\n\nKod: ' + token + '\n\nBu istek size ait değilse iletiyi yok sayın. Kod kısa süre sonra geçersiz olur.' });
    if (!result.accepted?.length || result.rejected?.length) throw new Error('SMTP recipient rejected.');
  } finally { transport.close(); }
}
export async function requestPasswordReset(identifier, request) {
  ensureProvider();
  const normalized = identifier.trim().toLowerCase();
  const user = await User.findOne({ deletedAt: null, isActive: true,
    $or: [{ email: normalized }, { phone: identifier.trim() }] });
  if (user?.email) {
    const existing = await AuthChallenge.exists({ user: user.id, purpose: 'password-reset', usedAt: null,
      createdAt: { $gt: new Date(Date.now() - 60000) } });
    if (!existing) {
      const token = crypto.randomBytes(32).toString('base64url');
      const record = await AuthChallenge.create({ _id: hashToken(token), user: user.id, purpose: 'password-reset',
        authVersion: user.authVersion || 0,
        expiresAt: new Date(Date.now() + (env.passwordResetTtlMinutes || 15) * 60000) });
      // Yanıt yalnızca isteğin alındığını söyler; teslim bilgisi hesabın varlığını ifşa etmez.
      try {
        await sendReset(user.email, token);
        await auditAuth('auth.password-reset.requested', request, user.id);
      } catch {
        await AuthChallenge.updateOne({ _id: record.id }, { $set: { usedAt: new Date() } });
        await auditAuth('auth.password-reset.delivery-failed', request, user.id);
      }
    }
  }
  return { accepted: true };
}
export async function resetPassword(token, newPassword, request) {
  const record = await AuthChallenge.findOne({ _id: hashToken(token), purpose: 'password-reset',
    usedAt: null, expiresAt: { $gt: new Date() } });
  if (!record) throw new ApiError(400, 'Kurtarma kodu geçersiz veya süresi dolmuş.', 'INVALID_RESET_TOKEN');
  const user = await User.findOne({ _id: record.user, deletedAt: null, isActive: true });
  if (!user || (user.authVersion || 0) !== record.authVersion)
    throw new ApiError(400, 'Kurtarma kodu geçersiz veya süresi dolmuş.', 'INVALID_RESET_TOKEN');
  const passwordHash = await User.hashPassword(newPassword);
  const claimed = await AuthChallenge.findOneAndUpdate({ _id: record.id, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } });
  if (!claimed) throw new ApiError(400, 'Kurtarma kodu geçersiz veya süresi dolmuş.', 'INVALID_RESET_TOKEN');
  await User.updateOne({ _id: user.id }, { $set: { passwordHash, mustChangePassword: false,
    failedLoginAttempts: 0 }, $unset: { lockedUntil: 1 } });
  await revokeAllSessions(user.id, 'password-reset');
  await AuthChallenge.updateMany({ user: user.id, purpose: 'password-reset', usedAt: null }, { $set: { usedAt: new Date() } });
  await auditAuth('auth.password-reset.completed', request, user.id);
  return { updated: true };
}
