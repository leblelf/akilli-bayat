import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/user.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const authenticate = asyncHandler(async (request, _response, next) => {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new ApiError(401, 'Oturum açmanız gerekiyor.', 'AUTH_REQUIRED');
  }
  try {
    const payload = jwt.verify(header.slice(7), env.accessSecret, {
      issuer: 'akilli-bayat-api',
    });
    if (payload.type !== 'access') throw new Error('invalid token type');
    const user = await User.findOne({ _id: payload.sub, deletedAt: null });
    if (!user || !user.isActive) throw new Error('inactive user');
    request.user = user;
    next();
  } catch {
    throw new ApiError(
      401,
      'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.',
      'TOKEN_EXPIRED',
    );
  }
});

export const authorize = (...roles) => (request, _response, next) => {
  if (!roles.includes(request.user?.role)) {
    return next(new ApiError(403, 'Bu işlem için yetkiniz bulunmuyor.', 'FORBIDDEN'));
  }
  next();
};
