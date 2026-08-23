import mongoose from 'mongoose';

const surveyResponseSchema = new mongoose.Schema({
  survey: { type: mongoose.Schema.Types.ObjectId, ref: 'ContentItem', required: true, index: true },
  citizen: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  answers: [{ questionId: { type: String, required: true }, value: mongoose.Schema.Types.Mixed }],
  neighborhood: { type: String, trim: true, maxlength: 100, default: '' },
}, { timestamps: true });

surveyResponseSchema.index({ survey: 1, citizen: 1 }, { unique: true });
export const SurveyResponse = mongoose.model('SurveyResponse', surveyResponseSchema);
