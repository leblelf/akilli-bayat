import mongoose from 'mongoose';

const municipalitySiteSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  name: String, website: String, mayorName: String,
  address: String, phone: String, fax: String, email: String,
  syncedAt: Date,
  resources: [{ _id: false, title: String, category: String, url: String }],
  counts: { type: mongoose.Schema.Types.Mixed, default: {} },
  warnings: { type: [String], default: [] },
}, { timestamps: true });
export const MunicipalitySite = mongoose.model('MunicipalitySite', municipalitySiteSchema);
