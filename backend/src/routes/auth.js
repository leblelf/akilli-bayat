import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  adminLogin,
  citizenLogin,
  login,
  register,
  revoke,
  rotate,
} from '../services/auth-service.js';
import { loginSchema, refreshSchema, registerSchema } from '../validation/auth.js';

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin.', code: 'RATE_LIMITED' },
});

authRouter.post('/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const result = await register(req.body, req);
  res.status(201).json({ success: true, data: result });
}));
authRouter.post('/citizen/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const result = await register(req.body, req);
  res.status(201).json({ success: true, data: result });
}));
authRouter.post('/citizen/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const result = await citizenLogin(req.body.identifier, req.body.password, req);
  res.json({ success: true, data: result });
}));
authRouter.post('/admin/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const result = await adminLogin(req.body.identifier, req.body.password, req);
  res.json({ success: true, data: result });
}));
authRouter.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const result = await login(req.body.identifier, req.body.password, req);
  res.json({ success: true, data: result });
}));
authRouter.post('/refresh-token', authLimiter, validate(refreshSchema), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await rotate(req.body.refreshToken, req) });
}));
authRouter.post('/logout', validate(refreshSchema), asyncHandler(async (req, res) => {
  await revoke(req.body.refreshToken);
  res.status(204).end();
}));
authRouter.get('/me', authenticate, (req, res) => {
  res.json({ success: true, data: req.user });
});
authRouter.post('/forgot-password', authLimiter, (_req, res) => {
  res.json({ success: true, message: 'Hesap mevcutsa şifre sıfırlama bağlantısı gönderildi.' });
});
authRouter.post('/reset-password', authLimiter, (_req, res) => {
  res.status(501).json({ success: false, message: 'E-posta sağlayıcısı yapılandırılmalı.', code: 'EMAIL_PROVIDER_REQUIRED' });
});
