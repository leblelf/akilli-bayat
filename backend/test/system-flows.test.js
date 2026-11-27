import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__isolated_no_env__',
  JWT_ACCESS_SECRET: 'isolated-system-access-secret-for-tests', JWT_REFRESH_SECRET: 'isolated-system-refresh-secret-for-tests',
  JWT_REFRESH_TTL_DAYS: '30', JWT_ACCESS_TTL: '10m', MFA_REQUIRED_ROLES: '', CORS_ORIGINS: 'https://citizen.example',
  MALWARE_SCANNER_PATH: '', TRUSTED_PROXY_IPS: '', TRUST_PROXY: '0' });
let mongo, storage, request, disconnect, FileRecord, NotificationCampaign, NotificationReceipt, queue,
  admin, citizen, own, foreign, fileId, notificationId, tokens = {};
const auth = role => ({ Authorization: 'Bearer ' + tokens[role] });
const pdf = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n');
before(async () => {
  storage = await mkdtemp(path.join(os.tmpdir(), 'akilli-bayat-system-test-')); process.env.PRIVATE_STORAGE_PATH = storage;
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri();
  const db = await import('../src/config/database.js'); disconnect = db.disconnectDatabase; await db.connectDatabase();
  const { app } = await import('../src/app.js'); request = (await import('supertest')).default(app);
  const { User } = await import('../src/models/user.js');
  const { MunicipalityRequest } = await import('../src/models/municipality-request.js');
  ({ FileRecord } = await import('../src/models/file.js'));
  ({ NotificationCampaign } = await import('../src/models/notification-campaign.js'));
  ({ NotificationReceipt } = await import('../src/models/notification-receipt.js'));
  ({ queueRequestStatusNotification: queue } = await import('../src/services/in-app-notifications.js'));
  const { Department } = await import('../src/models/department.js');
  const department = await Department.create({ name: 'Test Fen İşleri', code: 'TEST-FEN' });
  const department2 = await Department.create({ name: 'Test Su Birimi', code: 'TEST-SU' });
  const make = (role, more = {}) => User.create({ firstName: 'Test', lastName: role, role, passwordHash: 'isolated-only', ...more });
  admin = await make('superAdmin'); citizen = await make('citizen');
  const stranger = await make('citizen'), manager = await make('manager', { department: department.id });
  const { issueSession } = await import('../src/services/auth-service.js');
  for (const [key, user] of Object.entries({ admin, citizen, stranger, manager })) tokens[key] = (await issueSession(user, { headers: {}, ip: '127.0.0.1' })).accessToken;
  const base = { category: 'roadDamage', title: 'Yol onarım talebi', description: 'Test yol yüzeyinde bakım gerekiyor.',
    address: 'Test Caddesi', location: { type: 'Point', coordinates: [34.258556, 40.642577] } };
  own = await MunicipalityRequest.create({ ...base, clientRequestId: 'own', trackingNumber: 'BYT-2026-OWN123', citizen: citizen.id, neighborhood: '=TESTFORMULA()', department: department.id });
  foreign = await MunicipalityRequest.create({ ...base, clientRequestId: 'foreign', trackingNumber: 'BYT-2026-FORE12', citizen: stranger.id, neighborhood: 'Yabancı Mahalle', department: department2.id });
  await Promise.all([FileRecord.init(), NotificationCampaign.init(), NotificationReceipt.init()]);
});
after(async () => {
  if (disconnect) await disconnect(); if (mongo) await mongo.stop();
  if (storage && path.dirname(storage) === os.tmpdir() && path.basename(storage).startsWith('akilli-bayat-system-test-')) await rm(storage, { recursive: true });
});
describe('Dosya, ayar, bildirim ve rapor akışları', () => {
  it('sürümlü API güvenlik başlıklarıyla yanıtlar', async () => {
    const r = await request.get('/api/v1/health').expect(200);
    assert.equal(r.headers['x-content-type-options'], 'nosniff'); assert.ok(r.headers['x-request-id']);
    assert.equal(r.headers['cache-control'], 'no-store'); assert.equal(r.headers['x-powered-by'], undefined);
  });
  it('CORS allowlist ve NoSQL anahtar denetimini uygular', async () => {
    await request.get('/api/health').set('Origin', 'https://evil.example').expect(403);
    await request.get('/api/health').set('Origin', 'https://citizen.example').expect(200);
    await request.post('/api/auth/citizen/login').send({ identifier: { $ne: null }, password: 'whatever' }).expect(400);
  });
  it('ayar erişimini yetkili yöneticiyle sınırlar', async () => {
    await request.get('/api/admin/settings').expect(401);
    await request.patch('/api/admin/settings').set(auth('citizen')).send({ municipalityName: 'Başka' }).expect(403);
    await request.patch('/api/admin/settings').set(auth('manager')).send({ municipalityName: 'Başka' }).expect(403);
  });
  it('ayarları kalıcı saklar ve kısmi düzenlemede iç alanları korur', async () => {
    await request.patch('/api/admin/settings').set(auth('admin')).send({ contact: { phone: '03640000000', address: 'Test Sokak' }, appearance: { defaultTheme: 'dark', pageSize: 50 } }).expect(200);
    await request.patch('/api/admin/settings').set(auth('admin')).send({ contact: { email: 'test@example.com' } }).expect(200);
    const r = await request.get('/api/admin/settings').set(auth('admin')).expect(200);
    assert.equal(r.body.data.contact.phone, '03640000000'); assert.equal(r.body.data.appearance.pageSize, 50);
    await request.patch('/api/admin/settings').set(auth('admin')).send({ jwtSecret: 'unsafe' }).expect(400);
  });
  it('PDF dosyasını gerçekten kaydeder, tarayıcı yoksa karantinaya alır', async () => {
    const r = await request.post(`/api/requests/${own.id}/attachments`).set(auth('citizen')).attach('file', pdf, { filename: 'belge.pdf', contentType: 'application/pdf' }).expect(201);
    fileId = r.body.data._id; assert.equal(r.body.data.scanStatus, 'pending'); assert.equal(r.body.data.storageKey, undefined);
    assert.equal(await FileRecord.countDocuments({ request: own.id }), 1);
  });
  it('yabancı başvuruya dosya ekleme ve dosya listeleme engellenir', async () => {
    await request.get(`/api/requests/${own.id}/attachments`).set(auth('stranger')).expect(404);
    await request.post(`/api/requests/${foreign.id}/attachments`).set(auth('citizen')).attach('file', pdf, 'test.pdf').expect(404);
  });
  it('metadata/indirme için tekrar nesne yetkisi ve tarama kontrolü yapar', async () => {
    await request.get(`/api/files/${fileId}`).set(auth('stranger')).expect(404);
    await request.get(`/api/files/${fileId}/download`).set(auth('stranger')).expect(404);
    await request.get(`/api/files/${fileId}/download`).set(auth('citizen')).expect(423);
  });
  it('sahte MIME türü, çalıştırılabilir içerik ve büyük dosya reddedilir', async () => {
    await request.post(`/api/requests/${own.id}/attachments`).set(auth('citizen')).attach('file', Buffer.from('MZ unsafe'), { filename: 'a.png', contentType: 'image/png' }).expect(415);
    await request.post(`/api/requests/${own.id}/attachments`).set(auth('citizen')).attach('file', pdf, { filename: 'a.png', contentType: 'image/png' }).expect(415);
    await request.post(`/api/requests/${own.id}/attachments`).set(auth('citizen')).attach('file', Buffer.alloc(10485761), { filename: 'large.pdf', contentType: 'application/pdf' }).expect(413);
  });
  it('yalnız temiz dosyayı attachment olarak indirir, yumuşak silmeyi korur', async () => {
    // Tarama sonucu yalnızca geçici test veritabanında simüle edilir.
    await FileRecord.updateOne({ _id: fileId }, { $set: { scanStatus: 'clean' } });
    const r = await request.get(`/api/files/${fileId}/download`).set(auth('citizen')).expect(200);
    assert.match(r.headers['content-disposition'], /^attachment;/u);
    await request.delete(`/api/files/${fileId}`).set(auth('citizen')).expect(200);
    await request.get(`/api/files/${fileId}`).set(auth('citizen')).expect(404);
    assert.ok((await FileRecord.findById(fileId)).deletedAt);
  });
  it('aynı durum olayı bildirim kuyruğunda çoğalmaz', async () => {
    await queue(own, admin.id); await queue(own, admin.id);
    assert.equal(await NotificationCampaign.countDocuments({ target: 'users', users: citizen.id }), 1);
  });
  it('bildirim alıcılarını gizler, okundu bilgisi kullanıcıya ait kalır', async () => {
    const r = await request.get('/api/citizen/notifications').set(auth('citizen')).expect(200);
    notificationId = r.body.data[0]._id; assert.equal(r.body.data[0].users, undefined); assert.equal(r.body.data[0].isRead, false);
    const other = await request.get('/api/citizen/notifications').set(auth('stranger')).expect(200); assert.equal(other.body.data.length, 0);
    await request.post(`/api/citizen/notifications/${notificationId}/read`).set(auth('stranger')).expect(404);
    for (let n = 0; n < 2; n++) await request.post(`/api/citizen/notifications/${notificationId}/read`).set(auth('citizen')).expect(200);
    assert.equal(await NotificationReceipt.countDocuments({ user: citizen.id }), 1);
    const read = await request.get('/api/citizen/notifications').set(auth('citizen')).expect(200); assert.equal(read.body.data[0].isRead, true);
    await request.post('/api/citizen/notifications/read-all').set(auth('citizen')).expect(200);
  });
  it('vadesi gelen planlı bildirimi yerel kuyruğa alır, push gönderildi saymaz', async () => {
    const item = await NotificationCampaign.create({ title: 'Planlı test', message: 'Kuyruk kaydı', target: 'all', createdBy: admin.id, status: 'scheduled', scheduledAt: new Date(Date.now() - 1000) });
    const r = await request.get('/api/citizen/notifications').set(auth('citizen')).expect(200);
    assert.ok(r.body.data.some(x => x._id === item.id)); assert.equal((await NotificationCampaign.findById(item.id)).status, 'queued');
  });
  it('bildirim tercihi saklanır ve başvuru güncellemelerini gelen kutusunda sınırlar', async () => {
    await request.patch('/api/citizen/preferences').set(auth('citizen')).send({ requestUpdates: false }).expect(200);
    const r = await request.get('/api/citizen/notifications').set(auth('citizen')).expect(200);
    assert.ok(!r.body.data.some(item => item._id === notificationId));
    await request.patch('/api/citizen/preferences').set(auth('citizen')).send({ requestUpdates: true }).expect(200);
  });
  it('CSV raporu müdürlük kapsamını korur, kişisel bilgi ve formül enjeksiyonunu engeller', async () => {
    const r = await request.get('/api/admin/reports/export.csv').set(auth('manager')).expect(200);
    assert.match(r.text, /'=TESTFORMULA\(\)/u); assert.doesNotMatch(r.text, /Yabancı Mahalle|example\.test/u);
    await request.get('/api/admin/reports/export.csv').set(auth('citizen')).expect(403);
  });
  it('CSV tarih filtresi ve ters aralık doğrulaması çalışır', async () => {
    await request.get('/api/admin/reports/export.csv?from=2026-01-02&to=2026-01-01').set(auth('admin')).expect(400);
    const r = await request.get('/api/admin/reports/export.csv?to=2000-01-01').set(auth('admin')).expect(200); assert.doesNotMatch(r.text, /TESTFORMULA/u);
  });
});
