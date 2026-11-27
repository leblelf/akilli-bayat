import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { adminLogin, citizenLogin, login, register, revoke, rotate, userResponse } from '../services/auth-service.js';
import { auditAuth, listSessions, mfaRequired, revokeAllSessions, revokeSession } from '../services/session-service.js';
import { beginMfaEnrollment, confirmMfaEnrollment, completeMfaChallenge, disableMfa } from '../services/mfa-service.js';
import { requestPasswordReset, resetPassword } from '../services/password-reset-service.js';
import { AuthSession } from '../models/auth-session.js';
import { User } from '../models/user.js';
import { protectWebSession, readWebCookie, webResult, clearWebSession } from '../services/web-session.js';
import { loginSchema, refreshSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema,
  mfaVerifySchema, mfaEnrollSchema, mfaConfirmSchema, mfaDisableSchema } from '../validation/auth.js';

export const authRouter = Router();
const limiter = (limit, minutes = 15) => rateLimit({
  windowMs: minutes * 60000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, message: 'Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin.', code: 'RATE_LIMITED' },
});
const loginLimiter = limiter(20), registerLimiter = limiter(10, 60), refreshLimiter = limiter(60),
  resetLimiter = limiter(5), mfaLimiter = limiter(20);
const result = (res, data, status = 200) => res.status(status).json({ success: true, data });

// Additive HTTPS browser flow. Native Windows clients keep their existing
// bearer-token + OS-protected refresh-token transport unchanged.
authRouter.use('/web', protectWebSession);
authRouter.post('/web/citizen/register', registerLimiter, validate(registerSchema.append({ remember: Joi.boolean().default(false) })),
  asyncHandler(async (req, res) => webResult(req, res, await register(req.body, req), 201)));
authRouter.post('/web/citizen/login', loginLimiter, validate(loginSchema.append({ remember: Joi.boolean().default(false) })),
  asyncHandler(async (req, res) => webResult(req, res, await citizenLogin(req.body.identifier, req.body.password, req))));
authRouter.post('/web/mfa/verify', mfaLimiter, validate(mfaVerifySchema.append({ remember: Joi.boolean().default(false) })),
  asyncHandler(async (req, res) => webResult(req, res, await completeMfaChallenge(req.body.challengeToken, req.body.code, req))));
authRouter.post('/web/refresh-token', refreshLimiter, validate(Joi.object({})), asyncHandler(async (req, res) => {
  const token = readWebCookie(req);
  if (!token) throw new ApiError(401, 'Tarayıcı oturumu bulunamadı.', 'SESSION_REQUIRED');
  try { webResult(req, res, await rotate(token, req)); }
  catch (error) { clearWebSession(res); throw error; }
}));
authRouter.post('/web/logout', validate(Joi.object({})), asyncHandler(async (req, res) => {
  const token = readWebCookie(req);
  try { if (token) await revoke(token); } finally { clearWebSession(res); }
  res.status(204).end();
}));

for (const path of ['/register', '/citizen/register']) authRouter.post(path, registerLimiter, validate(registerSchema),
  asyncHandler(async (req, res) => result(res, await register(req.body, req), 201)));
authRouter.post('/citizen/login', loginLimiter, validate(loginSchema),
  asyncHandler(async (req, res) => result(res, await citizenLogin(req.body.identifier, req.body.password, req))));
authRouter.post('/admin/login', loginLimiter, validate(loginSchema),
  asyncHandler(async (req, res) => result(res, await adminLogin(req.body.identifier, req.body.password, req))));
authRouter.post('/login', loginLimiter, validate(loginSchema),
  asyncHandler(async (req, res) => result(res, await login(req.body.identifier, req.body.password, req))));
authRouter.post('/refresh-token', refreshLimiter, validate(refreshSchema),
  asyncHandler(async (req, res) => result(res, await rotate(req.body.refreshToken, req))));
authRouter.post('/logout', validate(refreshSchema), asyncHandler(async (req, res) => {
  await revoke(req.body.refreshToken); res.status(204).end();
}));
authRouter.get('/me', authenticate, (req, res) => result(res, userResponse(req.user)));
authRouter.post('/reauthenticate', authenticate, mfaLimiter, validate(Joi.object({ password: Joi.string().max(128).required() })), asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user || !await user.verifyPassword(req.body.password)) {
    await auditAuth('auth.reauthentication.failed', req, req.user.id);
    throw new ApiError(401, 'Parola doğrulanamadı.', 'REAUTH_FAILED');
  }
  await AuthSession.updateOne({ _id: req.authSession.id, revokedAt: null }, { $set: { reauthenticatedAt: new Date() } });
  await auditAuth('auth.reauthentication.success', req, req.user.id);
  result(res, { expiresIn: 300 });
}));
authRouter.get('/security', authenticate, (req, res) => result(res, {
  mfaEnabled: req.user.mfaEnabled, mfaRequired: mfaRequired(req.user), mustChangePassword: req.user.mustChangePassword,
}));
authRouter.post('/forgot-password', resetLimiter, validate(forgotPasswordSchema), asyncHandler(async (req, res) => {
  await requestPasswordReset(req.body.identifier, req);
  res.json({ success: true, data: { accepted: true }, message: 'Talebiniz alındı. Hesap uygunsa kurtarma işlemi başlatılır.' });
}));
authRouter.post('/reset-password', resetLimiter, validate(resetPasswordSchema),
  asyncHandler(async (req, res) => result(res, await resetPassword(req.body.token, req.body.newPassword, req))));
authRouter.post('/mfa/verify', mfaLimiter, validate(mfaVerifySchema),
  asyncHandler(async (req, res) => result(res, await completeMfaChallenge(req.body.challengeToken, req.body.code, req))));
authRouter.post('/mfa/enroll', authenticate, mfaLimiter, validate(mfaEnrollSchema),
  asyncHandler(async (req, res) => result(res, await beginMfaEnrollment(req.user.id, req.body.currentPassword, req))));
const optionalWeb = (req,res,next) => req.get('X-Bayat-Web') === '1' ? protectWebSession(req,res,next) : next();
const securityResult = (req,res,data) => req.get('X-Bayat-Web') === '1' ? webResult(req,res,data) : result(res,data);
authRouter.post('/mfa/confirm', authenticate, optionalWeb, mfaLimiter, validate(mfaConfirmSchema),
  asyncHandler(async (req, res) => securityResult(req,res,await confirmMfaEnrollment(req.user.id, req.body.code, req))));
authRouter.post('/mfa/disable', authenticate, optionalWeb, mfaLimiter, validate(mfaDisableSchema),
  asyncHandler(async (req, res) => securityResult(req,res,await disableMfa(req.user.id, req.body.currentPassword, req.body.code, req))));
authRouter.get('/sessions', authenticate, asyncHandler(async (req, res) =>
  result(res, await listSessions(req.user.id, req.authSession.id))));
authRouter.delete('/sessions/:id', authenticate, validate(Joi.object({ id: Joi.string().uuid().required() }), 'params'),
  asyncHandler(async (req, res) => {
    const session = await AuthSession.findOne({ _id: req.params.id, user: req.user.id });
    if (!session) throw new ApiError(404, 'Oturum bulunamadı.', 'SESSION_NOT_FOUND');
    await revokeSession(session.id, 'user-revoked');
    await auditAuth('auth.session.revoked', req, req.user.id, { sessionId: session.id });
    res.status(204).end();
  }));
authRouter.post('/logout-all', authenticate, asyncHandler(async (req, res) => {
  await revokeAllSessions(req.user.id, 'user-revoked-all');
  await auditAuth('auth.sessions.revoked-all', req, req.user.id); res.status(204).end();
}));
