import { Router } from 'express';
import mongoose from 'mongoose';
import Joi from 'joi';
import { authenticate, authorize } from '../middleware/auth.js';
import { hasPermission } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { ADMIN_ROLES } from '../models/user.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { NotificationReceipt } from '../models/notification-receipt.js';
import { OperationRecord } from '../models/operation-record.js';
import { operationScope, notificationInboxDto } from '../utils/object-access.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

export const staffInboxRouter = Router();
staffInboxRouter.use(authenticate, authorize(...ADMIN_ROLES));
const oid = value => new mongoose.Types.ObjectId(String(value?._id || value));
// "all" means all citizens, not all employees. Inbox ownership grants no management rights.
function visiblePipeline(user, ids) {
  const targets = [{ target: 'users', users: oid(user.id) }];
  if (user.role === 'mukhtar') {
    targets.push({ target: 'mukhtar', $or: [{ neighborhoods: { $size: 0 } }, ...(user.neighborhood ? [{ neighborhoods: user.neighborhood }] : [])] });
  } else {
    targets.push({ target: 'staff' });
    const departments = user.role === 'vicePresident' ? user.managedDepartments : user.department ? [user.department] : [];
    if (departments?.length) targets.push({ target: 'department', department: { $in: departments.map(oid) } });
  }
  const match = { deletedAt: null, status: { $in: ['queued', 'sent', 'scheduled'] }, scheduledAt: { $lte: new Date() }, $or: targets,
    ...(ids && { _id: { $in: ids.map(oid) } }) };
  // Legacy workflow messages lack an object link: hide rather than leak stale titles after a transfer.
  const noOperation = { $and: [{ operation: null }, { kind: { $ne: 'operationUpdate' } }, { eventKey: { $not: /^operation:/u } }] };
  const pipeline = [{ $match: match }];
  if (hasPermission(user, 'operations.read')) {
    pipeline.push({ $lookup: { from: OperationRecord.collection.name, let: { record: '$operation' },
      pipeline: [{ $match: { $and: [operationScope(user), { $expr: { $eq: ['$_id', '$$record'] } }] } }, { $project: { _id: 1 } }], as: 'accessibleOperation' } },
    { $match: { $or: [noOperation, { 'accessibleOperation.0': { $exists: true } }] } });
  } else pipeline.push({ $match: noOperation });
  return pipeline;
}
const receiptLookup = user => ({ $lookup: { from: NotificationReceipt.collection.name, let: { notificationId: '$_id' },
  pipeline: [{ $match: { user: oid(user.id), $expr: { $eq: ['$notification', '$$notificationId'] } } }, { $project: { readAt: 1 } }], as: 'receipt' } });
staffInboxRouter.get('/', validate(Joi.object({ page: Joi.number().integer().min(1).max(100000).default(1), limit: Joi.number().integer().min(1).max(100).default(20), unreadOnly: Joi.boolean().default(false) }), 'query'), asyncHandler(async (req, res) => {
  const { page, limit, unreadOnly } = req.query;
  const filter = unreadOnly ? [{ $match: { 'receipt.0': { $exists: false } } }] : [];
  const [result] = await NotificationCampaign.aggregate([...visiblePipeline(req.user), receiptLookup(req.user), { $facet: {
    items: [...filter, { $sort: { isCritical: -1, scheduledAt: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
      { $project: { title: 1, message: 1, imageUrl: 1, linkedPage: 1, isCritical: 1, scheduledAt: 1, createdAt: 1, readAt: { $ifNull: [{ $arrayElemAt: ['$receipt.readAt', 0] }, null] } } }],
    count: [...filter, { $count: 'total' }], unread: [{ $match: { 'receipt.0': { $exists: false } } }, { $count: 'total' }],
  } }]);
  const total = result.count[0]?.total || 0;
  res.json({ success: true, data: { items: result.items.map(item => ({ ...notificationInboxDto(item), isRead: !!item.readAt, readAt: item.readAt })),
    page, limit, total, pages: Math.ceil(total / limit), unreadCount: result.unread[0]?.total || 0 } });
}));
staffInboxRouter.post('/read', validate(Joi.object({ ids: Joi.array().items(Joi.string().hex().length(24)).unique().min(1).max(100).required() })), asyncHandler(async (req, res) => {
  const visible = await NotificationCampaign.aggregate([...visiblePipeline(req.user, req.body.ids), { $project: { _id: 1 } }]);
  if (visible.length !== req.body.ids.length) throw new ApiError(404, 'Bildirim bulunamadı veya erişiminiz değişti. Listeyi yenileyin.', 'NOTIFICATION_NOT_FOUND');
  const now = new Date();
  try {
    await NotificationReceipt.bulkWrite(visible.map(item => ({ updateOne: { filter: { user: req.user.id, notification: item._id },
      update: { $setOnInsert: { user: req.user.id, notification: item._id, readAt: now } }, upsert: true } })), { ordered: false });
  } catch (error) {
    if (!error.writeErrors?.length || error.writeErrors.some(item => item.code !== 11000)) throw error;
  }
  res.json({ success: true, data: { marked: visible.length } });
}));
