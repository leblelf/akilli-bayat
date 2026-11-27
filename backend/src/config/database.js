import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDatabase(uri = env.mongoUri, options = {}) {
  mongoose.set('strictQuery', true);
  mongoose.set('maxTimeMS', env.dbQueryTimeoutMs);
  await mongoose.connect(uri, { autoIndex: options.autoIndex ?? env.nodeEnv !== 'production',
    ...(options.autoCreate !== undefined ? { autoCreate: options.autoCreate } : {}),
    maxPoolSize: 20, serverSelectionTimeoutMS: 5000, socketTimeoutMS: 20000,
    ...(env.mongoTls ? { tls: true } : {}) });
  if (env.demo && (mongoose.connection.name !== 'akilli_bayat_demo_v270' || !['127.0.0.1', 'localhost', '::1'].includes(mongoose.connection.host))) {
    await mongoose.disconnect(); throw new Error('Demo ayrı ve yerel demo veritabanı gerektirir.');
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
