import mongoose from 'mongoose';

export const CONTENT_TYPES = [
  'announcement',
  'news',
  'event',
  'emergency',
  'agriculture',
  'tourism',
  'pharmacy',
  'streetAnimal',
  'adoption',
  'feedingPoint',
  'assemblyArea',
  'service',
  'survey',
];

export const CONTENT_STATUSES = ['draft', 'scheduled', 'published', 'archived'];

const contentItemSchema = new mongoose.Schema({
  type: { type: String, enum: CONTENT_TYPES, required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 180 },
  summary: { type: String, trim: true, maxlength: 500, default: '' },
  body: { type: String, trim: true, maxlength: 20000, default: '' },
  category: { type: String, trim: true, maxlength: 80, default: '' },
  status: { type: String, enum: CONTENT_STATUSES, default: 'draft', index: true },
  isCritical: { type: Boolean, default: false, index: true },
  coverImageUrl: { type: String, trim: true, maxlength: 1000, default: '' },
  gallery: [{ type: String, trim: true, maxlength: 1000 }],
  attachments: [{ name: String, url: String }],
  neighborhood: { type: String, trim: true, maxlength: 100, default: '', index: true },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  location: {
    type: { type: String, enum: ['Point'] },
    coordinates: { type: [Number], default: undefined },
  },
  startAt: Date,
  endAt: Date,
  publishAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, default: null, index: true },
  targetAudience: {
    type: String,
    enum: ['all', 'neighborhood', 'citizens', 'staff', 'agricultureSubscribers'],
    default: 'all',
  },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  source: {
    provider: String,
    url: String,
    fetchedAt: Date,
    fingerprint: String,
    localOverride: { type: Boolean, default: false },
  },
  viewCount: { type: Number, default: 0, min: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deletedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

contentItemSchema.index({ type: 1, status: 1, publishAt: -1 });
contentItemSchema.index({ status: 1, publishAt: -1, deletedAt: 1 });
contentItemSchema.index({ title: 'text', summary: 'text', body: 'text' });
contentItemSchema.index({ 'source.url': 1 }, { unique: true, partialFilterExpression: { 'source.url': { $type: 'string' } } });
contentItemSchema.index({ location: '2dsphere' }, { sparse: true });

export const ContentItem = mongoose.model('ContentItem', contentItemSchema);
