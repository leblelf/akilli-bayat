import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__isolated_inbox_test__', JWT_ACCESS_SECRET: 'isolated-inbox-access-secret-12345678', JWT_REFRESH_SECRET: 'isolated-inbox-refresh-secret-12345678', MFA_REQUIRED_ROLES: '', MONGODB_TLS: '0' });
let mongo, mongoose, request, NotificationCampaign, NotificationReceipt, OperationRecord, User, departmentA, departmentB;
const users = {}, tokens = {}, notices = {};
const as = (query, who = 'staffA') => query.set('Authorization', `Bearer ${tokens[who]}`);
before(async () => {
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('isolated_inbox_test');
  ({ default: mongoose } = await import('mongoose'));
  await (await import('../src/config/database.js')).connectDatabase();
  request = (await import('supertest')).default((await import('../src/app.js')).app);
  ({ User } = await import('../src/models/user.js'));
  const { Department } = await import('../src/models/department.js');
  const { Neighborhood } = await import('../src/models/neighborhood.js');
  ({ NotificationCampaign } = await import('../src/models/notification-campaign.js'));
  ({ NotificationReceipt } = await import('../src/models/notification-receipt.js'));
  ({ OperationRecord } = await import('../src/models/operation-record.js'));
  await Promise.all([User.init(), NotificationCampaign.init(), NotificationReceipt.init(), OperationRecord.init()]);
  [departmentA, departmentB] = await Department.create([{ name: 'Test Birim A', code: 'TEST_A' }, { name: 'Test Birim B', code: 'TEST_B' }]);
  await Neighborhood.create({ name: 'Merkez' });
  const hash = await User.hashPassword('IsolatedInboxFixture123!');
  const { issueSession } = await import('../src/services/session-service.js');
  for (const [key, values] of Object.entries({ superAdmin: { role: 'superAdmin' }, staffA: { role: 'staff', department: departmentA.id }, staffB: { role: 'staff', department: departmentB.id },
    vice: { role: 'vicePresident', managedDepartments: [departmentA.id] }, mukhtar: { role: 'mukhtar', neighborhood: 'Merkez' }, citizen: { role: 'citizen', neighborhood: 'Merkez' } })) {
    users[key] = await User.create({ firstName: 'Test', lastName: key, email: `${key.toLowerCase()}@inbox.invalid`, passwordHash: hash, mustChangePassword: false, ...values });
    tokens[key] = (await issueSession(users[key], { headers: { 'user-agent': 'isolated-inbox-test' }, ip: '127.0.0.1' })).accessToken;
  }
  const past = new Date(Date.now() - 60000);
  for (const [key, fields] of Object.entries({ staff: { target: 'staff' }, ownDepartment: { target: 'department', department: departmentA.id }, foreignDepartment: { target: 'department', department: departmentB.id },
    direct: { target: 'users', users: [users.staffA.id] }, otherUser: { target: 'users', users: [users.staffB.id] }, allCitizens: { target: 'all' },
    mukhtarAll: { target: 'mukhtar' }, mukhtarOwn: { target: 'mukhtar', neighborhoods: ['Merkez'] }, mukhtarOther: { target: 'mukhtar', neighborhoods: ['Başka Mahalle'] },
    scheduledDue: { target: 'staff', status: 'scheduled' }, future: { target: 'staff', scheduledAt: new Date(Date.now() + 86400000) },
    cancelled: { target: 'staff', status: 'cancelled' }, deleted: { target: 'staff', deletedAt: new Date() }, legacyWorkflow: { target: 'users', users: [users.staffA.id], eventKey: 'operation:legacy:1' } }))
    notices[key] = await NotificationCampaign.create({ title: key, message: 'Yalnız izole test bildirimi.', createdBy: users.superAdmin.id, status: 'queued', scheduledAt: past, ...fields });
});
after(async () => { if (mongoose) await mongoose.disconnect(); if (mongo) await mongo.stop(); });
it('personel kutusu oturum ister, vatandaşı reddeder ve yalnız hedeflenen bildirimleri gösterir', async () => {
  await request.get('/api/v1/admin/inbox').expect(401);
  await as(request.get('/api/v1/admin/inbox'), 'citizen').expect(403);
  const result = await as(request.get('/api/v1/admin/inbox')).expect(200);
  assert.deepEqual(result.body.data.items.map(x => x.title).sort(), ['direct', 'ownDepartment', 'scheduledDue', 'staff']);
  assert.equal(result.body.data.unreadCount, 4);
  for (const item of result.body.data.items) for (const field of ['users', 'createdBy', 'department', 'receipt', 'accessibleOperation', 'provider', 'eventKey']) assert.equal(Object.hasOwn(item, field), false);
  assert.equal((await NotificationCampaign.findById(notices.scheduledDue.id)).status, 'scheduled');
});
it('başkan yardımcısı ve muhtarın hedef kapsamı birbirinden ayrıdır', async () => {
  const vice = await as(request.get('/api/v1/admin/inbox'), 'vice').expect(200);
  assert.deepEqual(vice.body.data.items.map(x => x.title).sort(), ['ownDepartment', 'scheduledDue', 'staff']);
  const mukhtar = await as(request.get('/api/v1/admin/inbox'), 'mukhtar').expect(200);
  assert.deepEqual(mukhtar.body.data.items.map(x => x.title).sort(), ['mukhtarAll', 'mukhtarOwn']);
});
it('sayfalama, okunmamış filtresi ve okunma zamanı kalıcı ve eşzamanlı tekrarlar güvenlidir', async () => {
  const first = await as(request.get('/api/v1/admin/inbox?limit=2&page=1')).expect(200);
  const second = await as(request.get('/api/v1/admin/inbox?limit=2&page=2')).expect(200);
  assert.equal(new Set([...first.body.data.items, ...second.body.data.items].map(x => x._id)).size, 4);
  const mark = () => as(request.post('/api/v1/admin/inbox/read')).send({ ids: [notices.direct.id] }).expect(200);
  await Promise.all([mark(), mark(), mark()]);
  assert.equal(await NotificationReceipt.countDocuments({ user: users.staffA.id, notification: notices.direct.id }), 1);
  const original = (await NotificationReceipt.findOne({ user: users.staffA.id, notification: notices.direct.id })).readAt.getTime();
  await mark(); assert.equal((await NotificationReceipt.findOne({ user: users.staffA.id, notification: notices.direct.id })).readAt.getTime(), original);
  const unread = await as(request.get('/api/v1/admin/inbox?unreadOnly=true')).expect(200);
  assert.equal(unread.body.data.total, 3); assert.equal(unread.body.data.unreadCount, 3);
  await as(request.get('/api/v1/admin/inbox?limit=1000')).expect(400);
});
it('başka kullanıcının bildirimi toplu işlemde dahi okundu yapılamaz', async () => {
  await as(request.post('/api/v1/admin/inbox/read')).send({ ids: [notices.staff.id, notices.otherUser.id] }).expect(404);
  assert.equal(await NotificationReceipt.countDocuments({ user: users.staffA.id, notification: notices.staff.id }), 0);
  await as(request.post('/api/v1/admin/inbox/read'), 'superAdmin').send({ ids: [notices.direct.id] }).expect(404);
  await as(request.post('/api/v1/admin/inbox/read')).send({ ids: [] }).expect(400);
});
it('iş kaydına erişim kalkarsa geçmiş iş bildirimi ve okundu işlemi de kapanır', async () => {
  const record = await OperationRecord.create({ kind: 'task', number: 'TEST-INBOX-1', title: 'Test işi', description: 'İzole iş kaydı', department: departmentA.id, assignedStaff: users.staffA.id, createdBy: users.superAdmin.id, details: { workType: 'Test' } });
  const notification = await NotificationCampaign.create({ kind: 'operationUpdate', operation: record.id, linkedPage: `operations/${record.id}`, title: 'Kapsamlı iş', message: 'Test', target: 'users', users: [users.staffA.id], createdBy: users.superAdmin.id, status: 'queued' });
  const visible = await as(request.get('/api/v1/admin/inbox')).expect(200); assert.ok(visible.body.data.items.some(x => x._id === notification.id));
  await OperationRecord.updateOne({ _id: record.id }, { department: departmentB.id, assignedStaff: users.staffB.id });
  const hidden = await as(request.get('/api/v1/admin/inbox')).expect(200); assert.ok(hidden.body.data.items.every(x => x._id !== notification.id));
  await as(request.post('/api/v1/admin/inbox/read')).send({ ids: [notification.id] }).expect(404);
});
it('alan API kendini kesen poligonu reddeder ve geçerli alanı kaydeder', async () => {
  await as(request.post('/api/v1/admin/field-map/regions'), 'superAdmin').send({ name: 'Hatalı test alanı', coordinates: [[34,40],[34.02,40.02],[34,40.02],[34.02,40],[34,40]] }).expect(400);
  await as(request.post('/api/v1/admin/field-map/regions'), 'superAdmin').send({ name: 'Geçerli test alanı', coordinates: [[34,40],[34.02,40],[34.02,40.02],[34,40]] }).expect(201);
});
