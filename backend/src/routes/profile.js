import { Router } from 'express';
import Joi from 'joi';
import multer from 'multer';
import sharp from 'sharp';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { strongPasswordSchema } from '../services/password-policy.js';
import { protectWebSession, webResult } from '../services/web-session.js';
import { auditAuth, issueSession, revokeAllSessions, userResponse } from '../services/session-service.js';
import { CitizenAvatar, WebPushSubscription, Passkey } from '../models/citizen-security.js';

export const profileRouter = Router();
profileRouter.use(authenticate);
profileRouter.get('/', (req, res) => res.json({ success: true, data: userResponse(req.user) }));
profileRouter.patch('/', validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60), lastName: Joi.string().trim().min(2).max(60),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/),
  neighborhood: Joi.string().trim().max(100), address: Joi.string().trim().max(300).allow(''),
  language: Joi.string().valid('tr', 'en', 'de', 'ru', 'ar', 'fr'),
  accessibility: Joi.object({ largeText: Joi.boolean(), highContrast: Joi.boolean(), reducedMotion: Joi.boolean() }),
  notificationChannels: Joi.object({ email: Joi.boolean(), sms: Joi.boolean(), push: Joi.boolean() }).min(1),
  notificationPreferences: Joi.object({ requestUpdates: Joi.boolean(), announcements: Joi.boolean(), emergencies: Joi.boolean(), agriculture: Joi.boolean(), events: Joi.boolean() }).min(1),
}).min(1)), asyncHandler(async (req, res) => {
  if (req.user.role === 'mukhtar' && req.body.neighborhood !== undefined)
    throw new ApiError(403, 'Muhtarın yetki mahallesi bu ekrandan değiştirilemez.', 'FIELD_FORBIDDEN');
  if (req.body.phone && req.body.phone !== req.user.phone) { req.user.phoneVerifiedAt = undefined; req.user.phoneDemoVerifiedAt = undefined; }
  // Partial preference updates must not reset unrelated choices to defaults.
  for (const [key, value] of Object.entries(req.body)) {
    if (['notificationChannels', 'notificationPreferences', 'accessibility'].includes(key)) {
      for (const [field, choice] of Object.entries(value)) req.user.set(key + '.' + field, choice);
    } else req.user.set(key, value);
  }
  await req.user.save();
  res.json({ success: true, data: userResponse(req.user) });
}));
const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 0, parts: 1 } });
const avatarLimit = rateLimit({ windowMs: 60000, limit: 10, keyGenerator: req => String(req.user.id), standardHeaders: 'draft-8', legacyHeaders: false });
profileRouter.get('/avatar', asyncHandler(async (req, res) => {
  const item = await CitizenAvatar.findOne({ citizen: req.user.id }).select('+image');
  if (!item) throw new ApiError(404, 'Profil fotoğrafı bulunamadı.', 'NOT_FOUND');
  res.json({ success: true, data: { image: 'data:image/webp;base64,' + item.image.toString('base64'), updatedAt: item.updatedAt } });
}));
profileRouter.put('/avatar', avatarLimit, avatarUpload.single('photo'), asyncHandler(async (req, res) => {
  const file = req.file;
  if (!file || !['image/jpeg', 'image/png'].includes(file.mimetype))
    throw new ApiError(400, 'En fazla 3 MB boyutunda JPEG veya PNG fotoğraf seçin.', 'AVATAR_INVALID');
  const jpeg = file.buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!jpeg && !png) throw new ApiError(400, 'Geçerli bir JPEG veya PNG fotoğraf seçin.', 'AVATAR_INVALID');
  let image;
  try {
    const decoder = sharp(file.buffer, { limitInputPixels: 16000000, failOn: 'warning', animated: false });
    const meta = await decoder.metadata();
    if (!['jpeg', 'png'].includes(meta.format) || meta.pages > 1 || !meta.width || !meta.height) throw new Error();
    // Decode and re-encode: no source filename, EXIF location, SVG, or original bytes survive.
    image = await decoder.rotate().resize(512, 512, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    if (image.length > 250000) throw new Error();
  } catch { throw new ApiError(400, 'Fotoğraf okunamadı. Geçerli bir JPEG veya PNG seçin.', 'AVATAR_INVALID'); }
  await CitizenAvatar.findOneAndUpdate({ citizen: req.user.id }, { $set: { image } }, { upsert: true, runValidators: true });
  req.user.hasAvatar = true; await req.user.save();
  await auditAuth('profile.avatar.updated', req, req.user.id);
  res.json({ success: true, data: userResponse(req.user) });
}));
profileRouter.delete('/avatar', asyncHandler(async (req, res) => {
  await CitizenAvatar.deleteOne({ citizen: req.user.id });
  req.user.hasAvatar = false; req.user.avatarUrl = undefined; await req.user.save();
  await auditAuth('profile.avatar.removed', req, req.user.id);
  res.json({ success: true, data: userResponse(req.user) });
}));
profileRouter.patch('/password', (req,res,next) => req.get('X-Bayat-Web') === '1' ? protectWebSession(req,res,next) : next(), validate(Joi.object({
  currentPassword: Joi.string().max(512).required(), newPassword: strongPasswordSchema.required(),
})), asyncHandler(async (req, res) => {
  const user = await req.user.constructor.findById(req.user.id).select('+passwordHash');
  if (!(await user.verifyPassword(req.body.currentPassword)))
    throw new ApiError(400, 'Mevcut şifreniz hatalı.', 'INVALID_PASSWORD');
  if (await user.verifyPassword(req.body.newPassword))
    throw new ApiError(400, 'Yeni parola mevcut paroladan farklı olmalıdır.', 'PASSWORD_REUSE');
  user.passwordHash = await user.constructor.hashPassword(req.body.newPassword);
  user.mustChangePassword = false; await user.save();
  const fresh = await revokeAllSessions(user.id, 'password-changed');
  await auditAuth('auth.password.changed', req, user.id);
  const data = await issueSession(fresh, req, {
    clientType: req.authSession.clientType, mfaVerified: req.authSession.mfaVerified,
  });
  if (req.get('X-Bayat-Web') === '1') return webResult(req,res,data);
  res.json({ success: true, data, message: 'Parolanız değiştirildi; diğer oturumlar sonlandırıldı.' });
}));
profileRouter.delete('/', validate(Joi.object({ password: Joi.string().max(512).required() })), asyncHandler(async (req, res) => {
  if (req.user.role !== 'citizen') throw new ApiError(403, 'Kurumsal hesaplar yetkili kullanıcı yönetiminden kapatılır.', 'FORBIDDEN');
  const user = await req.user.constructor.findById(req.user.id).select('+passwordHash');
  if (!(await user.verifyPassword(req.body.password))) throw new ApiError(400, 'Şifreniz hatalı.', 'INVALID_PASSWORD');
  user.deletedAt = new Date(); user.isActive = false;
  user.email = 'deleted-' + user.id + '@invalid.local'; user.phone = undefined; await user.save();
  await revokeAllSessions(user.id, 'account-closed');
  await Promise.all([CitizenAvatar.deleteOne({ citizen: user.id }), WebPushSubscription.deleteMany({ citizen: user.id }), Passkey.deleteMany({ citizen: user.id })]);
  await auditAuth('auth.account.closed', req, user.id);
  res.status(204).end();
}));
