import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AuditLog } from '../models/audit-log.js';
import { Department } from '../models/department.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { Neighborhood } from '../models/neighborhood.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { REQUEST_STATUSES } from '../constants/request.js';
import { requirePermission, isGlobalAdmin } from '../middleware/permissions.js';
import { requestScope, citizenScope, requireDepartment, departmentScope, USER_DIRECTORY_FIELDS, STAFF_SUMMARY_FIELDS,
  userDirectoryDto, adminRequestDto } from '../utils/object-access.js';
import { adminRequestQuerySchema, directoryQuerySchema, auditQuerySchema } from '../validation/request.js';
import { revokeAllSessions } from '../services/auth-service.js';
import { queueRequestStatusNotification } from '../services/in-app-notifications.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { strongPasswordSchema } from '../services/password-policy.js';

export const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.use(authorize(...ADMIN_ROLES));

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const sameId = (left, right) => String(left?._id || left || '') === String(right?._id || right || '');
const accountMutationLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50,
  keyGenerator: (req) => String(req.user.id), standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, message: 'Çok fazla hesap işlemi yapıldı. Daha sonra tekrar deneyin.', code: 'RATE_LIMITED' } });
const readList = async (model, filter, query, fields, populate) => {
  const { page, limit, search, isActive } = query;
  const scoped = { ...filter, ...(isActive !== undefined && { isActive }),
    ...(query.department && { $and: [{ department: query.department }, ...(filter.department ? [{ department: filter.department }] : [])] }),
    ...(query.neighborhood && { $and: [...(query.department ? [{ department: query.department }, ...(filter.department ? [{ department: filter.department }] : [])] : []),
      ...(filter.neighborhood ? [{ neighborhood: filter.neighborhood }] : []), { neighborhood: query.neighborhood }] }) };
  if (search) scoped.$and = [...(scoped.$and || []), { $or: ['firstName', 'lastName', 'name', 'email', 'neighborhood']
    .map((field) => ({ [field]: { $regex: escapeRegex(search), $options: 'i' } })) }];
  const order = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 }, name: { firstName: 1, lastName: 1, _id: 1 } }[query.sort || 'newest'];
  let cursor = model.find(scoped).select(fields).sort(order).skip((page - 1) * limit).limit(limit);
  if (populate) cursor = cursor.populate(populate.path, populate.fields);
  const [items, total] = await Promise.all([cursor, model.countDocuments(scoped)]);
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
};
async function validateAuthority(role, department, neighborhood, managedDepartments = []) {
  if (role === 'vicePresident' && (!managedDepartments.length || await Department.countDocuments({ _id: { $in: managedDepartments }, isActive: true, deletedAt: null }) !== managedDepartments.length))
    throw new ApiError(400, 'Başkan yardımcısı için sorumlu müdürlükler seçilmelidir.', 'MANAGED_DEPARTMENTS_REQUIRED');
  if (['manager', 'staff', 'registry', 'receptionist', 'readOnly', 'auditor'].includes(role)) {
    if (!department || !await Department.exists({ _id: department?._id || department, isActive: true, deletedAt: null }))
      throw new ApiError(400, 'Personel ve müdür için etkin bir müdürlük seçilmelidir.', 'DEPARTMENT_REQUIRED');
  } else if (department && !await Department.exists({ _id: department?._id || department, isActive: true, deletedAt: null }))
    throw new ApiError(400, 'Müdürlük bulunamadı veya etkin değil.', 'INVALID_DEPARTMENT');
  if (role === 'mukhtar' && (!neighborhood || !await Neighborhood.exists({ name: neighborhood, isActive: true, deletedAt: null })))
    throw new ApiError(400, 'Muhtar için kayıtlı ve etkin bir mahalle seçilmelidir.', 'NEIGHBORHOOD_REQUIRED');
}

adminRouter.get('/dashboard', requirePermission('dashboard.read'), asyncHandler(async (req, res) => {
  const scope = requestScope(req.user);
  const match = { deletedAt: null, ...scope };
  const staffScope = isGlobalAdmin(req.user) ? {} : ['manager', 'staff'].includes(req.user.role)
    ? { department: requireDepartment(req.user) }
    : { _id: { $in: await MunicipalityRequest.distinct('assignedStaff', match) } };
  const [byStatus, byCategory, total, activeStaff, byNeighborhood, trend, critical, average, recentRequests] = await Promise.all([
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
    User.countDocuments({ role: 'staff', isActive: true, deletedAt: null, ...staffScope }),
    MunicipalityRequest.aggregate([{ $match: match }, { $group: { _id: '$neighborhood', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
    MunicipalityRequest.aggregate([{ $match: { ...match, createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Europe/Istanbul' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    MunicipalityRequest.countDocuments({ ...match, urgency: 'critical', status: { $nin: ['completed', 'rejected', 'cancelled'] } }),
    MunicipalityRequest.aggregate([{ $match: { ...match, status: 'completed', completedAt: { $ne: null } } },
      { $group: { _id: null, hours: { $avg: { $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 3600000] } } } }]),
    MunicipalityRequest.find(match).select('trackingNumber title category neighborhood urgency status createdAt updatedAt department citizen assignedStaff')
      .populate('citizen', 'firstName lastName').populate('department', 'name').populate('assignedStaff', 'firstName lastName')
      .sort({ createdAt: -1 }).limit(10),
  ]);
  res.json({
    success: true,
    data: { total, activeStaff, byStatus, byCategory, byNeighborhood, trend, critical,
      averageResolutionHours: average.length ? Math.round(average[0].hours * 100) / 100 : null,
      recentRequests: recentRequests.map((item) => adminRequestDto(req.user, item)), recentActivities: [] },
  });
}));

adminRouter.post('/users', requirePermission('staff.create', 'roles.manage'), accountMutationLimit, validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60).required(),
  lastName: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/),
  password: strongPasswordSchema.required(),
  isActive: Joi.boolean().default(true),
  role: Joi.string().valid(...ADMIN_ROLES).required(),
  department: Joi.string().hex().length(24).allow(null),
  managedDepartments: Joi.array().items(Joi.string().hex().length(24)).unique().max(50).default([]),
  neighborhood: Joi.string().trim().min(2).max(120),
})), asyncHandler(async (req, res) => {
  await validateAuthority(req.body.role, req.body.department, req.body.neighborhood, req.body.managedDepartments);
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
  await user.populate('department', 'name code');
  res.status(201).json({ success: true, data: userDirectoryDto(user) });
}));

// Vatandaş hesapları personel hesaplarından ayrı tutulur. Ana listede yalnızca
// yönetim için gerekli bilgiler döner; iletişim bilgileri detay ekranına özeldir.
adminRouter.post('/citizens', requirePermission('citizens.update'), accountMutationLimit, validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60).required(),
  lastName: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().email().allow('', null),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/).allow('', null),
  password: strongPasswordSchema,
  neighborhood: Joi.string().trim().max(120).required(),
  isActive: Joi.boolean().default(true),
  address: Joi.string().trim().max(300).allow(''),
})), asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (!payload.email) delete payload.email;
  if (!payload.phone) delete payload.phone;
  const user = await User.create({
    ...payload,
    role: 'citizen',
    passwordHash: await User.hashPassword(payload.password || randomBytes(32).toString('base64url')),
    password: undefined,
  });
  await AuditLog.create({ actor: req.user.id, action: 'citizen.created', resourceType: 'User', resourceId: user.id, after: { neighborhood: user.neighborhood }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.status(201).json({ success: true, data: userDirectoryDto(user) });
}));

adminRouter.patch('/citizens/:id', requirePermission('citizens.update'), accountMutationLimit, validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60), lastName: Joi.string().trim().min(2).max(60),
  email: Joi.string().email().allow('', null), phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/).allow('', null),
  neighborhood: Joi.string().trim().max(120), address: Joi.string().trim().max(300).allow(''), isActive: Joi.boolean(),
}).min(1)), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'citizen', deletedAt: null, ...await citizenScope(req.user) });
  if (!user) throw new ApiError(404, 'Vatandaş bulunamadı.', 'CITIZEN_NOT_FOUND');
  const before = { neighborhood: user.neighborhood, isActive: user.isActive, email: user.email };
  Object.assign(user, req.body);
  // Boş iletişim alanlarını unique/sparse indekslerde çakışmaması için kaldır.
  for (const field of ['email', 'phone']) {
    if (Object.hasOwn(req.body, field) && !req.body[field]) user.set(field, undefined);
  }
  await user.save();
  if (before.isActive !== user.isActive || before.email !== user.email)
    await revokeAllSessions(user.id, 'citizen-account-updated');
  await AuditLog.create({ actor: req.user.id, action: 'citizen.updated', resourceType: 'User', resourceId: user.id, before, after: req.body, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: userDirectoryDto(user) });
}));

adminRouter.delete('/citizens/:id', requirePermission('roles.manage'), accountMutationLimit, asyncHandler(async (req, res) => {
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'citizen', deletedAt: null }, { $set: { deletedAt: new Date(), isActive: false } }, { new: true });
  if (!user) throw new ApiError(404, 'Vatandaş bulunamadı.', 'CITIZEN_NOT_FOUND');
  await revokeAllSessions(user.id, 'citizen-account-deleted');
  await AuditLog.create({ actor: req.user.id, action: 'citizen.deleted', resourceType: 'User', resourceId: user.id, before: { email: user.email, phone: user.phone }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: { id: user.id } });
}));

adminRouter.get('/users', requirePermission('roles.manage'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { items, meta } = await readList(User, { role: { $in: ADMIN_ROLES }, deletedAt: null }, req.query,
    USER_DIRECTORY_FIELDS, { path: 'department', fields: 'name code' });
  res.json({ success: true, data: items.map(userDirectoryDto), meta });
}));

adminRouter.get('/staff', requirePermission('staff.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const filter = {
    ...(req.user.role === 'staff' && { _id: req.user.id }),
    role: 'staff',
    isActive: true,
    deletedAt: null,
    ...(!isGlobalAdmin(req.user) && departmentScope(req.user)),
  };
  const { items, meta } = await readList(User, filter, req.query, STAFF_SUMMARY_FIELDS, { path: 'department', fields: 'name' });
  res.json({ success: true, data: items.map(userDirectoryDto), meta });
}));

adminRouter.patch('/users/:id', requirePermission('staff.update', 'roles.manage'), accountMutationLimit, validate(Joi.object({
  firstName: Joi.string().trim().min(2).max(60),
  lastName: Joi.string().trim().min(2).max(60),
  email: Joi.string().email(),
  phone: Joi.string().pattern(/^(?:\+90|0)?5\d{9}$/).allow('', null),
  role: Joi.string().valid(...ADMIN_ROLES),
  managedDepartments: Joi.array().items(Joi.string().hex().length(24)).unique().max(50),
  department: Joi.alternatives().try(
    Joi.string().hex().length(24),
    Joi.valid(null),
  ),
  isActive: Joi.boolean(),
  neighborhood: Joi.string().trim().min(2).max(120),
}).min(1)), asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id && ((req.body.role && req.body.role !== req.user.role) || req.body.isActive === false)) {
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
  const securityBefore = { email: user.email, neighborhood: user.neighborhood, managedDepartments: String(user.managedDepartments) };
  await validateAuthority(req.body.role ?? user.role, req.body.department === undefined ? user.department : req.body.department,
    req.body.neighborhood ?? user.neighborhood, req.body.managedDepartments ?? user.managedDepartments);
  Object.assign(user, req.body);
  if (Object.hasOwn(req.body, 'phone') && !req.body.phone) user.set('phone', undefined);
  await user.save();
  if (before.role !== user.role || before.isActive !== user.isActive || !sameId(before.department, user.department) ||
      securityBefore.email !== user.email || securityBefore.neighborhood !== user.neighborhood || securityBefore.managedDepartments !== String(user.managedDepartments))
    await revokeAllSessions(user.id, 'admin-authority-updated');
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
  await user.populate('department', 'name code');
  res.json({ success: true, data: userDirectoryDto(user) });
}));

adminRouter.get('/departments', requirePermission('departments.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const result = await readList(Department, { deletedAt: null }, req.query, 'name code manager isActive createdAt');
  res.json({ success: true, data: result.items, meta: result.meta });
}));

adminRouter.post('/departments', requirePermission('departments.manage'), validate(Joi.object({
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

adminRouter.patch('/departments/:id', requirePermission('departments.manage'), validate(Joi.object({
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

adminRouter.delete('/departments/:id', requirePermission('departments.manage'), asyncHandler(async (req, res) => {
  const department = await Department.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { $set: { deletedAt: new Date(), isActive: false } }, { new: true });
  if (!department) throw new ApiError(404, 'Müdürlük bulunamadı.', 'DEPARTMENT_NOT_FOUND');
  await AuditLog.create({ actor: req.user.id, action: 'department.deleted', resourceType: 'Department', resourceId: department.id, before: { name: department.name, code: department.code }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: { id: department.id } });
}));

adminRouter.get('/neighborhoods', requirePermission('neighborhoods.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const result = await readList(Neighborhood, { deletedAt: null }, req.query, 'name district city center streets isActive createdAt');
  res.json({ success: true, data: result.items, meta: result.meta });
}));

adminRouter.post('/neighborhoods', requirePermission('neighborhoods.manage'), validate(Joi.object({
  name: Joi.string().trim().min(2).max(120).required(), district: Joi.string().trim().max(120).default('Bayat'), city: Joi.string().trim().max(120).default('Çorum'),
  latitude: Joi.number().min(-90).max(90), longitude: Joi.number().min(-180).max(180),
})), asyncHandler(async (req, res) => {
  const { latitude, longitude, ...details } = req.body;
  const item = await Neighborhood.create({ ...details, center: latitude === undefined || longitude === undefined ? undefined : { latitude, longitude } });
  await AuditLog.create({ actor: req.user.id, action: 'neighborhood.created', resourceType: 'Neighborhood', resourceId: item.id, after: { name: item.name }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.status(201).json({ success: true, data: item });
}));

adminRouter.patch('/neighborhoods/:id', requirePermission('neighborhoods.manage'), validate(Joi.object({
  name: Joi.string().trim().min(2).max(120), district: Joi.string().trim().max(120), city: Joi.string().trim().max(120),
  latitude: Joi.number().min(-90).max(90), longitude: Joi.number().min(-180).max(180), isActive: Joi.boolean(),
}).min(1)), asyncHandler(async (req, res) => {
  const { latitude, longitude, ...details } = req.body;
  const update = { ...details };
  if (latitude !== undefined || longitude !== undefined) {
    const existing = await Neighborhood.findOne({ _id: req.params.id, deletedAt: null });
    if (!existing) throw new ApiError(404, 'Mahalle bulunamadı.', 'NEIGHBORHOOD_NOT_FOUND');
    update.center = { latitude: latitude ?? existing.center?.latitude, longitude: longitude ?? existing.center?.longitude };
  }
  const item = await Neighborhood.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { $set: update }, { new: true, runValidators: true });
  if (!item) throw new ApiError(404, 'Mahalle bulunamadı.', 'NEIGHBORHOOD_NOT_FOUND');
  await AuditLog.create({ actor: req.user.id, action: 'neighborhood.updated', resourceType: 'Neighborhood', resourceId: item.id, after: update, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: item });
}));

adminRouter.post('/neighborhoods/:id/streets', requirePermission('neighborhoods.manage'), validate(Joi.object({ name: Joi.string().trim().min(2).max(120).required() })), asyncHandler(async (req, res) => {
  const item = await Neighborhood.findOne({ _id: req.params.id, deletedAt: null });
  if (!item) throw new ApiError(404, 'Mahalle bulunamadı.', 'NEIGHBORHOOD_NOT_FOUND');
  if (item.streets.some((street) => street.name.localeCompare(req.body.name, 'tr', { sensitivity: 'accent' }) === 0)) throw new ApiError(409, 'Bu sokak zaten kayıtlı.', 'STREET_EXISTS');
  item.streets.push({ name: req.body.name }); await item.save();
  await AuditLog.create({ actor: req.user.id, action: 'street.created', resourceType: 'Neighborhood', resourceId: item.id, after: { street: req.body.name }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.status(201).json({ success: true, data: item });
}));

adminRouter.delete('/neighborhoods/:id/streets/:streetId', requirePermission('neighborhoods.manage'), asyncHandler(async (req, res) => {
  const item = await Neighborhood.findOne({ _id: req.params.id, deletedAt: null });
  if (!item) throw new ApiError(404, 'Mahalle bulunamadı.', 'NEIGHBORHOOD_NOT_FOUND');
  const street = item.streets.id(req.params.streetId);
  if (!street) throw new ApiError(404, 'Sokak bulunamadı.', 'STREET_NOT_FOUND');
  const streetName = street.name; street.deleteOne(); await item.save();
  await AuditLog.create({ actor: req.user.id, action: 'street.deleted', resourceType: 'Neighborhood', resourceId: item.id, before: { street: streetName }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: item });
}));

adminRouter.delete('/neighborhoods/:id', requirePermission('neighborhoods.manage'), asyncHandler(async (req, res) => {
  const item = await Neighborhood.findOneAndUpdate({ _id: req.params.id, deletedAt: null }, { $set: { deletedAt: new Date(), isActive: false } }, { new: true });
  if (!item) throw new ApiError(404, 'Mahalle bulunamadı.', 'NEIGHBORHOOD_NOT_FOUND');
  await AuditLog.create({ actor: req.user.id, action: 'neighborhood.deleted', resourceType: 'Neighborhood', resourceId: item.id, before: { name: item.name }, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  res.json({ success: true, data: { id: item.id } });
}));

adminRouter.get('/requests', requirePermission('requests.read'), validate(adminRequestQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit, status, category, neighborhood, department, assignedStaff, urgency, search, from, to } = req.query;
  const filter = {
    deletedAt: null,
    $and: [requestScope(req.user), {
      ...(status && { status }), ...(category && { category }), ...(neighborhood && { neighborhood }),
      ...(department && { department }), ...(assignedStaff && { assignedStaff }), ...(urgency && { urgency }),
      ...((from || to) && { createdAt: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }),
      ...(search && { $or: ['trackingNumber', 'title', 'address', 'neighborhood'].map((field) => ({ [field]: { $regex: escapeRegex(search), $options: 'i' } })) }),
    }],
  };
  const [items, total] = await Promise.all([
    MunicipalityRequest.find(filter).select('trackingNumber title category neighborhood urgency status citizen department assignedStaff createdAt updatedAt completedAt')
      .populate('citizen', 'firstName lastName')
      .populate('department', 'name')
      .populate('assignedStaff', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MunicipalityRequest.countDocuments(filter),
  ]);
  res.json({ success: true, data: items.map((item) => adminRequestDto(req.user, item)), meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminRouter.get('/requests/:id', requirePermission('requests.read'), asyncHandler(async (req, res) => {
  const filter = {
    _id: req.params.id,
    deletedAt: null,
    ...requestScope(req.user),
  };
  const item = await MunicipalityRequest.findOne(filter)
    .populate('citizen', 'firstName lastName phone neighborhood')
    .populate('department', 'name')
    .populate('assignedStaff', 'firstName lastName')
    .populate('history.changedBy', 'firstName lastName');
  if (!item) throw new ApiError(404, 'Talep bulunamadı.', 'REQUEST_NOT_FOUND');
  res.json({ success: true, data: adminRequestDto(req.user, item) });
}));

adminRouter.patch('/requests/:id', requirePermission('requests.updateStatus'), validate(Joi.object({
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
    ...requestScope(req.user),
  });
  if (!request) throw Object.assign(new Error('Talep bulunamadı.'), {
    status: 404, code: 'REQUEST_NOT_FOUND',
  });
  if (req.user.role === 'staff' && (req.body.department !== undefined || req.body.assignedStaff !== undefined || req.body.urgency !== undefined ||
      (req.body.status && !['inProgress', 'resolved', 'completed'].includes(req.body.status)))) {
    throw new ApiError(403, 'Personel yalnızca atanmış görevi başlatabilir, tamamlayabilir ve not ekleyebilir.', 'FIELD_FORBIDDEN');
  }
  if (req.user.role === 'staff' && req.body.status && req.body.status !== request.status &&
      !((request.status === 'assigned' && req.body.status === 'inProgress') ||
        (request.status === 'inProgress' && ['resolved','completed'].includes(req.body.status))))
    throw new ApiError(409, 'Görev önce başlatılmalı; kapatılmış görev yeniden açılamaz.', 'INVALID_STATUS_TRANSITION');
  if (req.user.role === 'staff' && req.body.status === 'completed' && request.completionRequiresApproval)
    req.body.status = 'resolved';
  if (request.completionRequiresApproval && req.body.status === 'completed' && !['superAdmin','president','vicePresident','manager'].includes(req.user.role))
    throw new ApiError(403,'Son tamamlama onayı yetkili müdür veya yönetici tarafından verilmelidir.','APPROVAL_REQUIRED');
  if (req.user.role === 'manager' && req.body.department !== undefined && !sameId(req.body.department, req.user.department)) {
    throw new ApiError(403, 'Yalnızca kendi müdürlüğünüze atama yapabilirsiniz.', 'FORBIDDEN');
  }
  const targetDepartment = req.body.department === undefined ? request.department : req.body.department;
  if (req.user.role === 'vicePresident' && !req.user.managedDepartments.some(value => sameId(value, targetDepartment)))
    throw new ApiError(403, 'Yalnızca sorumlu müdürlüklerinize atama yapabilirsiniz.', 'FORBIDDEN');
  if (targetDepartment && !await Department.exists({ _id: targetDepartment, isActive: true, deletedAt: null }))
    throw new ApiError(400, 'Etkin bir müdürlük seçilmelidir.', 'INVALID_DEPARTMENT');
  if (req.body.assignedStaff) {
    if (!targetDepartment) throw new ApiError(400, 'Personel atamadan önce müdürlük seçilmelidir.', 'DEPARTMENT_REQUIRED');
    const staff = await User.findOne({
      _id: req.body.assignedStaff,
      role: 'staff',
      isActive: true,
      deletedAt: null,
      department: targetDepartment,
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
  if (!sameId(before.department, request.department) && req.body.assignedStaff === undefined) request.assignedStaff = null;
  if (req.body.assignedStaff !== undefined) request.assignedStaff = req.body.assignedStaff;
  if (req.body.assignedStaff && !req.body.status) request.status = 'assigned';
  if (request.status === 'completed') request.completedAt = request.completedAt || new Date();
  if (req.body.note) request.staffNotes.push({ text: req.body.note, author: req.user.id });
  if (req.body.citizenMessage) request.citizenNotes.push({ text: req.body.citizenMessage });
  const changed = before.status !== request.status || req.body.note || req.body.citizenMessage || req.body.department !== undefined || req.body.assignedStaff !== undefined;
  if (changed) request.history.push({
    status: request.status,
    note: req.body.note || undefined,
    publicNote: req.body.citizenMessage || undefined,
    changedBy: req.user.id,
  });
  await request.save();
  if (before.status !== request.status) await queueRequestStatusNotification(request, req.user.id);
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

adminRouter.delete('/requests/:id', requirePermission('requests.delete'), asyncHandler(async (req, res) => {
  const request = await MunicipalityRequest.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null, ...requestScope(req.user) },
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

adminRouter.get('/audit-logs', requirePermission('auditLogs.read'), validate(auditQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit, actor, action, resourceType } = req.query;
  const filter = { ...(actor && { actor }), ...(action && { action }), ...(resourceType && { resourceType }) };
  const [logs, total] = await Promise.all([AuditLog.find(filter).populate('actor', 'firstName lastName role')
    .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), AuditLog.countDocuments(filter)]);
  res.json({ success: true, data: logs, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
