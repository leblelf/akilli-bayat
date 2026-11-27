import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV: 'test', AKILLI_BAYAT_DEMO: '1', DOTENV_CONFIG_PATH: '__isolated_no_env__', JWT_ACCESS_SECRET: 'platform-test-access-12345678901234567890', JWT_REFRESH_SECRET: 'platform-test-refresh-12345678901234567890', MFA_REQUIRED_ROLES: '', TRUST_PROXY: '0' });
let mongo, db, api, User, models, admin, one, two, department, slot, verified;
const auth = (call, account = one) => call.set('Authorization', 'Bearer ' + account.token);
const root = '/api/v1/citizen/platform', management = '/api/v1/admin/platform';
before(async () => {
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('akilli_bayat_demo_v270');
  db = await import('../src/config/database.js'); await db.connectDatabase();
  api = request((await import('../src/app.js')).app); ({ User } = await import('../src/models/user.js'));
  models = await import('../src/models/citizen-platform.js');
  await Promise.all(Object.values(models).filter(m => m?.init).map(m => m.init()));
  const { Department } = await import('../src/models/department.js');
  department = await Department.create({ name: 'Test Müdürlüğü', code: 'TEST' });
  const password = 'PlatformTest123!', passwordHash = await User.hashPassword(password);
  async function account(role, label) {
    const user = await User.create({ firstName: 'Deneme', lastName: label, email: label + '@example.com', phone: label === 'one' ? '05550000001' : undefined, role, passwordHash });
    const r = await api.post('/api/v1/auth/' + (role === 'citizen' ? 'citizen' : 'admin') + '/login').send({ identifier: user.email, password });
    assert.equal(r.status, 200); return { user, token: r.body.data.accessToken };
  }
  admin = await account('superAdmin', 'admin'); one = await account('citizen', 'one'); two = await account('citizen', 'two');
});
after(async () => { await db?.disconnectDatabase(); await mongo?.stop(); });
test('language persists; invalid language is rejected; phone change revokes old contact verification', async () => {
  assert.equal((await auth(api.patch('/api/v1/profile')).send({ language: 'ar', accessibility: { largeText: true } })).body.data.language, 'ar');
  assert.equal((await auth(api.patch('/api/v1/profile')).send({ language: 'xx' })).status, 400);
  await User.updateOne({ _id: one.user.id }, { $set: { phoneVerifiedAt: new Date() } });
  assert.equal((await auth(api.patch('/api/v1/profile')).send({ phone: '05550000002' })).status, 200);
  assert.equal((await User.findById(one.user.id)).phoneVerifiedAt, undefined);
});
test('verification demo code is scoped, single use and never establishes real email ownership', async () => {
  const begin = await auth(api.post(root + '/verification')).send({ channel: 'email' }); assert.equal(begin.status, 200);
  verified = begin.body.data; assert.match(verified.demoCode, /^\d{6}$/);
  const payload = { challengeId: verified.challengeId, code: verified.demoCode };
  assert.equal((await auth(api.post(root + '/verification/confirm'), two).send(payload)).status, 400);
  const success = await auth(api.post(root + '/verification/confirm')).send(payload); assert.equal(success.status, 200); assert.equal(success.body.data.verified, false);
  const user = await User.findById(one.user.id); assert.ok(user.emailDemoVerifiedAt); assert.equal(user.emailVerifiedAt, undefined);
  assert.equal((await auth(api.post(root + '/verification/confirm')).send(payload)).status, 400);
  assert.equal((await auth(api.post(root + '/verification')).send({ channel: 'email' })).status, 429);
});
test('verification code has a five-attempt ceiling', async () => {
  const r = await auth(api.post(root + '/verification'), two).send({ channel: 'email' });
  const payload = { challengeId: r.body.data.challengeId, code: '000000' };
  for (let i = 0; i < 5; i++) assert.equal((await auth(api.post(root + '/verification/confirm'), two).send(payload)).status, 400);
  assert.equal((await auth(api.post(root + '/verification/confirm'), two).send({ ...payload, code: r.body.data.demoCode })).status, 400);
});
function futureMonday() { const d = new Date(); d.setUTCDate(d.getUTCDate() + 8); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1); d.setUTCHours(7, 0, 0, 0); return d; }
test('staff opens valid slot; citizen cannot manage; holidays are enforced', async () => {
  const payload = { kind: 'appointment', title: 'Demo başvuru görüşmesi', department: department.id, startAt: futureMonday().toISOString(), capacity: 1 };
  assert.equal((await auth(api.post(management + '/slots')).send(payload)).status, 403);
  const result = await auth(api.post(management + '/slots'), admin).send(payload); assert.equal(result.status, 201, JSON.stringify(result.body)); slot = result.body.data;
  assert.equal((await auth(api.post(management + '/slots'), admin).send(payload)).status, 409);
  const sunday = new Date(futureMonday()); sunday.setUTCDate(sunday.getUTCDate() - 1);
  assert.equal((await auth(api.post(management + '/slots'), admin).send({ ...payload, startAt: sunday.toISOString() })).status, 409);
});
test('concurrent bookings cannot exceed capacity and never reveal other attendees', async () => {
  const results = await Promise.all([one, two].map(a => auth(api.post(`${root}/slots/${slot._id}/book`), a).send({})));
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  const stored = await models.BookingSlot.findById(slot._id); assert.equal(stored.reservations.length, 1);
  const loser = String(stored.reservations[0].citizen) === one.user.id ? two : one;
  const list = await auth(api.get(root + '/slots'), loser); assert.equal(list.status, 200); assert.deepEqual(list.body.data[0].reservations, []);
  assert.equal((await auth(api.get(`${root}/slots/${slot._id}/ticket`), loser)).status, 404);
  assert.equal((await auth(api.post(`${root}/slots/${slot._id}/cancel`), loser).send({})).status, 409);
});
test('cancellation releases capacity, ticket is owner-only and has no PII', async () => {
  const stored = await models.BookingSlot.findById(slot._id), winner = String(stored.reservations[0].citizen) === one.user.id ? one : two;
  const ticket = await auth(api.get(`${root}/slots/${slot._id}/ticket`), winner); assert.equal(ticket.status, 200);
  const claims = JSON.parse(Buffer.from(ticket.body.data.token.split('.')[1], 'base64url')); assert.equal(claims.exp - claims.iat, 300); assert.equal(JSON.stringify(claims).includes('@'), false);
  assert.equal((await auth(api.post(`${root}/slots/${slot._id}/cancel`), winner).send({})).status, 200);
  assert.equal((await auth(api.post(`${root}/slots/${slot._id}/book`), one).send({})).status, 201);
  assert.equal(await models.BookingClaim.countDocuments({ slot: slot._id }), 1);
});
test('privacy workflow is persisted, access controlled, and delivers staff reply', async () => {
  const r = await auth(api.post(root + '/privacy')).send({ kind: 'access', explanation: 'Kayıtlı bilgilerimin dökümünü talep ediyorum.' }); assert.equal(r.status, 201);
  assert.equal((await auth(api.get(root + '/privacy'), two)).body.data.length, 0);
  assert.equal((await auth(api.get(management + '/privacy'))).status, 403);
  assert.equal((await auth(api.patch(management + '/privacy/' + r.body.data._id), admin).send({ status: 'reviewing', response: 'Başvurunuz test ortamında incelemeye alındı.' })).status, 200);
  assert.equal((await auth(api.get(root + '/privacy'))).body.data[0].status, 'reviewing');
  assert.ok((await auth(api.get(root + '/deliveries'))).body.data.some(m => m.title.includes('Kişisel veri')));
});
test('sandbox payments cannot charge another citizen or be repeated', async () => {
  const p = await models.DemoPayment.create({ citizen: one.user.id, reference: 'TEST-1', label: 'Kurgusal test borcu', amount: 100 });
  const path = `${root}/payments/${p.id}/sandbox-pay`;
  assert.equal((await auth(api.post(path), two).send({ confirmSandbox: true })).status, 409);
  assert.equal((await auth(api.post(path)).send({ confirmSandbox: false })).status, 400);
  const r = await auth(api.post(path)).send({ confirmSandbox: true }); assert.equal(r.status, 200); assert.match(r.body.data.notice, /TEST MAKBUZU/);
  assert.equal((await auth(api.post(path)).send({ confirmSandbox: true })).status, 409);
});
test('search returns own appointments only and capabilities disclose unconfigured providers', async () => {
  const r = await auth(api.get(root + '/search?q=başvuru&type=booking')); assert.equal(r.status, 200); assert.ok(r.body.data.results.length);
  const caps = (await auth(api.get(root + '/capabilities'))).body.data; assert.equal(caps.email, 'demo'); assert.equal(caps.ai, 'not-configured'); assert.equal(caps.identityLevel, 'account-only');
});

test('same citizen cannot book overlapping slots; rescheduling releases old capacity', async()=>{
  const {Department}=await import('../src/models/department.js');const other=await Department.create({name:'Diğer Müdürlük',code:'OTHER'});
  const payload={kind:'appointment',title:'Çakışma denetimi',department:other.id,startAt:futureMonday().toISOString(),capacity:3};
  const parallel=await auth(api.post(management+'/slots'),admin).send(payload);assert.equal(parallel.status,201);
  assert.equal((await auth(api.post(root+'/slots/'+parallel.body.data._id+'/book')).send({})).status,409);
  const later=new Date(futureMonday().getTime()+3600000);
  const target=await auth(api.post(management+'/slots'),admin).send({...payload,department:department.id,startAt:later.toISOString()});assert.equal(target.status,201);
  assert.equal((await auth(api.post(root+'/slots/'+slot._id+'/reschedule')).send({targetId:target.body.data._id})).status,200);
  assert.equal(await models.BookingClaim.countDocuments({slot:slot._id,citizen:one.user.id}),0);
  assert.equal(await models.BookingClaim.countDocuments({slot:target.body.data._id,citizen:one.user.id}),1);
});
test('QR check-in enforces time, department scope, signature and single use',async()=>{
  const item=await models.BookingSlot.findOne({'reservations.citizen':one.user.id,'reservations.state':'booked'});
  const {bookingToken}=await import('../src/services/citizen-platform.js');const token=bookingToken(item,item.reservations.find(r=>String(r.citizen)===one.user.id&&r.state==='booked'));
  assert.equal((await auth(api.post(management+'/check-in'),admin).send({token})).status,409);
  await models.BookingSlot.updateOne({_id:item.id},{$set:{startAt:new Date(Date.now()-60000),endAt:new Date(Date.now()+1800000)}});
  assert.equal((await auth(api.post(management+'/check-in')).send({token})).status,403);
  const manager=await User.create({firstName:'Test',lastName:'Müdür',role:'manager',department:(await (await import('../src/models/department.js')).Department.findOne({code:'OTHER'})).id,email:'scoped@example.com',passwordHash:await User.hashPassword('ScopedManager123!')});
  const r=await api.post('/api/v1/auth/admin/login').send({identifier:manager.email,password:'ScopedManager123!'});
  assert.equal((await auth(api.post(management+'/check-in'),{token:r.body.data.accessToken}).send({token})).status,409);
  assert.equal((await auth(api.post(management+'/check-in'),admin).send({token:token+'x'})).status,400);
  assert.equal((await auth(api.post(management+'/check-in'),admin).send({token})).status,200);
  assert.equal((await auth(api.post(management+'/check-in'),admin).send({token})).status,409);
});
test('delivery workers claim once, respect schedule and do not pretend demo delivery',async()=>{
  const {processDeliveryQueue}=await import('../src/services/delivery-queue.js');
  const item=await models.CitizenDelivery.create({citizen:one.user.id,channel:'email',title:'Test',message:'Test ileti',status:'queued'});
  const future=await models.CitizenDelivery.create({citizen:one.user.id,channel:'sms',title:'Sonra',status:'queued',scheduledAt:new Date(Date.now()+86400000)});
  let calls=0;
  const send=async()=>{calls++;return {status:'demo',provider:'test-adapter'};};
  await Promise.all([processDeliveryQueue({send}),processDeliveryQueue({send})]);
  assert.equal(calls,1);assert.equal((await models.CitizenDelivery.findById(item.id)).attempts,1);
  assert.equal((await models.CitizenDelivery.findById(future.id)).status,'queued');
  const demo=await models.CitizenDelivery.create({citizen:one.user.id,channel:'sms',title:'Demo',status:'queued'});
  await User.updateOne({_id:one.user.id},{$set:{'notificationChannels.sms':true}});
  await processDeliveryQueue();assert.equal((await models.CitizenDelivery.findById(demo.id)).status,'demo');
  const fail=await models.CitizenDelivery.create({citizen:one.user.id,channel:'email',title:'Hata',status:'queued'});
  await processDeliveryQueue({send:async()=>{throw new Error('private provider details');}});
  assert.equal((await models.CitizenDelivery.findById(fail.id)).status,'failed');
  assert.ok(!(await models.CitizenDelivery.findById(fail.id)).error.includes('private provider'));
  assert.equal((await auth(api.post(management+'/deliveries/'+fail.id+'/retry'),admin).send({})).status,200);
  await processDeliveryQueue();assert.equal((await models.CitizenDelivery.findById(fail.id)).attempts,2);
});
