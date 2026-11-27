import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';

// All accounts, secrets and sessions in this file are ephemeral test fixtures.
process.env.NODE_ENV = 'test';
process.env.JWT_REFRESH_TTL_DAYS = '30';
process.env.JWT_ACCESS_SECRET = crypto.randomBytes(48).toString('base64url');
process.env.JWT_REFRESH_SECRET = crypto.randomBytes(48).toString('base64url');
process.env.SECURITY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
process.env.MFA_REQUIRED_ROLES = '';
process.env.MAIL_PROVIDER = '';
process.env.PASSWORD_RESET_URL = '';

let mongo, request, disconnectDatabase, User, AuthSession, RefreshToken, AuthChallenge, env;
let issueSession, revokeAllSessions, rotate, createTotp, adminLogin, citizenLogin;
let setResetMailTransportForTests, requestPasswordReset, resetPassword;
const password = 'SadeceTestIcin793!';
const metadata = { ip: '127.0.0.1', headers: { 'user-agent': 'security-regression-test' } };
let nextAccount = 0;
async function account(overrides = {}) {
  return User.create({ firstName: 'Test', lastName: 'Hesabı', role: 'citizen',
    email: `auth-${++nextAccount}@example.invalid`, passwordHash: await User.hashPassword(password), ...overrides });
}
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
async function expectCode(promise, status, code) {
  const response = await promise.expect(status);
  assert.equal(response.body.code, code, JSON.stringify(response.body));
  return response;
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  process.env.MONGODB_URI = mongo.getUri();
  const database = await import('../src/config/database.js');
  disconnectDatabase = database.disconnectDatabase;
  ({ env } = await import('../src/config/env.js'));
  ({ User } = await import('../src/models/user.js'));
  ({ AuthSession } = await import('../src/models/auth-session.js'));
  ({ RefreshToken } = await import('../src/models/refresh-token.js'));
  ({ AuthChallenge } = await import('../src/models/auth-challenge.js'));
  ({ issueSession, revokeAllSessions, rotate, adminLogin, citizenLogin } = await import('../src/services/auth-service.js'));
  ({ createTotp } = await import('../src/services/mfa-service.js'));
  ({ setResetMailTransportForTests, requestPasswordReset, resetPassword } = await import('../src/services/password-reset-service.js'));
  const { app } = await import('../src/app.js');
  request = (await import('supertest')).default(app);
  await database.connectDatabase(process.env.MONGODB_URI);
});
after(async () => {
  if (disconnectDatabase) await disconnectDatabase();
  if (mongo) await mongo.stop();
});

describe('Authentication security regressions (isolated MongoDB)', () => {
  it('legacy/citizen entry points cannot authenticate institutional accounts', async () => {
    const user = await account({ role: 'superAdmin' });
    for (const path of ['/api/auth/login', '/api/auth/citizen/login']) {
      await expectCode(request.post(path).send({ identifier: user.email, password }), 401, 'INVALID_CREDENTIALS');
    }
    const response = await request.post('/api/auth/admin/login').send({ identifier: user.email, password }).expect(200);
    assert.ok(response.body.data.accessToken);
    assert.deepEqual(response.body.data.user.permissions, ['*']);
    assert.equal(response.body.data.user.passwordHash, undefined);
  });

  it('login aliases share account lockout and inactive accounts never receive tokens', async () => {
    const user = await account();
    await User.updateOne({ _id: user.id }, { $set: { failedLoginAttempts: 4 } });
    await expectCode(request.post('/api/auth/login').send({ identifier: user.email, password: 'IncorrectPassword6!' }), 401, 'INVALID_CREDENTIALS');
    const locked = await User.findById(user.id).select('+failedLoginAttempts +lockedUntil');
    assert.equal(locked.failedLoginAttempts, 5);
    assert.ok(locked.lockedUntil > new Date());
    await expectCode(request.post('/api/auth/citizen/login').send({ identifier: user.email, password }), 401, 'INVALID_CREDENTIALS');
    const admin = await account({ role: 'superAdmin', isActive: false });
    await expectCode(request.post('/api/auth/admin/login').send({ identifier: admin.email, password }), 401, 'INVALID_CREDENTIALS');
    assert.equal(await AuthSession.countDocuments({ user: admin.id }), 0);
    const citizen = await account();
    await expectCode(request.post('/api/auth/admin/login').send({ identifier: citizen.email, password }), 401, 'INVALID_CREDENTIALS');
  });

  it('JWT requires the access audience, issuer, HS256 algorithm and a live session', async () => {
    const user = await account();
    const login = await citizenLogin(user.email, password, metadata);
    const claims = jwt.decode(login.accessToken);
    assert.equal(claims.aud, env.accessAudience);
    assert.equal(claims.iss, env.jwtIssuer);
    assert.ok(claims.exp - claims.iat <= 900);
    const { sub, sid, ver, type } = claims;
    for (const options of [
      { algorithm: 'HS256', issuer: env.jwtIssuer, audience: 'another-service' },
      { algorithm: 'HS256', issuer: 'another-issuer', audience: env.accessAudience },
      { algorithm: 'HS384', issuer: env.jwtIssuer, audience: env.accessAudience },
    ]) {
      const token = jwt.sign({ sub, sid, ver, type }, env.accessSecret, { ...options, expiresIn: '5m' });
      await expectCode(request.get('/api/auth/me').set(bearer(token)), 401, 'TOKEN_EXPIRED');
    }
    const noSession = jwt.sign({ sub, ver, type }, env.accessSecret,
      { algorithm: 'HS256', issuer: env.jwtIssuer, audience: env.accessAudience, expiresIn: '5m' });
    await expectCode(request.get('/api/auth/me').set(bearer(noSession)), 401, 'TOKEN_EXPIRED');
    await expectCode(request.get('/api/auth/me').set(bearer(login.refreshToken)), 401, 'TOKEN_EXPIRED');
    await request.get('/api/auth/me').set(bearer(login.accessToken)).expect(200);
  });

  it('logout invalidates access and refresh tokens immediately', async () => {
    const user = await account();
    const login = await issueSession(user, metadata);
    await request.post('/api/auth/logout').send({ refreshToken: login.refreshToken }).expect(204);
    await expectCode(request.get('/api/profile').set(bearer(login.accessToken)), 401, 'TOKEN_EXPIRED');
    await expectCode(request.post('/api/auth/refresh-token').send({ refreshToken: login.refreshToken }), 401, 'INVALID_REFRESH_TOKEN');
  });

  it('refresh rotation is atomic and reuse revokes its complete session family', async () => {
    const user = await account();
    const original = await issueSession(user, metadata);
    const results = await Promise.allSettled([rotate(original.refreshToken, metadata), rotate(original.refreshToken, metadata)]);
    const winners = results.filter((item) => item.status === 'fulfilled');
    assert.ok(winners.length <= 1, 'Both requests must never receive usable successor tokens.');
    assert.ok(results.some((item) => item.status === 'rejected' && item.reason.code === 'INVALID_REFRESH_TOKEN'));
    const sessionId = jwt.decode(original.accessToken).sid;
    assert.ok((await AuthSession.findById(sessionId)).revokedAt);
    await expectCode(request.get('/api/profile').set(bearer(original.accessToken)), 401, 'TOKEN_EXPIRED');
    for (const item of winners) {
      await expectCode(request.get('/api/auth/me').set(bearer(item.value.accessToken)), 401, 'TOKEN_EXPIRED');
      await assert.rejects(rotate(item.value.refreshToken, metadata), { code: 'INVALID_REFRESH_TOKEN' });
    }
    const otherSession = await issueSession(await User.findById(user.id), metadata);
    await request.get('/api/auth/me').set(bearer(otherSession.accessToken)).expect(200);
    const active = await RefreshToken.findOne({ sessionId: jwt.decode(otherSession.accessToken).sid });
    assert.notEqual(active.tokenHash, otherSession.refreshToken);
    assert.match(active.tokenHash, /^[a-f0-9]{64}$/u);
  });

  it('only session owners can list/revoke sessions; logout-all invalidates all devices', async () => {
    const user = await account();
    const first = await issueSession(user, metadata);
    const second = await issueSession(user, { ...metadata, headers: { 'user-agent': 'second-device' } });
    const stranger = await issueSession(await account(), metadata);
    const sessions = await request.get('/api/auth/sessions').set(bearer(first.accessToken)).expect(200);
    assert.equal(sessions.body.data.length, 2);
    assert.equal(sessions.body.data.filter((item) => item.current).length, 1);
    assert.ok(sessions.body.data.every((item) => !('tokenHash' in item) && !('user' in item)));
    const secondId = jwt.decode(second.accessToken).sid;
    await expectCode(request.delete(`/api/auth/sessions/${secondId}`).set(bearer(stranger.accessToken)), 404, 'SESSION_NOT_FOUND');
    await request.delete(`/api/auth/sessions/${secondId}`).set(bearer(first.accessToken)).expect(204);
    await expectCode(request.get('/api/auth/me').set(bearer(second.accessToken)), 401, 'TOKEN_EXPIRED');
    await request.get('/api/auth/me').set(bearer(first.accessToken)).expect(200);
    await request.post('/api/auth/logout-all').set(bearer(first.accessToken)).expect(204);
    await expectCode(request.get('/api/auth/me').set(bearer(first.accessToken)), 401, 'TOKEN_EXPIRED');
  });

  it('temporary passwords are gated, and password rotation revokes every old session', async () => {
    const user = await account({ role: 'superAdmin', mustChangePassword: true });
    const login = await issueSession(user, metadata);
    const other = await issueSession(user, metadata);
    await request.get('/api/auth/me').set(bearer(login.accessToken)).expect(200);
    await expectCode(request.get('/api/admin/dashboard').set(bearer(login.accessToken)), 403, 'PASSWORD_CHANGE_REQUIRED');
    const result = await request.patch('/api/profile/password').set(bearer(login.accessToken))
      .send({ currentPassword: password, newPassword: 'DegisenYeniParola846!' }).expect(200);
    assert.equal(result.body.data.user.mustChangePassword, false);
    assert.ok(result.body.data.refreshToken);
    await expectCode(request.get('/api/auth/me').set(bearer(login.accessToken)), 401, 'TOKEN_EXPIRED');
    await expectCode(request.get('/api/auth/me').set(bearer(other.accessToken)), 401, 'TOKEN_EXPIRED');
    await assert.rejects(rotate(other.refreshToken, metadata), { code: 'INVALID_REFRESH_TOKEN' });
    await request.get('/api/admin/dashboard').set(bearer(result.body.data.accessToken)).expect(200);
    const changed = await User.findById(user.id).select('+passwordHash');
    assert.equal(await changed.verifyPassword('DegisenYeniParola846!'), true);
    assert.match(changed.passwordHash, /^\$2[aby]\$12\$/u);
  });

  it('authority changes revoke old sessions and active-scope checks fail closed', async () => {
    const user = await account({ role: 'superAdmin' });
    const login = await issueSession(user, metadata);
    await User.updateOne({ _id: user.id }, { $set: { role: 'president' } });
    await revokeAllSessions(user.id, 'role-changed');
    await expectCode(request.get('/api/admin/dashboard').set(bearer(login.accessToken)), 401, 'TOKEN_EXPIRED');
    const missingScope = await issueSession(await account({ role: 'staff' }), metadata);
    await expectCode(request.get('/api/admin/dashboard').set(bearer(missingScope.accessToken)), 403, 'SCOPE_REQUIRED');
    const { Department } = await import('../src/models/department.js');
    const department = await Department.create({ name: 'Test Birimi', code: 'AUTHTEST', isActive: false });
    const inactiveScope = await issueSession(await account({ role: 'manager', department: department.id }), metadata);
    await expectCode(request.get('/api/admin/dashboard').set(bearer(inactiveScope.accessToken)), 403, 'SCOPE_REQUIRED');
    const mukhtar = await account({ role: 'mukhtar', neighborhood: 'Test Mahallesi' });
    const mukhtarLogin = await issueSession(mukhtar, metadata);
    await expectCode(request.patch('/api/profile').set(bearer(mukhtarLogin.accessToken))
      .send({ neighborhood: 'Başka Mahalle' }), 403, 'SCOPE_REQUIRED');
  });

  it('auth DTOs never expose push tokens, hashes, lock state or MFA secrets', async () => {
    const user = await account({ fcmTokens: [{ token: 'test-private-device-token', platform: 'android' }] });
    const login = await issueSession(user, metadata);
    for (const value of [login.user,
      (await request.get('/api/auth/me').set(bearer(login.accessToken)).expect(200)).body.data,
      (await request.get('/api/profile').set(bearer(login.accessToken)).expect(200)).body.data]) {
      for (const field of ['passwordHash', 'fcmTokens', 'authVersion', 'failedLoginAttempts', 'lockedUntil',
        'mfaSecret', 'mfaPendingSecret', 'mfaRecoveryHashes', 'mfaLastStep']) assert.equal(value[field], undefined, field);
    }
    assert.equal((await User.findById(user.id)).fcmTokens, undefined);
    assert.equal((await User.findById(user.id).select('+fcmTokens')).fcmTokens.length, 1);
  });

  it('new password policy checks UTF-8 bytes, strength and unknown auth fields', async () => {
    const { strongPasswordSchema } = await import('../src/services/password-policy.js');
    assert.ok(strongPasswordSchema.validate('ş'.repeat(36) + '123!').error);
    assert.ok(strongPasswordSchema.validate('Short123!').error);
    assert.ok(strongPasswordSchema.validate('aaaaaaaaaaaa').error);
    assert.equal(strongPasswordSchema.validate('GeciciParola123!').error, undefined);
    const user = await account();
    await expectCode(request.post('/api/auth/login').send({ identifier: user.email, password, role: 'superAdmin' }), 400, 'VALIDATION_ERROR');
    await expectCode(request.post('/api/auth/register').send({ firstName: 'Test', lastName: 'Test',
      email: 'oversize@example.invalid', password: 'ş'.repeat(36) + '123!' }), 400, 'VALIDATION_ERROR');
  });

  it('password recovery requires a real configured provider and never exposes delivery/account existence', async () => {
    setResetMailTransportForTests(undefined);
    await expectCode(request.post('/api/auth/forgot-password').send({ identifier: 'unknown@example.invalid' }), 503, 'EMAIL_PROVIDER_REQUIRED');
    const user = await account();
    let delivered;
    setResetMailTransportForTests(async (mail) => { delivered = mail; });
    const known = await request.post('/api/auth/forgot-password').send({ identifier: user.email }).expect(200);
    const unknown = await request.post('/api/auth/forgot-password').send({ identifier: 'unknown@example.invalid' }).expect(200);
    assert.deepEqual(known.body, unknown.body);
    assert.doesNotMatch(known.body.message, /gönderildi|teslim/iu);
    assert.match(delivered.token, /^[A-Za-z0-9_-]{43}$/u);
    assert.equal(delivered.email, user.email);
    const record = await AuthChallenge.findOne({ user: user.id, purpose: 'password-reset' });
    assert.notEqual(record.id, delivered.token);
    assert.equal(JSON.stringify(record).includes(delivered.token), false);
  });

  it('reset codes expire, are one-use under concurrency, and revoke old sessions', async () => {
    const user = await account();
    const old = await issueSession(user, metadata);
    let code;
    setResetMailTransportForTests(async (mail) => { code = mail.token; });
    await requestPasswordReset(user.email, metadata);
    const results = await Promise.allSettled([
      resetPassword(code, 'YeniTestParolasi124!', metadata), resetPassword(code, 'YeniTestParolasi124!', metadata),
    ]);
    assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
    assert.ok(results.some((item) => item.status === 'rejected' && item.reason.code === 'INVALID_RESET_TOKEN'));
    await expectCode(request.get('/api/auth/me').set(bearer(old.accessToken)), 401, 'TOKEN_EXPIRED');
    await assert.rejects(rotate(old.refreshToken, metadata), { code: 'INVALID_REFRESH_TOKEN' });
    await assert.rejects(resetPassword(code, password, metadata), { code: 'INVALID_RESET_TOKEN' });
    const expiredUser = await account();
    await requestPasswordReset(expiredUser.email, metadata);
    await AuthChallenge.updateOne({ user: expiredUser.id, purpose: 'password-reset' }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await assert.rejects(resetPassword(code, password, metadata), { code: 'INVALID_RESET_TOKEN' });
  });

  it('failed mail delivery invalidates the token without pretending a message was sent', async () => {
    const user = await account();
    setResetMailTransportForTests(async () => { throw new Error('Simulated provider failure'); });
    assert.deepEqual(await requestPasswordReset(user.email, metadata), { accepted: true });
    const record = await AuthChallenge.findOne({ user: user.id, purpose: 'password-reset' });
    assert.ok(record.usedAt);
    setResetMailTransportForTests(undefined);
  });

  it('TOTP enrollment encrypts secrets, blocks replay, requires MFA login and consumes recovery codes once', async () => {
    const user = await account({ role: 'superAdmin' });
    const initial = await issueSession(user, metadata);
    const enrollment = await request.post('/api/auth/mfa/enroll').set(bearer(initial.accessToken))
      .send({ currentPassword: password }).expect(200);
    const secret = enrollment.body.data.secret;
    assert.ok(enrollment.body.data.otpauthUrl.startsWith('otpauth://totp/'));
    const pending = await User.findById(user.id).select('+mfaPendingSecret');
    assert.equal(pending.mfaPendingSecret.includes(secret), false);
    const code = createTotp(secret).generate();
    const confirmation = await request.post('/api/auth/mfa/confirm').set(bearer(initial.accessToken)).send({ code }).expect(200);
    const enrolled = confirmation.body.data;
    assert.equal(enrolled.recoveryCodes.length, 10);
    await expectCode(request.get('/api/auth/me').set(bearer(initial.accessToken)), 401, 'TOKEN_EXPIRED');
    const stored = await User.findById(user.id).select('+mfaSecret +mfaRecoveryHashes');
    assert.ok(stored.mfaEnabled);
    assert.equal(stored.mfaSecret.includes(secret), false);
    assert.equal(stored.mfaRecoveryHashes.length, 10);
    assert.equal(JSON.stringify(stored.mfaRecoveryHashes).includes(enrolled.recoveryCodes[0]), false);
    const challengeResponse = await request.post('/api/auth/admin/login').send({ identifier: user.email, password }).expect(200);
    const challenge = challengeResponse.body.data;
    assert.equal(challenge.mfaRequired, true);
    assert.equal(challenge.accessToken, undefined);
    assert.equal(challenge.user, undefined);
    await expectCode(request.post('/api/auth/mfa/verify').send({ challengeToken: challenge.challengeToken, code }), 401, 'MFA_INVALID_CODE');
    const verified = await request.post('/api/auth/mfa/verify')
      .send({ challengeToken: challenge.challengeToken, code: enrolled.recoveryCodes[0] }).expect(200);
    await request.get('/api/admin/dashboard').set(bearer(verified.body.data.accessToken)).expect(200);
    await expectCode(request.post('/api/auth/mfa/verify')
      .send({ challengeToken: challenge.challengeToken, code: enrolled.recoveryCodes[1] }), 401, 'MFA_CHALLENGE_INVALID');
    const nextChallenge = await adminLogin(user.email, password, metadata);
    await expectCode(request.post('/api/auth/mfa/verify')
      .send({ challengeToken: nextChallenge.challengeToken, code: enrolled.recoveryCodes[0] }), 401, 'MFA_INVALID_CODE');
    const unverified = await issueSession(await User.findById(user.id), metadata, { clientType: 'admin' });
    await expectCode(request.get('/api/admin/dashboard').set(bearer(unverified.accessToken)), 403, 'MFA_SETUP_REQUIRED');
    await assert.rejects(rotate(unverified.refreshToken, metadata), { code: 'INVALID_REFRESH_TOKEN' });
    env.mfaRequiredRoles.push('superAdmin');
    try {
      await expectCode(request.post('/api/auth/mfa/disable').set(bearer(enrolled.accessToken))
        .send({ currentPassword: password, code: enrolled.recoveryCodes[1] }), 409, 'MFA_REQUIRED');
    } finally { env.mfaRequiredRoles.splice(env.mfaRequiredRoles.indexOf('superAdmin'), 1); }
    const disabled = await request.post('/api/auth/mfa/disable').set(bearer(enrolled.accessToken))
      .send({ currentPassword: password, code: enrolled.recoveryCodes[1] }).expect(200);
    assert.equal(disabled.body.data.user.mfaEnabled, false);
    await expectCode(request.get('/api/auth/me').set(bearer(enrolled.accessToken)), 401, 'TOKEN_EXPIRED');
    await request.get('/api/admin/dashboard').set(bearer(disabled.body.data.accessToken)).expect(200);
  });

  it('required MFA enrollment grants only security remediation until configured', async () => {
    env.mfaRequiredRoles.push('superAdmin');
    try {
      const user = await account({ role: 'superAdmin' });
      const login = await adminLogin(user.email, password, metadata);
      assert.equal(login.user.mfaEnrollmentRequired, true);
      await request.get('/api/auth/security').set(bearer(login.accessToken)).expect(200);
      await request.get('/api/auth/sessions').set(bearer(login.accessToken)).expect(200);
      await expectCode(request.get('/api/admin/dashboard').set(bearer(login.accessToken)), 403, 'MFA_SETUP_REQUIRED');
    } finally { env.mfaRequiredRoles.splice(env.mfaRequiredRoles.indexOf('superAdmin'), 1); }
  });
});
