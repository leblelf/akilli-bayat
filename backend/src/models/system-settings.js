import mongoose from 'mongoose';
import { REQUEST_CATEGORIES } from '../constants/request.js';

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'municipality' },
  municipalityName: { type: String, trim: true, maxlength: 160, default: 'Çorum Bayat Belediyesi' },
  contact: { phone: { type: String, default: '' }, email: { type: String, default: '' }, address: { type: String, default: '' } },
  categories: [{ _id: false, key: { type: String, enum: REQUEST_CATEGORIES, required: true }, label: { type: String, maxlength: 80, required: true } }],
  appearance: { defaultTheme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    pageSize: { type: Number, enum: [10, 25, 50, 100], default: 25 } },
  retentionDays: { type: Number, min: 30, max: 3650, default: 365 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
export const SystemSettings = mongoose.model('SystemSettings', schema);
