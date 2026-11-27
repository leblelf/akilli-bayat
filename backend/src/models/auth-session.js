import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientType: { type: String, enum: ['citizen', 'admin'], required: true },
  authVersion: { type: Number, required: true },
  roleAtIssue: { type: String, required: true },
  mfaVerified: { type: Boolean, default: false },
  reauthenticatedAt: Date,
  device: { type: String, maxlength: 200 },
  ipAddress: { type: String, maxlength: 64 },
  lastUsedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  revokedAt: { type: Date, default: null, index: true },
  revocationReason: String,
}, { timestamps: true });
schema.index({ user: 1, revokedAt: 1, expiresAt: -1 });
schema.index({ user: 1, device: 1 });
export const AuthSession = mongoose.model('AuthSession', schema);
