import mongoose from 'mongoose';
import { REQUEST_CATEGORIES, REQUEST_STATUSES } from '../constants/request.js';

const historySchema = new mongoose.Schema({
  status: { type: String, enum: REQUEST_STATUSES, required: true },
  note: { type: String, maxlength: 1000 },
  publicNote: { type: String, maxlength: 1000 },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  changedAt: { type: Date, default: Date.now },
}, { _id: true });

const requestSchema = new mongoose.Schema({
  clientRequestId: { type: String, required: true },
  trackingNumber: { type: String, required: true, unique: true, index: true },
  citizen: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  category: { type: String, enum: REQUEST_CATEGORIES, required: true, index: true },
  subcategory: { type: String, trim: true, maxlength: 80 },
  title: { type: String, required: true, trim: true, minlength: 5, maxlength: 80 },
  description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
  neighborhood: { type: String, required: true, trim: true, index: true },
  neighborhoodId: { type: mongoose.Schema.Types.ObjectId, ref: 'Neighborhood' },
  streetId: mongoose.Schema.Types.ObjectId,
  street: { type: String, trim: true, maxlength: 120, default: '' },
  address: { type: String, required: true, trim: true, maxlength: 400 },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      type: [Number],
      required: true,
      validate: (value) => value.length === 2,
    },
  },
  media: [{ type: mongoose.Schema.Types.ObjectId, ref: 'File' }],
  urgency: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', index: true },
  assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  status: { type: String, enum: REQUEST_STATUSES, default: 'received', index: true },
  // Legacy records retain their workflow; newly submitted citizen requests use
  // staff resolution followed by a manager/authorized administrator's approval.
  completionRequiresApproval: { type: Boolean, default: false },
  history: { type: [historySchema], default: [] },
  staffNotes: [{ text: { type: String, maxlength: 1000 }, author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, createdAt: { type: Date, default: Date.now } }],
  citizenNotes: [{ text: { type: String, maxlength: 1000 }, origin: {type:String,enum:['citizen','staff'],default:'staff'}, createdAt: { type: Date, default: Date.now } }],
  completionFiles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'File' }],
  completedAt: Date,
  rating: { type: Number, min: 1, max: 5 },
  ratingComment: { type: String, maxlength: 500 },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

requestSchema.index({ location: '2dsphere' });
requestSchema.index({ citizen: 1, createdAt: -1 });
requestSchema.index({ citizen: 1, clientRequestId: 1 }, { unique: true });
requestSchema.index({ department: 1, status: 1, createdAt: -1 });

export const MunicipalityRequest =
  mongoose.model('MunicipalityRequest', requestSchema);
