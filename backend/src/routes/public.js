import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { ContentItem } from '../models/content-item.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { publicContentQuerySchema } from '../validation/content.js';

export const publicRouter = Router();

const publishedFilter = () => ({
  deletedAt: null,
  status: 'published',
  publishAt: { $lte: new Date() },
  $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
});

publicRouter.get('/home', asyncHandler(async (_req, res) => {
  const types = ['announcement', 'news', 'event', 'emergency', 'agriculture', 'pharmacy', 'assemblyArea'];
  const groups = await Promise.all(types.map(async (type) => [
    type,
    await ContentItem.find({ ...publishedFilter(), type })
      .sort({ isCritical: -1, publishAt: -1 })
      .limit(type === 'emergency' ? 10 : 6)
      .lean(),
  ]));
  res.json({ success: true, data: Object.fromEntries(groups) });
}));

publicRouter.get('/content', validate(publicContentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { type, search, neighborhood, page, limit } = req.query;
  const filter = {
    ...publishedFilter(),
    ...(type && { type }),
    ...(neighborhood && { neighborhood }),
    ...(search && { $text: { $search: search } }),
  };
  const [items, total] = await Promise.all([
    ContentItem.find(filter).sort({ isCritical: -1, publishAt: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    ContentItem.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

publicRouter.get('/content/:id', asyncHandler(async (req, res) => {
  const item = await ContentItem.findOneAndUpdate(
    { _id: req.params.id, ...publishedFilter() },
    { $inc: { viewCount: 1 } },
    { new: true },
  ).lean();
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  res.json({ success: true, data: item });
}));
