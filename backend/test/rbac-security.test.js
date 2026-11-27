import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { randomUUID } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'rbac-test-access-secret-at-least-32-characters';
process.env.JWT_REFRESH_SECRET = 'rbac-test-refresh-secret-at-least-32-characters';
process.env.JWT_REFRESH_TTL_DAYS = '30';
process.env.MFA_REQUIRED_ROLES = '';
process.env.SECURITY_ENCRYPTION_KEY = '';

let mongo, request, disconnectDatabase, User, Department, Neighborhood, MunicipalityRequest, ContentItem, NotificationCampaign, issueSession;
const users = {}, tokens = {}, records = {}, contents = {};
let deptA, deptB;
const auth = (token) => ['Authorization', `Bearer ${token}`];
const as = (call, role) => call.set(...auth(tokens[role]));

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  process.env.MONGODB_URI = mongo.getUri();
  const database = await import('../src/config/database.js');
  disconnectDatabase = database.disconnectDatabase;
  const { app } = await import('../src/app.js');
  request = (await import('supertest')).default(app);
  await database.connectDatabase(process.env.MONGODB_URI);
  ({ User } = await import('../src/models/user.js'));
  ({ Department } = await import('../src/models/department.js'));
  ({ Neighborhood } = await import('../src/models/neighborhood.js'));
  ({ MunicipalityRequest } = await import('../src/models/municipality-request.js'));
  ({ ContentItem } = await import('../src/models/content-item.js'));
  ({ NotificationCampaign } = await import('../src/models/notification-campaign.js'));
  ({ issueSession } = await import('../src/services/auth-service.js'));
  await Promise.all([User.init(), MunicipalityRequest.init(), ContentItem.init()]);
  [deptA, deptB] = await Department.create([{ name: 'Fen İşleri', code: 'FEN' }, { name: 'Park İşleri', code: 'PARK' }]);
  await Neighborhood.create([{ name: 'Merkez' }, { name: 'Cumhuriyet' }]);
  const passwordHash = await User.hashPassword('IsolatedFixture123!');
  const fixtures = {
    superAdmin: { role: 'superAdmin' }, president: { role: 'president' }, vicePresident: { role: 'vicePresident', managedDepartments: [deptA.id] },
    unscopedVice: { role: 'vicePresident' },
    managerA: { role: 'manager', department: deptA.id }, managerB: { role: 'manager', department: deptB.id },
    staffA: { role: 'staff', department: deptA.id }, staffB: { role: 'staff', department: deptB.id },
    unscopedManager: { role: 'manager' }, unscopedStaff: { role: 'staff' }, unscopedMukhtar: { role: 'mukhtar' },
    mukhtarA: { role: 'mukhtar', neighborhood: 'Merkez' }, mukhtarB: { role: 'mukhtar', neighborhood: 'Cumhuriyet' },
    citizenA: { role: 'citizen', neighborhood: 'Merkez' }, citizenB: { role: 'citizen', neighborhood: 'Cumhuriyet' },
  };
  for (const [key, values] of Object.entries(fixtures)) {
    users[key] = await User.create({ firstName: 'Test', lastName: key, email: `${key.toLowerCase()}@fixture.invalid`,
      passwordHash, mustChangePassword: false, fcmTokens: [{ token: `private-device-${key}`, platform: 'android' }], ...values });
    tokens[key] = (await issueSession(users[key], { headers: { 'user-agent': 'isolated-rbac-test' }, ip: '127.0.0.1' })).accessToken;
  }
  let number = 0;
  for (const [key, citizen, department, assignedStaff, neighborhood] of [
    ['a', users.citizenA, deptA, users.staffA, 'Merkez'], ['b', users.citizenB, deptB, users.staffB, 'Cumhuriyet'],
    ['staleAssignment', users.citizenB, deptB, users.staffA, 'Cumhuriyet'],
  ]) {
    records[key] = await MunicipalityRequest.create({ clientRequestId: randomUUID(), trackingNumber: `BYT-2026-RB${String(++number).padStart(4, '0')}`,
      citizen: citizen.id, department: department.id, assignedStaff: assignedStaff.id, neighborhood,
      category: 'roadDamage', title: 'Yol bakım talebi', description: 'Denetim için geçici yol bakım kaydı.', address: 'Denetim Sokak No 1',
      location: { type: 'Point', coordinates: [34.258556, 40.642577] }, status: 'assigned',
      history: [{ status: 'assigned', note: 'INTERNAL-LEGACY-SECRET', changedBy: users.superAdmin.id }],
      staffNotes: [{ text: 'INTERNAL-STAFF-SECRET', author: users.staffA.id }] });
  }
  for (const [key, values] of Object.entries({
    public: {}, staff: { targetAudience: 'staff' }, citizens: { targetAudience: 'citizens' },
    otherNeighborhood: { targetAudience: 'neighborhood', neighborhood: 'Cumhuriyet' },
    expired: { expiresAt: new Date(Date.now() - 60000) }, future: { publishAt: new Date(Date.now() + 86400000) },
    managerB: { createdBy: users.managerB.id, status: 'draft' },
  })) contents[key] = await ContentItem.create({ type: 'announcement', title: `Güvenlik denetimi ${key}`,
    status: 'published', publishAt: new Date(Date.now() - 60000), createdBy: users.superAdmin.id, ...values });
});

after(async () => { if (disconnectDatabase) await disconnectDatabase(); if (mongo) await mongo.stop(); });

describe('Merkezi RBAC ve nesne düzeyi erişim regresyonları', () => {
  it('anonim takip erişimini ve başka vatandaşın takip numarasını engeller', async () => {
    await request.get(`/api/requests/tracking/${records.a.trackingNumber}`).expect(401);
    await as(request.get(`/api/requests/tracking/${records.a.trackingNumber}`), 'citizenB').expect(404);
    await as(request.get(`/api/requests/tracking/${records.a.trackingNumber}`), 'citizenA').expect(200);
  });

  it('admin ve vatandaş rota takma adlarında aynı müdürlük/görev/mahalle kapsamını uygular', async () => {
    for (const role of ['vicePresident', 'managerA', 'staffA', 'mukhtarA', 'citizenA']) {
      await as(request.get(`/api/requests/${records.b.id}`), role).expect(404);
      if (role !== 'citizenA') await as(request.get(`/api/admin/requests/${records.b.id}`), role).expect(404);
      await as(request.get(`/api/requests/${records.a.id}`), role).expect(200);
    }
    await as(request.get(`/api/requests/${records.staleAssignment.id}`), 'staffA').expect(404);
  });

  it('tüm yönetim rolleri için eksik görev alanını kapalı güvenlikle reddeder', async () => {
    for (const role of ['unscopedVice', 'unscopedManager', 'unscopedStaff', 'unscopedMukhtar']) {
      const response = await as(request.get('/api/admin/dashboard'), role).expect(403);
      assert.equal(response.body.code, 'SCOPE_REQUIRED');
      await as(request.get('/api/admin/requests'), role).expect(403);
      await as(request.get(`/api/requests/${records.a.id}`), role).expect(403);
    }
  });

  it('kapsamı query alanlarıyla genişletmez ve sorgu girdilerini doğrular', async () => {
    const response = await as(request.get(`/api/admin/requests?department=${deptB.id}`), 'managerA').expect(200);
    assert.equal(response.body.data.length, 0);
    for (const suffix of ['limit=NaN', 'page=-2', 'status=not-a-status', 'department=bad-id', 'status[$ne]=completed'])
      await as(request.get(`/api/admin/requests?${suffix}`), 'superAdmin').expect(400);
    await as(request.get('/api/admin/requests/not-object-id'), 'superAdmin').expect(400);
    await as(request.get('/api/admin/requests?to=2026-01-01'), 'superAdmin').expect(200);
    await as(request.get('/api/admin/requests?from=2026-01-02&to=2026-01-01'), 'superAdmin').expect(400);
  });

  it('her yönetim rolüne yalnızca kendi kapsamının gerçek dashboard sayılarını verir', async () => {
    for (const [role, total] of [['superAdmin', 3], ['president', 3], ['vicePresident', 1], ['managerA', 1], ['staffA', 1], ['mukhtarA', 1]]) {
      const response = await as(request.get('/api/admin/dashboard'), role).expect(200);
      assert.equal(response.body.data.total, total, role);
      assert.equal(response.body.data.recentRequests.length, total);
      assert.ok(Array.isArray(response.body.data.trend));
      assert.ok(Object.hasOwn(response.body.data, 'averageResolutionHours'));
    }
  });

  it('personel dizininden cihaz anahtarlarını/iletişim alanlarını çıkarır ve müdürlüğü sınırlar', async () => {
    const response = await as(request.get('/api/admin/staff'), 'staffA').expect(200);
    assert.deepEqual(response.body.data.map((item) => item._id), [users.staffA.id]);
    assert.equal(response.body.data[0].fcmTokens, undefined);
    assert.equal(response.body.data[0].email, undefined);
    assert.equal(response.body.data[0].phone, undefined);
    await as(request.get('/api/admin/staff'), 'mukhtarA').expect(403);
    await as(request.get('/api/admin/users'), 'managerA').expect(403);
  });

  it('müdür/vatandaş listeleri kapsamı korur ve ana listede kişisel iletişim bilgisi vermez', async () => {
    for (const role of ['managerA', 'mukhtarA']) {
      const response = await as(request.get('/api/admin/citizens'), role).expect(200);
      assert.deepEqual(response.body.data.map((item) => item._id), [users.citizenA.id]);
      assert.equal(response.body.data[0].email, undefined);
      await as(request.get(`/api/admin/citizens/${users.citizenB.id}`), role).expect(404);
      await as(request.get('/api/admin/citizens?neighborhood=Cumhuriyet'), role).expect(200).then((result) => assert.equal(result.body.data.length, 0));
    }
  });

  it('muhtarın profilinden mahalle değiştirerek yetki genişletmesini reddeder', async () => {
    await as(request.patch('/api/profile'), 'mukhtarA').send({ neighborhood: 'Cumhuriyet' }).expect(403);
    await as(request.get(`/api/admin/requests/${records.b.id}`), 'mukhtarA').expect(404);
  });

  it('müdürlük boşaltma ve yabancı personele atama açığını kapatır', async () => {
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'managerA').send({ department: null, assignedStaff: users.staffB.id }).expect(403);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'managerA').send({ assignedStaff: users.staffB.id }).expect(400);
    await as(request.patch(`/api/admin/requests/${records.b.id}`), 'managerA').send({ status: 'inProgress' }).expect(404);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'superAdmin').send({ department: null, assignedStaff: users.staffB.id }).expect(400);
  });

  it('personelin rol dışı alan ve durum güncellemelerini reddeder', async () => {
    for (const body of [{ urgency: 'critical' }, { department: deptB.id }, { assignedStaff: users.staffB.id }, { status: 'rejected' }])
      await as(request.patch(`/api/admin/requests/${records.a.id}`), 'staffA').send(body).expect(403);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'staffA').send({ status: 'completed' }).expect(409);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'mukhtarA').send({ status: 'inProgress' }).expect(403);
  });

  it('personel görevi başlatır/tamamlar, vatandaşa yalnızca açık mesaj iletilir', async () => {
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'staffA').send({ status: 'inProgress', note: 'INTERNAL-NEW-SECRET', citizenMessage: 'Ekibimiz çalışmaya başladı.' }).expect(200);
    for (const path of [`/api/requests/${records.a.id}`, `/api/requests/tracking/${records.a.trackingNumber}`, '/api/requests/my']) {
      const response = await as(request.get(path), 'citizenA').expect(200);
      assert.equal(JSON.stringify(response.body).includes('INTERNAL-'), false, path);
      assert.equal(JSON.stringify(response.body).includes('staffNotes'), false, path);
    }
    const muhtar = await as(request.get(`/api/admin/requests/${records.a.id}`), 'mukhtarA').expect(200);
    assert.equal(JSON.stringify(muhtar.body).includes('INTERNAL-'), false);
    assert.equal(muhtar.body.data.citizen.phone, undefined);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'staffA').send({ status: 'completed', citizenMessage: 'Bakım tamamlandı.' }).expect(200);
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'staffA').send({ status: 'inProgress' }).expect(409);
    const inbox = await as(request.get('/api/citizen/notifications'), 'citizenA').expect(200);
    assert.ok(inbox.body.data.some((item) => item.title === 'Başvurunuz güncellendi'));
    const rating = await as(request.post(`/api/requests/${records.a.id}/rating`), 'citizenA').send({ rating: 5, comment: 'Teşekkürler.' }).expect(200);
    assert.equal(rating.body.data.rating, 5);
  });

  it('tüm kamu uç noktalarında yayın/audience/tarih koşullarını tutarlı uygular', async () => {
    const list = await request.get('/api/public/content').expect(200);
    assert.deepEqual(list.body.data.map((item) => item._id), [contents.public.id]);
    assert.equal(list.body.data[0].createdBy, undefined);
    const home = await request.get('/api/public/home').expect(200);
    assert.deepEqual(home.body.data.announcement.map((item) => item._id), [contents.public.id]);
    for (const key of ['staff', 'citizens', 'otherNeighborhood', 'expired', 'future', 'managerB'])
      await request.get(`/api/public/content/${contents[key].id}`).expect(404);
  });

  it('favori ve anket üzerinden özel/gelecek/süresi bitmiş içeriğe erişimi engeller', async () => {
    for (const key of ['staff', 'otherNeighborhood', 'expired', 'future'])
      await as(request.post(`/api/citizen/favorites/${contents[key].id}`), 'citizenA').expect(404);
    await as(request.post(`/api/citizen/favorites/${contents.citizens.id}`), 'citizenA').expect(200);
    const survey = await ContentItem.create({ type: 'survey', title: 'Personel özel anketi', status: 'published', targetAudience: 'staff', createdBy: users.superAdmin.id });
    await as(request.post(`/api/citizen/surveys/${survey.id}/respond`), 'citizenA').send({ answers: [{ questionId: 'q1', value: 'a' }] }).expect(404);
  });

  it('vatandaş içerik ekranı yalnızca kendi hedef kitlesindeki yayınları açar', async () => {
    const list = await as(request.get('/api/citizen/content'), 'citizenA').expect(200);
    assert.deepEqual(new Set(list.body.data.map(item => item._id)), new Set([contents.public.id, contents.citizens.id]));
    await as(request.get(`/api/citizen/content/${contents.citizens.id}`), 'citizenA').expect(200);
    for (const key of ['staff', 'otherNeighborhood', 'expired', 'future'])
      await as(request.get(`/api/citizen/content/${contents[key].id}`), 'citizenA').expect(404);
  });

  it('yabancı içerik değiştirme ve müdürün acil bildirim yayınlama girişimini reddeder', async () => {
    await as(request.patch(`/api/admin/content/${contents.managerB.id}`), 'managerA').send({ title: 'Başka müdür içeriği' }).expect(404);
    await as(request.delete(`/api/admin/content/${contents.managerB.id}`), 'managerA').expect(404);
    await as(request.post('/api/admin/content'), 'managerA').send({ type: 'emergency', title: 'Yetkisiz acil içerik', status: 'published' }).expect(403);
    await as(request.post('/api/admin/content'), 'staffA').send({ type: 'announcement', title: 'Personel yayın denemesi' }).expect(403);
    await as(request.post('/api/admin/content'), 'managerA').send({ type: 'announcement', title: 'Birim duyurusu', status: 'published' }).expect(201);
  });

  it('bildirim hedefini müdürlükle sınırlar ve alıcı kimliklerini API çıktısında yayınlamaz', async () => {
    const body = { title: 'Birim bildirimi', message: 'İçerik denetim mesajı.' };
    await as(request.post('/api/admin/notifications'), 'managerA').send({ ...body, target: 'all' }).expect(403);
    await as(request.post('/api/admin/notifications'), 'managerA').send({ ...body, target: 'department', department: deptB.id }).expect(403);
    await as(request.post('/api/admin/notifications'), 'managerA').send({ ...body, target: 'department', department: deptA.id }).expect(201);
    const created = await as(request.post('/api/admin/notifications'), 'superAdmin').send({ ...body, target: 'users', users: [users.citizenA.id, users.citizenB.id] }).expect(201);
    assert.equal(created.body.data.users, undefined);
    const inbox = await as(request.get('/api/citizen/notifications'), 'citizenA').expect(200);
    for (const item of inbox.body.data) for (const field of ['users', 'neighborhoods', 'createdBy', 'provider', 'department']) assert.equal(item[field], undefined);
    await as(request.get('/api/admin/notifications'), 'staffA').expect(403);
    await as(request.post('/api/admin/notifications'), 'superAdmin').send({ ...body, target: 'users' }).expect(400);
  });

  it('yetkisiz yönetim, rapor, denetim ve web eşitleme işlemlerini reddeder', async () => {
    const departmentBody = { name: 'Yetkisiz müdürlük', code: 'YETKISIZ' };
    await as(request.post('/api/admin/departments'), 'managerA').send(departmentBody).expect(403);
    await as(request.post('/api/admin/neighborhoods'), 'managerA').send({ name: 'Yetkisiz mahalle' }).expect(403);
    await as(request.post('/api/admin/municipality/sync'), 'managerA').expect(403);
    for (const role of ['staffA', 'mukhtarA']) {
      await as(request.get('/api/admin/reports/summary'), role).expect(403);
      await as(request.get('/api/admin/audit-logs'), role).expect(403);
      await as(request.delete(`/api/admin/requests/${records.a.id}`), role).expect(403);
    }
    const summary = await as(request.get('/api/admin/reports/summary'), 'managerA').expect(200);
    assert.equal(summary.body.data.requestTotal, 1);
    assert.equal(summary.body.data.citizenTotal, 1);
  });

  it('bilinmeyen/mass-assignment alanlarını ve güvenilmeyen URL şemalarını reddeder', async () => {
    await as(request.patch(`/api/admin/requests/${records.a.id}`), 'superAdmin').send({ citizen: users.citizenB.id }).expect(400);
    await as(request.post('/api/admin/content'), 'superAdmin').send({ type: 'news', title: 'URL denetimi', coverImageUrl: 'javascript:alert(1)' }).expect(400);
    await as(request.post('/api/admin/notifications'), 'superAdmin').send({ title: 'Denetim', message: 'Mesaj denetimi', linkedPage: '//evil.invalid' }).expect(400);
  });

  it('personel/muhtar oluştururken etkin görev alanını zorunlu kılar', async () => {
    const body = { firstName: 'Denetim', lastName: 'Hesabı', email: 'unscoped-new@fixture.invalid', password: 'TemporaryScope123!' };
    for (const role of ['staff', 'manager', 'mukhtar'])
      await as(request.post('/api/admin/users'), 'superAdmin').send({ ...body, role }).expect(400);
  });

  it('rol/yetki değişikliği mevcut erişim ve yenileme oturumlarını iptal eder', async () => {
    const target = await User.create({ firstName: 'Yetki', lastName: 'Testi', role: 'staff', department: deptA.id,
      email: 'revoked@fixture.invalid', passwordHash: await User.hashPassword('RevokedSession123!') });
    const session = await issueSession(target, { headers: {}, ip: '127.0.0.1' });
    await request.get('/api/auth/me').set(...auth(session.accessToken)).expect(200);
    await as(request.patch(`/api/admin/users/${target.id}`), 'superAdmin').send({ department: deptB.id }).expect(200);
    await request.get('/api/auth/me').set(...auth(session.accessToken)).expect(401);
    await request.post('/api/auth/refresh-token').send({ refreshToken: session.refreshToken }).expect(401);
  });
});
