import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Department } from '../models/department.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { CATEGORY_DEPARTMENT } from '../constants/request.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { generateTrackingNumber } from '../utils/tracking-number.js';
import { createRequestSchema, listRequestSchema, ratingSchema } from '../validation/request.js';

export const requestRouter = Router();

requestRouter.get('/tracking/:trackingNumber', asyncHandler(async (req, res) => {
  const item = await MunicipalityRequest.findOne({
    trackingNumber: req.params.trackingNumber.toUpperCase(),
    deletedAt: null,
  }).select('trackingNumber category title status history createdAt completedAt');
  if (!item) throw new ApiError(404, 'Bu takip numarasına ait başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: item });
}));

requestRouter.use(authenticate);
requestRouter.post('/', validate(createRequestSchema), asyncHandler(async (req, res) => {
  const existing = await MunicipalityRequest.findOne({
    citizen: req.user.id,
    clientRequestId: req.body.clientRequestId,
  });
  if (existing) return res.status(200).json({ success: true, data: existing });
  const departmentName = CATEGORY_DEPARTMENT[req.body.category];
  const department = departmentName
    ? await Department.findOne({ name: departmentName, deletedAt: null })
    : null;
  const item = await MunicipalityRequest.create({
    ...req.body,
    trackingNumber: await generateTrackingNumber(),
    citizen: req.user.id,
    department: department?.id,
    location: { type: 'Point', coordinates: [req.body.longitude, req.body.latitude] },
    history: [{ status: 'received', changedBy: req.user.id }],
  });
  res.status(201).json({ success: true, data: item });
}));
requestRouter.get('/my', validate(listRequestSchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit, status, category } = req.query;
  const filter = {
    citizen: req.user.id,
    deletedAt: null,
    ...(status && { status }),
    ...(category && { category }),
  };
  const [items, total] = await Promise.all([
    MunicipalityRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    MunicipalityRequest.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
requestRouter.get('/:id', asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, deletedAt: null };
  if (req.user.role === 'citizen') filter.citizen = req.user.id;
  const item = await MunicipalityRequest.findOne(filter).populate('department', 'name').populate('assignedStaff', 'firstName lastName');
  if (!item) throw new ApiError(404, 'Başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: item });
}));
requestRouter.delete('/:id', asyncHandler(async (req, res) => {
  const item = await MunicipalityRequest.findOne({
    _id: req.params.id,
    citizen: req.user.id,
    status: { $in: ['received', 'underReview'] },
    deletedAt: null,
  });
  if (!item) throw new ApiError(409, 'Bu başvuru artık iptal edilemez.', 'REQUEST_CANNOT_CANCEL');
  item.status = 'cancelled';
  item.history.push({ status: 'cancelled', changedBy: req.user.id });
  await item.save();
  res.json({ success: true, data: item });
}));
requestRouter.post('/:id/rating', validate(ratingSchema), asyncHandler(async (req, res) => {
  const item = await MunicipalityRequest.findOne({
    _id: req.params.id,
    citizen: req.user.id,
    status: 'completed',
    deletedAt: null,
  });
  if (!item) throw new ApiError(409, 'Yalnızca tamamlanmış başvurular değerlendirilebilir.', 'RATING_NOT_ALLOWED');
  item.rating = req.body.rating;
  item.ratingComment = req.body.comment;
  await item.save();
  res.json({ success: true, data: item });
}));
