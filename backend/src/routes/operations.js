import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.js';
import { requirePermission, hasPermission, isGlobalAdmin } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { Department } from '../models/department.js';
import { OperationRecord, OperationCounter } from '../models/operation-record.js';
import { AuditLog } from '../models/audit-log.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { departmentScope, requestScope, operationScope } from '../utils/object-access.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { operationInput, operationUpdate, operationQuery, operationAction, operationDetailSchemas } from '../validation/operations.js';
import { csvCell } from './system.js';

export const operationsRouter = Router();
operationsRouter.use(authenticate, authorize(...ADMIN_ROLES));
operationsRouter.param('id', (_req, _res, next, id) => /^[a-f0-9]{24}$/iu.test(id) ? next() : next(new ApiError(400, 'Geçersiz kayıt kimliği.', 'INVALID_ID')));
const same = (a, b) => String(a?._id || a || '') === String(b?._id || b || '');
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const requiredPermission = (user, permission) => { if (!hasPermission(user, permission)) throw new ApiError(403, 'Bu işlem için yetkiniz yok.', 'FORBIDDEN'); };
const lookup = async req => {
  const item = await OperationRecord.findOne({ _id: req.params.id, ...operationScope(req.user) });
  if (!item) throw new ApiError(404, 'Kayıt bulunamadı.', 'RECORD_NOT_FOUND');
  return item;
};
async function validateDepartment(user, department, assignedStaff) {
  if (!await Department.exists({ _id: department, isActive: true, deletedAt: null })) throw new ApiError(400, 'Etkin müdürlük gerekli.', 'INVALID_DEPARTMENT');
  if (!isGlobalAdmin(user) && !(user.role === 'vicePresident' ? user.managedDepartments.some(value => same(value, department)) : same(user.department, department)))
    throw new ApiError(403, 'Müdürlük görev alanınız dışında.', 'FORBIDDEN');
  if (assignedStaff && !await User.exists({ _id: assignedStaff, role: { $in: ['staff', 'registry', 'manager'] }, department, isActive: true, deletedAt: null }))
    throw new ApiError(400, 'Bu müdürlüğe bağlı etkin personel seçin.', 'INVALID_STAFF');
}
async function validateDetails(item, user) {
  const { error, value } = operationDetailSchemas[item.kind].validate(item.details, { allowUnknown: false });
  if (error) throw new ApiError(400, 'Modüle özgü alanları kontrol edin.', 'INVALID_DETAILS');
  item.details = value;
  if (item.kind === 'application' && !await User.exists({ _id: value.applicant, role: 'citizen', isActive: true, deletedAt: null }))
    throw new ApiError(400, 'Etkin vatandaş hesabı seçin.', 'INVALID_APPLICANT');
  if (item.kind === 'veterinary' && !await OperationRecord.exists({ _id: value.animalId, kind: 'animal', department: item.department, status: { $ne: 'archived' } }))
    throw new ApiError(400, 'Bu müdürlükte kayıtlı hayvan seçin.', 'INVALID_ANIMAL');
  if (item.kind === 'task' && value.requestId && !await MunicipalityRequest.exists({ _id: value.requestId, deletedAt: null, ...requestScope(user) }))
    throw new ApiError(404, 'İlişkili talep erişilebilir değil.', 'REQUEST_NOT_FOUND');
}
const populate = query => query.populate('department', 'name code').populate('assignedStaff createdBy approvals.approver history.actor', 'firstName lastName role');
function queryFilter(user, query) {
  const filter = {};
  for (const key of ['kind', 'status', 'department', 'assignedStaff']) if (query[key]) filter[key] = query[key];
  for (const key of ['department', 'assignedStaff']) if (filter[key]) filter[key] = new mongoose.Types.ObjectId(filter[key]);
  if (query.search) filter.$or = ['number', 'title', 'description', 'neighborhood'].map(key => ({ [key]: { $regex: escape(query.search), $options: 'i' } }));
  if (query.from || query.to) filter.createdAt = { ...(query.from && { $gte: query.from }), ...(query.to && { $lte: query.to }) };
  return { $and: [operationScope(user), filter] };
}
operationsRouter.get('/options', requirePermission('operations.read'), asyncHandler(async (req, res) => {
  const scope = departmentScope(req.user);
  const departments = await Department.find({ isActive: true, deletedAt: null, ...(scope.department && { _id: scope.department }) }).select('name code').sort({ name: 1 });
  const ids = departments.map(item => item._id);
  const staff = await User.find({ isActive: true, deletedAt: null, department: { $in: ids }, role: { $in: ['staff', 'registry', 'manager'] }, ...(req.user.role === 'staff' && { _id: req.user.id }) }).select('firstName lastName role department').sort({ firstName: 1 });
  const approvers = await User.find({ isActive: true, deletedAt: null, _id: { $ne: req.user.id }, $or: [{ role: 'president' }, { role: 'manager', department: { $in: ids } }, { role: 'vicePresident', managedDepartments: { $in: ids } }] }).select('firstName lastName role department managedDepartments').sort({ role: 1, firstName: 1 });
  // Names only, for authorized application intake. No phone, address, email or identity data.
  const citizens = hasPermission(req.user, 'operations.create') ? await User.find({ role: 'citizen', isActive: true, deletedAt: null }).select('firstName lastName').sort({ firstName: 1 }).limit(200) : [];
  const animals = await OperationRecord.find({ kind: 'animal', department: { $in: ids }, status: { $ne: 'archived' } }).select('number title department').sort({ number: 1 }).limit(500);
  res.json({ success: true, data: { departments, staff, approvers, citizens, animals } });
}));
operationsRouter.get('/records', requirePermission('operations.read'), validate(operationQuery, 'query'), asyncHandler(async (req, res) => {
  const filter = queryFilter(req.user, req.query), { page, limit, sort } = req.query;
  const order = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 }, title: { title: 1, _id: 1 }, dueAt: { dueAt: 1, _id: 1 } }[sort];
  const [items, total, groups] = await Promise.all([populate(OperationRecord.find(filter).sort(order).skip((page - 1) * limit).limit(limit)),
    OperationRecord.countDocuments(filter), OperationRecord.aggregate([{ $match: queryFilter(req.user, { ...req.query, status: undefined }) }, { $group: { _id: '$status', count: { $sum: 1 } } }])]);
  res.json({ success: true, data: { items, total, page, limit, pages: Math.ceil(total / limit), groups } });
}));
operationsRouter.get('/records/:id', requirePermission('operations.read'), asyncHandler(async (req, res) => res.json({ success: true, data: await populate(OperationRecord.findOne({ _id: (await lookup(req)).id })) })));
operationsRouter.get('/summary', requirePermission('operations.read'), validate(operationQuery, 'query'), asyncHandler(async (req, res) => {
  const match = queryFilter(req.user, req.query);
  const [statuses, kinds, departments, months, staff, overdue] = await Promise.all([
    OperationRecord.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    OperationRecord.aggregate([{ $match: match }, { $group: { _id: '$kind', count: { $sum: 1 } } }]),
    OperationRecord.aggregate([{ $match: match }, { $group: { _id: '$department', count: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } } }, { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'department' } }]),
    OperationRecord.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Europe/Istanbul' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    OperationRecord.aggregate([{ $match: match }, { $group: { _id: '$assignedStaff', count: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } } }]),
    OperationRecord.countDocuments({ $and: [match, { dueAt: { $lt: new Date() }, status: { $in: ['draft', 'pending', 'inProgress'] } }] }),
  ]);
  res.json({ success: true, data: { statuses, kinds, departments, months, staff, overdue } });
}));
operationsRouter.get('/export.csv', requirePermission('reports.export'), validate(operationQuery, 'query'), asyncHandler(async (req, res) => {
  const rows = await populate(OperationRecord.find(queryFilter(req.user, req.query)).sort({ createdAt: -1 }).limit(10000));
  const csv = csvCell;
  const lines = [['Kayıt No', 'Tür', 'Başlık', 'Müdürlük', 'Durum', 'Oluşturulma'], ...rows.map(row => [row.number, row.kind, row.title, row.department?.name, row.status, row.createdAt.toISOString()])];
  await AuditLog.create({ actor: req.user.id, action: 'operations.export', resourceType: 'OperationRecord', after: { count: rows.length } });
  res.set('Content-Disposition', 'attachment; filename="belediye-islemleri.csv"').type('text/csv').send('\uFEFF' + lines.map(line => line.map(csv).join(';')).join('\r\n'));
}));
operationsRouter.post('/records', requirePermission('operations.create'), validate(operationInput), asyncHandler(async (req, res) => {
  if (req.user.role === 'receptionist' && req.body.kind !== 'application') throw new ApiError(403, 'Danışma yalnız başvuru kaydedebilir.', 'FORBIDDEN');
  if (req.user.role === 'staff') {
    if (req.body.assignedStaff && !same(req.body.assignedStaff, req.user))
      throw new ApiError(403, 'Başka personele görev atama yetkiniz yok.', 'FORBIDDEN');
    // A new staff record is always owned by its creator, never invisible/unassigned.
    req.body.assignedStaff = req.user.id;
  }
  await validateDepartment(req.user, req.body.department, req.body.assignedStaff); await validateDetails(req.body, req.user);
  const prefix = `${req.body.kind.toUpperCase()}-${new Date().getFullYear()}`;
  const count = await OperationCounter.findByIdAndUpdate(prefix, { $inc: { value: 1 } }, { upsert: true, new: true });
  const item = await OperationRecord.create({ ...req.body, number: `${prefix}-${String(count.value).padStart(6, '0')}`, createdBy: req.user.id,
    history: [{ actor: req.user.id, action: 'created', note: 'Kayıt oluşturuldu.' }] });
  await AuditLog.create({ actor: req.user.id, action: 'operation.created', resourceType: 'OperationRecord', resourceId: item.id });
  res.status(201).json({ success: true, data: await populate(OperationRecord.findById(item.id)) });
}));
operationsRouter.patch('/records/:id', requirePermission('operations.update'), validate(operationUpdate), asyncHandler(async (req, res) => {
  const item = await lookup(req);
  if (!['draft', 'rejected'].includes(item.status)) throw new ApiError(409, 'Yalnız taslak veya reddedilmiş kayıt düzenlenebilir.', 'INVALID_STATE');
  if (req.user.role === 'staff' && ['department', 'assignedStaff', 'kind', 'priority'].some(key => Object.hasOwn(req.body, key))) throw new ApiError(403, 'Atama alanları personel tarafından değiştirilemez.', 'FORBIDDEN');
  if (req.body.kind && req.body.kind !== item.kind) throw new ApiError(400, 'Kayıt türü değiştirilemez.', 'IMMUTABLE_KIND');
  const { revision, ...changes } = req.body;
  const merged = { ...item.toObject(), ...changes }; await validateDepartment(req.user, merged.department, merged.assignedStaff); await validateDetails(merged, req.user);
  const updated = await OperationRecord.findOneAndUpdate({ _id: item.id, revision }, { $set: { ...changes, details: merged.details }, $inc: { revision: 1 }, $push: { history: { actor: req.user.id, action: 'updated', at: new Date() } } }, { new: true, runValidators: true });
  if (!updated) throw new ApiError(409, 'Kayıt değişti. Listeyi yenileyin.', 'REVISION_CONFLICT');
  await AuditLog.create({ actor: req.user.id, action: 'operation.updated', resourceType: 'OperationRecord', resourceId: item.id });
  res.json({ success: true, data: await populate(OperationRecord.findById(item.id)) });
}));
operationsRouter.post('/records/:id/actions', validate(operationAction), asyncHandler(async (req, res) => {
  requiredPermission(req.user, 'operations.read');
  const item = await lookup(req), { action, revision, note } = req.body;
  if (item.revision !== revision) throw new ApiError(409, 'Kayıt değişti. Listeyi yenileyin.', 'REVISION_CONFLICT');
  const permission = ['approve', 'reject'].includes(action) ? 'operations.approve' : action === 'assign' ? 'operations.assign' : action === 'submit' ? 'operations.submit' : action === 'archive' ? 'operations.archive' : 'operations.update';
  requiredPermission(req.user, permission);
  if (item.status === 'archived') throw new ApiError(409, 'Arşivlenmiş kayıt değiştirilemez.', 'INVALID_STATE');
  const update = {}, approvals = item.approvals.map(step => step.toObject());
  if (['approve', 'reject', 'archive'].includes(action) && !(req.authSession.reauthenticatedAt && Date.now() - req.authSession.reauthenticatedAt.getTime() < 300000))
    throw new ApiError(403, 'Bu kritik işlem için parolanızı yeniden doğrulayın.', 'REAUTH_REQUIRED');
  if (action === 'submit') {
    if (!['draft', 'rejected', 'inProgress'].includes(item.status) || !req.body.approvers?.length) throw new ApiError(409, 'Onaycı seçin; kayıt taslak veya işlemde olmalı.', 'INVALID_STATE');
    const users = await User.find({ _id: { $in: req.body.approvers }, role: { $in: ['manager', 'vicePresident', 'president'] }, isActive: true, deletedAt: null });
    if (users.length !== req.body.approvers.length || users.some(user => same(user, req.user) || (user.role === 'manager' && !same(user.department, item.department)) || (user.role === 'vicePresident' && !user.managedDepartments.some(department => same(department, item.department)))))
      throw new ApiError(400, 'Onaycılar etkin, yetkili ve başlatandan farklı olmalıdır.', 'INVALID_APPROVER');
    update.approvalPurpose = req.body.approvalPurpose || 'completion';
    if (update.approvalPurpose === 'assignment' && item.status === 'inProgress')
      throw new ApiError(409, 'Başlatılan iş için tamamlama onayı seçin.', 'INVALID_STATE');
    update.approvals = req.body.approvers.map((id, index) => ({ approver: id, label: `${index + 1}. ${update.approvalPurpose === 'assignment' ? 'görevlendirme' : 'tamamlama'} onayı`, status: 'pending' })); update.status = 'pending';
  } else if (['approve', 'reject'].includes(action)) {
    const step = approvals.find(value => value.status === 'pending');
    if (item.status !== 'pending' || !step || !same(step.approver, req.user) || same(item.createdBy, req.user)) throw new ApiError(403, 'Sıradaki onaycı siz değilsiniz veya kendi kaydınız.', 'APPROVAL_ORDER');
    if (action === 'reject' && note.trim().length < 5) throw new ApiError(400, 'En az 5 karakter ret gerekçesi yazın.', 'REJECTION_REASON');
    step.status = action === 'approve' ? 'approved' : 'rejected'; step.at = new Date(); step.note = note;
    update.approvals = approvals; update.status = action === 'reject' ? 'rejected' : approvals.every(value => value.status === 'approved') ? (item.approvalPurpose === 'assignment' ? 'draft' : 'completed') : 'pending';
  } else if (action === 'start') {
    if (item.status !== 'draft' || !same(item.assignedStaff, req.user)) throw new ApiError(409, 'Yalnız size atanmış taslak iş başlatılabilir.', 'INVALID_STATE'); update.status = 'inProgress';
  } else if (action === 'complete') {
    if (item.status !== 'inProgress' || ['incoming', 'outgoing'].includes(item.kind) || req.user.role === 'staff') throw new ApiError(409, 'İşlemdeki kayıt yetkili tarafından kapatılmalı; personel onaya göndermeli.', 'INVALID_STATE'); update.status = 'completed';
  } else if (action === 'assign') {
    if (item.status === 'pending' || item.status === 'completed') throw new ApiError(409, 'Onaydaki/tamamlanan kayıt yönlendirilemez.', 'INVALID_STATE');
    const department = req.body.department || item.department;
    // Only global operators or a vice-president owning BOTH units can move between units.
    await validateDepartment(req.user, department, req.body.assignedStaff);
    update.department = department; update.assignedStaff = req.body.assignedStaff || null;
  } else if (action === 'archive') update.status = 'archived';
  else if (action === 'note' && note.trim().length < 2) throw new ApiError(400, 'Not yazın.', 'NOTE_REQUIRED');
  if (update.status === 'completed') update.completedAt = new Date();
  const saved = await OperationRecord.findOneAndUpdate({ _id: item.id, revision }, { $set: update, $inc: { revision: 1 }, $push: { history: { actor: req.user.id, action, note, at: new Date() } } }, { new: true, runValidators: true });
  if (!saved) throw new ApiError(409, 'Kayıt başka kullanıcı tarafından değiştirildi.', 'REVISION_CONFLICT');
  await AuditLog.create({ actor: req.user.id, action: `operation.${action}`, resourceType: 'OperationRecord', resourceId: item.id, before: { status: item.status, revision }, after: { status: saved.status, revision: saved.revision } });
  const recipients = [...new Set([saved.approvals.find(step => step.status === 'pending')?.approver, saved.assignedStaff, saved.createdBy].filter(Boolean).map(String))].filter(id => id !== req.user.id);
  if (recipients.length) await NotificationCampaign.updateOne({ eventKey: `operation:${item.id}:${saved.revision}` }, { $setOnInsert: {
    kind: 'operationUpdate', operation: item.id, linkedPage: `operations/${item.id}`, title: 'İşlem güncellendi', message: `${item.number} — ${item.title}`.slice(0, 1000),
    target: 'users', users: recipients, status: 'queued', provider: 'local-outbox', createdBy: req.user.id, scheduledAt: new Date() } }, { upsert: true });
  res.json({ success: true, data: await populate(OperationRecord.findById(saved.id)) });
}));
