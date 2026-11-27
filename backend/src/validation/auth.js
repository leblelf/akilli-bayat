import Joi from 'joi';
import { strongPasswordSchema } from '../services/password-policy.js';
const phone = Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/);
export const registerSchema = Joi.object({
  firstName: Joi.string().trim().min(2).max(60).required(),
  lastName: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().email().lowercase(), phone, password: strongPasswordSchema.required(),
  language: Joi.string().valid('tr', 'en', 'de', 'ru', 'ar', 'fr').default('tr'),
  consent: Joi.object({ version: Joi.valid('2026-11-draft-1').required(), terms: Joi.valid(true).required(), noticeRead: Joi.valid(true).required(), optionalMarketing: Joi.boolean().default(false) }),
}).or('email', 'phone');
export const loginSchema = Joi.object({
  identifier: Joi.string().trim().min(3).max(254).required(),
  password: Joi.string().max(512).required(),
});
export const refreshSchema = Joi.object({ refreshToken: Joi.string().max(2048).required() });
export const forgotPasswordSchema = Joi.object({ identifier: Joi.string().trim().min(3).max(254).required() });
export const resetPasswordSchema = Joi.object({
  token: Joi.string().pattern(/^[A-Za-z0-9_-]{43}$/).required(), newPassword: strongPasswordSchema.required(),
});
export const mfaVerifySchema = Joi.object({
  challengeToken: Joi.string().pattern(/^[A-Za-z0-9_-]{43}$/).required(),
  code: Joi.string().trim().min(6).max(64).required(),
});
export const mfaEnrollSchema = Joi.object({ currentPassword: Joi.string().max(512).required() });
export const mfaConfirmSchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() });
export const mfaDisableSchema = Joi.object({
  currentPassword: Joi.string().max(512).required(), code: Joi.string().trim().min(6).max(64).required(),
});
