import mongoose from 'mongoose';

const streetSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  isActive: { type: Boolean, default: true },
  sourceUrl: String,
  sourceName: String,
  importedAt: Date,
}, { timestamps: true });

const neighborhoodSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true, maxlength: 120 },
  district: { type: String, trim: true, default: 'Bayat' },
  city: { type: String, trim: true, default: 'Çorum' },
  center: {
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
  },
  streets: { type: [streetSchema], default: [] },
  addressSource: {
    url: String,
    label: String,
    fetchedAt: Date,
    note: String,
  },
  isActive: { type: Boolean, default: true },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

neighborhoodSchema.index({ name: 1, deletedAt: 1 });

export const Neighborhood = mongoose.model('Neighborhood', neighborhoodSchema);
