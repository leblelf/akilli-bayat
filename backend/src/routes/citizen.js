import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ContentItem } from '../models/content-item.js';
import { User } from '../models/user.js';
import { SurveyResponse } from '../models/survey-response.js';
import { validatedSurveyAnswers, createSurveySummary, countSurveyResponse, finishSurveySummary } from '../services/survey-results.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { fcmTokenSchema, preferencesSchema, surveyResponseSchema, publicContentQuerySchema } from '../validation/content.js';
import { visibleContentFilter, PUBLIC_CONTENT_FIELDS } from '../utils/object-access.js';

export const citizenRouter = Router();
citizenRouter.use(authenticate);
citizenRouter.use(authorize('citizen'));

citizenRouter.get('/content', validate(publicContentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { type, search, neighborhood, page, limit } = req.query;
  const filter = { ...visibleContentFilter(req.user), ...(type && { type }), ...(search && { $text: { $search: search } }), ...(neighborhood && { neighborhood }) };
  const [items, total] = await Promise.all([ContentItem.find(filter).select(PUBLIC_CONTENT_FIELDS).sort({ isCritical: -1, publishAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), ContentItem.countDocuments(filter)]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
citizenRouter.get('/content/:contentId', asyncHandler(async (req, res) => {
  const item = await ContentItem.findOneAndUpdate({ _id: req.params.contentId, ...visibleContentFilter(req.user) }, { $inc: { viewCount: 1 } }, { new: true }).select(PUBLIC_CONTENT_FIELDS).lean();
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  res.json({ success: true, data: item });
}));

citizenRouter.get('/preferences', (req, res) => {
  res.json({ success: true, data: req.user.notificationPreferences });
});

citizenRouter.patch('/preferences', validate(preferencesSchema), asyncHandler(async (req, res) => {
  Object.assign(req.user.notificationPreferences, req.body);
  await req.user.save();
  res.json({ success: true, data: req.user.notificationPreferences });
}));

citizenRouter.post('/devices', validate(fcmTokenSchema), asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('+fcmTokens');
  user.fcmTokens = (user.fcmTokens || []).filter((item) => item.token !== req.body.token).slice(-19);
  user.fcmTokens.push({ ...req.body, updatedAt: new Date() });
  await user.save();
  res.status(201).json({ success: true, data: { registered: true } });
}));

citizenRouter.delete('/devices', validate(fcmTokenSchema), asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('+fcmTokens');
  user.fcmTokens = (user.fcmTokens || []).filter((item) => item.token !== req.body.token);
  await user.save();
  res.json({ success: true, data: { removed: true } });
}));

citizenRouter.get('/favorites', asyncHandler(async (req, res) => {
  await req.user.populate({
    path: 'favoriteContents',
    match: visibleContentFilter(req.user), select: PUBLIC_CONTENT_FIELDS,
  });
  res.json({ success: true, data: req.user.favoriteContents });
}));

citizenRouter.post('/favorites/:contentId', asyncHandler(async (req, res) => {
  const exists = await ContentItem.exists({ _id: req.params.contentId, ...visibleContentFilter(req.user) });
  if (!exists) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  if (!req.user.favoriteContents.some((id) => String(id) === req.params.contentId)) {
    if (req.user.favoriteContents.length >= 500) throw new ApiError(409, 'En fazla 500 içerik favorilere eklenebilir.', 'FAVORITE_LIMIT');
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

citizenRouter.post('/surveys/:surveyId/respond', validate(surveyResponseSchema), asyncHandler(async (req, res) => {
  const survey = await ContentItem.findOne({
    _id: req.params.surveyId,
    type: 'survey',
    ...visibleContentFilter(req.user),
  });
  if (!survey) throw new ApiError(404, 'Anket bulunamadı.', 'SURVEY_NOT_FOUND');
  if(survey.endAt&&survey.endAt<=new Date())throw new ApiError(409,'Anketin katılım süresi sona erdi.','SURVEY_CLOSED');
  try {
    const response = await SurveyResponse.create({
      survey: survey.id,
      citizen: req.user.id,
      neighborhood: req.user.neighborhood,
      answers: validatedSurveyAnswers(survey, req.body.answers),
    });
    res.status(201).json({ success: true, data: response });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'Bu ankete daha önce katıldınız.', 'SURVEY_ALREADY_ANSWERED');
    throw error;
  }
}));
citizenRouter.get('/surveys/:surveyId/results', asyncHandler(async(req,res)=>{
  const survey=await ContentItem.findOne({_id:req.params.surveyId,type:'survey',...visibleContentFilter(req.user)}).lean();
  if(!survey)throw new ApiError(404,'Anket bulunamadı.','SURVEY_NOT_FOUND');
  const own=await SurveyResponse.findOne({survey:survey._id,citizen:req.user.id}).select('answers -_id').lean();
  const questions=createSurveySummary(survey);let participants=0;
  if(survey.details?.showResults===true)for await(const r of SurveyResponse.find({survey:survey._id}).select('answers').lean().cursor()){participants++;countSurveyResponse(questions,r);}
  res.json({success:true,data:{own:own?.answers||null,anonymous:survey.details?.anonymous===true,resultsVisible:survey.details?.showResults===true,
    ...(survey.details?.showResults===true&&{participants,questions:finishSurveySummary(questions)})}});
}));
