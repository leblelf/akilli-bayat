import crypto from 'node:crypto';
import * as OTPAuth from 'otpauth';
import { env } from '../config/env.js';
import { User } from '../models/user.js';
import { AuthChallenge } from '../models/auth-challenge.js';
import { ApiError } from '../utils/api-error.js';
import { hashToken } from '../utils/tokens.js';
import { auditAuth, issueSession, mfaRequired, revokeAllSessions } from './session-service.js';

function encryptionKey() {
  const key = Buffer.from(env.securityKey || '', 'base64');
  if (key.length !== 32) throw new ApiError(503, 'Çok faktörlü doğrulama anahtarı yapılandırılmalı.', 'MFA_NOT_CONFIGURED');
  return key;
}
function protect(secret, context) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), ciphertext.toString('base64')].join('.');
}
function unprotect(value, context) {
  const [version, iv, tag, data] = String(value || '').split('.');
  if (version !== 'v1' || !iv || !tag || !data) throw new ApiError(503, 'Doğrulama anahtarı okunamadı.', 'MFA_SECRET_UNAVAILABLE');
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAAD(Buffer.from(context)); decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
export function createTotp(secret, label = 'AkilliBayat') {
  return new OTPAuth.TOTP({ issuer: 'Akıllı Bayat', label, algorithm: 'SHA1', digits: 6,
    period: 30, secret: OTPAuth.Secret.fromBase32(secret) });
}
const factorError = () => new ApiError(401, 'Doğrulama kodu geçersiz veya daha önce kullanılmış.', 'MFA_INVALID_CODE');
function factorStep(secret, code) {
  if (!/^\d{6}$/u.test(code)) return null;
  const delta = createTotp(secret).validate({ token: code, window: 1 });
  return delta === null ? null : Math.floor(Date.now() / 30000) + delta;
}
export async function verifyFactor(user, code) {
  if (/^\d{6}$/u.test(code)) {
    const step = factorStep(unprotect(user.mfaSecret, user.id + ':active'), code);
    if (step === null) throw factorError();
    const claimed = await User.findOneAndUpdate({ _id: user.id, mfaEnabled: true,
      $or: [{ mfaLastStep: { $lt: step } }, { mfaLastStep: { $exists: false } }] },
    { $set: { mfaLastStep: step } });
    if (!claimed) throw factorError();
    return;
  }
  const normalized = code.replace(/-/gu, '').toUpperCase();
  if (!/^[A-F0-9]{32}$/u.test(normalized)) throw factorError();
  const hash = hashToken(normalized);
  const consumed = await User.findOneAndUpdate({ _id: user.id, mfaEnabled: true, mfaRecoveryHashes: hash },
    { $pull: { mfaRecoveryHashes: hash } });
  if (!consumed) throw factorError();
}
export async function createMfaChallenge(user, clientType) {
  encryptionKey();
  const token = crypto.randomBytes(32).toString('base64url');
  await AuthChallenge.create({ _id: hashToken(token), user: user.id, purpose: 'mfa-login',
    clientType, authVersion: user.authVersion || 0, expiresAt: new Date(Date.now() + 300000) });
  return { mfaRequired: true, challengeToken: token, expiresIn: 300 };
}
export async function completeMfaChallenge(token, code, request) {
  const challenge = await AuthChallenge.findOneAndUpdate({ _id: hashToken(token), purpose: 'mfa-login',
    usedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
  { $inc: { attempts: 1 } }, { new: true });
  if (!challenge) throw new ApiError(401, 'Doğrulama isteği geçersiz veya süresi dolmuş. Yeniden giriş yapın.', 'MFA_CHALLENGE_INVALID');
  const user = await User.findOne({ _id: challenge.user, isActive: true, deletedAt: null })
    .select('+mfaSecret');
  if (!user || !user.mfaEnabled || (user.authVersion || 0) !== challenge.authVersion) throw factorError();
  try { await verifyFactor(user, code); }
  catch (error) { await auditAuth('auth.mfa.failed', request, user.id); throw error; }
  const claimed = await AuthChallenge.findOneAndUpdate({ _id: challenge.id, usedAt: null }, { $set: { usedAt: new Date() } });
  if (!claimed) throw factorError();
  await auditAuth('auth.mfa.completed', request, user.id);
  return issueSession(user, request, { clientType: challenge.clientType, mfaVerified: true });
}
export async function beginMfaEnrollment(userId, currentPassword, request) {
  encryptionKey();
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await user.verifyPassword(currentPassword))) throw new ApiError(401, 'Hesap doğrulanamadı.', 'INVALID_CREDENTIALS');
  if (user.mfaEnabled) throw new ApiError(409, 'Çok faktörlü doğrulama zaten etkin.', 'MFA_ALREADY_ENABLED');
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  user.mfaPendingSecret = protect(secret, user.id + ':pending');
  user.mfaPendingUntil = new Date(Date.now() + 600000);
  await user.save();
  await auditAuth('auth.mfa.enrollment.started', request, user.id);
  return { secret, otpauthUrl: createTotp(secret, user.email || user.phone || user.id).toString(), expiresIn: 600 };
}
export async function confirmMfaEnrollment(userId, code, request) {
  const user = await User.findById(userId).select('+mfaPendingSecret +mfaPendingUntil');
  if (!user || user.mfaEnabled || !user.mfaPendingUntil || user.mfaPendingUntil < new Date()) throw factorError();
  const secret = unprotect(user.mfaPendingSecret, user.id + ':pending');
  const step = factorStep(secret, code);
  if (step === null) throw factorError();
  const recoveryCodes = Array.from({ length: 10 }, () => crypto.randomBytes(16).toString('hex').toUpperCase().match(/.{1,4}/gu).join('-'));
  const activated = await User.findOneAndUpdate({ _id: user.id, mfaEnabled: false, mfaPendingSecret: user.mfaPendingSecret,
    mfaPendingUntil: { $gt: new Date() } }, {
    $set: { mfaEnabled: true, mfaSecret: protect(secret, user.id + ':active'), mfaLastStep: step,
      mfaRecoveryHashes: recoveryCodes.map((value) => hashToken(value.replace(/-/gu, ''))) },
    $unset: { mfaPendingSecret: 1, mfaPendingUntil: 1 },
  }, { new: true });
  if (!activated) throw factorError();
  const fresh = await revokeAllSessions(user.id, 'mfa-enabled');
  await auditAuth('auth.mfa.enabled', request, user.id);
  return { recoveryCodes, ...await issueSession(fresh, request, { clientType: user.role === 'citizen' ? 'citizen' : 'admin', mfaVerified: true }) };
}
export async function disableMfa(userId, currentPassword, code, request) {
  const user = await User.findById(userId).select('+passwordHash +mfaSecret');
  if (!user || !(await user.verifyPassword(currentPassword))) throw new ApiError(401, 'Hesap doğrulanamadı.', 'INVALID_CREDENTIALS');
  if (mfaRequired(user)) throw new ApiError(409, 'Bu rol için çok faktörlü doğrulama zorunlu.', 'MFA_REQUIRED');
  if (!user.mfaEnabled) throw new ApiError(409, 'Çok faktörlü doğrulama etkin değil.', 'MFA_NOT_ENABLED');
  await verifyFactor(user, code);
  await User.updateOne({ _id: user.id }, { $set: { mfaEnabled: false, mfaLastStep: -1, mfaRecoveryHashes: [] },
    $unset: { mfaSecret: 1, mfaPendingSecret: 1, mfaPendingUntil: 1 } });
  const fresh = await revokeAllSessions(user.id, 'mfa-disabled');
  await auditAuth('auth.mfa.disabled', request, user.id);
  return issueSession(fresh, request, { clientType: user.role === 'citizen' ? 'citizen' : 'admin' });
}
