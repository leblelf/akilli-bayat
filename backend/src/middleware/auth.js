import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/user.js';
import { AuthSession } from '../models/auth-session.js';
import { Department } from '../models/department.js';
import { Neighborhood } from '../models/neighborhood.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { jwtPolicy } from '../utils/tokens.js';
import { mfaRequired } from '../services/session-service.js';
import { resolvePermissions } from '../services/role-policy.js';

export const authenticate = asyncHandler(async (request, _response, next) => {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ') || header.length > 4096)
    throw new ApiError(401, 'Oturum açmanız gerekiyor.', 'AUTH_REQUIRED');
  let user, session, payload;
  try {
    payload = jwt.verify(header.slice(7), env.accessSecret, jwtPolicy(env.accessAudience));
    if (payload.type !== 'access' || !mongoose.isValidObjectId(payload.sub) ||
        typeof payload.sid !== 'string' || !Number.isInteger(payload.ver)) throw new Error('invalid claims');
    [user, session] = await Promise.all([
      User.findOne({ _id: payload.sub, deletedAt: null, isActive: true }),
      AuthSession.findOne({ _id: payload.sid, user: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } }),
    ]);
    if (!user || !session || (user.authVersion || 0) !== payload.ver ||
        session.authVersion !== payload.ver || session.roleAtIssue !== user.role ||
        (user.role === 'citizen') !== (session.clientType === 'citizen')) throw new Error('revoked session');
  } catch {
    throw new ApiError(401, 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.', 'TOKEN_EXPIRED');
  }
  request.user = user;
  user.$locals.effectivePermissions = await resolvePermissions(user);
  request.authSession = session;
  const path = request.originalUrl.split('?')[0].replace(/^\/api(?:\/v1)?/u, '');
  const securityRoute = /^\/auth\/(?:me|security|mfa(?:\/|$)|sessions(?:\/|$)|logout(?:-all)?$)/u.test(path) ||
    path === '/profile/password' || (path === '/profile' && request.method === 'GET');
  if (user.mustChangePassword && !securityRoute)
    throw new ApiError(403, 'Devam etmeden önce geçici parolanızı değiştirin.', 'PASSWORD_CHANGE_REQUIRED');
  if (((mfaRequired(user) && !user.mfaEnabled) || (user.mfaEnabled && !session.mfaVerified)) && !securityRoute)
    throw new ApiError(403, 'Devam etmeden önce çok faktörlü doğrulamayı tamamlayın.', 'MFA_SETUP_REQUIRED');
  if (!securityRoute) {
    const departmentRole = ['manager', 'staff', 'registry', 'receptionist', 'readOnly', 'auditor'].includes(user.role);
    const scopeExists = departmentRole
      ? user.department && await Department.exists({ _id: user.department, isActive: true, deletedAt: null })
      : user.role === 'mukhtar'
        ? user.neighborhood && await Neighborhood.exists({ name: user.neighborhood, isActive: true, deletedAt: null })
        : user.role === 'vicePresident'
          ? user.managedDepartments?.length > 0 && await Department.countDocuments({ _id: { $in: user.managedDepartments }, isActive: true, deletedAt: null }) === user.managedDepartments.length
          : true;
    if (!scopeExists)
      throw new ApiError(403, 'Hesabınız için etkin müdürlük veya mahalle ataması gerekiyor.', 'SCOPE_REQUIRED');
  }
  next();
});
export const authorize = (...roles) => (request, _response, next) => {
  if (!roles.includes(request.user?.role)) return next(new ApiError(403, 'Bu işlem için yetkiniz bulunmuyor.', 'FORBIDDEN'));
  next();
};
