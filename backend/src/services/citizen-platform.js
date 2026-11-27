import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';
import { BookingSlot, BookingPolicy, BookingClaim, CitizenDelivery, CitizenVerification } from '../models/citizen-platform.js';
import { User } from '../models/user.js';
import { ContentItem } from '../models/content-item.js';
import { Department } from '../models/department.js';
import { visibleContentFilter } from '../utils/object-access.js';
export const LANGUAGES = ['tr', 'en', 'de', 'ru', 'ar', 'fr'];
export const POLICY_VERSION = '2026-11-draft-1';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
export async function deliver(citizen, title, message, { channel = 'inApp', eventKey, scheduledAt } = {}) {
  try { return await CitizenDelivery.create({ citizen, title, message, channel, eventKey, scheduledAt,
    status: channel !== 'inApp' || scheduledAt && new Date(scheduledAt) > new Date() ? 'queued' : 'delivered',
    provider: channel === 'inApp' ? 'database' : env.demo ? 'demo-outbox' : 'not-configured',
  }); } catch (error) { if (error.code === 11000 && eventKey) return CitizenDelivery.findOne({ eventKey }); throw error; }
}
const mailTitles = { tr: 'Akıllı Bayat doğrulama kodunuz', en: 'Your Akıllı Bayat verification code', de: 'Ihr Akıllı Bayat Bestätigungscode', ru: 'Код подтверждения Akıllı Bayat', ar: 'رمز التحقق الخاص بك في Akıllı Bayat', fr: 'Votre code de vérification Akıllı Bayat' };
export async function beginVerification(user, channel) {
  const destination = channel === 'email' ? user.email : user.phone;
  if (!destination) throw new ApiError(400, 'Önce iletişim bilginizi profilinize ekleyin.', 'CONTACT_REQUIRED');
  if (!env.demo && (channel !== 'email' || env.mailProvider !== 'smtp' || !env.smtp.host || !env.smtp.from))
    throw new ApiError(503, 'Bu doğrulama kanalı için kurumsal sağlayıcı henüz yapılandırılmadı.', 'PROVIDER_REQUIRED');
  if (await CitizenVerification.exists({ citizen: user.id, channel, createdAt: { $gt: new Date(Date.now() - 60000) } }))
    throw new ApiError(429, 'Yeni kod için bir dakika bekleyin.', 'VERIFICATION_COOLDOWN');
  const code = String(crypto.randomInt(100000, 1000000)), id = crypto.randomBytes(24).toString('hex');
  const challenge = await CitizenVerification.create({ _id: id, citizen: user.id, channel, destinationHash: hash(destination),
    codeHash: hash(id + ':' + code), provider: env.demo ? 'demo' : 'smtp', expiresAt: new Date(Date.now() + 10 * 60000) });
  if (!env.demo) {
    try {
      const transport = nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.secure,
        auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
        requireTLS: true, tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' }, connectionTimeout: 10000 });
      const result = await transport.sendMail({ from: env.smtp.from, to: destination, subject: mailTitles[user.language] || mailTitles.tr,
        text: `${mailTitles[user.language] || mailTitles.tr}: ${code}\n10 min.` });
      if (!result.accepted?.length) throw new Error('not accepted');
    } catch { await CitizenVerification.deleteOne({ _id: id }); throw new ApiError(503, 'Doğrulama iletisi gönderilemedi.', 'DELIVERY_FAILED'); }
  }
  // Test codes are returned ONLY to the authenticated account that requested them,
  // never through a public recovery endpoint; they are not persisted in plaintext.
  return { challengeId: challenge.id, expiresAt: challenge.expiresAt, provider: challenge.provider,
    ...(env.demo && { demoCode: code, notice: 'Test kodu; gerçek e-posta/SMS gönderilmedi. Resmî kimlik doğrulaması değildir.' }) };
}
export async function confirmVerification(user, challengeId, code) {
  const challenge = await CitizenVerification.findOneAndUpdate({ _id: challengeId, citizen: user.id,
    usedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { new: true }).select('+codeHash');
  const destination = challenge?.channel === 'email' ? user.email : user.phone;
  if (!challenge || !destination || challenge.destinationHash !== hash(destination) || challenge.codeHash !== hash(challengeId + ':' + code))
    throw new ApiError(400, 'Kod geçersiz, süresi dolmuş veya deneme sınırına ulaşılmış.', 'INVALID_VERIFICATION');
  const consumed = await CitizenVerification.updateOne({ _id: challengeId, citizen: user.id, usedAt: null }, { $set: { usedAt: new Date() } });
  if (!consumed.modifiedCount) throw new ApiError(409, 'Bu kod daha önce kullanıldı.', 'VERIFICATION_USED');
  const field = challenge.channel === 'email' ? 'email' : 'phone';
  // A test challenge must NEVER set a real verified-contact flag.
  const values = challenge.provider === 'demo' ? { [`${field}DemoVerifiedAt`]: new Date() } : { [`${field}VerifiedAt`]: new Date() };
  await User.updateOne({ _id: user.id, [field]: destination }, { $set: values });
  return { verified: challenge.provider !== 'demo', demoVerified: challenge.provider === 'demo', channel: field };
}
export function slotDto(slot, userId) {
  const item = slot.toObject ? slot.toObject() : slot;
  const occupied = item.reservations.filter(r => r.state !== 'cancelled').length;
  return { _id: item._id, title: item.title, kind: item.kind, department: item.department, staff: item.staff,
    content: item.content, startAt: item.startAt, endAt: item.endAt, capacity: item.capacity,
    remaining: Math.max(0, item.capacity - occupied), active: item.active, demo: item.demo,
    reservations: userId ? item.reservations.filter(r => String(r.citizen) === String(userId)).map(({ _id, code, state, bookedAt }) => ({ _id, code, state, bookedAt })) : [] };
}
export async function checkSlotPolicy(slot) {
  if (slot.kind !== 'appointment') return;
  const p = await BookingPolicy.findOne({ department: slot.department });
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(slot.startAt);
  const get = name => parts.find(p => p.type === name)?.value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const date = `${get('year')}-${get('month')}-${get('day')}`, time = `${get('hour')}:${get('minute')}`;
  const end = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(slot.endAt);
  if (!(p?.weekdays || [1,2,3,4,5]).includes(day) || (p?.closedDates || []).includes(date) || time < (p?.opens || '09:00') || end > (p?.closes || '17:00') || (p?.unavailableStaff || []).some(s => String(s) === String(slot.staff)))
    throw new ApiError(409, 'Seçilen saat mesai, tatil veya personel uygunluk kurallarına uymuyor.', 'SLOT_UNAVAILABLE');
}
export async function reserveSlot(id, user) {
  const slot = await BookingSlot.findById(id);
  if (!slot) throw new ApiError(404, 'Randevu saati bulunamadı.', 'SLOT_NOT_FOUND');
  if (!await Department.exists({_id:slot.department,isActive:true,deletedAt:null}) ||
      slot.staff && !await User.exists({_id:slot.staff,department:slot.department,role:{$in:['staff','manager']},isActive:true,deletedAt:null}))
    throw new ApiError(409, 'Müdürlük veya görevli artık uygun değil.', 'SLOT_UNAVAILABLE');
  await checkSlotPolicy(slot);
  if (slot.kind === 'event' && !await ContentItem.exists({ _id: slot.content, type: 'event', ...visibleContentFilter(user) }))
    throw new ApiError(404, 'Etkinlik yayında değil.', 'EVENT_UNAVAILABLE');
  const code = crypto.randomBytes(18).toString('base64url');
  try { await BookingClaim.create({ citizen: user.id, startAt: slot.startAt, slot: id, code }); }
  catch (error) { if (error.code === 11000) throw new ApiError(409, 'Bu saatte başka bir rezervasyonunuz var.', 'BOOKING_CONFLICT'); throw error; }
  let saved;
  try { saved = await BookingSlot.findOneAndUpdate({ _id: id, active: true, startAt: { $gt: new Date() },
    reservations: { $not: { $elemMatch: { citizen: user._id, state: { $ne: 'cancelled' } } } },
    $expr: { $lt: [{ $size: { $filter: { input: '$reservations', as: 'r', cond: { $ne: ['$$r.state', 'cancelled'] } } } }, '$capacity'] },
  }, { $push: { reservations: { citizen: user._id, code, state: 'booked', bookedAt: new Date() } } }, { new: true });
  } catch (error) { await BookingClaim.deleteOne({ code }); throw error; }
  if (!saved) { await BookingClaim.deleteOne({ code }); throw new ApiError(409, 'Kontenjan dolu, saat kapalı veya mevcut kaydınız bulunuyor.', 'BOOKING_CONFLICT'); }
  await deliver(user.id, 'Rezervasyon kaydedildi', `${saved.title} · ${saved.startAt.toISOString()}`, { eventKey: `booking:${code}` });
  const remindAt = new Date(saved.startAt.getTime() - 3600000);
  if (remindAt > new Date()) await deliver(user.id, 'Yaklaşan randevu / etkinlik', saved.title, { eventKey: `reminder:${code}`, scheduledAt: remindAt });
  return slotDto(saved, user.id);
}
export function bookingToken(slot, reservation) {
  return jwt.sign({ code: reservation.code, slot: String(slot._id), purpose: 'booking-check-in' }, env.accessSecret,
    { algorithm: 'HS256', issuer: 'akilli-bayat-booking', audience: 'staff-check-in', expiresIn: '5m' });
}
