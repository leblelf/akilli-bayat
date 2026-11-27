import mongoose from 'mongoose';

const owner = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true };
export const CitizenAvatar = mongoose.model('CitizenAvatar', new mongoose.Schema({
  citizen: { ...owner, unique: true },
  image: { type: Buffer, required: true, select: false },
}, { timestamps: true }));

export const Passkey = mongoose.model('Passkey', new mongoose.Schema({
  _id: String,
  citizen: owner,
  userHandle: { type: String, required: true },
  name: { type: String, required: true, maxlength: 60 },
  publicKey: { type: Buffer, required: true, select: false },
  counter: { type: Number, required: true },
  revision: { type: Number, default: 0 },
  transports: [String], deviceType: String, backedUp: Boolean, lastUsedAt: Date,
}, { timestamps: true }));

export const PasskeyChallenge = mongoose.model('PasskeyChallenge', new mongoose.Schema({
  _id: String, challenge: { type: String, required: true, select: false },
  purpose: { type: String, enum: ['registration', 'authentication'], required: true },
  citizen: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sessionId: String, authVersion: Number, userHandle: String,
  bindingHash: { type: String, required: true }, usedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true }));

export const WebPushSubscription = mongoose.model('WebPushSubscription', new mongoose.Schema({
  citizen: owner, endpointHash: { type: String, required: true, unique: true },
  subscription: { type: mongoose.Schema.Types.Mixed, required: true, select: false },
}, { timestamps: true }));
