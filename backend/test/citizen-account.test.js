import assert from 'node:assert/strict';
import { before, beforeEach, after, test } from 'node:test';
import crypto from 'node:crypto';
import request from 'supertest';
import sharp from 'sharp';
import { encodeCBOR } from '@levischuck/tiny-cbor';
import { generateVAPIDKeys } from 'web-push';
import { MongoMemoryServer } from 'mongodb-memory-server';

Object.assign(process.env, { NODE_ENV: 'test', AKILLI_BAYAT_DEMO: '1', DOTENV_CONFIG_PATH: '__isolated_no_env__',
  JWT_ACCESS_SECRET: 'account-test-access-12345678901234567890', JWT_REFRESH_SECRET: 'account-test-refresh-12345678901234567890',
  MFA_REQUIRED_ROLES: '', SECURITY_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64'),
  CORS_ORIGINS: 'https://citizen.example', PASSKEY_ORIGIN: 'https://citizen.example', PASSKEY_RP_ID: 'citizen.example',
  TRUSTED_PROXY_IPS: '127.0.0.1,::1,::ffff:127.0.0.1', TRUST_PROXY: '0' });
let mongo, db, api, User, account, other, models, env, ip = 1;
const password = 'CitizenAccount123!';
const owner = call => call.set('Authorization', 'Bearer ' + account.token);
const web = call => call.set('Origin', 'https://citizen.example').set('X-Bayat-Web', '1').set('X-Forwarded-Proto', 'https').set('X-Forwarded-For', '203.0.113.' + ip).set('Sec-Fetch-Site', 'same-origin');
const pk = '/api/v1/auth/passkeys';
const cookie = result => result.headers['set-cookie'].find(s => s.startsWith('__Host-bayat-passkey=')).split(';')[0];
beforeEach(() => { ip++; });
before(async () => {
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('akilli_bayat_demo_v270');
  db = await import('../src/config/database.js'); await db.connectDatabase();
  api = request((await import('../src/app.js')).app); ({ User } = await import('../src/models/user.js'));
  models = await import('../src/models/citizen-security.js'); ({ env } = await import('../src/config/env.js'));
  await Promise.all(Object.values(models).map(m => m.init()));
  const passwordHash = await User.hashPassword(password);
  for (const label of ['one', 'other']) {
    const user = await User.create({ firstName: 'Deneme', lastName: label, email: label + '@example.com', passwordHash, role: 'citizen' });
    const result = await api.post('/api/v1/auth/citizen/login').send({ identifier: user.email, password });
    assert.equal(result.status, 200); const value = { user, token: result.body.data.accessToken };
    if (label === 'one') account = value; else other = value;
  }
});
after(async () => { await db?.disconnectDatabase(); await mongo?.stop(); });

test('profile photo is normalized, private, bounded and removable', async () => {
  const png = await sharp({ create: { width: 1000, height: 600, channels: 3, background: '#1976d2' } }).png().toBuffer();
  const put = await owner(api.put('/api/v1/profile/avatar')).attach('photo', png, { filename: 'private-location.png', contentType: 'image/png' });
  assert.equal(put.status, 200, JSON.stringify(put.body)); assert.equal(put.body.data.hasAvatar, true);
  assert.equal((await api.get('/api/v1/profile/avatar')).status, 401);
  assert.equal((await api.get('/api/v1/profile/avatar').set('Authorization', 'Bearer ' + other.token)).status, 404);
  const get = await owner(api.get('/api/v1/profile/avatar')); assert.equal(get.status, 200); assert.equal(get.headers['cache-control'], 'no-store');
  const bytes = Buffer.from(get.body.data.image.split(',')[1], 'base64');
  const meta = await sharp(bytes).metadata(); assert.equal(meta.format, 'webp'); assert.equal(meta.width, 512); assert.equal(meta.height, 512); assert.equal(meta.exif, undefined);
  assert.equal((await owner(api.put('/api/v1/profile/avatar')).attach('photo', Buffer.from('<svg onload="alert(1)"></svg>'), { filename: 'photo.png', contentType: 'image/png' })).status, 400);
  assert.equal((await owner(api.put('/api/v1/profile/avatar')).attach('photo', Buffer.alloc(3 * 1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' })).status, 413);
  assert.equal((await owner(api.delete('/api/v1/profile/avatar'))).body.data.hasAvatar, false);
  assert.equal((await owner(api.get('/api/v1/profile/avatar'))).status, 404);
});

test('channel consent is opt-in and partial preference updates preserve other choices', async () => {
  assert.equal((await owner(api.patch('/api/v1/profile')).send({ firstName: 'Deneme', address: '' })).status, 200);
  let user = (await owner(api.get('/api/v1/profile'))).body.data; assert.equal(user.notificationChannels.push, false);
  assert.equal((await owner(api.patch('/api/v1/profile')).send({ notificationChannels: { push: true, email: true }, accessibility: { largeText: true } })).status, 200);
  user = (await owner(api.patch('/api/v1/profile')).send({ notificationChannels: { email: false }, accessibility: { reducedMotion: true } })).body.data;
  assert.equal(user.notificationChannels.push, true); assert.equal(user.notificationChannels.email, false); assert.equal(user.accessibility.largeText, true);
  assert.equal((await owner(api.patch('/api/v1/profile')).send({ notificationChannels: { inApp: false } })).status, 400);
  const { CitizenDelivery } = await import('../src/models/citizen-platform.js');
  const item = await CitizenDelivery.create({ citizen: account.user.id, channel: 'email', title: 'Consent test' });
  await (await import('../src/services/delivery-queue.js')).processDeliveryQueue();
  assert.equal((await CitizenDelivery.findById(item.id)).provider, 'preferences');
});

test('web push rejects HTTP, arbitrary URLs, cross-account subscription and malformed keys', async () => {
  Object.assign(env.push, generateVAPIDKeys(), { subject: 'mailto:test@example.com' });
  const endpoint = 'https://fcm.googleapis.com/fcm/send/isolated-test';
  const keys = { p256dh: crypto.createECDH('prime256v1').generateKeys().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') };
  const path = '/api/v1/citizen/push/subscription';
  assert.equal((await owner(api.post(path)).send({ endpoint, keys })).status, 400);
  for (const bad of ['https://127.0.0.1/private', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:444/x', 'http://fcm.googleapis.com/x'])
    assert.equal((await web(owner(api.post(path))).send({ endpoint: bad, keys })).status, 400);
  assert.equal((await web(owner(api.post(path))).send({ endpoint, keys })).status, 201);
  assert.equal((await web(api.post(path).set('Authorization', 'Bearer ' + other.token)).send({ endpoint, keys })).status, 409);
  assert.equal((await web(owner(api.post(path))).send({ endpoint, keys: { ...keys, auth: 'short' } })).status, 400);
  await web(api.delete(path).set('Authorization', 'Bearer ' + other.token)).send({ endpoint });
  assert.equal(await models.WebPushSubscription.countDocuments({ citizen: account.user.id }), 1);
  await web(owner(api.delete(path))).send({ endpoint });
  assert.equal(await models.WebPushSubscription.countDocuments({ citizen: account.user.id }), 0);
});

// A software authenticator signs real WebAuthn messages. No verification mock or bypass.
function authenticator() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' }), id = crypto.randomBytes(24);
  const cose = encodeCBOR(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, 'base64url')], [-3, Buffer.from(jwk.y, 'base64url')]]));
  const base = { id: id.toString('base64url'), rawId: id.toString('base64url'), type: 'public-key', clientExtensionResults: {} };
  const client = (challenge, type, origin = 'https://citizen.example') => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const data = (flags, counter = 0) => { const count = Buffer.alloc(4); count.writeUInt32BE(counter); return Buffer.concat([crypto.createHash('sha256').update('citizen.example').digest(), Buffer.from([flags]), count]); };
  return { id: base.id, registration(challenge, origin) {
    const length = Buffer.alloc(2); length.writeUInt16BE(id.length);
    return { ...base, response: { clientDataJSON: client(challenge, 'webauthn.create', origin).toString('base64url'), transports: ['internal'],
      attestationObject: Buffer.from(encodeCBOR(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', Buffer.concat([data(69), Buffer.alloc(16), length, id, cose])]]))).toString('base64url') } };
  }, authentication(challenge, userHandle, counter, { origin, uv = true } = {}) {
    const cd = client(challenge, 'webauthn.get', origin), ad = data(uv ? 5 : 1, counter);
    return { ...base, response: { clientDataJSON: cd.toString('base64url'), authenticatorData: ad.toString('base64url'), userHandle,
      signature: crypto.sign('sha256', Buffer.concat([ad, crypto.createHash('sha256').update(cd).digest()]), privateKey).toString('base64url') } };
  } };
}
let key, handle;
async function reauthenticate() { const r = await owner(api.post('/api/v1/auth/reauthenticate')).send({ password }); assert.equal(r.status, 200); }
async function registerOptions() { return web(owner(api.post(pk + '/register/options'))).send({}); }
test('passkey registration requires HTTPS, origin, password reauthentication and a one-use challenge', async () => {
  assert.equal((await owner(api.post(pk + '/register/options')).send({})).status, 403);
  assert.equal((await registerOptions()).status, 403);
  await reauthenticate();
  const begin = await registerOptions(); assert.equal(begin.status, 200); key = authenticator(); handle = begin.body.data.options.user.id;
  const payload = { challengeId: begin.body.data.challengeId, name: 'Test cihazı', response: key.registration(begin.body.data.options.challenge) };
  const missing = await web(owner(api.post(pk + '/register/verify'))).send(payload); assert.equal(missing.status, 400);
  const done = await web(owner(api.post(pk + '/register/verify'))).set('Cookie', cookie(begin)).send(payload);
  assert.equal(done.status, 201, JSON.stringify(done.body));
  assert.equal((await web(owner(api.post(pk + '/register/verify'))).set('Cookie', cookie(begin)).send(payload)).status, 400);
  const listed = await web(owner(api.get(pk))); assert.equal(listed.body.data.length, 1); assert.equal(listed.body.data[0].publicKey, undefined);
  assert.equal((await web(api.get(pk).set('Authorization', 'Bearer ' + other.token))).body.data.length, 0);
});
async function assertion(counter, changes = {}) {
  const begin = await web(api.post(pk + '/login/options')).send({}); assert.equal(begin.status, 200);
  const payload = { challengeId: begin.body.data.challengeId, remember: true, response: key.authentication(begin.body.data.options.challenge, handle, counter, changes) };
  return { call: () => web(api.post(pk + '/login/verify')).set('Cookie', cookie(begin)).send(payload), payload };
}
test('real WebAuthn signature logs in with secure cookie; replay, wrong origin and missing UV fail', async () => {
  const a = await assertion(1); const done = await a.call(); assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.ok(done.body.data.accessToken); assert.equal(done.body.data.refreshToken, undefined);
  assert.ok(done.headers['set-cookie'].some(s => s.includes('__Host-bayat-refresh=') && s.includes('HttpOnly') && s.includes('Secure')));
  assert.equal((await a.call()).status, 400);
  assert.equal((await (await assertion(1)).call()).status, 400);
  assert.equal((await (await assertion(2, { origin: 'https://evil.example' })).call()).status, 400);
  assert.equal((await (await assertion(2, { uv: false })).call()).status, 400);
});
test('passkey cannot bypass TOTP, account status or another citizen deletion scope', async () => {
  await User.updateOne({ _id: account.user.id }, { $set: { mfaEnabled: true } });
  const done = await (await assertion(2)).call(); assert.equal(done.status, 200); assert.equal(done.body.data.mfaRequired, true); assert.equal(done.body.data.accessToken, undefined);
  await User.updateOne({ _id: account.user.id }, { $set: { mfaEnabled: false, isActive: false } });
  assert.equal((await (await assertion(3)).call()).status, 400);
  await User.updateOne({ _id: account.user.id }, { $set: { isActive: true } });
  await api.post('/api/v1/auth/reauthenticate').set('Authorization', 'Bearer ' + other.token).send({ password });
  assert.equal((await web(api.delete(pk + '/' + key.id).set('Authorization', 'Bearer ' + other.token))).status, 404);
  assert.equal((await web(owner(api.delete(pk + '/' + key.id)))).status, 204);
});
test('search pages all records, matches Turkish letters and respects publication and ownership', async () => {
  const { MunicipalityRequest } = await import('../src/models/municipality-request.js');
  const { ContentItem } = await import('../src/models/content-item.js');
  const records = Array.from({ length: 2105 }, (_, i) => ({ citizen: account.user._id, title: 'Çöp Işığı ' + i, clientRequestId: 'search-' + i, trackingNumber: 'SEARCH-' + i,
    status: 'received', deletedAt: null, createdAt: new Date(Date.now() - i * 1000), description: 'Yalıtılmış test', neighborhood: 'Merkez', address: 'Sokak' }));
  await MunicipalityRequest.collection.insertMany(records);
  await MunicipalityRequest.collection.insertOne({ ...records[0], _id: undefined, citizen: other.user._id, clientRequestId: 'other', trackingNumber: 'SEARCH-OTHER' });
  await ContentItem.create([{ title: 'Çöp Işığı yayımlanmış', type: 'news', status: 'published', targetAudience: 'citizens', createdBy: account.user._id },
    { title: 'Çöp Işığı gizli', type: 'news', status: 'draft', createdBy: account.user._id },
    { title: 'Çöp Işığı personel', type: 'news', status: 'published', targetAudience: 'staff', createdBy: account.user._id }]);
  const get = params => owner(api.get('/api/v1/citizen/platform/search').query({ q: 'cop isigi', ...params }));
  const all = await get({}); assert.equal(all.status, 200, JSON.stringify(all.body)); assert.equal(all.body.data.total, 2106); assert.equal(all.body.data.results.length, 20);
  const last = await get({ type: 'request', page: 106 }); assert.equal(last.body.data.total, 2105); assert.equal(last.body.data.results.length, 5); assert.equal(last.body.data.results.at(-1).summary, 'SEARCH-2104');
  const older = await get({ q: 'SEARCH-2104' }); assert.equal(older.body.data.total, 1);
  assert.equal((await get({ q: '.*' })).body.data.total, 0);
  assert.equal((await get({ from: '2026-11-21', to: '2026-11-20' })).status, 400);
  assert.equal((await get({ pageSize: 1000 })).status, 400);
});
test('errors use the saved account language and anonymous Accept-Language without raw Joi text', async () => {
  for (const language of ['tr', 'en', 'de', 'ru', 'ar', 'fr']) {
    const response = await api.get('/api/v1/profile').set('Accept-Language', language);
    assert.equal(response.status, 401); assert.equal(response.headers['content-language'], language); assert.ok(response.body.message.length > 10);
  }
  await owner(api.patch('/api/v1/profile')).send({ language: 'ar' });
  const invalid = await owner(api.patch('/api/v1/profile')).set('Accept-Language', 'de').send({ firstName: 'A' });
  assert.equal(invalid.status, 400); assert.equal(invalid.headers['content-language'], 'ar');
  assert.match(invalid.body.errors.firstName, /[\u0600-\u06ff]/);
  await owner(api.patch('/api/v1/profile')).send({ language: 'tr' });
});
