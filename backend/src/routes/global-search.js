import { Router } from 'express';
import Joi from 'joi';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.js';
import { hasPermission } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { Department } from '../models/department.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { OperationRecord, OPERATION_KINDS } from '../models/operation-record.js';
import { requestScope, operationScope } from '../utils/object-access.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

// Literal, Turkish-friendly matching: user input is never interpreted as a regex.
export function searchPattern(value) {
  const variants = { i: '[iİıI]', 'ı': '[iİıI]', s: '[sşSŞ]', 'ş': '[sşSŞ]', g: '[gğGĞ]', 'ğ': '[gğGĞ]',
    u: '[uüUÜ]', 'ü': '[uüUÜ]', o: '[oöOÖ]', 'ö': '[oöOÖ]', c: '[cçCÇ]', 'ç': '[cçCÇ]' };
  return [...value.normalize('NFC').toLocaleLowerCase('tr-TR')]
    .map(char => variants[char] || char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
}
const querySchema = Joi.object({
  search: Joi.string().trim().max(120).allow('').default(''),
  kind: Joi.string().valid('all', 'request', ...OPERATION_KINDS).default('all'),
  state: Joi.string().valid('all', 'waiting', 'active', 'completed', 'rejected', 'archived').default('all'),
  priority: Joi.string().valid('all', 'normal', 'high', 'critical').default('all'),
  assignment: Joi.string().valid('all', 'mine', 'unassigned', 'assigned').default('all'),
  department: Joi.string().hex().length(24),
  neighborhood: Joi.string().trim().max(120).allow(''),
  from: Joi.date().iso(), until: Joi.date().iso().when('from', { is: Joi.exist(), then: Joi.date().greater(Joi.ref('from')) }),
  sort: Joi.string().valid('newest', 'oldest', 'title').default('newest'),
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});
const statuses = {
  request: { waiting: ['received', 'underReview', 'forwarded', 'assigned'], active: ['inProgress'], completed: ['completed'], rejected: ['rejected', 'cancelled'], archived: [] },
  operation: { waiting: ['draft', 'pending'], active: ['inProgress'], completed: ['completed'], rejected: ['rejected'], archived: ['archived'] },
};
const objectId = value => new mongoose.Types.ObjectId(String(value?._id || value));
// Aggregation doesn't perform Mongoose query casting. Cast only known ID keys.
function castScope(scope) {
  return Object.fromEntries(Object.entries(scope).map(([key, value]) => [key,
    ['department', 'assignedStaff', 'createdBy', 'citizen'].includes(key)
      ? (value?.$in ? { $in: value.$in.map(objectId) } : objectId(value)) : value]));
}
function pipeline(user, query, isRequest) {
  const filter = {};
  if (isRequest) filter.deletedAt = null;
  else if (query.kind !== 'all') filter.kind = query.kind;
  if (query.state !== 'all') filter.status = { $in: statuses[isRequest ? 'request' : 'operation'][query.state] };
  if (query.priority !== 'all') filter[isRequest ? 'urgency' : 'priority'] =
    isRequest && query.priority === 'normal' ? { $in: ['low', 'medium'] } : query.priority;
  if (query.department) filter.department = objectId(query.department);
  if (query.neighborhood) filter.neighborhood = { $regex: searchPattern(query.neighborhood), $options: 'i' };
  if (query.from || query.until) filter.createdAt = { ...(query.from && { $gte: query.from }), ...(query.until && { $lt: query.until }) };
  if (query.assignment === 'mine') filter.assignedStaff = objectId(user._id || user.id);
  if (query.assignment === 'unassigned') filter.assignedStaff = null;
  if (query.assignment === 'assigned') filter.assignedStaff = { $ne: null };
  // Never overwrite the user's department, own-assignment or receptionist scope.
  const stages = [{ $match: { $and: [castScope(isRequest ? requestScope(user) : operationScope(user)), filter] } }];
  if (isRequest) stages.push({ $lookup: { from: User.collection.name, localField: 'citizen', foreignField: '_id',
    pipeline: [{ $match: { deletedAt: null } }, { $project: { firstName: 1, lastName: 1 } }], as: '_citizen' } },
  { $set: { citizenName: { $concat: [{ $ifNull: [{ $first: '$_citizen.firstName' }, ''] }, ' ', { $ifNull: [{ $first: '$_citizen.lastName' }, ''] }] } } });
  if (query.search) {
    const fields = isRequest ? ['trackingNumber', 'title', 'description', 'neighborhood', 'address', 'citizenName']
      : ['number', 'title', 'description', 'neighborhood', 'details.correspondent', 'details.externalNumber', 'details.tag', 'details.crop'];
    // All words must occur, but may occur in different fields and in any order.
    stages.push({ $match: { $and: query.search.split(/\s+/u).filter(Boolean).map(word => ({
      $or: fields.map(field => ({ [field]: { $regex: searchPattern(word), $options: 'i' } })),
    })) } });
  }
  stages.push({ $project: { _id: 1, kind: isRequest ? { $literal: 'request' } : '$kind',
    number: isRequest ? '$trackingNumber' : '$number', title: 1, neighborhood: 1, status: 1,
    priority: isRequest ? '$urgency' : '$priority', createdAt: 1, department: 1,
    citizenName: isRequest ? '$citizenName' : { $literal: '' } } });
  return stages;
}

export const globalSearchRouter = Router();
globalSearchRouter.use(authenticate, authorize(...ADMIN_ROLES));
globalSearchRouter.get('/search', validate(querySchema, 'query'), asyncHandler(async (req, res) => {
  const canRequests = hasPermission(req.user, 'requests.read');
  const canOperations = hasPermission(req.user, 'operations.read');
  if (!canRequests && !canOperations) throw new ApiError(403, 'Kayıt arama yetkiniz bulunmuyor.', 'FORBIDDEN');
  const query = req.query;
  const sources = [];
  if (canRequests && ['all', 'request'].includes(query.kind)) sources.push({ model: MunicipalityRequest, stages: pipeline(req.user, query, true) });
  if (canOperations && query.kind !== 'request') sources.push({ model: OperationRecord, stages: pipeline(req.user, query, false) });
  if (!sources.length) return res.json({ success: true, data: { items: [], total: 0, page: 1, pages: 1 } });
  const [first, ...rest] = sources;
  const aggregate = [...first.stages, ...rest.map(source => ({ $unionWith: { coll: source.model.collection.name, pipeline: source.stages } }))];
  const sort = query.sort === 'title' ? { title: 1, _id: 1 } : { createdAt: query.sort === 'oldest' ? 1 : -1, _id: 1 };
  aggregate.push({ $facet: { count: [{ $count: 'total' }], items: [
    { $sort: sort }, { $skip: (query.page - 1) * query.limit }, { $limit: query.limit },
    { $lookup: { from: Department.collection.name, localField: 'department', foreignField: '_id', pipeline: [{ $project: { name: 1 } }], as: '_department' } },
    { $set: { departmentName: { $ifNull: [{ $first: '$_department.name' }, 'Atanmadı'] } } },
    { $unset: ['_department', 'department'] },
  ] } });
  const [result] = await first.model.aggregate(aggregate).option({ maxTimeMS: 10000, allowDiskUse: true });
  const total = result.count[0]?.total || 0;
  res.json({ success: true, data: { items: result.items, total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)) } });
}));
