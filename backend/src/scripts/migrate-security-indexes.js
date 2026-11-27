import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AuthSession } from '../models/auth-session.js';
import { AuthChallenge } from '../models/auth-challenge.js';
import { RefreshToken } from '../models/refresh-token.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { NotificationReceipt } from '../models/notification-receipt.js';
import { FileRecord } from '../models/file.js';
import { SystemSettings } from '../models/system-settings.js';

// Additive only. Does not drop indexes, delete data, reset accounts or rotate secrets.
const apply = process.argv.includes('--apply');
if (apply && process.env.CONFIRM_SECURITY_INDEX_MIGRATION !== 'yes')
  throw new Error('Yedek ve staging doğrulamasından sonra CONFIRM_SECURITY_INDEX_MIGRATION=yes ile çalıştırın.');
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
await connectDatabase(undefined, { autoIndex: false, autoCreate: false });
try {
  const models = [AuthSession, AuthChallenge, RefreshToken, NotificationCampaign, NotificationReceipt, FileRecord, SystemSettings];
  const report = [];
  for (const model of models) {
    const existing = await model.collection.indexes().catch(error => {
      if (error.code === 26) return []; throw error;
    });
    const item = { collection: model.collection.name, existingIndexes: existing.map(index => index.name),
      expected: model.schema.indexes().map(([fields, options]) => ({ fields, unique: Boolean(options.unique), ttlSeconds: options.expireAfterSeconds })) };
    if (apply) { await model.createIndexes(); item.applied = true; }
    report.push(item);
  }
  console.log(JSON.stringify({ dryRun: !apply, migration: '2026-10-security-indexes', report }, null, 2));
} finally { await disconnectDatabase(); }
