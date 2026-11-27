import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__isolated_no_env__', AKILLI_BAYAT_DEMO: '1',
  JWT_ACCESS_SECRET: 'demo-test-access-secret-isolated-123456', JWT_REFRESH_SECRET: 'demo-test-refresh-secret-isolated-123456',
  MFA_REQUIRED_ROLES: '', TRUST_PROXY: '0', TRUSTED_PROXY_IPS: '', CORS_ORIGINS: '', MONGODB_TLS: '0' });
let mongo, mongoose, request, seedDemo, demoInventory, accounts, users, departments, OperationRecord, storage, tokens = {};
const auth = index => ({ Authorization: `Bearer ${tokens[index]}` });
before(async () => {
  storage = await mkdtemp(path.join(os.tmpdir(), 'bayat-operation-test-')); process.env.PRIVATE_STORAGE_PATH = storage; process.env.MALWARE_SCANNER_PATH = '';
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('akilli_bayat_demo_v270');
  ({ default: mongoose } = await import('mongoose'));
  const db = await import('../src/config/database.js'); await db.connectDatabase();
  const demo = await import('../src/services/demo-data.js'); ({ seedDemo, demoInventory } = demo); accounts = demo.makeDemoAccounts();
  assert.equal(accounts.length, 40);
  const inventory = await seedDemo(accounts);
  assert.equal(inventory.total, 1415); assert.deepEqual(inventory.counts, { users: 40, departments: 15, requests: 200, notifications: 150, audit: 300, applications: 150, incoming: 100, outgoing: 100, tasks: 120, animals: 50, veterinary: 75, agriculture: 30, tourism: 30, announcements: 25, events: 20, surveys: 10 });
  const { app } = await import('../src/app.js'); request = (await import('supertest')).default(app);
  const { User } = await import('../src/models/user.js'); users = await Promise.all(accounts.map(account => User.findOne({ email: account.email })));
  const { Department } = await import('../src/models/department.js'); departments = await Department.find();
  ({ OperationRecord } = await import('../src/models/operation-record.js'));
});
after(async () => { if (mongoose) await mongoose.disconnect(); if (mongo) await mongo.stop(); if (storage && path.dirname(storage) === path.resolve(os.tmpdir()) && path.basename(storage).startsWith('bayat-operation-test-')) await rm(storage, { recursive: true, force: true }); });
it('tam 1.415 ilişkili kurgusal kayıt üretir; seed tekrarında kayıtları/parolaları değiştirmez', async () => {
  const before = await demoInventory(); await seedDemo(accounts); assert.deepEqual(await demoInventory(), before);
  const { MunicipalityRequest } = await import('../src/models/municipality-request.js');
  for (const item of await MunicipalityRequest.find().populate('citizen department assignedStaff')) {
    assert.equal(item.citizen.role, 'citizen'); assert.equal(String(item.assignedStaff.department), String(item.department._id));
    assert.equal(item.location.coordinates.length, 2);
  }
  for (const item of await OperationRecord.find({ kind: 'veterinary' })) assert.ok(await OperationRecord.exists({ _id: item.details.animalId, kind: 'animal', department: item.department }));
});
it('demo seed üretim modunu ve yanlış veritabanını reddeder', async () => {
  process.env.AKILLI_BAYAT_DEMO = '0'; await assert.rejects(seedDemo(accounts), /Demo seed/u); process.env.AKILLI_BAYAT_DEMO = '1';
  process.env.NODE_ENV = 'production'; await assert.rejects(seedDemo(accounts), /Demo seed/u); process.env.NODE_ENV = 'test';
});
it('farklı rol hesapları gerçek parolayla giriş yapar; demo sağlık etiketi doğru görünür', async () => {
  for (const index of [0, 1, 2, 3, 8, 18, 23, 33, 34, 35, 36]) {
    const response = await request.post('/api/v1/auth/admin/login').send({ identifier: accounts[index].email, password: accounts[index].password }).expect(200);
    assert.equal(response.body.data.user.role, accounts[index].role);
    assert.equal(response.body.data.user.mustChangePassword, true);
    const gated = await request.get('/api/v1/admin/operations/records').set({ Authorization: `Bearer ${response.body.data.accessToken}` }).expect(403);
    assert.equal(gated.body.code, 'PASSWORD_CHANGE_REQUIRED');
    const nextPassword = accounts[index].password + '2';
    const rotated = await request.patch('/api/v1/profile/password').set({ Authorization: `Bearer ${response.body.data.accessToken}` })
      .send({ currentPassword: accounts[index].password, newPassword: nextPassword }).expect(200);
    accounts[index].password = nextPassword; tokens[index] = rotated.body.data.accessToken;
  }
  const response = await request.get('/api/v1/health').expect(200); assert.equal(response.body.data.demo, true);
  await request.post('/api/v1/auth/admin/login').send({ identifier: accounts[37].email, password: accounts[37].password }).expect(401);
});
it('başkan yardımcısı yalnız sorumlu müdürlükleri görür; personel yalnız kendi işlerini görür', async () => {
  const vice = await request.get('/api/v1/admin/operations/records?limit=100').set(auth(2)).expect(200);
  assert.ok(vice.body.data.items.every(item => users[2].managedDepartments.some(value => String(value) === item.department._id)));
  const staff = await request.get('/api/v1/admin/operations/records?limit=100').set(auth(18)).expect(200);
  assert.ok(staff.body.data.items.every(item => item.assignedStaff._id === String(users[18]._id)));
  const foreign = await OperationRecord.findOne({ department: { $nin: users[2].managedDepartments } });
  await request.get(`/api/v1/admin/operations/records/${foreign.id}`).set(auth(2)).expect(404);
  await request.get('/api/v1/admin/operations/records').expect(401);
});
it('arama/sıralama/sayfalama/özet gerçek kayıtlarla tutarlıdır', async () => {
  const first = await request.get('/api/v1/admin/operations/records?kind=incoming&limit=10').set(auth(0)).expect(200);
  const second = await request.get('/api/v1/admin/operations/records?kind=incoming&limit=10&page=2').set(auth(0)).expect(200);
  assert.equal(first.body.data.total, 100); assert.equal(first.body.data.pages, 10);
  assert.equal(new Set([...first.body.data.items, ...second.body.data.items].map(item => item._id)).size, 20);
  const summary = await request.get('/api/v1/admin/operations/summary?kind=incoming').set(auth(0)).expect(200);
  assert.equal(summary.body.data.statuses.reduce((total, row) => total + row.count, 0), 100);
  await request.get('/api/v1/admin/operations/records?limit=5000').set(auth(0)).expect(400);
});
it('iki kademeli evrak onayı sıra, yeniden doğrulama ve revizyon kontrolüyle tamamlanır', async () => {
  const response = await request.post('/api/v1/admin/operations/records').set(auth(33)).send({ kind: 'incoming', title: 'Test resmi yazı', description: 'Otomatik kabul testi için kurgusal resmi yazı.', department: String(users[33].department),
    details: { correspondent: 'Kurgusal Kurum', documentDate: new Date().toISOString(), confidentiality: 'normal' } }).expect(201);
  const id = response.body.data._id;
  const act = (index, body, status = 200) => request.post(`/api/v1/admin/operations/records/${id}/actions`).set(auth(index)).send(body).expect(status);
  await act(33, { action: 'submit', revision: 0, approvers: [String(users[8]._id), String(users[1]._id)] });
  await act(8, { action: 'approve', revision: 1 }, 403);
  for (const index of [8, 1]) await request.post('/api/v1/auth/reauthenticate').set(auth(index)).send({ password: accounts[index].password }).expect(200);
  await act(1, { action: 'approve', revision: 1 }, 403);
  await act(8, { action: 'approve', revision: 1 });
  await act(1, { action: 'approve', revision: 1 }, 409);
  const completed = await act(1, { action: 'approve', revision: 2 });
  assert.equal(completed.body.data.status, 'completed'); assert.equal(completed.body.data.history.length, 4);
  assert.ok(completed.body.data.approvals.every(step => step.status === 'approved'));
  await request.patch(`/api/v1/admin/operations/records/${id}`).set(auth(33)).send({ revision: 3, title: 'Onaydan sonra değişiklik' }).expect(409);
});
it('salt-okunur/danışma yetki yükseltemez; modül alanları ve müdürlük ataması doğrulanır', async () => {
  const body = { kind: 'task', title: 'Deneme görevi', description: 'Kurgusal görev doğrulama testi.', department: String(users[3].department), details: { workType: 'Bakım', estimatedHours: 3 } };
  await request.post('/api/v1/admin/operations/records').set(auth(36)).send(body).expect(403);
  await request.post('/api/v1/admin/operations/records').set(auth(34)).send(body).expect(403);
  await request.post('/api/v1/admin/operations/records').set(auth(3)).send({ ...body, department: String(users[8].department) }).expect(403);
  await request.post('/api/v1/admin/operations/records').set(auth(3)).send({ ...body, details: { workType: 'Bakım', estimatedHours: -1 } }).expect(400);
  const saved = await request.post('/api/v1/admin/operations/records').set(auth(3)).send(body).expect(201);
  await request.patch(`/api/v1/admin/operations/records/${saved.body.data._id}`).set(auth(3)).send({ revision: 0, title: 'Düzenlenmiş görev' }).expect(200);
  await request.patch(`/api/v1/admin/operations/records/${saved.body.data._id}`).set(auth(3)).send({ revision: 0, title: 'Eski değişiklik' }).expect(409);
});
it('dinamik rol izinleri yeniden doğrulama ister, tavanı aşamaz ve açık oturuma hemen uygulanır', async () => {
  const list = await request.get('/api/v1/admin/role-policies').set(auth(0)).expect(200);
  const manager = list.body.data.find(item => item.role === 'manager');
  const body = { permissions: manager.permissions.filter(item => item !== 'operations.read'), reason: 'Otomatik rol sınırı doğrulaması', confirmed: true };
  await request.put('/api/v1/admin/role-policies/manager').set(auth(0)).send(body).expect(403);
  await request.post('/api/v1/auth/reauthenticate').set(auth(0)).send({ password: accounts[0].password }).expect(200);
  await request.put('/api/v1/admin/role-policies/manager').set(auth(0)).send({ ...body, permissions: ['*'] }).expect(400);
  await request.put('/api/v1/admin/role-policies/manager').set(auth(3)).send(body).expect(403);
  await request.put('/api/v1/admin/role-policies/manager').set(auth(0)).send(body).expect(200);
  await request.get('/api/v1/admin/operations/records').set(auth(3)).expect(403);
  await request.put('/api/v1/admin/role-policies/manager').set(auth(0)).send({ ...body, permissions: manager.permissions }).expect(200);
  await request.get('/api/v1/admin/operations/records').set(auth(3)).expect(200);
});
it('saha haritası rol kapsamını ve konum veri minimizasyonunu korur; alan kaydı/arşivleme çalışır', async () => {
  const full = await request.get('/api/v1/admin/field-map').set(auth(0)).expect(200);
  assert.equal(full.body.data.total, 200); assert.equal(full.body.data.items.length, 200);
  assert.ok(full.body.data.items.every(item => !item.citizen && !item.address && !item.description));
  const scoped = await request.get('/api/v1/admin/field-map').set(auth(18)).expect(200);
  assert.ok(scoped.body.data.total > 0 && scoped.body.data.total < 200);
  const polygon = { name: 'Test çalışma alanı', coordinates: [[34.25,40.64],[34.26,40.64],[34.26,40.65],[34.25,40.64]] };
  await request.post('/api/v1/admin/field-map/regions').set(auth(18)).send(polygon).expect(403);
  await request.post('/api/v1/admin/field-map/regions').set(auth(0)).send({ ...polygon, coordinates: polygon.coordinates.slice(0,3) }).expect(400);
  const region = await request.post('/api/v1/admin/field-map/regions').set(auth(0)).send(polygon).expect(201);
  await request.delete('/api/v1/admin/field-map/regions/' + region.body.data._id).set(auth(0)).expect(200);
});
it('evrak eki gerçek dosya türünü, karantinayı, müdürlük kapsamını ve onay kilidini korur', async () => {
  const item = await OperationRecord.findOne({ kind: 'incoming', department: users[33].department, status: 'draft' });
  const base = `/api/v1/admin/operations/records/${item.id}/attachments`;
  await request.post(base).set(auth(33)).attach('file', Buffer.from('not-pdf'), { filename: 'fake.pdf', contentType: 'application/pdf' }).expect(415);
  const uploaded = await request.post(base).set(auth(33)).attach('file', Buffer.from('%PDF-1.7\nIsolated test\n%%EOF'), { filename: 'test.pdf', contentType: 'application/pdf' }).expect(201);
  assert.equal(uploaded.body.data.scanStatus, 'pending');
  await request.get(`/api/v1/files/${uploaded.body.data._id}/download`).set(auth(33)).expect(423);
  await request.get(`/api/v1/files/${uploaded.body.data._id}`).set(auth(3)).expect(404);
  await request.post(`/api/v1/admin/operations/records/${item.id}/actions`).set(auth(33)).send({ action: 'submit', revision: item.revision, approvers: [String(users[8]._id)] }).expect(200);
  await request.delete(`/api/v1/files/${uploaded.body.data._id}`).set(auth(33)).expect(409);
});
