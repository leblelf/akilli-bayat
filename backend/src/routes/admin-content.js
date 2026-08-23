import { Router } from 'express';
import Joi from 'joi';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AuditLog } from '../models/audit-log.js';
import { ContentItem } from '../models/content-item.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { SurveyResponse } from '../models/survey-response.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { adminContentQuerySchema, createContentSchema, notificationSchema, updateContentSchema } from '../validation/content.js';

export const adminContentRouter = Router();
adminContentRouter.use(authenticate);
adminContentRouter.use(authorize(...ADMIN_ROLES));

const contentEditors = authorize('superAdmin', 'president', 'vicePresident', 'manager');
const audit = (req, values) => AuditLog.create({
  actor: req.user.id,
  ipAddress: req.ip,
  userAgent: req.headers['user-agent'],
  ...values,
});

const normalizeContent = (body) => {
  const value = { ...body };
  if (body.latitude !== undefined && body.longitude !== undefined) {
    value.location = { type: 'Point', coordinates: [body.longitude, body.latitude] };
  }
  delete value.latitude;
  delete value.longitude;
  return value;
};

adminContentRouter.get('/content', validate(adminContentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { type, status, search, page, limit } = req.query;
  const filter = {
    deletedAt: null,
    ...(type && { type }),
    ...(status && { status }),
    ...(search && { $text: { $search: search } }),
  };
  const [items, total] = await Promise.all([
    ContentItem.find(filter).populate('createdBy', 'firstName lastName')
      .sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    ContentItem.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminContentRouter.post('/content', contentEditors, validate(createContentSchema), asyncHandler(async (req, res) => {
  const item = await ContentItem.create({ ...normalizeContent(req.body), createdBy: req.user.id, updatedBy: req.user.id });
  await audit(req, { action: 'content.created', resourceType: 'ContentItem', resourceId: item.id, after: { type: item.type, title: item.title, status: item.status } });
  res.status(201).json({ success: true, data: item });
}));

adminContentRouter.patch('/content/:id', contentEditors, validate(updateContentSchema), asyncHandler(async (req, res) => {
  const item = await ContentItem.findOne({ _id: req.params.id, deletedAt: null });
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  const before = { title: item.title, status: item.status, type: item.type };
  Object.assign(item, normalizeContent(req.body), { updatedBy: req.user.id });
  await item.save();
  await audit(req, { action: 'content.updated', resourceType: 'ContentItem', resourceId: item.id, before, after: req.body });
  res.json({ success: true, data: item });
}));

adminContentRouter.delete('/content/:id', contentEditors, asyncHandler(async (req, res) => {
  const item = await ContentItem.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { $set: { deletedAt: new Date(), updatedBy: req.user.id } }, { new: true });
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  await audit(req, { action: 'content.deleted', resourceType: 'ContentItem', resourceId: item.id, before: { title: item.title, type: item.type } });
  res.json({ success: true, data: { id: item.id } });
}));

adminContentRouter.get('/notifications', asyncHandler(async (_req, res) => {
  const items = await NotificationCampaign.find({ deletedAt: null }).sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, data: items });
}));

adminContentRouter.post('/notifications', authorize('superAdmin', 'president', 'vicePresident', 'manager'), validate(notificationSchema), asyncHandler(async (req, res) => {
  if (req.body.isCritical && !req.body.confirmCritical) {
    throw new ApiError(409, 'Kritik bildirim gönderimi açıkça onaylanmalıdır.', 'CRITICAL_CONFIRMATION_REQUIRED');
  }
  const { confirmCritical: _confirmCritical, ...body } = req.body;
  const scheduledAt = new Date(body.scheduledAt);
  const item = await NotificationCampaign.create({
    ...body,
    scheduledAt,
    status: scheduledAt > new Date() ? 'scheduled' : 'queued',
    createdBy: req.user.id,
  });
  await audit(req, { action: 'notification.created', resourceType: 'NotificationCampaign', resourceId: item.id, after: { target: item.target, isCritical: item.isCritical, scheduledAt: item.scheduledAt } });
  res.status(201).json({ success: true, data: item, message: item.status === 'scheduled' ? 'Bildirim planlandı.' : 'Bildirim gönderim kuyruğuna alındı.' });
}));

adminContentRouter.get('/citizens', authorize('superAdmin', 'president', 'vicePresident', 'manager', 'mukhtar'), asyncHandler(async (req, res) => {
  const filter = { role: 'citizen', deletedAt: null, ...(req.user.role === 'mukhtar' && { neighborhood: req.user.neighborhood }) };
  const items = await User.find(filter).select('firstName lastName neighborhood createdAt isActive lastLoginAt').sort({ createdAt: -1 }).limit(500);
  res.json({ success: true, data: items });
}));

adminContentRouter.post('/users/:id/reset-password', authorize('superAdmin'), validate(Joi.object({
  temporaryPassword: Joi.string().min(12).max(72).required(),
})), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: { $in: ADMIN_ROLES }, deletedAt: null }).select('+passwordHash');
  if (!user) throw new ApiError(404, 'Personel hesabı bulunamadı.', 'ADMIN_USER_NOT_FOUND');
  user.passwordHash = await User.hashPassword(req.body.temporaryPassword);
  user.mustChangePassword = true;
  await user.save();
  await audit(req, { action: 'admin.user.password.reset', resourceType: 'User', resourceId: user.id });
  res.json({ success: true, data: { updated: true }, message: 'Geçici şifre tanımlandı.' });
}));

adminContentRouter.get('/reports/summary', authorize('superAdmin', 'president', 'vicePresident', 'manager'), asyncHandler(async (req, res) => {
  const requestScope = { deletedAt: null, ...(req.user.role === 'manager' && { department: req.user.department }) };
  const [requestTotal, byStatus, byNeighborhood, citizenTotal, contentTotal, surveyResponses] = await Promise.all([
    MunicipalityRequest.countDocuments(requestScope),
    MunicipalityRequest.aggregate([{ $match: requestScope }, { $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    MunicipalityRequest.aggregate([{ $match: requestScope }, { $group: { _id: '$neighborhood', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
    User.countDocuments({ role: 'citizen', isActive: true, deletedAt: null }),
    ContentItem.countDocuments({ deletedAt: null }),
    SurveyResponse.countDocuments(),
  ]);
  res.json({ success: true, data: { requestTotal, citizenTotal, contentTotal, surveyResponses, byStatus, byNeighborhood } });
}));
