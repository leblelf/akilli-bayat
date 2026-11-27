import mongoose from 'mongoose';

export const OPERATION_KINDS = ['application', 'incoming', 'outgoing', 'task', 'animal', 'veterinary', 'agriculture', 'tourism'];
export const OPERATION_STATUSES = ['draft', 'pending', 'inProgress', 'completed', 'rejected', 'archived'];
const reference = (ref, required = false) => ({ type: mongoose.Schema.Types.ObjectId, ref, required });
const history = new mongoose.Schema({ action: String, note: { type: String, maxlength: 1000 }, actor: reference('User'), at: { type: Date, default: Date.now } }, { _id: false });
const approval = new mongoose.Schema({ approver: reference('User', true), label: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }, note: String, at: Date }, { _id: false });
const schema = new mongoose.Schema({
  number: { type: String, unique: true, required: true },
  kind: { type: String, enum: OPERATION_KINDS, required: true, index: true },
  title: { type: String, required: true, maxlength: 180 },
  description: { type: String, required: true, maxlength: 5000 },
  department: reference('Department', true), assignedStaff: reference('User'), createdBy: reference('User', true),
  priority: { type: String, enum: ['normal', 'high', 'critical'], default: 'normal' },
  status: { type: String, enum: OPERATION_STATUSES, default: 'draft', index: true },
  neighborhood: { type: String, maxlength: 120, default: '' }, dueAt: Date,
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  approvals: { type: [approval], default: [] }, history: { type: [history], default: [] },
  approvalPurpose: { type: String, enum: ['assignment', 'completion'], default: 'completion' },
  revision: { type: Number, default: 0 }, completedAt: Date,
  demoKey: { type: String, unique: true, sparse: true },
}, { timestamps: true });
schema.index({ department: 1, kind: 1, status: 1, createdAt: -1 });
schema.index({ assignedStaff: 1, dueAt: 1 });
export const OperationRecord = mongoose.model('OperationRecord', schema);
const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } });
export const OperationCounter = mongoose.model('OperationCounter', counterSchema);
