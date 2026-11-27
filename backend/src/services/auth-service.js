import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User, ADMIN_ROLES } from '../models/user.js';
import { ApiError } from '../utils/api-error.js';
import { auditAuth, issueSession } from './session-service.js';
import { createMfaChallenge } from './mfa-service.js';
import { notifyAccountSecurity } from './account-alerts.js';
export { revokeAllSessions, revoke, rotate, issueSession, userResponse } from './session-service.js';

let dummyHash;
async function credentials(identifier, password, clientType, request) {
  const user = await User.findOne({ deletedAt: null,
    $or: [{ email: identifier.trim().toLowerCase() }, { phone: identifier.trim() }] })
    .select('+passwordHash +failedLoginAttempts +lockedUntil');
  const allowedRole = user && (clientType === 'citizen' ? user.role === 'citizen' : ADMIN_ROLES.includes(user.role));
  dummyHash ||= User.hashPassword(crypto.randomBytes(24).toString('base64url'));
  const matches = allowedRole ? await user.verifyPassword(password) : await bcrypt.compare(password, await dummyHash);
  if (!allowedRole || !user.isActive || !matches || (user.lockedUntil && user.lockedUntil > new Date())) {
    if (allowedRole && user.isActive && !matches && !(user.lockedUntil > new Date())) {
      const updated = await User.findOneAndUpdate({ _id: user.id, $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: null }, { lockedUntil: { $lte: new Date() } }] }, [
        { $set: { failedLoginAttempts: { $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1] } } },
        { $set: { lockedUntil: { $cond: [{ $gte: ['$failedLoginAttempts', 5] },
          new Date(Date.now() + 15 * 60000), '$lockedUntil'] } } },
      ], { new: true }).select('+lockedUntil');
      if (updated?.lockedUntil > new Date()) await notifyAccountSecurity(updated, 'locked', updated.lockedUntil.toISOString());
    }
    await auditAuth('auth.login.failed', request, allowedRole ? user.id : undefined,
      { identifierHash: crypto.createHash('sha256').update(identifier.trim().toLowerCase()).digest('hex'), clientType });
    throw new ApiError(401, 'Hesap bilgileri hatalı veya giriş şu anda kullanılamıyor.', 'INVALID_CREDENTIALS');
  }
  await User.updateOne({ _id: user.id }, { $set: { failedLoginAttempts: 0, lastLoginAt: new Date() }, $unset: { lockedUntil: 1 } });
  user.passwordHash = undefined;
  if (user.mfaEnabled) return createMfaChallenge(user, clientType);
  const result = await issueSession(user, request, { clientType });
  await auditAuth('auth.login.succeeded', request, user.id, { clientType });
  return result;
}
export async function register(payload, request) {
  const exists = await User.exists({ deletedAt: null,
    $or: [payload.email && { email: payload.email }, payload.phone && { phone: payload.phone }].filter(Boolean) });
  if (exists) throw new ApiError(409, 'Bu bilgilerle hesap oluşturulamadı.', 'ACCOUNT_EXISTS');
  const { firstName, lastName, email, phone, password, language, consent } = payload;
  const user = await User.create({ firstName, lastName, email, phone, role: 'citizen',
    language, consentRecords: consent ? [{ ...consent, acceptedAt: new Date() }] : [],
    passwordHash: await User.hashPassword(password) });
  await auditAuth('auth.citizen.registered', request, user.id);
  return issueSession(user, request, { clientType: 'citizen' });
}
export const citizenLogin = (identifier, password, request) => credentials(identifier, password, 'citizen', request);
export const adminLogin = (identifier, password, request) => credentials(identifier, password, 'admin', request);
// Eski genel giriş yalnızca vatandaş alanına aittir; admin politikası bu yolla atlanamaz.
export const login = citizenLogin;
