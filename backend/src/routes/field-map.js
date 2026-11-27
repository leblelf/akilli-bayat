import { Router } from 'express';
import mongoose from 'mongoose';
import Joi from 'joi';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { requestScope } from '../utils/object-access.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { AuditLog } from '../models/audit-log.js';
import { REQUEST_CATEGORIES, REQUEST_STATUSES } from '../constants/request.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { polygonProblem } from '../utils/polygon.js';
import { MapRegion } from '../models/map-region.js';
export { MapRegion };
export const fieldMapRouter = Router();
fieldMapRouter.use(authenticate);
const query = Joi.object({ category: Joi.string().valid(...REQUEST_CATEGORIES), status: Joi.string().valid(...REQUEST_STATUSES), neighborhood: Joi.string().trim().max(120), urgency: Joi.string().valid('low', 'medium', 'high', 'critical') });
fieldMapRouter.get('/', requirePermission('requests.read'), validate(query, 'query'), asyncHandler(async (req, res) => {
  const filter = { $and: [requestScope(req.user), { deletedAt: null, ...req.query }] };
  const [items, total, regions] = await Promise.all([MunicipalityRequest.find(filter).select('trackingNumber title category neighborhood status urgency location createdAt').sort({ createdAt: -1 }).limit(5000).lean(), MunicipalityRequest.countDocuments(filter), MapRegion.find({ deletedAt: null }).select('name coordinates').lean()]);
  res.json({ success: true, data: { items, total, truncated: total > items.length, regions } });
}));
fieldMapRouter.post('/regions', requirePermission('neighborhoods.update'), validate(Joi.object({ name: Joi.string().trim().min(3).max(120).required(), coordinates: Joi.array().items(Joi.array().ordered(Joi.number().min(-180).max(180).required(), Joi.number().min(-90).max(90).required()).length(2)).min(4).max(200).required() })), asyncHandler(async (req, res) => {
  const points = req.body.coordinates;
  const problem = polygonProblem(points);
  if (problem) throw new ApiError(400, problem, 'INVALID_POLYGON');
  const item = await MapRegion.create({ ...req.body, createdBy: req.user.id });
  await AuditLog.create({ actor: req.user.id, action: 'map.region.created', resourceType: 'MapRegion', resourceId: item.id, after: { name: item.name } });
  res.status(201).json({ success: true, data: item });
}));
fieldMapRouter.delete('/regions/:id', requirePermission('neighborhoods.update'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Geçersiz alan kimliği.', 'INVALID_ID');
  const item = await MapRegion.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { deletedAt: new Date() }, { new: true });
  if (!item) throw new ApiError(404, 'Alan bulunamadı.', 'NOT_FOUND');
  await AuditLog.create({ actor: req.user.id, action: 'map.region.archived', resourceType: 'MapRegion', resourceId: item.id });
  res.json({ success: true, data: { archived: true } });
}));
