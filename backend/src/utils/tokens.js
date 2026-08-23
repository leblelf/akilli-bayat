import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

export function createAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, type: 'access' },
    env.accessSecret,
    { expiresIn: env.accessTtl, issuer: 'akilli-bayat-api' },
  );
}

export function createRefreshToken(user, tokenId) {
  return jwt.sign(
    { sub: user.id, jti: tokenId, type: 'refresh' },
    env.refreshSecret,
    {
      expiresIn: `${env.refreshDays}d`,
      issuer: 'akilli-bayat-api',
    },
  );
}
