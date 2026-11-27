import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

Object.assign(process.env, { NODE_ENV:'test', AKILLI_BAYAT_DEMO:'1', DOTENV_CONFIG_PATH:'__isolated_no_env__',
  JWT_ACCESS_SECRET:'alert-access-1234567890123456789012345', JWT_REFRESH_SECRET:'alert-refresh-123456789012345678901234', MFA_REQUIRED_ROLES:'' });
let mongo, db, api, User, CitizenDelivery, AuthSession, notify, issueSession, rotate, user, passwordHash;
const password = 'AccountNotice123!';
const client = device => ({ headers:{'user-agent':device}, ip:'127.0.0.1' });
before(async()=>{
  mongo=await MongoMemoryServer.create();process.env.MONGODB_URI=mongo.getUri('akilli_bayat_demo_v270');
  db=await import('../src/config/database.js');await db.connectDatabase();
  ({User}=await import('../src/models/user.js'));({CitizenDelivery}=await import('../src/models/citizen-platform.js'));
  ({AuthSession}=await import('../src/models/auth-session.js'));({notifyAccountSecurity:notify}=await import('../src/services/account-alerts.js'));
  ({issueSession,rotate}=await import('../src/services/session-service.js'));api=request((await import('../src/app.js')).app);
  await CitizenDelivery.init();passwordHash=await User.hashPassword(password);
  user=await User.create({firstName:'Test',lastName:'Citizen',email:'alerts@example.com',passwordHash,role:'citizen',language:'en'});
});
after(async()=>{await db?.disconnectDatabase();await mongo?.stop();});
test('first sign-in is quiet; new device is durable, private and deduplicated',async()=>{
  await issueSession(user,client('Browser A'));assert.equal(await CitizenDelivery.countDocuments({citizen:user.id}),0);
  await issueSession(user,{...client('Browser A'),ip:'203.0.113.1'});assert.equal(await CitizenDelivery.countDocuments({citizen:user.id}),0);
  const next=await issueSession(user,client('Browser B private-metadata'));await issueSession(user,client('Browser B private-metadata'));
  const rows=await CitizenDelivery.find({citizen:user.id}).lean();assert.equal(rows.length,1);assert.equal(rows[0].title,'Sign-in from a new device');assert.equal(rows[0].status,'delivered');
  assert.ok(!JSON.stringify(rows).includes('private-metadata'));assert.ok(!JSON.stringify(rows).includes(next.refreshToken));
  const own=await api.get('/api/v1/citizen/platform/deliveries').set('Authorization','Bearer '+next.accessToken);assert.equal(own.status,200);assert.equal(own.body.data.length,1);
  const stranger=await User.create({firstName:'Other',lastName:'Citizen',email:'stranger@example.com',passwordHash,role:'citizen'});
  const other=await issueSession(stranger,client('Browser A'));assert.equal((await api.get('/api/v1/citizen/platform/deliveries').set('Authorization','Bearer '+other.accessToken)).body.data.length,0);
  assert.equal((await api.post('/api/v1/citizen/platform/deliveries/'+rows[0]._id+'/read').set('Authorization','Bearer '+other.accessToken).send({})).status,404);
});
test('five failed attempts create one lock notice, never disclose account existence',async()=>{
  for(let i=0;i<7;i++){
    const response=await api.post('/api/v1/auth/citizen/login').send({identifier:user.email,password:'WrongPassword123!'});
    assert.equal(response.status,401);assert.equal(response.body.code,'INVALID_CREDENTIALS');
  }
  const notices=await CitizenDelivery.find({citizen:user.id,title:'Repeated failed sign-ins'});assert.equal(notices.length,1);
  const locked=await User.findById(user.id).select('+lockedUntil +failedLoginAttempts');assert.equal(locked.failedLoginAttempts,5);assert.ok(locked.lockedUntil>new Date());
});
test('refresh-token replay revokes its session and records one security notice',async()=>{
  const login=await issueSession(user,client('Browser A'));await rotate(login.refreshToken,client('Browser A'));
  await assert.rejects(rotate(login.refreshToken,client('Browser A')));await assert.rejects(rotate(login.refreshToken,client('Browser A')));
  assert.equal(await CitizenDelivery.countDocuments({citizen:user.id,title:'Session ended for security'}),1);
  assert.ok(await AuthSession.exists({user:user.id,revocationReason:'refresh-replay'}));
});
test('security notice translations and optional external channels retain consent',async()=>{
  for(const language of ['tr','en','de','ru','ar','fr']){
    const u=await User.create({firstName:'Language',lastName:language,email:language+'@example.com',passwordHash,role:'citizen',language,notificationChannels:{email:true,push:false}});
    await Promise.all([notify(u,'locked','same-event'),notify(u,'locked','same-event')]);
    const rows=await CitizenDelivery.find({citizen:u.id});assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.channel).sort(),['email','inApp']);
    assert.equal(rows.find(r=>r.channel==='email').status,'queued');assert.ok(rows[0].message.length>50);
    if(language!=='tr')assert.notEqual(rows[0].title,'Tekrarlanan başarısız girişler');
  }
  const admin=await User.create({firstName:'Admin',lastName:'Test',email:'admin@example.com',passwordHash,role:'superAdmin'});
  await notify(admin,'device','event');assert.equal(await CitizenDelivery.countDocuments({citizen:admin.id}),0);
});
