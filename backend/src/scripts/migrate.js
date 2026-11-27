import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { runMigrations } from '../services/migrations.js';

const apply = process.argv.includes('--apply');
if (apply && process.env.CONFIRM_DATABASE_MIGRATION !== 'yes')
  throw new Error('Yedeği doğruladıktan sonra CONFIRM_DATABASE_MIGRATION=yes ile açık onay verin.');
mongoose.set('autoIndex', false); mongoose.set('autoCreate', false);
await connectDatabase(undefined, { autoIndex: false, autoCreate: false });
try { console.log(JSON.stringify(await runMigrations(mongoose.connection.db, { apply }), null, 2)); }
finally { await disconnectDatabase(); }
