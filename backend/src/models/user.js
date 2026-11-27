import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

export const ADMIN_ROLES = [
  'superAdmin',
  'president',
  'vicePresident',
  'manager',
  'staff',
  'mukhtar',
  'receptionist',
  'registry',
  'readOnly',
  'auditor',
];
const roles = [...ADMIN_ROLES, 'citizen'];

const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true, maxlength: 60 },
  lastName: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  phone: { type: String, trim: true, unique: true, sparse: true },
  passwordHash: { type: String, required: true, select: false },
  authVersion: { type: Number, default: 0, min: 0 },
  mfaEnabled: { type: Boolean, default: false },
  mfaSecret: { type: String, select: false },
  mfaPendingSecret: { type: String, select: false },
  mfaPendingUntil: { type: Date, select: false },
  mfaLastStep: { type: Number, default: -1, select: false },
  mfaRecoveryHashes: { type: [String], default: [], select: false },
  role: { type: String, enum: roles, default: 'citizen', index: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  managedDepartments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Department' }],
  neighborhood: { type: String, trim: true },
  address: { type: String, trim: true, maxlength: 300 },
  avatarUrl: String,
  hasAvatar: { type: Boolean, default: false },
  notificationChannels: {
    email: { type: Boolean, default: false },
    sms: { type: Boolean, default: false },
    push: { type: Boolean, default: false },
  },
  language: { type: String, enum: ['tr', 'en', 'de', 'ru', 'ar', 'fr'], default: 'tr' },
  accessibility: { largeText: { type: Boolean, default: false }, highContrast: { type: Boolean, default: false }, reducedMotion: { type: Boolean, default: false } },
  consentRecords: { type: [{ version: String, acceptedAt: Date, terms: Boolean, noticeRead: Boolean, optionalMarketing: Boolean }], default: [] },
  emailDemoVerifiedAt: Date,
  phoneDemoVerifiedAt: Date,
  notificationPreferences: {
    requestUpdates: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    emergencies: { type: Boolean, default: true },
    agriculture: { type: Boolean, default: false },
    events: { type: Boolean, default: true },
  },
  favoriteContents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ContentItem' }],
  fcmTokens: { type: [{ token: { type: String, required: true }, platform: { type: String, enum: ['android', 'ios', 'web'] }, updatedAt: { type: Date, default: Date.now } }], select: false, default: [] },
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
  for (const key of ['authVersion', 'failedLoginAttempts', 'lockedUntil', 'fcmTokens', 'mfaSecret',
    'mfaPendingSecret', 'mfaPendingUntil', 'mfaLastStep', 'mfaRecoveryHashes']) delete value[key];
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
