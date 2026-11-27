import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV:'test', DOTENV_CONFIG_PATH:'__isolated__', JWT_ACCESS_SECRET:'web-test-access-12345678901234567890', JWT_REFRESH_SECRET:'web-test-refresh-12345678901234567890', CORS_ORIGINS:'https://citizen.example', TRUSTED_PROXY_IPS:'loopback', MFA_REQUIRED_ROLES:'' });
let mongo, db, api, User, cookies, access;
const password='BrowserSecure123!';
const web=call=>call.set('X-Forwarded-Proto','https').set('Origin','https://citizen.example').set('X-Bayat-Web','1').set('Sec-Fetch-Site','same-origin');
const cookieHeader=r=>r.headers['set-cookie'].map(c=>c.split(';')[0]).join('; ');
before(async()=>{
  mongo=await MongoMemoryServer.create();process.env.MONGODB_URI=mongo.getUri();
  db=await import('../src/config/database.js');await db.connectDatabase();
  api=request((await import('../src/app.js')).app);({User}=await import('../src/models/user.js'));
  await User.create({firstName:'Test',lastName:'Browser',email:'cookie@example.com',role:'citizen',passwordHash:await User.hashPassword(password)});
});
after(async()=>{await db?.disconnectDatabase();await mongo?.stop();});
test('web authentication refuses HTTP, missing CSRF header and cross-site requests',async()=>{
  const path='/api/v1/auth/web/citizen/login',body={identifier:'cookie@example.com',password};
  assert.equal((await api.post(path).send(body)).status,400);
  assert.equal((await api.post(path).set('X-Forwarded-Proto','https').set('Origin','https://citizen.example').send(body)).status,403);
  assert.equal((await web(api.post(path)).set('Sec-Fetch-Site','cross-site').send(body)).status,403);
  assert.equal((await web(api.post(path)).set('Origin','https://evil.example').send(body)).status,403);
});
test('remember-me is HttpOnly Secure Strict with no refresh token in JSON',async()=>{
  const r=await web(api.post('/api/v1/auth/web/citizen/login')).send({identifier:'cookie@example.com',password,remember:true});
  assert.equal(r.status,200);assert.equal(r.body.data.refreshToken,undefined);assert.equal(r.body.data.webSession,true);
  for(const c of r.headers['set-cookie'])for(const token of ['__Host-bayat-','Path=/','HttpOnly','Secure','SameSite=Strict','Max-Age='])assert.ok(c.includes(token),c);
  cookies=cookieHeader(r);access=r.body.data.accessToken;
  assert.equal((await api.get('/api/v1/auth/me').set('Authorization','Bearer '+access)).status,200);
});
test('cookie refresh rotates, persists remember preference and logout revokes server session',async()=>{
  const r=await web(api.post('/api/v1/auth/web/refresh-token')).set('Cookie',cookies).send({});
  assert.equal(r.status,200);assert.notEqual(cookieHeader(r),cookies);assert.equal(r.body.data.persistent,true);assert.equal(r.body.data.refreshToken,undefined);
  cookies=cookieHeader(r);access=r.body.data.accessToken;
  const logout=await web(api.post('/api/v1/auth/web/logout')).set('Cookie',cookies).send({});assert.equal(logout.status,204);assert.match(logout.headers['set-cookie'][0],/Expires=Thu, 01 Jan 1970/);
  assert.equal((await api.get('/api/v1/auth/me').set('Authorization','Bearer '+access)).status,401);
  assert.equal((await web(api.post('/api/v1/auth/web/refresh-token')).set('Cookie',cookies).send({})).status,401);
});
test('without remember-me cookie is session-only; native login remains compatible',async()=>{
  const r=await web(api.post('/api/v1/auth/web/citizen/login')).send({identifier:'cookie@example.com',password,remember:false});assert.equal(r.status,200);
  assert.ok(r.headers['set-cookie'].every(c=>!c.includes('Max-Age')&&!c.includes('Expires=')));
  const native=await api.post('/api/v1/auth/citizen/login').send({identifier:'cookie@example.com',password});assert.equal(native.status,200);assert.ok(native.body.data.refreshToken);assert.equal(native.headers['set-cookie'],undefined);
});
test('password change rotates the browser cookie without leaking refresh tokens',async()=>{
  const login=await web(api.post('/api/v1/auth/web/citizen/login')).send({identifier:'cookie@example.com',password,remember:true});
  const r=await web(api.patch('/api/v1/profile/password')).set('Cookie',cookieHeader(login)).set('Authorization','Bearer '+login.body.data.accessToken).send({currentPassword:password,newPassword:'ChangedBrowser456!'});
  assert.equal(r.status,200);assert.equal(r.body.data.refreshToken,undefined);assert.equal(r.body.data.webSession,true);assert.equal(r.body.data.persistent,true);
  assert.equal((await web(api.post('/api/v1/auth/web/refresh-token')).set('Cookie',cookieHeader(r)).send({})).status,200);
});
