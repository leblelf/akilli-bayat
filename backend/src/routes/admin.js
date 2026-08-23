import { Router } from 'express';
import Joi from 'joi';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AuditLog } from '../models/audit-log.js';
import { Department } from '../models/department.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { REQUEST_STATUSES } from '../constants/request.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

export const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.use(authorize(...ADMIN_ROLES));

adminRouter.get('/dashboard', authorize(
  'superAdmin', 'president', 'vicePresident', 'manager',
), asyncHandler(async (req, res) => {
  const scope = req.user.role === 'manager' ? { department: req.user.department } : {};
  const [byStatus, byCategory, total, activeStaff] = await Promise.all([
    MunicipalityRequest.aggregate([
      { $match: { deletedAt: null, ...scope } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MunicipalityRequest.aggregate([
      { $match: { deletedAt: null, ...scope } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    MunicipalityRequest.countDocuments({ deletedAt: null, ...scope }),
    User.countDocuments({ role: 'staff', isActive: true, deletedAt: null }),
  ]);
  res.json({
    success: true,
    data: { total, activeStaff, byStatus, byCategory },
  });
}));

adminRouter.post('/users', authorize('superAdmin'), validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60).required(),
  lastName: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/),
  password: Joi.string().min(12).max(72).required(),
  role: Joi.string().valid(...ADMIN_ROLES).required(),
  department: Joi.string().hex().length(24),
})), asyncHandler(async (req, res) => {
  const user = await User.create({
    ...req.body,
    passwordHash: await User.hashPassword(req.body.password),
    password: undefined,
    mustChangePassword: true,
  });
  await AuditLog.create({
    actor: req.user.id,
    action: 'admin.user.created',
    resourceType: 'User',
    resourceId: user.id,
    after: { role: user.role, department: user.department },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.status(201).json({ success: true, data: user });
}));

adminRouter.get('/users', authorize('superAdmin'), asyncHandler(async (_req, res) => {
  const users = await User.find({ role: { $in: ADMIN_ROLES }, deletedAt: null })
    .populate('department', 'name')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: users });
}));

adminRouter.get('/staff', asyncHandler(async (req, res) => {
  const filter = {
    role: 'staff',
    isActive: true,
    deletedAt: null,
    ...(req.user.role === 'manager' && { department: req.user.department }),
  };
  const users = await User.find(filter).populate('department', 'name').sort({ firstName: 1, lastName: 1 });
  res.json({ success: true, data: users });
}));

adminRouter.patch('/users/:id', authorize('superAdmin'), validate(Joi.object({
  role: Joi.string().valid(...ADMIN_ROLES),
  department: Joi.alternatives().try(
    Joi.string().hex().length(24),
    Joi.valid(null),
  ),
  isActive: Joi.boolean(),
}).min(1)), asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id && (req.body.role || req.body.isActive === false)) {
    throw Object.assign(new Error('Kendi süper admin yetkinizi kaldıramazsınız.'), {
      status: 409,
      code: 'SELF_ROLE_CHANGE_FORBIDDEN',
    });
  }
  const user = await User.findOne({
    _id: req.params.id,
    role: { $in: ADMIN_ROLES },
    deletedAt: null,
  });
  if (!user) throw Object.assign(new Error('Personel hesabı bulunamadı.'), {
    status: 404,
    code: 'ADMIN_USER_NOT_FOUND',
  });
  const before = { role: user.role, department: user.department, isActive: user.isActive };
  Object.assign(user, req.body);
  await user.save();
  await AuditLog.create({
    actor: req.user.id,
    action: 'admin.user.updated',
    resourceType: 'User',
    resourceId: user.id,
    before,
    after: { role: user.role, department: user.department, isActive: user.isActive },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.json({ success: true, data: user });
}));

adminRouter.get('/departments', asyncHandler(async (_req, res) => {
  const departments = await Department.find({ deletedAt: null }).sort({ name: 1 });
  res.json({ success: true, data: departments });
}));

adminRouter.post('/departments', authorize('superAdmin'), validate(Joi.object({
  name: Joi.string().trim().min(3).max(120).required(),
  code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_]{2,20}$/).required(),
  manager: Joi.string().hex().length(24),
})), asyncHandler(async (req, res) => {
  const department = await Department.create(req.body);
  await AuditLog.create({
    actor: req.user.id,
    action: 'department.created',
    resourceType: 'Department',
    resourceId: department.id,
    after: { name: department.name, code: department.code },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.status(201).json({ success: true, data: department });
}));

adminRouter.patch('/departments/:id', authorize('superAdmin'), validate(Joi.object({
  name: Joi.string().trim().min(3).max(120),
  code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_]{2,20}$/),
  manager: Joi.alternatives().try(Joi.string().hex().length(24), Joi.valid(null)),
  isActive: Joi.boolean(),
}).min(1)), asyncHandler(async (req, res) => {
  const department = await Department.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null },
    { $set: req.body },
    { new: true, runValidators: true },
  );
  if (!department) throw Object.assign(new Error('Müdürlük bulunamadı.'), {
    status: 404,
    code: 'DEPARTMENT_NOT_FOUND',
  });
  await AuditLog.create({
    actor: req.user.id,
    action: 'department.updated',
    resourceType: 'Department',
    resourceId: department.id,
    after: req.body,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.json({ success: true, data: department });
}));

adminRouter.get('/requests', asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 30)));
  const filter = {
    deletedAt: null,
    ...(req.query.status && { status: req.query.status }),
    ...(req.query.category && { category: req.query.category }),
    ...(req.query.neighborhood && { neighborhood: req.query.neighborhood }),
  };
  if (req.user.role === 'manager') filter.department = req.user.department;
  if (req.user.role === 'staff') filter.assignedStaff = req.user.id;
  if (req.user.role === 'mukhtar') filter.neighborhood = req.user.neighborhood;
  const [items, total] = await Promise.all([
    MunicipalityRequest.find(filter)
      .populate('citizen', 'firstName lastName phone')
      .populate('department', 'name')
      .populate('assignedStaff', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MunicipalityRequest.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total } });
}));

adminRouter.get('/requests/:id', asyncHandler(async (req, res) => {
  const filter = {
    _id: req.params.id,
    deletedAt: null,
    ...(req.user.role === 'manager' && { department: req.user.department }),
    ...(req.user.role === 'staff' && { assignedStaff: req.user.id }),
    ...(req.user.role === 'mukhtar' && { neighborhood: req.user.neighborhood }),
  };
  const item = await MunicipalityRequest.findOne(filter)
    .populate('citizen', 'firstName lastName phone neighborhood')
    .populate('department', 'name')
    .populate('assignedStaff', 'firstName lastName')
    .populate('history.changedBy', 'firstName lastName');
  if (!item) throw new ApiError(404, 'Talep bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: item });
}));

adminRouter.patch('/requests/:id', authorize(
  'superAdmin', 'president', 'vicePresident', 'manager', 'staff',
), validate(Joi.object({
  status: Joi.string().valid(...REQUEST_STATUSES),
  urgency: Joi.string().valid('low', 'medium', 'high', 'critical'),
  department: Joi.alternatives().try(Joi.string().hex().length(24), Joi.valid(null)),
  assignedStaff: Joi.alternatives().try(Joi.string().hex().length(24), Joi.valid(null)),
  note: Joi.string().trim().max(1000).allow(''),
  citizenMessage: Joi.string().trim().max(1000).allow(''),
}).min(1)), asyncHandler(async (req, res) => {
  const request = await MunicipalityRequest.findOne({
    _id: req.params.id,
    deletedAt: null,
    ...(req.user.role === 'manager' && { department: req.user.department }),
    ...(req.user.role === 'staff' && { assignedStaff: req.user.id }),
  });
  if (!request) throw Object.assign(new Error('Talep bulunamadı.'), {
    status: 404, code: 'REQUEST_NOT_FOUND',
  });
  if (req.user.role === 'staff' && (req.body.department !== undefined || req.body.assignedStaff !== undefined)) {
    throw new ApiError(403, 'Personel müdürlük veya görevli atayamaz.', 'FORBIDDEN');
  }
  if (req.user.role === 'manager' && req.body.department && String(req.body.department) !== String(req.user.department)) {
    throw new ApiError(403, 'Yalnızca kendi müdürlüğünüze atama yapabilirsiniz.', 'FORBIDDEN');
  }
  const targetDepartment = req.body.department === undefined ? request.department : req.body.department;
  if (req.body.assignedStaff) {
    const staff = await User.findOne({
      _id: req.body.assignedStaff,
      role: 'staff',
      isActive: true,
      deletedAt: null,
      ...(targetDepartment && { department: targetDepartment }),
    });
    if (!staff) throw new ApiError(400, 'Seçilen personel bu müdürlüğe bağlı veya aktif değil.', 'INVALID_STAFF_ASSIGNMENT');
  }
  const before = {
    status: request.status,
    urgency: request.urgency,
    department: request.department,
    assignedStaff: request.assignedStaff,
  };
  if (req.body.status) request.status = req.body.status;
  if (req.body.urgency) request.urgency = req.body.urgency;
  if (req.body.department !== undefined) request.department = req.body.department;
  if (req.body.assignedStaff !== undefined) request.assignedStaff = req.body.assignedStaff;
  if (req.body.assignedStaff && !req.body.status) request.status = 'assigned';
  if (request.status === 'completed') request.completedAt = request.completedAt || new Date();
  if (req.body.note) request.staffNotes.push({ text: req.body.note, author: req.user.id });
  if (req.body.citizenMessage) request.citizenNotes.push({ text: req.body.citizenMessage });
  const changed = before.status !== request.status || req.body.note || req.body.department !== undefined || req.body.assignedStaff !== undefined;
  if (changed) request.history.push({
    status: request.status,
    note: req.body.note || req.body.citizenMessage || 'Atama bilgileri yönetim uygulamasından güncellendi.',
    changedBy: req.user.id,
  });
  await request.save();
  await AuditLog.create({
    actor: req.user.id,
    action: 'request.updated',
    resourceType: 'MunicipalityRequest',
    resourceId: request.id,
    before,
    after: {
      status: request.status,
      urgency: request.urgency,
      department: request.department,
      assignedStaff: request.assignedStaff,
    },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.json({ success: true, data: request });
}));

adminRouter.delete('/requests/:id', authorize(
  'superAdmin', 'president', 'vicePresident',
), asyncHandler(async (req, res) => {
  const request = await MunicipalityRequest.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null },
    { $set: { deletedAt: new Date() } },
    { new: true },
  );
  if (!request) throw Object.assign(new Error('Talep bulunamadı.'), {
    status: 404, code: 'REQUEST_NOT_FOUND',
  });
  await AuditLog.create({
    actor: req.user.id,
    action: 'request.deleted',
    resourceType: 'MunicipalityRequest',
    resourceId: request.id,
    before: { trackingNumber: request.trackingNumber, status: request.status },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  res.json({ success: true, data: { id: request.id } });
}));

adminRouter.get('/audit-logs', authorize('superAdmin'), asyncHandler(async (_req, res) => {
  const logs = await AuditLog.find().populate('actor', 'firstName lastName role')
    .sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, data: logs });
}));
