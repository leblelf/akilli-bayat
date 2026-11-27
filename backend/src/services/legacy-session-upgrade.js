import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/refresh-token.js';
import { User, ADMIN_ROLES } from '../models/user.js';
import { hashToken } from '../utils/tokens.js';
import { ApiError } from '../utils/api-error.js';
import { issueSession, auditAuth } from './session-service.js';

// Operator-only, local one-time upgrade. Never exposed as an HTTP route.
// A saved password or DB access alone is not enough: a live signed refresh record is required.
export async function inspectLegacySession(refreshToken) {
  let claims;
  try {
    claims = jwt.verify(refreshToken, env.refreshSecret, { algorithms:['HS256'], issuer:env.jwtIssuer });
    if (claims.type !== 'refresh' || claims.sid || claims.ver !== undefined || claims.aud ||
        !mongoose.isValidObjectId(claims.sub) || typeof claims.jti !== 'string') throw new Error();
  } catch { throw new ApiError(401, 'Eski kayıtlı oturum geçersiz veya süresi dolmuş.', 'LEGACY_SESSION_INVALID'); }
  const record = await RefreshToken.findOne({ _id:claims.jti, user:claims.sub, tokenHash:hashToken(refreshToken),
    revokedAt:null, expiresAt:{$gt:new Date()}, sessionId:{$exists:false} });
  const user = record && await User.findOne({ _id:claims.sub, isActive:true, deletedAt:null });
  if (!record || !user || !ADMIN_ROLES.includes(user.role))
    throw new ApiError(401, 'Geçerli kurumsal oturum bulunamadı.', 'LEGACY_SESSION_INVALID');
  if (user.mfaEnabled) throw new ApiError(403, 'MFA etkin hesap yeniden doğrulanmalıdır.', 'MFA_REAUTH_REQUIRED');
  return { user, record };
}
export async function upgradeLegacySession(refreshToken) {
  const {user,record} = await inspectLegacySession(refreshToken);
  const claimed = await RefreshToken.findOneAndUpdate({ _id:record.id, revokedAt:null, sessionId:{$exists:false} },
    {$set:{revokedAt:new Date(),replacedBy:'local-security-upgrade'}},{new:true});
  if (!claimed) throw new ApiError(401, 'Oturum daha önce kullanılmış.', 'LEGACY_SESSION_INVALID');
  const request={ip:'127.0.0.1',headers:{'user-agent':'AkilliBayat authorized local session upgrade'}};
  const session = await issueSession(user,request,{clientType:'admin',mfaVerified:false});
  await auditAuth('auth.legacy-session.upgraded',request,user.id);
  return session;
}
