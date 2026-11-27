import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { findWindowsDefender } from '../src/services/scanner-discovery.js';

Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__isolated_no_env__', AKILLI_BAYAT_DEMO: '0',
  JWT_ACCESS_SECRET: crypto.randomBytes(48).toString('hex'), JWT_REFRESH_SECRET: crypto.randomBytes(48).toString('hex'),
  MFA_REQUIRED_ROLES: '', TRUST_PROXY: '0', TRUSTED_PROXY_IPS: '', CORS_ORIGINS: '', MONGODB_TLS: '0', MALWARE_SCANNER_KIND: 'defender' });
const password = () => crypto.randomBytes(24).toString('base64url') + 'Aa1!';
let mongo, mongoose, request, User, OperationRecord, AuditLog, storage, admin, manager, foreign, citizen, department, session, accountPassword, staff, record, scanner;
const auth = token => ({ Authorization: 'Bearer ' + token });
before(async () => {
  storage = await fs.mkdtemp(path.join(os.tmpdir(), 'bayat-final-flow-')); process.env.PRIVATE_STORAGE_PATH = storage;
  scanner = await findWindowsDefender(); process.env.MALWARE_SCANNER_PATH = scanner;
  mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('final_acceptance');
  mongoose = (await import('mongoose')).default; await (await import('../src/config/database.js')).connectDatabase();
  ({ User } = await import('../src/models/user.js')); ({ OperationRecord } = await import('../src/models/operation-record.js')); ({ AuditLog } = await import('../src/models/audit-log.js'));
  const { Department } = await import('../src/models/department.js');
  department = await Department.create({ name: 'DEMO kabul birimi', code: 'KABUL' });
  const other = await Department.create({ name: 'DEMO farklı birim', code: 'DIGER' });
  const make = async (role, unit) => { const pass = password(); const user = await User.create({ firstName: 'DEMO', lastName: role, email: role + '@acceptance.example.invalid', role, department: unit, passwordHash: await User.hashPassword(pass) }); return { user, pass }; };
  admin = await make('superAdmin'); manager = await make('manager', department.id); foreign = await make('staff', other.id); citizen = await make('citizen');
  request = (await import('supertest')).default((await import('../src/app.js')).app);
  for (const item of [admin, manager, foreign]) item.token = (await request.post('/api/v1/auth/admin/login').send({ identifier: item.user.email, password: item.pass }).expect(200)).body.data.accessToken;
});
after(async () => { await mongoose?.disconnect(); await mongo?.stop(); if (storage && path.dirname(storage) === path.resolve(os.tmpdir()) && path.basename(storage).startsWith('bayat-final-flow-')) await fs.rm(storage, { recursive: true }); });
it('01–03 administrator creates staff and department assignment; first password and effective menu permissions are enforced', async () => {
  accountPassword = password();
  const created = await request.post('/api/v1/admin/users').set(auth(admin.token)).send({ firstName: 'DEMO', lastName: 'Kabul Personeli', email: 'employee@acceptance.example.com', password: accountPassword, role: 'staff', department: department.id }).expect(201);
  staff = created.body.data;
  const login = await request.post('/api/v1/auth/admin/login').send({ identifier: staff.email, password: accountPassword }).expect(200);
  assert.equal(login.body.data.user.mustChangePassword, true);
  await request.get('/api/v1/admin/operations/records').set(auth(login.body.data.accessToken)).expect(403);
  const changed = password();
  session = (await request.patch('/api/v1/profile/password').set(auth(login.body.data.accessToken)).send({ currentPassword: accountPassword, newPassword: changed }).expect(200)).body.data;
  accountPassword = changed;
  assert.equal(session.user.mustChangePassword, false); assert.ok(session.user.permissions.includes('operations.create'));
  for (const permission of ['roles.manage', 'settings.update', 'staff.create']) assert.ok(!session.user.permissions.includes(permission));
  await request.get('/api/v1/auth/me').set(auth(login.body.data.accessToken)).expect(401);
});
it('04–06 staff creates its own scoped application and submits assignment approval; manager sees it, foreign staff does not', async () => {
  const body = { kind: 'application', title: 'DEMO kabul başvurusu', description: 'Yalnız test ortamı için kurgusal başvuru açıklaması.', department: department.id,
    details: { applicant: citizen.user.id, subject: 'DEMO hizmet', channel: 'desk' } };
  await request.post('/api/v1/admin/operations/records').set(auth(session.accessToken)).send({ ...body, assignedStaff: foreign.user.id }).expect(403);
  record = (await request.post('/api/v1/admin/operations/records').set(auth(session.accessToken)).send(body).expect(201)).body.data;
  assert.equal(record.assignedStaff._id, staff._id);
  record = (await request.post(`/api/v1/admin/operations/records/${record._id}/actions`).set(auth(session.accessToken)).send({ action: 'submit', revision: record.revision, approvalPurpose: 'assignment', approvers: [manager.user.id] }).expect(200)).body.data;
  await request.get('/api/v1/admin/operations/records/' + record._id).set(auth(manager.token)).expect(200);
  await request.get('/api/v1/admin/operations/records/' + record._id).set(auth(foreign.token)).expect(404);
});
it('07–09 manager approves assignment; staff starts, updates and submits completed work; manager reviews completion', async () => {
  const act = async (token, body) => { record = (await request.post(`/api/v1/admin/operations/records/${record._id}/actions`).set(auth(token)).send({ ...body, revision: record.revision }).expect(200)).body.data; };
  await request.post('/api/v1/auth/reauthenticate').set(auth(manager.token)).send({ password: manager.pass }).expect(200);
  await act(manager.token, { action: 'approve' }); assert.equal(record.status, 'draft'); assert.equal(record.completedAt, undefined);
  await act(manager.token, { action: 'assign', assignedStaff: staff._id });
  await act(session.accessToken, { action: 'start' }); assert.equal(record.status, 'inProgress');
  await act(session.accessToken, { action: 'note', note: 'DEMO saha çalışması tamamlandı, müdür kontrolü bekleniyor.' });
  await act(session.accessToken, { action: 'submit', approvalPurpose: 'completion', approvers: [manager.user.id] });
  await act(manager.token, { action: 'approve' }); assert.equal(record.status, 'completed'); assert.ok(record.completedAt);
});
it('10–12 audit and scoped reports contain the result; staff cannot administer users, roles, settings or approve own work', async () => {
  const audit = await AuditLog.find({ resourceId: record._id });
  for (const action of ['operation.created', 'operation.submit', 'operation.approve', 'operation.assign', 'operation.start', 'operation.note']) assert.ok(audit.some(item => item.action === action), action);
  const summary = await request.get('/api/v1/admin/operations/summary?kind=application').set(auth(manager.token)).expect(200);
  assert.equal(summary.body.data.statuses.find(item => item._id === 'completed').count, 1);
  const report = await request.get('/api/v1/admin/operations/export.csv?kind=application').set(auth(manager.token)).expect(200); assert.ok(report.text.includes(record.number));
  for (const route of ['/admin/users', '/admin/role-policies', '/admin/settings', '/admin/audit-logs']) await request.get('/api/v1' + route).set(auth(session.accessToken)).expect(403);
  await request.post('/api/v1/admin/users').set(auth(session.accessToken)).send({}).expect(403);
  await request.post(`/api/v1/admin/operations/records/${record._id}/actions`).set(auth(session.accessToken)).send({ action: 'approve', revision: record.revision }).expect(403);
});
it('Windows Defender scans a real attachment; authorized download is byte-identical and foreign department remains denied', async context => {
  if (!scanner) return context.skip('Windows Defender unavailable: real scanner acceptance not executed.');
  const item = await OperationRecord.create({ kind: 'incoming', number: 'DEMO-FILE-1', title: 'DEMO dosya', description: 'DEMO yalıtılmış dosya kabulü', department: department.id, createdBy: staff._id, assignedStaff: staff._id });
  const data = Buffer.from('%PDF-1.7\nDEMO final acceptance document\n%%EOF');
  const uploaded = await request.post(`/api/v1/admin/operations/records/${item.id}/attachments`).set(auth(session.accessToken)).attach('file', data, { filename: 'demo.pdf', contentType: 'application/pdf' }).expect(201);
  assert.equal(uploaded.body.data.scanStatus, 'clean');
  const route = '/api/v1/files/' + uploaded.body.data._id + '/download';
  const downloaded = await request.get(route).set(auth(session.accessToken)).expect(200); assert.deepEqual(downloaded.body, data);
  await request.get(route).set(auth(foreign.token)).expect(404);
});
it('directory search, active filter, name sorting and server pagination reach records beyond the first page without scope escape', async () => {
  const fixtures = Array.from({ length: 24 }, (_, index) => ({ firstName: 'DEMO Directory', lastName: String(index).padStart(2, '0'), role: 'staff', department: department.id,
    passwordHash: 'non-login-fixture', isActive: index % 2 === 0, email: `directory-${index}@example.invalid` }));
  await User.insertMany(fixtures);
  const page = async number => (await request.get(`/api/v1/admin/users?search=DEMO%20Directory&limit=10&page=${number}&sort=name&isActive=true`).set(auth(admin.token)).expect(200)).body;
  const first = await page(1), second = await page(2);
  assert.equal(first.meta.total, 12); assert.equal(second.data.length, 2);
  assert.equal(new Set([...first.data, ...second.data].map(user => user._id)).size, 12);
  assert.equal(second.data[1].lastName, '22');
  const own = await request.get('/api/v1/admin/staff?sort=name&limit=100').set(auth(session.accessToken)).expect(200);
  assert.deepEqual(own.body.data.map(user => user._id), [staff._id]);
  await request.get('/api/v1/admin/users?sort=untrusted').set(auth(admin.token)).expect(400);
});
