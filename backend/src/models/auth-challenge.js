import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  purpose: { type: String, enum: ['mfa-login', 'password-reset'], required: true },
  clientType: { type: String, enum: ['citizen', 'admin'] },
  authVersion: { type: Number, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  usedAt: { type: Date, default: null },
  attempts: { type: Number, default: 0 },
}, { timestamps: true });
export const AuthChallenge = mongoose.model('AuthChallenge', schema);
