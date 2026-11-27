import cors from 'cors';
import express from 'express';
import crypto from 'node:crypto';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { profileRouter } from './routes/profile.js';
import { passkeyRouter } from './routes/passkeys.js';
import { citizenPushRouter } from './routes/citizen-push.js';
import { requestRouter } from './routes/requests.js';
import { adminRouter } from './routes/admin.js';
import { updateRouter } from './routes/updates.js';
import { publicRouter } from './routes/public.js';
import { citizenRouter } from './routes/citizen.js';
import { adminContentRouter } from './routes/admin-content.js';
import { fileRouter } from './routes/files.js';
import { systemRouter } from './routes/system.js';
import { notificationReceiptRouter } from './routes/notification-receipts.js';
import { operationsRouter } from './routes/operations.js';
import { rolePoliciesRouter } from './routes/role-policies.js';
import { fieldMapRouter } from './routes/field-map.js';
import { staffInboxRouter } from './routes/staff-inbox.js';
import { globalSearchRouter } from './routes/global-search.js';
import { citizenPlatformRouter, adminPlatformRouter } from './routes/citizen-platform.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { ApiError } from './utils/api-error.js';

export const app = express();
app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');
app.use(helmet());
app.use((request, response, next) => {
  request.requestId = crypto.randomUUID();
  response.setHeader('X-Request-ID', request.requestId);
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('API-Version', '1');
  if (env.requireHttps && !request.secure) return next(new ApiError(400, 'Güvenli HTTPS bağlantısı gerekli.', 'HTTPS_REQUIRED'));
  if (env.nodeEnv !== 'test') {
    const start = Date.now();
    response.once('finish', () => console.log(JSON.stringify({
      event: 'api.request', requestId: request.requestId, method: request.method,
      route: request.route ? request.baseUrl + request.route.path : 'unmatched',
      status: response.statusCode, elapsedMs: Date.now() - start,
    })));
  }
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    callback(new ApiError(403, 'Bu istemci kaynağına izin verilmiyor.', 'ORIGIN_NOT_ALLOWED'));
  },
  credentials: true,
}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb', parameterLimit: 100 }));
app.use((request, _response, next) => {
  let visitedKeys = 0;
  const hasUnsafeKey = (value, depth = 0) => {
    if (!value || typeof value !== 'object') return false;
    if (depth > 16) return true;
    return Object.entries(value).some(([key, child]) =>
      ++visitedKeys > 2000 || key.includes('$') || key.includes('.') ||
      ['__proto__', 'prototype', 'constructor'].includes(key) || hasUnsafeKey(child, depth + 1));
  };
  if (hasUnsafeKey(request.body) || hasUnsafeKey(request.params) || hasUnsafeKey(request.query)) {
    return next(Object.assign(new Error('Güvensiz sorgu anahtarı'), {
      status: 400,
      code: 'INVALID_INPUT',
    }));
  }
  next();
});
const apiRouter = express.Router();
for (const router of [profileRouter, requestRouter, citizenRouter, adminRouter, adminContentRouter, publicRouter]) {
  for (const name of ['id', 'userId', 'contentId', 'surveyId', 'streetId']) {
    router.param(name, (_req, _res, next, value) => {
      if (!/^[a-f0-9]{24}$/iu.test(value)) return next(new ApiError(400, 'Kayıt kimliği geçersiz.', 'INVALID_ID'));
      next();
    });
  }
}
apiRouter.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', version: '2.11.0', demo: env.demo, instance: env.demo ? 'akilli-bayat-demo-v270' : 'municipality-api' } }));
apiRouter.use('/updates', updateRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/auth/passkeys', passkeyRouter);
apiRouter.use('/profile', profileRouter);
apiRouter.use('/', fileRouter);
apiRouter.use('/requests', requestRouter);
apiRouter.use('/citizen', notificationReceiptRouter);
apiRouter.use('/citizen', citizenRouter);
apiRouter.use('/citizen/platform', citizenPlatformRouter);
apiRouter.use('/citizen/push', citizenPushRouter);
apiRouter.use('/admin/platform', adminPlatformRouter);
apiRouter.use('/admin', systemRouter);
apiRouter.use('/admin/inbox', staffInboxRouter);
apiRouter.use('/admin', globalSearchRouter);
apiRouter.use('/admin/operations', operationsRouter);
apiRouter.use('/admin/role-policies', rolePoliciesRouter);
apiRouter.use('/admin/field-map', fieldMapRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/admin', adminContentRouter);
app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);
app.use(notFound);
app.use(errorHandler);
