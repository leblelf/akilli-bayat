import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User, ADMIN_ROLES } from '../models/user.js';
import { AuthSession } from '../models/auth-session.js';
import { RefreshToken } from '../models/refresh-token.js';
import { AuditLog } from '../models/audit-log.js';
import { ApiError } from '../utils/api-error.js';
import { createAccessToken, createRefreshToken, hashToken, jwtPolicy } from '../utils/tokens.js';
import { basePermissions } from '../middleware/permissions.js';
import { resolvePermissions } from './role-policy.js';
import { notifyAccountSecurity } from './account-alerts.js';

export function mfaRequired(user) {
  return ADMIN_ROLES.includes(user.role) && (env.mfaRequiredRoles || []).includes(user.role);
}
export function userResponse(user) {
  const value = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  for (const key of ['passwordHash', 'authVersion', 'failedLoginAttempts', 'lockedUntil', 'fcmTokens',
    'mfaSecret', 'mfaPendingSecret', 'mfaPendingUntil', 'mfaLastStep', 'mfaRecoveryHashes', '__v']) delete value[key];
  value.mfaEnrollmentRequired = mfaRequired(user) && !user.mfaEnabled;
  // Keep the desktop login/me/refresh DTO stable even when the ref is not populated.
  if (value.department && !value.department.name) value.department = { _id: String(value.department._id || value.department), name: 'Atanmış müdürlük' };
  value.permissions = user.$locals?.effectivePermissions || basePermissions(user.role);
  return value;
}
export async function auditAuth(action, request, userId, details = {}) {
  await AuditLog.create({ actor: userId, action, resourceType: 'Authentication',
    ipAddress: String(request?.ip || '').slice(0, 64),
    userAgent: String(request?.headers?.['user-agent'] || '').slice(0, 200), after: details });
}
const invalidRefresh = () => new ApiError(401, 'Oturum yenilenemedi. Lütfen yeniden giriş yapın.', 'INVALID_REFRESH_TOKEN');

async function issueRefresh(user, session, tokenId = crypto.randomUUID()) {
  const token = createRefreshToken(user, tokenId, session);
  await RefreshToken.create({ _id: tokenId, user: user.id, sessionId: session.id,
    authVersion: user.authVersion || 0, tokenHash: hashToken(token), expiresAt: session.expiresAt,
    device: session.device, ipAddress: session.ipAddress });
  return token;
}
export async function issueSession(user, request, { clientType, mfaVerified = false } = {}) {
  user.$locals.effectivePermissions = await resolvePermissions(user);
  const device = String(request?.headers?.['user-agent'] || 'Bilinmeyen cihaz').slice(0, 200);
  // Browser metadata is only a risk hint, never an authentication factor. Do not
  // alert for IP changes (mobile networks/NAT) or a first-ever sign-in.
  const prior = user.role === 'citizen' ? await AuthSession.findOne({ user: user.id }).select('_id').lean() : null;
  const knownDevice = prior && await AuthSession.exists({ user: user.id, device });
  const session = await AuthSession.create({
    _id: crypto.randomUUID(), user: user.id, clientType: clientType || (user.role === 'citizen' ? 'citizen' : 'admin'),
    authVersion: user.authVersion || 0, roleAtIssue: user.role, mfaVerified,
    device,
    ipAddress: String(request?.ip || '').slice(0, 64),
    expiresAt: new Date(Date.now() + env.refreshDays * 86400000),
  });
  try {
    if (prior && !knownDevice) await notifyAccountSecurity(user, 'device', `${device}:${new Date().toISOString().slice(0, 10)}`);
    const refreshToken = await issueRefresh(user, session);
    return { user: userResponse(user), accessToken: createAccessToken(user, session), refreshToken };
  } catch (error) { await AuthSession.updateOne({ _id: session.id }, { $set: { revokedAt: new Date(), revocationReason: 'issuance-failed' } }); throw error; }
}
export async function revokeSession(sessionId, reason = 'logout') {
  await Promise.all([
    AuthSession.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date(), revocationReason: reason } }),
    RefreshToken.updateMany({ sessionId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
  ]);
}
export async function revokeAllSessions(userId, reason = 'security-change') {
  const user = await User.findByIdAndUpdate(userId, { $inc: { authVersion: 1 } }, { new: true });
  await Promise.all([
    AuthSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date(), revocationReason: reason } }),
    RefreshToken.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
  ]);
  return user;
}
export async function rotate(refreshToken, request) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.refreshSecret, jwtPolicy(env.refreshAudience));
    if (payload.type !== 'refresh' || !mongoose.isValidObjectId(payload.sub) ||
        typeof payload.sid !== 'string' || typeof payload.jti !== 'string' || !Number.isInteger(payload.ver)) throw new Error();
  } catch { throw invalidRefresh(); }
  const record = await RefreshToken.findOne({ _id: payload.jti, user: payload.sub,
    sessionId: payload.sid, tokenHash: hashToken(refreshToken), expiresAt: { $gt: new Date() } });
  if (!record) throw invalidRefresh();
  if (record.revokedAt) {
    await revokeSession(payload.sid, 'refresh-replay');
    await auditAuth('auth.refresh.replay', request, payload.sub, { sessionId: payload.sid });
    await notifyAccountSecurity(payload.sub, 'replay', payload.sid);
    throw invalidRefresh();
  }
  const [user, session] = await Promise.all([
    User.findOne({ _id: payload.sub, isActive: true, deletedAt: null }),
    AuthSession.findOne({ _id: payload.sid, user: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } }),
  ]);
  if (!user || !session || (user.authVersion || 0) !== payload.ver || session.authVersion !== payload.ver ||
      session.roleAtIssue !== user.role || (user.mfaEnabled && !session.mfaVerified)) {
    await revokeSession(payload.sid, 'credentials-changed'); throw invalidRefresh();
  }
  const newId = crypto.randomUUID();
  const claimed = await RefreshToken.findOneAndUpdate({ _id: record.id, revokedAt: null },
    { $set: { revokedAt: new Date(), replacedBy: newId } }, { new: false });
  if (!claimed) {
    await revokeSession(payload.sid, 'refresh-replay');
    await auditAuth('auth.refresh.replay', request, user.id, { sessionId: session.id });
    await notifyAccountSecurity(user, 'replay', session.id);
    throw invalidRefresh();
  }
  const nextRefresh = await issueRefresh(user, session, newId);
  user.$locals.effectivePermissions = await resolvePermissions(user);
  const stillActive = await AuthSession.findOneAndUpdate({ _id: session.id, revokedAt: null },
    { $set: { lastUsedAt: new Date() } }, { new: true });
  if (!stillActive) throw invalidRefresh();
  return { user: userResponse(user), accessToken: createAccessToken(user, stillActive), refreshToken: nextRefresh };
}
export async function revoke(refreshToken) {
  const record = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
  if (record) await revokeSession(record.sessionId, 'logout');
}
export async function listSessions(userId, currentId) {
  const sessions = await AuthSession.find({ user: userId, revokedAt: null, expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 }).limit(50);
  return sessions.map((item) => ({ id: item.id, device: item.device, ipAddress: item.ipAddress,
    createdAt: item.createdAt, lastUsedAt: item.lastUsedAt, expiresAt: item.expiresAt, current: item.id === currentId }));
}
