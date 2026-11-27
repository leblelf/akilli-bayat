import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
export const jwtPolicy = (audience) => ({
  algorithms: ['HS256'], issuer: env.jwtIssuer, audience,
});

export function createAccessToken(user, session) {
  if (!session?.id) throw new Error('Server-side session required.');
  return jwt.sign({
    sub: user.id, type: 'access', sid: session.id, ver: user.authVersion || 0,
  }, env.accessSecret, { algorithm: 'HS256', expiresIn: env.accessTtl,
    issuer: env.jwtIssuer, audience: env.accessAudience });
}

export function createRefreshToken(user, tokenId, session) {
  if (!session?.id) throw new Error('Server-side session required.');
  return jwt.sign({
    sub: user.id, jti: tokenId, sid: session.id, ver: user.authVersion || 0, type: 'refresh',
  }, env.refreshSecret, { algorithm: 'HS256',
    expiresIn: Math.max(1, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)),
    issuer: env.jwtIssuer, audience: env.refreshAudience });
}
