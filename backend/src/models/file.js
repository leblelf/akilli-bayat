import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'MunicipalityRequest', required() { return !this.operation; }, index: true },
  operation: { type: mongoose.Schema.Types.ObjectId, ref: 'OperationRecord', required() { return !this.request; }, index: true },
  storageKey: { type: String, required: true, select: false },
  originalName: { type: String, required: true, maxlength: 180 },
  mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'application/pdf'], required: true },
  size: { type: Number, required: true, min: 1 },
  sha256: { type: String, required: true, select: false },
  scanStatus: { type: String, enum: ['clean', 'pending', 'rejected'], default: 'pending' },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true });
fileSchema.pre('validate', function () { if (this.request && this.operation) this.invalidate('operation', 'Dosya yalnız bir kayda bağlı olabilir.'); });
export const FileRecord = mongoose.model('File', fileSchema);
