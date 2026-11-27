import crypto from 'node:crypto';
import { Router } from 'express';
import Joi from 'joi';
import rateLimit from 'express-rate-limit';
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { env } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { Passkey, PasskeyChallenge } from '../models/citizen-security.js';
import { User } from '../models/user.js';
import { auditAuth, issueSession } from '../services/session-service.js';
import { createMfaChallenge } from '../services/mfa-service.js';
import { protectWebSession, readWebCookie, webResult } from '../services/web-session.js';

export const passkeyRouter = Router();
const route = asyncHandler;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const cookieName = '__Host-bayat-passkey';
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 300000 };
const supportedAlgorithmIDs = [-7, -257]; // ES256 / RS256: stable WebAuthn browser algorithms.
const invalid = () => new ApiError(400, 'Geçiş anahtarı doğrulanamadı. İşlemi yeniden başlatın.', 'PASSKEY_INVALID');
const limiter = rateLimit({ windowMs: 60000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false });
const own = [authenticate, authorize('citizen')];
const recent = (req, _res, next) => next(req.authSession.reauthenticatedAt && Date.now() - req.authSession.reauthenticatedAt.getTime() < 300000 ? undefined : new ApiError(403, 'Devam etmek için parolanızı yeniden doğrulayın.', 'REAUTH_REQUIRED'));
const body = shape => validate(Joi.object(shape));
const assertion = {
  challengeId: Joi.string().hex().length(48).required(),
  // WebAuthn's nested binary JSON is validated by the verification library.
  response: Joi.object().unknown(true).required(),
};
export const passkeyConfigured = () => Boolean(env.passkeyOrigin && env.passkeyRpId);
passkeyRouter.use((req, res, next) => {
  if (!passkeyConfigured()) return next(new ApiError(503, 'Geçiş anahtarı için kurumsal HTTPS adresi yapılandırılmalı.', 'PASSKEY_NOT_CONFIGURED'));
  if (req.get('Origin') !== env.passkeyOrigin) return next(new ApiError(403, 'Geçiş anahtarı kaynağı geçersiz.', 'WEB_ORIGIN_REQUIRED'));
  protectWebSession(req, res, next);
}, limiter);

async function challenge(req, res, options, purpose, extra = {}) {
  const binding = crypto.randomBytes(32).toString('base64url');
  const item = await PasskeyChallenge.create({ _id: crypto.randomBytes(24).toString('hex'),
    challenge: options.challenge, purpose, bindingHash: hash(binding), expiresAt: new Date(Date.now() + 300000), ...extra });
  res.cookie(cookieName, binding, cookieOptions);
  res.json({ success: true, data: { challengeId: item.id, options } });
}
async function consume(req, res, purpose, extra = {}) {
  const binding = readWebCookie(req, cookieName);
  if (!binding) throw invalid();
  const item = await PasskeyChallenge.findOneAndUpdate({ _id: req.body.challengeId, purpose,
    bindingHash: hash(binding), usedAt: null, expiresAt: { $gt: new Date() }, ...extra },
  { $set: { usedAt: new Date() } }, { new: true }).select('+challenge');
  res.clearCookie(cookieName, { ...cookieOptions, maxAge: undefined });
  if (!item) throw invalid();
  // Reject cross-origin iframes even when their top-level site is otherwise trusted.
  try {
    const data = JSON.parse(Buffer.from(req.body.response.response.clientDataJSON, 'base64url').toString('utf8'));
    if (data.crossOrigin === true || data.topOrigin) throw invalid();
  } catch { throw invalid(); }
  return item;
}
passkeyRouter.get('/', ...own, route(async (req, res) => {
  const data = await Passkey.find({ citizen: req.user.id }).select('name createdAt lastUsedAt deviceType backedUp').sort({ createdAt: -1 }).lean();
  res.json({ success: true, data });
}));
passkeyRouter.post('/register/options', ...own, recent, body({}), route(async (req, res) => {
  const keys = await Passkey.find({ citizen: req.user.id }).select('transports userHandle');
  if (keys.length >= 10) throw new ApiError(409, 'En fazla 10 geçiş anahtarı eklenebilir.', 'PASSKEY_LIMIT');
  const userHandle = keys[0]?.userHandle || crypto.randomBytes(32).toString('base64url');
  const options = await generateRegistrationOptions({ rpName: 'Akıllı Bayat', rpID: env.passkeyRpId,
    userName: req.user.email || req.user.id, userDisplayName: req.user.firstName + ' ' + req.user.lastName,
    userID: Buffer.from(userHandle, 'base64url'), timeout: 60000, attestationType: 'none', supportedAlgorithmIDs,
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    excludeCredentials: keys.map(k => ({ id: k.id, transports: k.transports })) });
  await challenge(req, res, options, 'registration', { citizen: req.user.id, sessionId: req.authSession.id, authVersion: req.user.authVersion, userHandle });
}));
passkeyRouter.post('/register/verify', ...own, recent, body({ ...assertion, name: Joi.string().trim().min(1).max(60).required() }), route(async (req, res) => {
  const c = await consume(req, res, 'registration', { citizen: req.user.id, sessionId: req.authSession.id, authVersion: req.user.authVersion });
  let result;
  try { result = await verifyRegistrationResponse({ response: req.body.response, expectedChallenge: c.challenge,
    expectedOrigin: env.passkeyOrigin, expectedRPID: env.passkeyRpId, requireUserVerification: true, supportedAlgorithmIDs }); } catch { throw invalid(); }
  if (!result.verified) throw invalid();
  const info = result.registrationInfo;
  try { await Passkey.create({ _id: info.credential.id, citizen: req.user.id, userHandle: c.userHandle, name: req.body.name,
    publicKey: Buffer.from(info.credential.publicKey), counter: info.credential.counter,
    transports: info.credential.transports, deviceType: info.credentialDeviceType, backedUp: info.credentialBackedUp }); }
  catch (e) { if (e.code === 11000) throw invalid(); throw e; }
  await auditAuth('auth.passkey.registered', req, req.user.id);
  res.status(201).json({ success: true, data: { registered: true } });
}));
passkeyRouter.post('/login/options', body({}), route(async (req, res) => {
  // Discoverable credentials avoid exposing whether a submitted e-mail exists.
  const options = await generateAuthenticationOptions({ rpID: env.passkeyRpId, userVerification: 'required', timeout: 60000 });
  await challenge(req, res, options, 'authentication');
}));
passkeyRouter.post('/login/verify', body({ ...assertion, remember: Joi.boolean() }), route(async (req, res) => {
  const c = await consume(req, res, 'authentication');
  const credentialId = req.body.response.id;
  if (typeof credentialId !== 'string' || !/^[\w-]{1,1400}$/.test(credentialId)) throw invalid();
  const key = await Passkey.findById(credentialId).select('+publicKey');
  if (!key || req.body.response.response.userHandle !== key.userHandle) throw invalid();
  const user = await User.findOne({ _id: key.citizen, role: 'citizen', isActive: true, deletedAt: null }).select('+lockedUntil');
  if (!user || (user.lockedUntil && user.lockedUntil > new Date())) throw invalid();
  let result;
  try { result = await verifyAuthenticationResponse({ response: req.body.response, expectedChallenge: c.challenge,
    expectedOrigin: env.passkeyOrigin, expectedRPID: env.passkeyRpId, requireUserVerification: true,
    credential: { id: key.id, publicKey: new Uint8Array(key.publicKey), counter: key.counter, transports: key.transports } }); } catch { throw invalid(); }
  if (!result.verified) throw invalid();
  const claimed = await Passkey.updateOne({ _id: key.id, revision: key.revision }, { $set: {
    counter: result.authenticationInfo.newCounter, backedUp: result.authenticationInfo.credentialBackedUp, lastUsedAt: new Date() }, $inc: { revision: 1 } });
  if (!claimed.modifiedCount) throw invalid();
  await auditAuth('auth.passkey.login', req, user.id);
  // Existing TOTP remains required; adding a passkey never downgrades MFA policy.
  const data = user.mfaEnabled ? await createMfaChallenge(user, 'citizen') : await issueSession(user, req, { clientType: 'citizen' });
  return webResult(req, res, data);
}));
passkeyRouter.delete('/:credentialId', ...own, recent, route(async (req, res) => {
  if (!/^[\w-]{1,1400}$/.test(req.params.credentialId)) throw invalid();
  const result = await Passkey.deleteOne({ _id: req.params.credentialId, citizen: req.user.id });
  if (!result.deletedCount) throw new ApiError(404, 'Geçiş anahtarı bulunamadı.', 'NOT_FOUND');
  await auditAuth('auth.passkey.removed', req, req.user.id);
  res.status(204).end();
}));
