import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { protectWebSession } from '../services/web-session.js';
import { pushConfigured, endpointHash, validateSubscription } from '../services/web-push.js';
import { WebPushSubscription } from '../models/citizen-security.js';
import { env } from '../config/env.js';

export const citizenPushRouter = Router();
citizenPushRouter.use(authenticate, authorize('citizen'), protectWebSession);
citizenPushRouter.use(rateLimit({ windowMs: 60000, limit: 20, keyGenerator: req => String(req.user.id), standardHeaders: 'draft-8', legacyHeaders: false }));
citizenPushRouter.get('/config', (_req, res) => res.json({ success: true, data: { configured: pushConfigured(), publicKey: pushConfigured() ? env.push.publicKey : null } }));
citizenPushRouter.post('/subscription', validate(Joi.object({ endpoint: Joi.string().max(2048).required(),
  expirationTime: Joi.number().allow(null), keys: Joi.object({ p256dh: Joi.string().max(100).required(), auth: Joi.string().max(30).required() }).required() })), asyncHandler(async (req, res) => {
  if (!pushConfigured()) throw new ApiError(503, 'Web push sağlayıcısı yapılandırılmadı.', 'PUSH_NOT_CONFIGURED');
  const subscription = validateSubscription(req.body), digest = endpointHash(subscription.endpoint);
  const existing = await WebPushSubscription.findOne({ endpointHash: digest });
  if (existing && String(existing.citizen) !== req.user.id) throw new ApiError(409, 'Tarayıcı bildirim iznini kaldırıp yeniden açın.', 'PUSH_ACCOUNT_CONFLICT');
  if (!existing && await WebPushSubscription.countDocuments({ citizen: req.user.id }) >= 10) throw new ApiError(409, 'En fazla 10 cihaz kaydedilebilir.', 'PUSH_LIMIT');
  await WebPushSubscription.findOneAndUpdate({ citizen: req.user.id, endpointHash: digest }, { $set: { subscription } }, { upsert: true, runValidators: true });
  res.status(201).json({ success: true, data: { subscribed: true } });
}));
citizenPushRouter.delete('/subscription', validate(Joi.object({ endpoint: Joi.string().max(2048).required() })), asyncHandler(async (req, res) => {
  await WebPushSubscription.deleteOne({ citizen: req.user.id, endpointHash: endpointHash(req.body.endpoint) });
  res.status(204).end();
}));
