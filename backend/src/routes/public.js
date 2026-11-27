import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { ContentItem } from '../models/content-item.js';
import { MunicipalitySite } from '../models/municipality-site.js';
import { Neighborhood } from '../models/neighborhood.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { publicContentQuerySchema } from '../validation/content.js';
import { publicContentFilter, PUBLIC_CONTENT_FIELDS } from '../utils/object-access.js';

export const publicRouter = Router();

publicRouter.get('/addresses', asyncHandler(async (_req, res) => {
  const rows = await Neighborhood.find({ isActive: true, deletedAt: null }).select('name streets._id streets.name streets.isActive').lean();
  res.json({ success: true, data: rows.map(row => ({ _id: row._id, name: row.name,
    streets: row.streets.filter(street => street.isActive).map(({ _id, name }) => ({ _id, name })).sort((a,b) => a.name.localeCompare(b.name,'tr')),
  })).sort((a,b) => a.name.localeCompare(b.name,'tr')) });
}));

publicRouter.get('/municipality', asyncHandler(async (_req, res) => {
  const info = await MunicipalitySite.findOne({ key: 'corumbayat' }).select('-_id -__v -warnings').lean();
  res.json({ success: true, data: info || {
    name: 'Çorum Bayat Belediyesi', website: 'https://www.corumbayat.bel.tr/', resources: [], counts: {},
  } });
}));

publicRouter.get('/home', asyncHandler(async (_req, res) => {
  const types = ['announcement', 'news', 'event', 'emergency', 'agriculture', 'pharmacy', 'assemblyArea'];
  const groups = await Promise.all(types.map(async (type) => [
    type,
    await ContentItem.find({ ...publicContentFilter(), type }).select(PUBLIC_CONTENT_FIELDS)
      .sort({ isCritical: -1, publishAt: -1 })
      .limit(type === 'emergency' ? 10 : 6)
      .lean(),
  ]));
  res.json({ success: true, data: Object.fromEntries(groups) });
}));

publicRouter.get('/content', validate(publicContentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { type, search, neighborhood, page, limit } = req.query;
  const filter = {
    ...publicContentFilter(),
    ...(type && { type }),
    ...(neighborhood && { neighborhood }),
    ...(search && { $text: { $search: search } }),
  };
  const [items, total] = await Promise.all([
    ContentItem.find(filter).select(PUBLIC_CONTENT_FIELDS).sort({ isCritical: -1, publishAt: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    ContentItem.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

publicRouter.get('/content/:id', asyncHandler(async (req, res) => {
  const item = await ContentItem.findOneAndUpdate(
    { _id: req.params.id, ...publicContentFilter() },
    { $inc: { viewCount: 1 } },
    { new: true },
  ).select(PUBLIC_CONTENT_FIELDS).lean();
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  res.json({ success: true, data: item });
}));
