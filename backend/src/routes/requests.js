import { Router } from 'express';
import Joi from 'joi';
import { auditAuth } from '../services/session-service.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Department } from '../models/department.js';
import { Neighborhood } from '../models/neighborhood.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { CATEGORY_DEPARTMENT } from '../constants/request.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { generateTrackingNumber } from '../utils/tracking-number.js';
import { createRequestSchema, listRequestSchema, ratingSchema } from '../validation/request.js';
import { requestScope, citizenRequestDto, adminRequestDto } from '../utils/object-access.js';

export const requestRouter = Router();
requestRouter.use(authenticate);
requestRouter.post('/:id/explanation', authorize('citizen'), validate(Joi.object({text:Joi.string().trim().min(5).max(1000).required()})), asyncHandler(async(req,res)=>{
  const item=await MunicipalityRequest.findOneAndUpdate({_id:req.params.id,citizen:req.user.id,deletedAt:null,status:{$nin:['completed','rejected','cancelled']},'citizenNotes.99':{$exists:false}},{$push:{citizenNotes:{text:req.body.text,origin:'citizen',createdAt:new Date()}}},{new:true});
  if(!item)throw new ApiError(409,'Açıklama eklenebilecek açık başvuru bulunamadı veya not sınırına ulaşıldı.','EXPLANATION_NOT_ALLOWED');
  await auditAuth('request.citizen.explanation',req,req.user.id,{request:item.id});res.json({success:true,data:citizenRequestDto(item)});
}));

requestRouter.get('/tracking/:trackingNumber', asyncHandler(async (req, res) => {
  if (!/^BYT-\d{4}-[A-Z0-9]{6}$/u.test(req.params.trackingNumber.toUpperCase()))
    throw new ApiError(400, 'Takip numarası geçerli değil.', 'INVALID_TRACKING_NUMBER');
  const item = await MunicipalityRequest.findOne({
    trackingNumber: req.params.trackingNumber.toUpperCase(),
    deletedAt: null, ...requestScope(req.user),
  }).populate('department', 'name');
  if (!item) throw new ApiError(404, 'Bu takip numarasına ait başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: req.user.role === 'citizen' ? citizenRequestDto(item) : adminRequestDto(req.user, item) });
}));

requestRouter.post('/', authorize('citizen'), validate(createRequestSchema), asyncHandler(async (req, res) => {
  const existing = await MunicipalityRequest.findOne({
    citizen: req.user.id,
    clientRequestId: req.body.clientRequestId,
  });
  if (existing) return res.status(200).json({ success: true, data: citizenRequestDto(existing) });
  if (req.body.neighborhoodId) {
    const neighborhood = await Neighborhood.findOne({ _id: req.body.neighborhoodId, isActive: true, deletedAt: null });
    const street = neighborhood?.streets.id(req.body.streetId);
    if (!street?.isActive || neighborhood.name !== req.body.neighborhood || street.name !== req.body.street)
      throw new ApiError(400, 'Mahalle veya sokak değişmiş. Adres listesini yenileyip tekrar seçin.', 'INVALID_ADDRESS_SELECTION');
  }
  const departmentName = CATEGORY_DEPARTMENT[req.body.category];
  const department = departmentName
    ? await Department.findOne({ name: departmentName, isActive: true, deletedAt: null })
    : null;
  const item = await MunicipalityRequest.create({
    ...req.body,
    trackingNumber: await generateTrackingNumber(),
    citizen: req.user.id,
    department: department?.id,
    completionRequiresApproval: true,
    location: { type: 'Point', coordinates: [req.body.longitude, req.body.latitude] },
    history: [{ status: 'received', changedBy: req.user.id }],
  });
  res.status(201).json({ success: true, data: citizenRequestDto(item) });
}));
requestRouter.get('/my', authorize('citizen'), validate(listRequestSchema, 'query'), asyncHandler(async (req, res) => {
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
  res.json({ success: true, data: items.map(citizenRequestDto), meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
requestRouter.get('/:id', asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, deletedAt: null, ...requestScope(req.user) };
  const item = await MunicipalityRequest.findOne(filter).populate('department', 'name').populate('assignedStaff', 'firstName lastName');
  if (!item) throw new ApiError(404, 'Başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: req.user.role === 'citizen' ? citizenRequestDto(item) : adminRequestDto(req.user, item) });
}));
requestRouter.delete('/:id', authorize('citizen'), asyncHandler(async (req, res) => {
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
  res.json({ success: true, data: citizenRequestDto(item) });
}));
requestRouter.post('/:id/rating', authorize('citizen'), validate(ratingSchema), asyncHandler(async (req, res) => {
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
  res.json({ success: true, data: citizenRequestDto(item) });
}));
