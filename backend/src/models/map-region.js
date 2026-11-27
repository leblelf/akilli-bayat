import mongoose from 'mongoose';
const schema = new mongoose.Schema({ name: { type: String, required: true, maxlength: 120 }, coordinates: [[Number]],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, deletedAt: { type: Date, default: null, index: true } }, { timestamps: true });
export const MapRegion = mongoose.model('MapRegion', schema);
