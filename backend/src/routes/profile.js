import { Router } from 'express';
import Joi from 'joi';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

export const profileRouter = Router();
profileRouter.use(authenticate);

profileRouter.get('/', (req, res) => res.json({ success: true, data: req.user }));
profileRouter.patch('/', validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60),
  lastName: Joi.string().trim().min(2).max(60),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/),
  neighborhood: Joi.string().trim().max(100),
  address: Joi.string().trim().max(300),
}).min(1)), asyncHandler(async (req, res) => {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ success: true, data: req.user });
}));
profileRouter.patch('/password', validate(Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).max(72).required(),
})), asyncHandler(async (req, res) => {
  const user = await req.user.constructor.findById(req.user.id).select('+passwordHash');
  if (!(await user.verifyPassword(req.body.currentPassword))) {
    throw new ApiError(400, 'Mevcut şifreniz hatalı.', 'INVALID_PASSWORD');
  }
  user.passwordHash = await user.constructor.hashPassword(req.body.newPassword);
  await user.save();
  res.json({ success: true, data: { updated: true }, message: 'Şifreniz güncellendi.' });
}));
profileRouter.delete('/', validate(Joi.object({ password: Joi.string().required() })), asyncHandler(async (req, res) => {
  const user = await req.user.constructor.findById(req.user.id).select('+passwordHash');
  if (!(await user.verifyPassword(req.body.password))) {
    throw new ApiError(400, 'Şifreniz hatalı.', 'INVALID_PASSWORD');
  }
  user.deletedAt = new Date();
  user.isActive = false;
  user.email = `deleted-${user.id}@invalid.local`;
  user.phone = undefined;
  await user.save();
  res.status(204).end();
}));
