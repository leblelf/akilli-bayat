import crypto from 'node:crypto';
import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { WebPushSubscription } from '../models/citizen-security.js';
import { ApiError } from '../utils/api-error.js';

// Fixed public browser-provider hosts. Never fetch caller-supplied arbitrary URLs.
const hosts = new Set(['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']);
export const pushConfigured = () => Boolean(env.push.publicKey && env.push.privateKey && env.push.subject);
export function validateSubscription(value) {
  let url;
  try { url = new URL(value.endpoint); } catch { throw new ApiError(400, 'Bildirim aboneliği geçersiz.', 'PUSH_INVALID'); }
  if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.port || url.username || url.password || url.hash || value.endpoint.length > 2048 || url.pathname === '/')
    throw new ApiError(400, 'Bildirim sağlayıcısına izin verilmiyor.', 'PUSH_INVALID');
  for (const [field, length] of [['p256dh', 65], ['auth', 16]]) {
    if (!/^[\w-]+$/.test(value.keys?.[field] || '') || Buffer.from(value.keys[field], 'base64url').length !== length)
      throw new ApiError(400, 'Bildirim anahtarı geçersiz.', 'PUSH_INVALID');
  }
  return { endpoint: url.href, keys: { p256dh: value.keys.p256dh, auth: value.keys.auth } };
}
export const endpointHash = endpoint => crypto.createHash('sha256').update(endpoint).digest('hex');
export async function sendCitizenPush(item, language = 'tr') {
  if (!pushConfigured()) return { status: 'blocked', provider: 'not-configured', error: 'Web push sağlayıcısı yapılandırılmadı.' };
  const subscriptions = await WebPushSubscription.find({ citizen: item.citizen }).select('+subscription').limit(10);
  if (!subscriptions.length) return { status: 'blocked', provider: 'web-push', error: 'Bu hesap için tarayıcı bildirim izni ve aboneliği gerekli.' };
  let accepted = 0, failed = 0;
  for (const sub of subscriptions) {
    try {
      const subscription = validateSubscription(sub.subscription);
      // No request content, name, location, access token or other personal data on lock screens.
      await webpush.sendNotification(subscription, JSON.stringify({ type: 'inbox', tag: String(item.id), language: ['tr','en','de','ru','ar','fr'].includes(language) ? language : 'tr' }),
        { vapidDetails: env.push, TTL: 3600, urgency: 'normal', timeout: 10000 });
      accepted++;
    } catch (error) {
      if ([404, 410].includes(error.statusCode)) await WebPushSubscription.deleteOne({ _id: sub.id });
      else failed++;
    }
  }
  // Provider acceptance is not a delivery/read receipt. Do not retry a partial batch automatically.
  return accepted ? { status: 'submitted', provider: 'web-push', submittedAt: new Date(), error: failed ? 'Bazı cihazlarda gönderim doğrulanamadı; otomatik tekrar yapılmadı.' : '' }
    : { status: 'failed', provider: 'web-push', error: 'Hiçbir cihaz için gönderim kabulü doğrulanamadı.' };
}
