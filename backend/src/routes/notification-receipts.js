import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { NotificationReceipt } from '../models/notification-receipt.js';
import { citizenNotificationFilter, notificationInboxDto } from '../utils/object-access.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

export const notificationReceiptRouter = Router();
notificationReceiptRouter.use('/notifications', authenticate, authorize('citizen'));
notificationReceiptRouter.param('id', (_req, _res, next, id) => {
  next(/^[a-f0-9]{24}$/iu.test(id) ? undefined : new ApiError(400, 'Bildirim kimliği geçersiz.', 'INVALID_ID'));
});
async function eligible(user) {
  const filter = citizenNotificationFilter(user);
  // Due scheduled messages become visible in the local inbox, not "push sent".
  await NotificationCampaign.updateMany({ ...filter, status: 'scheduled' }, { $set: { status: 'queued' } });
  return filter;
}
notificationReceiptRouter.get('/notifications', asyncHandler(async (req, res) => {
  const items = await NotificationCampaign.find(await eligible(req.user))
    .sort({ isCritical: -1, scheduledAt: -1 }).limit(100).lean();
  const receipts = await NotificationReceipt.find({ user: req.user.id, notification: { $in: items.map(x => x._id) } }).lean();
  const read = new Map(receipts.map(x => [String(x.notification), x.readAt]));
  res.json({ success: true, data: items.map(item => ({ ...notificationInboxDto(item),
    isRead: read.has(String(item._id)), readAt: read.get(String(item._id)) || null })) });
}));
notificationReceiptRouter.post('/notifications/read-all', asyncHandler(async (req, res) => {
  const items = await NotificationCampaign.find(await eligible(req.user)).select('_id').limit(100).lean();
  const now = new Date();
  if (items.length) await NotificationReceipt.bulkWrite(items.map(item => ({ updateOne: {
    filter: { user: req.user.id, notification: item._id },
    update: { $setOnInsert: { user: req.user.id, notification: item._id, readAt: now } }, upsert: true,
  } })), { ordered: false });
  res.json({ success: true, data: { updated: items.length } });
}));
notificationReceiptRouter.post('/notifications/:id/read', asyncHandler(async (req, res) => {
  const exists = await NotificationCampaign.exists({ $and: [{ _id: req.params.id }, await eligible(req.user)] });
  if (!exists) throw new ApiError(404, 'Bildirim bulunamadı.', 'NOTIFICATION_NOT_FOUND');
  const receipt = await NotificationReceipt.findOneAndUpdate({ user: req.user.id, notification: req.params.id },
    { $setOnInsert: { user: req.user.id, notification: req.params.id, readAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true });
  res.json({ success: true, data: { isRead: true, readAt: receipt.readAt } });
}));
