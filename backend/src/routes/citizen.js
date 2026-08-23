import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ContentItem } from '../models/content-item.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { SurveyResponse } from '../models/survey-response.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { fcmTokenSchema, preferencesSchema, surveyResponseSchema } from '../validation/content.js';

export const citizenRouter = Router();
citizenRouter.use(authenticate);
citizenRouter.use(authorize('citizen'));

citizenRouter.get('/preferences', (req, res) => {
  res.json({ success: true, data: req.user.notificationPreferences });
});

citizenRouter.patch('/preferences', validate(preferencesSchema), asyncHandler(async (req, res) => {
  Object.assign(req.user.notificationPreferences, req.body);
  await req.user.save();
  res.json({ success: true, data: req.user.notificationPreferences });
}));

citizenRouter.post('/devices', validate(fcmTokenSchema), asyncHandler(async (req, res) => {
  req.user.fcmTokens = req.user.fcmTokens.filter((item) => item.token !== req.body.token);
  req.user.fcmTokens.push({ ...req.body, updatedAt: new Date() });
  await req.user.save();
  res.status(201).json({ success: true, data: { registered: true } });
}));

citizenRouter.delete('/devices', validate(fcmTokenSchema), asyncHandler(async (req, res) => {
  req.user.fcmTokens = req.user.fcmTokens.filter((item) => item.token !== req.body.token);
  await req.user.save();
  res.json({ success: true, data: { removed: true } });
}));

citizenRouter.get('/favorites', asyncHandler(async (req, res) => {
  await req.user.populate({
    path: 'favoriteContents',
    match: { deletedAt: null, status: 'published' },
  });
  res.json({ success: true, data: req.user.favoriteContents });
}));

citizenRouter.post('/favorites/:contentId', asyncHandler(async (req, res) => {
  const exists = await ContentItem.exists({ _id: req.params.contentId, deletedAt: null, status: 'published' });
  if (!exists) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  if (!req.user.favoriteContents.some((id) => String(id) === req.params.contentId)) {
    req.user.favoriteContents.push(req.params.contentId);
    await req.user.save();
  }
  res.json({ success: true, data: { favorite: true } });
}));

citizenRouter.delete('/favorites/:contentId', asyncHandler(async (req, res) => {
  req.user.favoriteContents = req.user.favoriteContents.filter((id) => String(id) !== req.params.contentId);
  await req.user.save();
  res.json({ success: true, data: { favorite: false } });
}));

citizenRouter.get('/notifications', asyncHandler(async (req, res) => {
  const now = new Date();
  const targets = [
    { target: 'all' },
    { target: 'users', users: req.user.id },
    { target: 'neighborhood', neighborhoods: req.user.neighborhood },
  ];
  if (req.user.notificationPreferences?.agriculture) targets.push({ target: 'agricultureSubscribers' });
  if (req.user.notificationPreferences?.events) targets.push({ target: 'eventSubscribers' });
  const items = await NotificationCampaign.find({
    deletedAt: null,
    status: { $in: ['queued', 'sent'] },
    scheduledAt: { $lte: now },
    $or: targets,
  }).sort({ isCritical: -1, scheduledAt: -1 }).limit(100).lean();
  res.json({ success: true, data: items });
}));

citizenRouter.post('/surveys/:surveyId/respond', validate(surveyResponseSchema), asyncHandler(async (req, res) => {
  const survey = await ContentItem.findOne({
    _id: req.params.surveyId,
    type: 'survey',
    status: 'published',
    deletedAt: null,
  });
  if (!survey) throw new ApiError(404, 'Anket bulunamadı.', 'SURVEY_NOT_FOUND');
  try {
    const response = await SurveyResponse.create({
      survey: survey.id,
      citizen: req.user.id,
      neighborhood: req.user.neighborhood,
      answers: req.body.answers,
    });
    res.status(201).json({ success: true, data: response });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'Bu ankete daha önce katıldınız.', 'SURVEY_ALREADY_ANSWERED');
    throw error;
  }
}));
