import { Router } from 'express';
import Joi from 'joi';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requirePermission, isGlobalAdmin } from '../middleware/permissions.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { departmentScope, visibleContentFilter, PUBLIC_CONTENT_FIELDS, citizenRequestDto } from '../utils/object-access.js';
import { BookingSlot, BookingPolicy, BookingClaim, CitizenDelivery, PrivacyTicket, DemoPayment } from '../models/citizen-platform.js';
import { Department } from '../models/department.js';
import { ContentItem } from '../models/content-item.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { User, ADMIN_ROLES } from '../models/user.js';
import { auditAuth } from '../services/session-service.js';
import { passkeyConfigured } from './passkeys.js';
import { pushConfigured } from '../services/web-push.js';
import { citizenSearch } from '../services/citizen-search.js';
import { LANGUAGES, POLICY_VERSION, beginVerification, confirmVerification, slotDto, reserveSlot, checkSlotPolicy, bookingToken, deliver } from '../services/citizen-platform.js';

export const citizenPlatformRouter = Router(), adminPlatformRouter = Router();
const id = Joi.string().hex().length(24), text = max => Joi.string().trim().max(max);
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const route = fn => asyncHandler(fn);
const body = shape => validate(Joi.object(shape));
const limit = rateLimit({ windowMs: 60000, limit: 20, keyGenerator: req => String(req.user.id), standardHeaders: 'draft-8', legacyHeaders: false });
for (const router of [citizenPlatformRouter, adminPlatformRouter]) {
  router.use(authenticate);
  router.param('id', (_req, _res, next, value) => next(/^[a-f0-9]{24}$/i.test(value) ? undefined : new ApiError(400, 'Geçersiz kayıt kimliği.', 'INVALID_ID')));
}
citizenPlatformRouter.use(authorize('citizen'));
adminPlatformRouter.use(authorize(...ADMIN_ROLES));
citizenPlatformRouter.get('/capabilities', (req, res) => ok(res, { demo: env.demo, languages: LANGUAGES, policyVersion: POLICY_VERSION,
  email: env.demo ? 'demo' : env.mailProvider === 'smtp' ? 'smtp' : 'not-configured', sms: env.demo ? 'demo' : 'not-configured',
  push: pushConfigured() ? (env.demo ? 'demo' : 'configured') : 'not-configured', payment: env.demo ? 'sandbox' : 'not-configured', passkey: passkeyConfigured() ? 'configured' : 'requires-https-configuration',
  google: 'not-configured', apple: 'not-configured', eGovernment: 'institutional-approval-required', ai: 'not-configured',
  identityLevel: req.user.emailVerifiedAt ? 'verified-email-only' : 'account-only', policyApproved: false }));
citizenPlatformRouter.post('/verification', limit, body({ channel: Joi.valid('email', 'sms').required() }), route(async (req, res) => ok(res, await beginVerification(req.user, req.body.channel))));
citizenPlatformRouter.post('/verification/confirm', limit, body({ challengeId: Joi.string().hex().length(48).required(), code: Joi.string().pattern(/^\d{6}$/).required() }), route(async (req, res) => {
  const result = await confirmVerification(req.user, req.body.challengeId, req.body.code);
  await auditAuth('citizen.contact.verification', req, req.user.id, result); ok(res, result);
}));
citizenPlatformRouter.get('/slots', validate(Joi.object({ kind: Joi.valid('appointment', 'event').default('appointment'), department: id, content: id,
  from: Joi.date().iso(), to: Joi.date().iso(), page: Joi.number().integer().min(1).max(1000).default(1) }), 'query'), route(async (req, res) => {
  const { kind, department, content, from, to, page } = req.query;
  const start = from || new Date(), end = to || new Date(new Date(start).getTime() + 90 * 86400000);
  const filter = { kind, active: true, startAt: { $gte: start, $lte: end }, ...(department && { department }), ...(content && { content }) };
  if (kind === 'event') filter.content = { $in: await ContentItem.distinct('_id', { type: 'event', ...visibleContentFilter(req.user), ...(content && { _id: content }) }) };
  const slots = await BookingSlot.find(filter).sort({ startAt: 1 }).skip((page - 1) * 100).limit(100).lean();
  ok(res, slots.map(s => slotDto(s, req.user.id)));
}));
citizenPlatformRouter.get('/departments', route(async (_req, res) => ok(res, await Department.find({ isActive: true, deletedAt: null }).select('name').sort({ name: 1 }).lean())));
citizenPlatformRouter.get('/bookings', route(async (req, res) => ok(res, (await BookingSlot.find({ 'reservations.citizen': req.user.id }).sort({ startAt: -1 }).limit(200).lean()).map(s => slotDto(s, req.user.id)))));
citizenPlatformRouter.post('/slots/:id/book', limit, body({}), route(async (req, res) => ok(res, await reserveSlot(req.params.id, req.user), 201)));
async function cancelBooking(slotId, userId) {
  const slot = await BookingSlot.findOneAndUpdate({ _id: slotId, startAt: { $gt: new Date() }, reservations: { $elemMatch: { citizen: userId, state: 'booked' } } },
    { $set: { 'reservations.$.state': 'cancelled', 'reservations.$.cancelledAt': new Date() } }, { new: false });
  if (!slot) throw new ApiError(409, 'İptal edilebilir rezervasyon bulunamadı.', 'BOOKING_NOT_CANCELLABLE');
  const reservation = slot.reservations.find(r => String(r.citizen) === String(userId) && r.state === 'booked');
  await BookingClaim.deleteOne({ slot: slotId, citizen: userId, code: reservation.code });
  await CitizenDelivery.deleteOne({ citizen: userId, eventKey: `reminder:${reservation.code}`, status: 'queued' });
}
citizenPlatformRouter.post('/slots/:id/cancel', body({}), route(async (req, res) => {
  await cancelBooking(req.params.id, req.user.id); await auditAuth('booking.cancelled', req, req.user.id, { slot: req.params.id }); ok(res, { cancelled: true });
}));
citizenPlatformRouter.post('/slots/:id/reschedule', body({ targetId: id.required() }), route(async (req, res) => {
  const old = await BookingSlot.findOne({ _id: req.params.id, kind: 'appointment', startAt: { $gt: new Date() }, reservations: { $elemMatch: { citizen: req.user.id, state: 'booked' } } });
  const target = await BookingSlot.findOne({ _id: req.body.targetId, kind: 'appointment', department: old?.department });
  if (!old || !target) throw new ApiError(404, 'Değiştirilebilir randevu bulunamadı.', 'BOOKING_NOT_FOUND');
  const result = await reserveSlot(target.id, req.user);
  try { await cancelBooking(old.id, req.user.id); } catch (error) { await cancelBooking(target.id, req.user.id); throw error; }
  ok(res, result);
}));
citizenPlatformRouter.get('/slots/:id/ticket', route(async (req, res) => {
  const slot = await BookingSlot.findOne({ _id: req.params.id, active: true, endAt: { $gt: new Date() }, reservations: { $elemMatch: { citizen: req.user.id, state: 'booked' } } });
  if (!slot) throw new ApiError(404, 'Geçerli rezervasyon bulunamadı.', 'BOOKING_NOT_FOUND');
  const reservation = slot.reservations.find(r => String(r.citizen) === req.user.id && r.state === 'booked');
  ok(res, { token: bookingToken(slot, reservation), expiresIn: 300, code: reservation.code, title: slot.title });
}));
citizenPlatformRouter.get('/deliveries', route(async (req, res) => {
  await CitizenDelivery.updateMany({ citizen: req.user.id, channel: 'inApp', status: 'queued', scheduledAt: { $lte: new Date() } }, { $set: { status: 'delivered' } });
  ok(res, await CitizenDelivery.find({ citizen: req.user.id, scheduledAt: { $lte: new Date() } }).select('-citizen -eventKey -__v').sort({ createdAt: -1 }).limit(200).lean());
}));
citizenPlatformRouter.post('/deliveries/:id/read', body({}), route(async (req, res) => {
  const result = await CitizenDelivery.updateOne({ _id: req.params.id, citizen: req.user.id }, { $set: { readAt: new Date() } });
  if (!result.matchedCount) throw new ApiError(404, 'Bildirim bulunamadı.', 'NOT_FOUND'); ok(res, { read: true });
}));
citizenPlatformRouter.get('/privacy', route(async (req, res) => ok(res, await PrivacyTicket.find({ citizen: req.user.id }).select('-citizen -answeredBy -__v').sort({ createdAt: -1 }).limit(100).lean())));
citizenPlatformRouter.post('/privacy', limit, body({ kind: Joi.valid('access', 'correction', 'deletion', 'closure').required(), explanation: text(2000).min(10).required() }), route(async (req, res) => {
  const item = await PrivacyTicket.create({ citizen: req.user.id, ...req.body });
  await auditAuth('privacy.request.created', req, req.user.id, { kind: item.kind, ticket: item.id }); ok(res, item, 201);
}));
citizenPlatformRouter.get('/payments', route(async (req, res) => {
  if (!env.demo) throw new ApiError(503, 'Resmî tahakkuk ve ödeme sağlayıcısı yapılandırılmadı.', 'PAYMENT_PROVIDER_REQUIRED');
  ok(res, await DemoPayment.find({ citizen: req.user.id, demo: true }).select('-citizen -__v').sort({ createdAt: -1 }).limit(100).lean());
}));
citizenPlatformRouter.post('/payments/:id/sandbox-pay', body({ confirmSandbox: Joi.valid(true).required() }), route(async (req, res) => {
  if (!env.demo) throw new ApiError(403, 'Test ödemesi yalnız demo ortamında yapılabilir.', 'DEMO_ONLY');
  const payment = await DemoPayment.findOneAndUpdate({ _id: req.params.id, citizen: req.user.id, demo: true, status: 'due' }, { $set: { status: 'paid', paidAt: new Date() } }, { new: true });
  if (!payment) throw new ApiError(409, 'Test borcu bulunamadı veya önceden ödendi.', 'PAYMENT_CONFLICT');
  await auditAuth('payment.sandbox.completed', req, req.user.id, { payment: payment.id }); ok(res, { ...payment.toObject(), notice: 'TEST MAKBUZU — gerçek tahsilat değildir; mali geçerliliği yoktur.' });
}));
citizenPlatformRouter.get('/search', limit, validate(Joi.object({ q: text(100).min(2).required(), type: Joi.valid('all', 'content', 'request', 'booking').default('all'), status: text(40),
  from: Joi.date().iso(), to: Joi.date().iso().when('from', { is: Joi.exist(), then: Joi.date().min(Joi.ref('from')) }),
  page: Joi.number().integer().min(1).max(10000).default(1), pageSize: Joi.number().integer().min(5).max(50).default(20),
}), 'query'), route(async (req, res) => ok(res, await citizenSearch(req.user, req.query))));

// Staff endpoints use server-side permission AND department scoping, independently
// of what the Windows client elects to show.
const read = requirePermission('requests.read'), write = requirePermission('requests.assign');
adminPlatformRouter.get('/slots', read, route(async (req, res) => ok(res, await BookingSlot.find(departmentScope(req.user)).populate('department', 'name').populate('reservations.citizen', 'firstName lastName').sort({ startAt: -1 }).limit(500).lean())));
adminPlatformRouter.post('/slots', write, body({ kind: Joi.valid('appointment', 'event').required(), title: text(160).min(3).required(), department: id.required(), staff: id, content: id,
  startAt: Joi.date().iso().greater('now').required(), capacity: Joi.number().integer().min(1).max(500).required() }), route(async (req, res) => {
  const data = req.body;
  const scope = departmentScope(req.user);
  if (!isGlobalAdmin(req.user) && !(req.user.role === 'vicePresident' ? req.user.managedDepartments.some(d => String(d) === data.department) : String(req.user.department) === data.department))
    throw new ApiError(403, 'Müdürlük kapsamı dışında.', 'FORBIDDEN');
  if (!await Department.exists({ _id: data.department, isActive: true, deletedAt: null })) throw new ApiError(400, 'Müdürlük bulunamadı.', 'INVALID_DEPARTMENT');
  if (data.staff && !await User.exists({ _id: data.staff, department: data.department, role: { $in: ['staff', 'manager'] }, isActive: true, deletedAt: null })) throw new ApiError(400, 'Personel uygun değil.', 'INVALID_STAFF');
  if (data.startAt.getUTCSeconds() || data.startAt.getUTCMilliseconds() || data.startAt.getUTCMinutes() % 30) throw new ApiError(400, 'Saatler 30 dakikalık aralıklarla açılır.', 'INVALID_SLOT_TIME');
  if (data.kind === 'event' && (!data.content || !await ContentItem.exists({ _id: data.content, type: 'event', deletedAt: null }))) throw new ApiError(400, 'Etkinlik kaydı seçilmeli.', 'EVENT_REQUIRED');
  data.endAt = new Date(data.startAt.getTime() + 30 * 60000);
  await checkSlotPolicy(data);
  let item; try { item = await BookingSlot.create({ ...data, createdBy: req.user.id, demo: env.demo }); }
  catch (error) { if (error.code === 11000) throw new ApiError(409, 'Bu müdürlük/personel için saat zaten açılmış.', 'SLOT_EXISTS'); throw error; }
  await auditAuth('booking.slot.created', req, req.user.id, { slot: item.id }); ok(res, item, 201);
}));
adminPlatformRouter.patch('/slots/:id', write, body({ active: Joi.boolean().required() }), route(async (req, res) => {
  const item = await BookingSlot.findOneAndUpdate({ _id: req.params.id, ...departmentScope(req.user) }, { $set: req.body }, { new: true });
  if (!item) throw new ApiError(404, 'Saat bulunamadı.', 'NOT_FOUND');
  await auditAuth('booking.slot.updated', req, req.user.id, { slot: item.id, active: item.active }); ok(res, item);
}));
adminPlatformRouter.get('/policies', read, route(async (req, res) => ok(res, await BookingPolicy.find(departmentScope(req.user)).lean())));
adminPlatformRouter.put('/policies/:id', write, body({ weekdays: Joi.array().items(Joi.number().integer().min(0).max(6)).unique().min(1).required(), opens: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).required(), closes: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/).required(), closedDates: Joi.array().items(Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)).max(366).required(), unavailableStaff: Joi.array().items(id).unique().max(500) }), route(async (req, res) => {
  if (!isGlobalAdmin(req.user) && !(req.user.role === 'vicePresident' ? req.user.managedDepartments.some(d => String(d) === req.params.id) : String(req.user.department) === req.params.id)) throw new ApiError(403, 'Müdürlük kapsamı dışında.', 'FORBIDDEN');
  if (req.body.opens >= req.body.closes) throw new ApiError(400, 'Mesai bitişi başlangıçtan sonra olmalı.', 'INVALID_HOURS');
  if (!await Department.exists({_id:req.params.id,isActive:true,deletedAt:null})) throw new ApiError(400,'Müdürlük bulunamadı.','INVALID_DEPARTMENT');
  if (req.body.closedDates.some(d=>Number.isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0,10)!==d)) throw new ApiError(400,'Tatil tarihi geçersiz.','INVALID_DATE');
  if (req.body.unavailableStaff?.length && await User.countDocuments({_id:{$in:req.body.unavailableStaff},department:req.params.id,role:{$in:['staff','manager']},deletedAt:null}) !== req.body.unavailableStaff.length)
    throw new ApiError(400,'Personel müdürlük kapsamı dışında.','INVALID_STAFF');
  const item = await BookingPolicy.findOneAndUpdate({ department: req.params.id }, { $set: req.body }, { upsert: true, new: true });
  await auditAuth('booking.policy.updated', req, req.user.id, { department: req.params.id }); ok(res, item);
}));
adminPlatformRouter.post('/check-in', requirePermission('requests.updateStatus'), body({ token: Joi.string().max(2048).required() }), route(async (req, res) => {
  let token; try { token = jwt.verify(req.body.token, env.accessSecret, { algorithms: ['HS256'], issuer: 'akilli-bayat-booking', audience: 'staff-check-in' }); }
  catch { throw new ApiError(400, 'Bilet geçersiz veya süresi dolmuş.', 'INVALID_TICKET'); }
  if (token.purpose !== 'booking-check-in') throw new ApiError(400, 'Geçersiz bilet.', 'INVALID_TICKET');
  const slot = await BookingSlot.findOneAndUpdate({ _id: token.slot, ...departmentScope(req.user), active: true,
    startAt: { $lte: new Date(Date.now() + 30 * 60000) }, endAt: { $gte: new Date() },
    reservations: { $elemMatch: { code: token.code, state: 'booked' } } }, { $set: { 'reservations.$.state': 'attended', 'reservations.$.attendedAt': new Date() } }, { new: true });
  if (!slot) throw new ApiError(409, 'Bilet kullanılmış, saat uygun değil veya yetki kapsamınız dışında.', 'CHECK_IN_FAILED');
  await auditAuth('booking.checked-in', req, req.user.id, { slot: slot.id }); ok(res, { checkedIn: true, title: slot.title });
}));
adminPlatformRouter.get('/privacy', requirePermission('systemSettings.manage', 'citizens.read'), route(async (_req, res) => ok(res, await PrivacyTicket.find().populate('citizen', 'firstName lastName').sort({ createdAt: -1 }).limit(500).lean())));
adminPlatformRouter.patch('/privacy/:id', requirePermission('systemSettings.manage', 'citizens.update'), body({ status: Joi.valid('reviewing', 'completed', 'rejected').required(), response: text(4000).min(10).required() }), route(async (req, res) => {
  const item = await PrivacyTicket.findByIdAndUpdate(req.params.id, { $set: { ...req.body, answeredBy: req.user.id, answeredAt: new Date() } }, { new: true });
  if (!item) throw new ApiError(404, 'Talep bulunamadı.', 'NOT_FOUND');
  await deliver(item.citizen, 'Kişisel veri talebiniz yanıtlandı', item.response, { eventKey: `privacy:${item.id}:${item.updatedAt.getTime()}` });
  await auditAuth('privacy.request.answered', req, req.user.id, { ticket: item.id, status: item.status }); ok(res, item);
}));
adminPlatformRouter.get('/deliveries', requirePermission('systemSettings.manage', 'notifications.read'), route(async (_req, res) => ok(res, await CitizenDelivery.find().populate('citizen', 'firstName lastName').sort({ createdAt: -1 }).limit(500).lean())));
adminPlatformRouter.post('/deliveries/:id/retry', requirePermission('systemSettings.manage', 'notifications.send'), body({}), route(async (req, res) => {
  const item = await CitizenDelivery.findOneAndUpdate({ _id: req.params.id, attempts: { $lt: 5 }, status: { $in: ['failed', 'blocked'] } }, { $set: { error: '', status: 'queued' } }, { new: true });
  if (!item) throw new ApiError(409, 'İleti tekrar denemeye uygun değil.', 'DELIVERY_NOT_RETRYABLE');
  await auditAuth('notification.delivery.retried', req, req.user.id, { delivery: item.id, status: item.status }); ok(res, item);
}));
