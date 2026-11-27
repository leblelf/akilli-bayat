import mongoose from 'mongoose';

const notificationCampaignSchema = new mongoose.Schema({
  eventKey: { type: String, maxlength: 180 },
  kind: { type: String, enum: ['announcement', 'requestUpdate', 'operationUpdate'], default: 'announcement' },
  operation: { type: mongoose.Schema.Types.ObjectId, ref: 'OperationRecord' },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  imageUrl: { type: String, trim: true, maxlength: 1000, default: '' },
  linkedPage: { type: String, trim: true, maxlength: 200, default: '' },
  target: {
    type: String,
    enum: ['all', 'neighborhood', 'users', 'staff', 'department', 'mukhtar', 'agricultureSubscribers', 'eventSubscribers'],
    default: 'all',
  },
  neighborhoods: [{ type: String, trim: true }],
  users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  isCritical: { type: Boolean, default: false },
  scheduledAt: { type: Date, default: Date.now, index: true },
  status: { type: String, enum: ['scheduled', 'queued', 'sent', 'cancelled', 'failed'], default: 'scheduled', index: true },
  provider: { type: String, default: 'local-outbox' },
  sentAt: Date,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

notificationCampaignSchema.index({ status: 1, scheduledAt: 1 });
notificationCampaignSchema.index({ target: 1, users: 1, scheduledAt: -1 });
notificationCampaignSchema.index({ eventKey: 1 }, { unique: true, sparse: true });
export const NotificationCampaign = mongoose.model('NotificationCampaign', notificationCampaignSchema);
