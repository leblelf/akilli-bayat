// Acceptance check against the separately installed local demo, never the real API.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const runtime = path.resolve(process.argv[2] || '');
if (!process.argv[2] || (await fs.lstat(runtime)).isSymbolicLink()) throw new Error('Explicit owned demo runtime required.');
const owner = JSON.parse(await fs.readFile(path.join(runtime, 'demo-owner.json'), 'utf8'));
assert.equal(owner.application, 'akilli-bayat-demo-v270');
assert.equal(JSON.parse(await fs.readFile(path.join(runtime, '..', 'acceptance-owner.json'), 'utf8')).purpose, 'disposable-final-acceptance');
const port = Number(process.argv[3] || 4100);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid local acceptance port.');
const base = `http://127.0.0.1:${port}/api/v1`;
const call = async (route, token, method = 'GET', body) => {
  const response = await fetch(base + route, { method, signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }) });
  return { status: response.status, ...(response.status !== 204 && { body: await response.json() }) };
};
const health = await call('/health');
assert.equal(health.body?.data?.demo, true);
assert.equal(health.body?.data?.instance, 'akilli-bayat-demo-v270');
assert.equal(health.body?.data?.version, '2.11.1');
const inventory = JSON.parse(await fs.readFile(path.join(runtime, 'demo-inventory.json'), 'utf8'));
assert.equal(inventory.total, 1415);
const platform=JSON.parse(await fs.readFile(path.join(runtime,'citizen-platform-inventory.json'),'utf8'));
for(const [key,count] of Object.entries({citizens:50,requests:300,complaints:100,appointments:50,events:30,announcements:40,surveys:20,citizenNotifications:200}))assert.ok(platform.after[key]>=count,key);
const accounts = JSON.parse(await fs.readFile(path.join(runtime, 'demo-accounts.json'), 'utf8'));
const checked = [];
for (const role of ['superAdmin', 'president', 'vicePresident', 'manager', 'staff', 'registry', 'receptionist', 'auditor', 'readOnly']) {
  const account = accounts.find(item => item.role === role);
  const login = await call('/auth/admin/login', null, 'POST', { identifier: account.email, password: account.password });
  assert.equal(login.status, 200, `${role} login failed`);
  let session = login.body.data;
  try {
    assert.equal(session.user.role, role);
    assert.equal(session.user.mustChangePassword, true);
    assert.equal((await call('/admin/operations/records', session.accessToken)).body.code, 'PASSWORD_CHANGE_REQUIRED');
    const newPassword = crypto.randomBytes(24).toString('base64url') + 'Aa1!';
    const changed = await call('/profile/password', session.accessToken, 'PATCH', { currentPassword: account.password, newPassword });
    assert.equal(changed.status, 200); session = changed.body.data;
    assert.equal(session.user.mustChangePassword, false);
    const rotated = await call('/auth/refresh-token', null, 'POST', { refreshToken: session.refreshToken });
    assert.equal(rotated.status, 200, `${role} refresh failed`);
    session = rotated.body.data;
    const me = await call('/auth/me', session.accessToken);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.role, role);
    const options = await call('/admin/operations/options', session.accessToken);
    assert.equal(options.status, 200);
    const inbox = await call('/admin/inbox?limit=2', session.accessToken);
    assert.equal(inbox.status, 200);
    assert.ok(inbox.body.data.total > 0);
    assert.ok(inbox.body.data.items.every(item => !Object.hasOwn(item, 'users')));
    if (!['superAdmin', 'president', 'vicePresident'].includes(role)) assert.equal(options.body.data.departments.length, 1);
    if (role === 'vicePresident') assert.equal(options.body.data.departments.length, 6);
    if (role === 'superAdmin') {
      const counts = { application: 150, incoming: 100, outgoing: 100, task: 120, animal: 50, veterinary: 75, agriculture: 30, tourism: 30 };
      for (const [kind, count] of Object.entries(counts)) {
        const records = await call(`/admin/operations/records?kind=${kind}&limit=1`, session.accessToken);
        assert.equal(records.status, 200);
        assert.equal(records.body.data.total, count, `${kind} initial records`);
      }
    }
    if (role === 'readOnly') {
      const denied = await call('/admin/operations/records', session.accessToken, 'POST', {});
      assert.equal(denied.status, 403);
    }
    checked.push(role);
  } finally {
    assert.equal((await call('/auth/logout', null, 'POST', { refreshToken: session.refreshToken })).status, 204);
    assert.equal((await call('/auth/me', session.accessToken)).status, 401);
  }
}
console.log(JSON.stringify({ passed: true, version: health.body.data.version, initialBusinessRecords: inventory.total,
  citizenPlatform:platform.after,roles: checked, checks: ['packaged API health', 'initial record counts', 'expanded citizen platform seed', 'nine role logins', 'forced first password change', 'token refresh', 'department scope', 'personal inbox', 'read-only denial', 'logout revocation'],
  note: 'Local demo acceptance; not a clean-machine or interactive UI certification.' }, null, 2));
