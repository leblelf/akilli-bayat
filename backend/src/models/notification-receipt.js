import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  notification: { type: mongoose.Schema.Types.ObjectId, ref: 'NotificationCampaign', required: true },
  readAt: { type: Date, required: true },
}, { timestamps: true });
schema.index({ user: 1, notification: 1 }, { unique: true });
export const NotificationReceipt = mongoose.model('NotificationReceipt', schema);
