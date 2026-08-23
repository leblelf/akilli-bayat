import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { profileRouter } from './routes/profile.js';
import { requestRouter } from './routes/requests.js';
import { adminRouter } from './routes/admin.js';
import { updateRouter } from './routes/updates.js';
import { publicRouter } from './routes/public.js';
import { citizenRouter } from './routes/citizen.js';
import { adminContentRouter } from './routes/admin-content.js';
import { errorHandler, notFound } from './middleware/error-handler.js';

export const app = express();
if (env.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin) || env.nodeEnv === 'test') return callback(null, true);
    callback(new Error('CORS origin not allowed'));
  },
  credentials: true,
}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use((request, _response, next) => {
  const hasUnsafeKey = (value) => {
    if (!value || typeof value !== 'object') return false;
    return Object.entries(value).some(([key, child]) =>
      key.startsWith('$') || key.includes('.') || hasUnsafeKey(child));
  };
  if (hasUnsafeKey(request.body) || hasUnsafeKey(request.params) || hasUnsafeKey(request.query)) {
    return next(Object.assign(new Error('Güvensiz sorgu anahtarı'), {
      status: 400,
      code: 'INVALID_INPUT',
    }));
  }
  next();
});
if (env.nodeEnv !== 'test') app.use(morgan('combined'));

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api/updates', updateRouter);
app.use('/api/public', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/requests', requestRouter);
app.use('/api/citizen', citizenRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin', adminContentRouter);
app.use(notFound);
app.use(errorHandler);
