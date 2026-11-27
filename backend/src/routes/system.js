import { Router } from 'express';
import Joi from 'joi';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { SystemSettings } from '../models/system-settings.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { AuditLog } from '../models/audit-log.js';
import { REQUEST_CATEGORIES, REQUEST_CATEGORY_LABELS } from '../constants/request.js';
import { requestScope } from '../utils/object-access.js';
import { asyncHandler } from '../utils/async-handler.js';

export const systemRouter = Router();
const settingsSchema = Joi.object({
  municipalityName: Joi.string().trim().min(2).max(160),
  contact: Joi.object({ phone: Joi.string().trim().max(30).allow(''), email: Joi.string().email().max(160).allow(''), address: Joi.string().trim().max(400).allow('') }),
  categories: Joi.array().items(Joi.object({ key: Joi.string().valid(...REQUEST_CATEGORIES).required(), label: Joi.string().trim().min(2).max(80).required() })).unique('key').max(REQUEST_CATEGORIES.length),
  appearance: Joi.object({ defaultTheme: Joi.string().valid('system', 'light', 'dark'), pageSize: Joi.number().valid(10, 25, 50, 100) }),
  retentionDays: Joi.number().integer().min(30).max(3650),
}).min(1);
const defaults = { municipalityName: 'Çorum Bayat Belediyesi', contact: { phone: '', email: '', address: '' },
  categories: REQUEST_CATEGORIES.map(key => ({ key, label: REQUEST_CATEGORY_LABELS[key] })), appearance: { defaultTheme: 'system', pageSize: 25 }, retentionDays: 365 };
const dto = item => ({ municipalityName: item.municipalityName, contact: item.contact, categories: item.categories,
  appearance: item.appearance, retentionDays: item.retentionDays, updatedAt: item.updatedAt });
systemRouter.get('/settings', authenticate, requirePermission('settings.read'), asyncHandler(async (_req, res) => {
  const item = await SystemSettings.findOne({ key: 'municipality' }).lean();
  res.json({ success: true, data: item ? dto(item) : defaults });
}));
systemRouter.patch('/settings', authenticate, requirePermission('settings.update'), validate(settingsSchema), asyncHandler(async (req, res) => {
  const current = await SystemSettings.findOne({ key: 'municipality' });
  const base = current ? current.toObject() : defaults;
  const body = { ...(!current && defaults), ...req.body,
    ...(req.body.contact && { contact: { ...base.contact, ...req.body.contact } }),
    ...(req.body.appearance && { appearance: { ...base.appearance, ...req.body.appearance } }), updatedBy: req.user.id };
  const item = await SystemSettings.findOneAndUpdate({ key: 'municipality' }, { $set: body }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  await AuditLog.create({ actor: req.user.id, action: 'system.settings.updated', resourceType: 'SystemSettings', resourceId: item.id,
    after: { fields: Object.keys(req.body) }, ipAddress: req.ip });
  res.json({ success: true, data: dto(item), message: 'Sistem ayarları kaydedildi. Saklama süresi otomatik veri silme başlatmaz.' });
}));

export function csvCell(value) {
  let text = String(value ?? '').replace(/[\r\n\t]/gu, ' ');
  if (/^[=+@-]/u.test(text.trimStart())) text = "'" + text;
  return '"' + text.replace(/"/gu, '""') + '"';
}
systemRouter.get('/reports/export.csv', authenticate, requirePermission('reports.export'), validate(Joi.object({
  from: Joi.date().iso(), to: Joi.date().iso().when('from', { is: Joi.exist(), then: Joi.date().min(Joi.ref('from')) }),
}), 'query'), asyncHandler(async (req, res) => {
  const filter = { deletedAt: null, ...requestScope(req.user),
    ...((req.query.from || req.query.to) && { createdAt: { ...(req.query.from && { $gte: req.query.from }), ...(req.query.to && { $lte: req.query.to }) } }) };
  const data = await MunicipalityRequest.aggregate([{ $match: filter }, { $facet: {
    status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
    neighborhood: [{ $group: { _id: '$neighborhood', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 500 }],
    category: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
  } }]);
  const rows = [['Tür', 'Alan', 'Adet']];
  for (const [type, values] of Object.entries(data[0] || {})) for (const value of values) rows.push([type, value._id, value.count]);
  await AuditLog.create({ actor: req.user.id, action: 'report.exported', resourceType: 'MunicipalityRequest',
    after: { format: 'csv', rows: rows.length - 1, scoped: req.user.role === 'manager' }, ipAddress: req.ip });
  res.setHeader('Content-Disposition', 'attachment; filename="akilli-bayat-rapor.csv"');
  res.type('text/csv; charset=utf-8').send('\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n'));
}));
