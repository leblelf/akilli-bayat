import { Router } from 'express';
import { strongPasswordSchema } from '../services/password-policy.js';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AuditLog } from '../models/audit-log.js';
import { ContentItem } from '../models/content-item.js';
import { Department } from '../models/department.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { SurveyResponse } from '../models/survey-response.js';
import { createSurveySummary, countSurveyResponse, finishSurveySummary, surveyQuestions } from '../services/survey-results.js';
import { ADMIN_ROLES, User } from '../models/user.js';
import { synchronizeWebsite } from '../services/municipality-website.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { adminContentQuerySchema, createContentSchema, notificationSchema, updateContentSchema } from '../validation/content.js';
import { directoryQuerySchema } from '../validation/request.js';
import { requirePermission, hasPermission, isGlobalAdmin } from '../middleware/permissions.js';
import { contentScope, citizenScope, requireDepartment, departmentScope, requestScope, CITIZEN_LIST_FIELDS, CITIZEN_DETAIL_FIELDS } from '../utils/object-access.js';
import { revokeAllSessions } from '../services/auth-service.js';

export const adminContentRouter = Router();
adminContentRouter.use(authenticate);
adminContentRouter.use(authorize(...ADMIN_ROLES));

const actorLimit = (limit, windowMs) => rateLimit({ windowMs, limit, keyGenerator: (req) => String(req.user.id),
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, message: 'İşlem sınırına ulaşıldı. Daha sonra tekrar deneyin.', code: 'RATE_LIMITED' } });
const syncLimit = actorLimit(2, 10 * 60 * 1000);
const notificationLimit = actorLimit(20, 15 * 60 * 1000);
const resetPasswordLimit = actorLimit(20, 15 * 60 * 1000);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
function assertPublicationPermission(user, value) {
  if ((value.type === 'emergency' || value.isCritical) && !hasPermission(user, 'emergencies.publish'))
    throw new ApiError(403, 'Acil veya kritik içerik yalnızca yetkili yönetici tarafından yönetilebilir.', 'FORBIDDEN');
  if (['published', 'scheduled'].includes(value.status) && !hasPermission(user, 'announcements.publish'))
    throw new ApiError(403, 'İçerik yayınlama yetkiniz bulunmuyor.', 'FORBIDDEN');
}
const campaignFields = 'title message imageUrl linkedPage target neighborhoods department isCritical scheduledAt status provider sentAt createdAt updatedAt';
function campaignDto(document) {
  const item = document.toObject ? document.toObject() : document;
  return Object.fromEntries(['_id', ...campaignFields.split(' ')].filter((key) => item[key] !== undefined).map((key) => [key, item[key]]));
}
adminContentRouter.post('/municipality/sync', requirePermission('systemSettings.manage'), syncLimit, asyncHandler(async (req, res) => {
  const result = await synchronizeWebsite(req.user.id);
  res.json({ success: true, data: result });
}));
const audit = (req, values) => AuditLog.create({
  actor: req.user.id,
  ipAddress: req.ip,
  userAgent: req.headers['user-agent'],
  ...values,
});

const normalizeContent = (body) => {
  const value = { ...body };
  if (body.latitude !== undefined && body.longitude !== undefined) {
    value.location = { type: 'Point', coordinates: [body.longitude, body.latitude] };
  }
  delete value.latitude;
  delete value.longitude;
  return value;
};

adminContentRouter.get('/content', requirePermission('content.read'), validate(adminContentQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { type, status, search, page, limit } = req.query;
  const filter = {
    deletedAt: null,
    $and: [contentScope(req.user)],
    ...(type && { type }),
    ...(status && { status }),
    ...(search && { $text: { $search: search } }),
  };
  const [items, total] = await Promise.all([
    ContentItem.find(filter).populate('createdBy', 'firstName lastName')
      .sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
    ContentItem.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminContentRouter.post('/content', requirePermission('content.create'), validate(createContentSchema), asyncHandler(async (req, res) => {
  contentScope(req.user, { write: true });
  assertPublicationPermission(req.user, req.body);
  const item = await ContentItem.create({ ...normalizeContent(req.body), createdBy: req.user.id, updatedBy: req.user.id });
  await audit(req, { action: 'content.created', resourceType: 'ContentItem', resourceId: item.id, after: { type: item.type, title: item.title, status: item.status } });
  res.status(201).json({ success: true, data: item });
}));

adminContentRouter.get('/content/:id/survey-results', requirePermission('content.read', 'reports.read', 'citizens.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const survey=await ContentItem.findOne({_id:req.params.id,type:'survey',deletedAt:null,$and:[contentScope(req.user)]}).lean();
  if(!survey)throw new ApiError(404,'Anket bulunamadı.','SURVEY_NOT_FOUND');
  const {page,limit,search,neighborhood}=req.query;
  const anonymous=survey.details?.anonymous===true;
  if(anonymous&&(search||neighborhood))throw new ApiError(400,'Anonim ankette kişi veya mahalle filtresi kullanılamaz.','ANONYMOUS_SURVEY');
  const filter={survey:survey._id,...(neighborhood&&{neighborhood})};
  if(!isGlobalAdmin(req.user)||search){
    const users={role:'citizen',deletedAt:null,$and:[await citizenScope(req.user)]};
    if(search)users.$and.push({$or:['firstName','lastName'].map(key=>({[key]:{$regex:escapeRegex(search),$options:'i'}}))});
    filter.citizen={$in:await User.distinct('_id',users)};
  }
  const summary=createSurveySummary(survey);
  let participants=0;
  for await(const response of SurveyResponse.find(filter).select('answers').lean().cursor()){participants++;countSurveyResponse(summary,response);}
  const responses=await SurveyResponse.find(filter).populate('citizen','firstName lastName deletedAt').sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).lean();
  const questions=surveyQuestions(survey);
  await audit(req,{action:'survey.resultsViewed',resourceType:'ContentItem',resourceId:survey._id,after:{page,limit}});
  res.json({success:true,data:{title:survey.title,participants,page,pages:Math.max(1,Math.ceil(participants/limit)),questions:finishSurveySummary(summary),
    explanation:'Yüzdeler her soruya verilen geçerli yanıt sayısına göredir. Çoklu seçimde toplam %100’ü aşabilir. Anonim ankette katılımcı kimliği gösterilmez.',
    responses:responses.map(row=>({id:anonymous?undefined:row._id,citizenName:anonymous?'Anonim katılımcı':row.citizen&&!row.citizen.deletedAt?`${row.citizen.firstName} ${row.citizen.lastName}`:'Silinmiş hesap',neighborhood:anonymous?'—':row.neighborhood||'Belirtilmemiş',createdAt:anonymous?undefined:row.createdAt,
      answerText:row.answers.map(a=>`${questions.find(q=>q.id===a.questionId)?.title||a.questionId}: ${Array.isArray(a.value)?a.value.join(', '):String(a.value??'')}`).join('\n')}))}});
}));

adminContentRouter.patch('/content/:id', requirePermission('content.update'), validate(updateContentSchema), asyncHandler(async (req, res) => {
  const item = await ContentItem.findOne({ _id: req.params.id, deletedAt: null, ...contentScope(req.user, { write: true }) });
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  const before = { title: item.title, status: item.status, type: item.type };
  if(item.type==='survey'&&req.body.details&&item.details?.anonymous===true&&req.body.details.anonymous!==true)
    throw new ApiError(409,'Anonimlik sonradan kaldırılamaz.','ANONYMOUS_IMMUTABLE');
  if(item.type==='survey'&&await SurveyResponse.exists({survey:item._id})&&
     ((req.body.type&&req.body.type!=='survey')||(req.body.details&&JSON.stringify(surveyQuestions({details:req.body.details}))!==JSON.stringify(surveyQuestions(item)))))
    throw new ApiError(409,'Yanıt alınmış anketin soruları ve seçenekleri değiştirilemez. Yeni bir anket oluşturun.','SURVEY_HAS_RESPONSES');
  assertPublicationPermission(req.user, { type: req.body.type ?? item.type, status: req.body.status ?? item.status, isCritical: req.body.isCritical ?? item.isCritical });
  Object.assign(item, normalizeContent(req.body), { updatedBy: req.user.id });
  if (item.source?.provider === 'municipalWebsite') item.source.localOverride = true;
  await item.save();
  await audit(req, { action: 'content.updated', resourceType: 'ContentItem', resourceId: item.id, before, after: req.body });
  res.json({ success: true, data: item });
}));

adminContentRouter.delete('/content/:id', requirePermission('content.delete'), asyncHandler(async (req, res) => {
  const item = await ContentItem.findOne({ _id: req.params.id, deletedAt: null, ...contentScope(req.user, { write: true }) });
  if (!item) throw new ApiError(404, 'İçerik bulunamadı.', 'CONTENT_NOT_FOUND');
  assertPublicationPermission(req.user, item);
  item.deletedAt = new Date(); item.updatedBy = req.user.id; await item.save();
  await audit(req, { action: 'content.deleted', resourceType: 'ContentItem', resourceId: item.id, before: { title: item.title, type: item.type } });
  res.json({ success: true, data: { id: item.id } });
}));

adminContentRouter.get('/notifications', requirePermission('notifications.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit, search } = req.query;
  if (!isGlobalAdmin(req.user)) departmentScope(req.user);
  const filter = { deletedAt: null, ...(!isGlobalAdmin(req.user) && { createdBy: req.user.id }),
    ...(search && { title: { $regex: escapeRegex(search), $options: 'i' } }) };
  const [items, total] = await Promise.all([NotificationCampaign.find(filter).select(campaignFields).sort({ createdAt: -1 })
    .skip((page - 1) * limit).limit(limit), NotificationCampaign.countDocuments(filter)]);
  res.json({ success: true, data: items.map(campaignDto), meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminContentRouter.post('/notifications', requirePermission('notifications.send'), notificationLimit, validate(notificationSchema), asyncHandler(async (req, res) => {
  if (!isGlobalAdmin(req.user) && (req.body.target !== 'department' || !(req.user.role === 'vicePresident'
    ? req.user.managedDepartments.some(value => String(value) === String(req.body.department))
    : String(req.body.department) === String(requireDepartment(req.user)))))
    throw new ApiError(403, 'Müdür yalnızca kendi müdürlüğüne bildirim gönderebilir.', 'FORBIDDEN');
  if (req.body.department && !await Department.exists({ _id: req.body.department, isActive: true, deletedAt: null }))
    throw new ApiError(400, 'Etkin müdürlük bulunamadı.', 'INVALID_DEPARTMENT');
  if (req.body.isCritical && !hasPermission(req.user, 'emergencies.publish'))
    throw new ApiError(403, 'Kritik bildirim gönderme yetkiniz bulunmuyor.', 'FORBIDDEN');
  if (req.body.isCritical && !req.body.confirmCritical) {
    throw new ApiError(409, 'Kritik bildirim gönderimi açıkça onaylanmalıdır.', 'CRITICAL_CONFIRMATION_REQUIRED');
  }
  const { confirmCritical: _confirmCritical, ...body } = req.body;
  const scheduledAt = new Date(body.scheduledAt);
  const item = await NotificationCampaign.create({
    ...body,
    scheduledAt,
    status: scheduledAt > new Date() ? 'scheduled' : 'queued',
    createdBy: req.user.id,
  });
  await audit(req, { action: 'notification.created', resourceType: 'NotificationCampaign', resourceId: item.id, after: { target: item.target, isCritical: item.isCritical, scheduledAt: item.scheduledAt } });
  res.status(201).json({ success: true, data: campaignDto(item), message: item.status === 'scheduled' ? 'Bildirim planlandı.' : 'Uygulama içi bildirim kuyruğuna alındı; harici push/SMS teslimatı yapılmadı.' });
}));

adminContentRouter.get('/citizens', requirePermission('citizens.read'), validate(directoryQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const { page, limit, search, neighborhood, isActive } = req.query;
  const filter = { role: 'citizen', deletedAt: null, $and: [await citizenScope(req.user), {
    ...(neighborhood && { neighborhood }), ...(isActive !== undefined && { isActive }),
    ...(search && { $or: ['firstName', 'lastName', 'neighborhood'].map((key) => ({ [key]: { $regex: escapeRegex(search), $options: 'i' } })) }),
  }] };
  const [items, total] = await Promise.all([User.find(filter).select(CITIZEN_LIST_FIELDS).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), User.countDocuments(filter)]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

adminContentRouter.get('/citizens/:id', requirePermission('citizens.read'), asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id, role: 'citizen', deletedAt: null,
    $and: [await citizenScope(req.user)],
  }).select(CITIZEN_DETAIL_FIELDS);
  if (!user) throw new ApiError(404, 'Vatandaş bulunamadı.', 'CITIZEN_NOT_FOUND');
  await audit(req, { action: 'citizen.private-details.read', resourceType: 'User', resourceId: user.id });
  res.json({ success: true, data: user });
}));

adminContentRouter.post('/users/:id/reset-password', requirePermission('roles.manage'), resetPasswordLimit, validate(Joi.object({
  temporaryPassword: strongPasswordSchema.required(),
})), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: { $in: ADMIN_ROLES }, deletedAt: null }).select('+passwordHash');
  if (!user) throw new ApiError(404, 'Personel hesabı bulunamadı.', 'ADMIN_USER_NOT_FOUND');
  user.passwordHash = await User.hashPassword(req.body.temporaryPassword);
  user.mustChangePassword = true;
  await user.save();
  await revokeAllSessions(user.id, 'admin-password-reset');
  await audit(req, { action: 'admin.user.password.reset', resourceType: 'User', resourceId: user.id });
  res.json({ success: true, data: { updated: true }, message: 'Geçici şifre tanımlandı.' });
}));

adminContentRouter.get('/reports/summary', requirePermission('reports.read'), asyncHandler(async (req, res) => {
  const requestFilter = { deletedAt: null, ...requestScope(req.user) };
  const contentFilter = { deletedAt: null, ...contentScope(req.user, { write: true }) };
  const surveyScope = isGlobalAdmin(req.user) ? {} : { survey: { $in: await ContentItem.distinct('_id', { ...contentFilter, type: 'survey' }) } };
  const [requestTotal, byStatus, byNeighborhood, citizenTotal, contentTotal, surveyResponses] = await Promise.all([
    MunicipalityRequest.countDocuments(requestFilter),
    MunicipalityRequest.aggregate([{ $match: requestFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    MunicipalityRequest.aggregate([{ $match: requestFilter }, { $group: { _id: '$neighborhood', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
    User.countDocuments({ role: 'citizen', isActive: true, deletedAt: null, ...await citizenScope(req.user) }),
    ContentItem.countDocuments(contentFilter),
    SurveyResponse.countDocuments(surveyScope),
  ]);
  res.json({ success: true, data: { requestTotal, citizenTotal, contentTotal, surveyResponses, byStatus, byNeighborhood } });
}));
