import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

export const ADMIN_ROLES = [
  'superAdmin',
  'president',
  'vicePresident',
  'manager',
  'staff',
  'mukhtar',
];
const roles = [...ADMIN_ROLES, 'citizen'];

const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true, maxlength: 60 },
  lastName: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  phone: { type: String, trim: true, unique: true, sparse: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: roles, default: 'citizen', index: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  neighborhood: { type: String, trim: true },
  address: { type: String, trim: true, maxlength: 300 },
  avatarUrl: String,
  notificationPreferences: {
    requestUpdates: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    emergencies: { type: Boolean, default: true },
    agriculture: { type: Boolean, default: false },
    events: { type: Boolean, default: true },
  },
  favoriteContents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ContentItem' }],
  fcmTokens: [{ token: { type: String, required: true }, platform: { type: String, enum: ['android', 'ios', 'web'] }, updatedAt: { type: Date, default: Date.now } }],
  emailVerifiedAt: Date,
  phoneVerifiedAt: Date,
  isActive: { type: Boolean, default: true, index: true },
  failedLoginAttempts: { type: Number, default: 0, select: false },
  lockedUntil: { type: Date, select: false },
  mustChangePassword: { type: Boolean, default: false },
  lastLoginAt: Date,
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true, toJSON: { transform(_doc, value) {
  delete value.passwordHash;
  delete value.__v;
  return value;
} } });

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};
userSchema.statics.hashPassword = (password) => bcrypt.hash(password, 12);
userSchema.index({ email: 1, deletedAt: 1 });
userSchema.index({ phone: 1, deletedAt: 1 });

export const User = mongoose.model('User', userSchema);
