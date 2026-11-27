import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__isolated_search_test__', JWT_ACCESS_SECRET: 'isolated-search-access-secret-12345678', JWT_REFRESH_SECRET: 'isolated-search-refresh-secret-12345678', MFA_REQUIRED_ROLES: '', MONGODB_TLS: '0' });
let mongo, mongoose, request, OperationRecord, MunicipalityRequest, departmentA, departmentB;
const users = {}, tokens = {};
const search = (query = {}, who = 'admin') => request.get('/api/v1/admin/search').query(query).set('Authorization', `Bearer ${tokens[who]}`);
before(async () => {
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('isolated_search_test');
  ({ default: mongoose } = await import('mongoose'));
  await (await import('../src/config/database.js')).connectDatabase();
  request = (await import('supertest')).default((await import('../src/app.js')).app);
  const { User } = await import('../src/models/user.js');
  const { Department } = await import('../src/models/department.js');
  const { Neighborhood } = await import('../src/models/neighborhood.js');
  ({ OperationRecord } = await import('../src/models/operation-record.js'));
  ({ MunicipalityRequest } = await import('../src/models/municipality-request.js'));
  await Promise.all([User.init(), OperationRecord.init(), MunicipalityRequest.init()]);
  [departmentA, departmentB] = await Department.create([{ name: 'Fen İşleri', code: 'SEARCH_A' }, { name: 'Park Bahçeler', code: 'SEARCH_B' }]);
  await Neighborhood.create({ name: 'Merkez' });
  const hash = await User.hashPassword('IsolatedSearchFixture123!');
  const { issueSession } = await import('../src/services/session-service.js');
  for (const [key, values] of Object.entries({ admin: { role: 'superAdmin' }, manager: { role: 'manager', department: departmentA.id },
    staff: { role: 'staff', department: departmentA.id }, vice: { role: 'vicePresident', managedDepartments: [departmentA.id] },
    receptionist: { role: 'receptionist', department: departmentA.id }, mukhtar: { role: 'mukhtar', neighborhood: 'Merkez' },
    citizen: { role: 'citizen', firstName: 'İsmail', lastName: 'Işık', neighborhood: 'Merkez' } })) {
    users[key] = await User.create({ firstName: 'Test', lastName: key, email: `${key}@search.invalid`, passwordHash: hash, mustChangePassword: false, ...values });
    tokens[key] = (await issueSession(users[key], { headers: { 'user-agent': 'isolated-search-test' }, ip: '127.0.0.1' })).accessToken;
  }
  const createOp = (number, extra = {}) => OperationRecord.create({ number, kind: 'incoming', title: 'Çöp ve IŞIK arızası', description: 'İzole arama test kaydı.',
    department: departmentA.id, createdBy: users.admin.id, neighborhood: 'Merkez', createdAt: new Date('2026-11-13T12:00:00Z'), ...extra });
  await createOp('OP-A', { assignedStaff: users.staff.id, priority: 'critical', status: 'inProgress', details: { externalNumber: 'EVR.(42)', correspondent: 'Deneme Kurumu' } });
  await createOp('OP-B', { department: departmentB.id, assignedStaff: users.staff.id }); // foreign dept even when assigned
  await createOp('OP-C', { neighborhood: 'Cumhuriyet', priority: 'high', status: 'completed', createdAt: new Date('2026-11-13T20:59:59Z') });
  await createOp('OP-D', { createdAt: new Date('2026-11-13T21:00:00Z') });
  await createOp('APP-OWN', { kind: 'application', createdBy: users.receptionist.id });
  await createOp('APP-OTHER', { kind: 'application' });
  await OperationRecord.insertMany(Array.from({ length: 125 }, (_, i) => ({ number: `OLD-${i}`, kind: 'task', title: i === 124 ? 'Sayfa dışındaki kayıt' : `Toplu görev ${i}`,
    description: 'İzole sayfalama testi.', department: departmentA.id, createdBy: users.admin.id, createdAt: new Date('2025-01-01T00:00:00Z') })));
  const createRequest = (trackingNumber, extra = {}) => MunicipalityRequest.create({ trackingNumber, clientRequestId: trackingNumber, citizen: users.citizen.id,
    title: 'İzole yol bozukluğu', description: 'Merkez yolunun onarım talebi.', category: 'roadDamage', neighborhood: 'Merkez', address: 'Test sokak 1',
    location: { type: 'Point', coordinates: [34.258556, 40.642577] }, department: departmentA.id,
    assignedStaff: users.staff.id, createdAt: new Date('2026-11-13T12:00:00Z'), ...extra });
  await createRequest('BYT-OWN', { urgency: 'critical', status: 'inProgress' });
  await createRequest('BYT-FOREIGN', { department: departmentB.id, neighborhood: 'Cumhuriyet' });
  await createRequest('BYT-DELETED', { deletedAt: new Date() });
});
after(async () => { if (mongoose) await mongoose.disconnect(); if (mongo) await mongo.stop(); });

it('genel arama oturum ister; vatandaş yönetim aramasına erişemez', async () => {
  await request.get('/api/v1/admin/search').expect(401);
  await search({}, 'citizen').expect(403);
});
it('Türkçe/ASCII harfleri, çoklu kelime ve başvuran tam adı aranır', async () => {
  const result = await search({ search: 'cop isik', kind: 'incoming' }).expect(200);
  assert.equal(result.body.data.total, 4);
  const people = await search({ search: 'isik ismail', kind: 'request' }).expect(200);
  assert.equal(people.body.data.total, 2);
  assert.ok(people.body.data.items.every(row => row.citizenName === 'İsmail Işık'));
  assert.equal((await search({ search: 'BYT-DELETED' }).expect(200)).body.data.total, 0);
});
it('dış evrak numarası aranır, düzenli ifade karakterleri düz metin olarak kalır', async () => {
  assert.equal((await search({ search: 'EVR.(42)' }).expect(200)).body.data.items[0].number, 'OP-A');
  assert.equal((await search({ search: '.*' }).expect(200)).body.data.total, 0);
});
it('ilk yüz kaydın dışındaki sonuç bulunur; birleşik sayfalama kararlı ve eksiksizdir', async () => {
  assert.equal((await search({ search: 'sayfa disindaki' }).expect(200)).body.data.items[0].number, 'OLD-124');
  const pages = await Promise.all([1, 2, 3].map(page => search({ page, limit: 50, sort: 'oldest' }).expect(200)));
  const ids = pages.flatMap(response => response.body.data.items.map(item => item._id));
  assert.equal(pages[0].body.data.total, 133); assert.equal(new Set(ids).size, 133);
  assert.equal(pages[0].body.data.pages, 3);
});
it('durum, öncelik, mahalle, müdürlük ve bana atananlar birlikte uygulanır', async () => {
  const result = await search({ state: 'active', priority: 'critical', neighborhood: 'merk', department: departmentA.id, assignment: 'mine' }, 'staff').expect(200);
  assert.deepEqual(result.body.data.items.map(x => x.number).sort(), ['BYT-OWN', 'OP-A']);
  assert.equal((await search({ kind: 'incoming', assignment: 'unassigned' }).expect(200)).body.data.total, 2);
  assert.equal((await search({ kind: 'incoming', state: 'completed', priority: 'high' }).expect(200)).body.data.items[0].number, 'OP-C');
});
it('bitiş günü Türkiye saatiyle tamamen dahil; sonraki gün hariçtir', async () => {
  const result = await search({ kind: 'incoming', from: '2026-11-13T00:00:00+03:00', until: '2026-11-14T00:00:00+03:00' }).expect(200);
  assert.deepEqual(result.body.data.items.map(x => x.number).sort(), ['OP-A', 'OP-B', 'OP-C']);
  await search({ from: '2026-11-14T00:00:00Z', until: '2026-11-13T00:00:00Z' }).expect(400);
});
it('filtreler personel, müdür, başkan yardımcısı ve muhtar kapsamını genişletemez', async () => {
  for (const who of ['staff', 'manager', 'vice']) {
    assert.equal((await search({ department: departmentB.id }, who).expect(200)).body.data.total, 0);
    assert.equal((await search({ search: 'BYT-FOREIGN' }, who).expect(200)).body.data.total, 0);
  }
  const staff = await search({}, 'staff').expect(200);
  assert.deepEqual(staff.body.data.items.map(x => x.number).sort(), ['BYT-OWN', 'OP-A']);
  const mukhtar = await search({}, 'mukhtar').expect(200);
  assert.deepEqual(mukhtar.body.data.items.map(x => x.number), ['BYT-OWN']);
  assert.equal((await search({ neighborhood: 'Cumhuriyet' }, 'mukhtar').expect(200)).body.data.total, 0);
});
it('danışma personeli yalnız kendi başvurularını görür ve yanıt gereksiz özel alan içermez', async () => {
  const result = await search({}, 'receptionist').expect(200);
  assert.deepEqual(result.body.data.items.map(x => x.number), ['APP-OWN']);
  assert.equal((await search({ kind: 'incoming' }, 'receptionist').expect(200)).body.data.total, 0);
  for (const row of (await search().expect(200)).body.data.items) {
    assert.deepEqual(Object.keys(row).sort(), ['_id', 'citizenName', 'createdAt', 'departmentName', 'kind', 'neighborhood', 'number', 'priority', 'status', 'title'].sort());
  }
});
it('geçersiz filtre ve aşırı arama reddedilir', async () => {
  for (const query of [{ page: 0 }, { limit: 1000 }, { kind: 'unknown' }, { department: 'invalid' }, { search: 'a'.repeat(121) }, { priority: 'unknown' }, { 'search[$ne]': '' }]) await search(query).expect(400);
});
