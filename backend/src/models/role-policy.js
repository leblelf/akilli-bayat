import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  role: { type: String, required: true, unique: true },
  permissions: { type: [String], required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, maxlength: 1000 },
}, { timestamps: true });
export const RolePolicy = mongoose.model('RolePolicy', schema);
