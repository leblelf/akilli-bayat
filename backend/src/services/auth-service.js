import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/refresh-token.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { ApiError } from '../utils/api-error.js';
import { createAccessToken, createRefreshToken, hashToken } from '../utils/tokens.js';

async function issueTokens(user, request, replacedToken) {
  const tokenId = crypto.randomUUID();
  const refreshToken = createRefreshToken(user, tokenId);
  const record = await RefreshToken.create({
    _id: tokenId,
    user: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshDays * 86400000),
    device: request.headers['user-agent'],
    ipAddress: request.ip,
  });
  if (replacedToken) {
    replacedToken.revokedAt = new Date();
    replacedToken.replacedBy = record.id;
    await replacedToken.save();
  }
  return { accessToken: createAccessToken(user), refreshToken };
}

export async function register(payload, request) {
  const exists = await User.exists({
    deletedAt: null,
    $or: [payload.email && { email: payload.email }, payload.phone && { phone: payload.phone }].filter(Boolean),
  });
  if (exists) throw new ApiError(409, 'Bu e-posta veya telefon zaten kayıtlı.', 'ACCOUNT_EXISTS');
  const user = await User.create({
    ...payload,
    passwordHash: await User.hashPassword(payload.password),
    password: undefined,
  });
  return { user, ...(await issueTokens(user, request)) };
}

export async function login(identifier, password, request) {
  const user = await User.findOne({
    deletedAt: null,
    $or: [{ email: identifier.toLowerCase() }, { phone: identifier }],
  }).select('+passwordHash');
  if (!user || !user.isActive || !(await user.verifyPassword(password))) {
    throw new ApiError(401, 'E-posta/telefon veya şifre hatalı.', 'INVALID_CREDENTIALS');
  }
  user.passwordHash = undefined;
  return { user, ...(await issueTokens(user, request)) };
}

export async function citizenLogin(identifier, password, request) {
  const result = await login(identifier, password, request);
  if (result.user.role !== 'citizen') {
    await revoke(result.refreshToken);
    throw new ApiError(
      403,
      'Bu hesap kurumsal uygulamaya aittir.',
      'ADMIN_APP_REQUIRED',
    );
  }
  return result;
}

export async function adminLogin(identifier, password, request) {
  const user = await User.findOne({
    deletedAt: null,
    $or: [{ email: identifier.toLowerCase() }, { phone: identifier }],
  }).select('+passwordHash +failedLoginAttempts +lockedUntil');
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    throw new ApiError(401, 'Kurumsal hesap bilgileri hatalı.', 'INVALID_CREDENTIALS');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, 'Hesap geçici olarak kilitlendi.', 'ACCOUNT_LOCKED');
  }
  if (!(await user.verifyPassword(password))) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    throw new ApiError(401, 'Kurumsal hesap bilgileri hatalı.', 'INVALID_CREDENTIALS');
  }
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();
  user.passwordHash = undefined;
  return { user, ...(await issueTokens(user, request)) };
}

export async function rotate(refreshToken, request) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.refreshSecret, { issuer: 'akilli-bayat-api' });
    if (payload.type !== 'refresh') throw new Error();
  } catch {
    throw new ApiError(401, 'Oturum yenilenemedi.', 'INVALID_REFRESH_TOKEN');
  }
  const record = await RefreshToken.findOne({
    _id: payload.jti,
    tokenHash: hashToken(refreshToken),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new ApiError(401, 'Oturum yenilenemedi.', 'INVALID_REFRESH_TOKEN');
  const user = await User.findOne({ _id: payload.sub, deletedAt: null, isActive: true });
  if (!user) throw new ApiError(401, 'Oturum yenilenemedi.', 'INVALID_REFRESH_TOKEN');
  return issueTokens(user, request, record);
}

export async function revoke(refreshToken) {
  const record = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
  if (record && !record.revokedAt) {
    record.revokedAt = new Date();
    await record.save();
  }
}
