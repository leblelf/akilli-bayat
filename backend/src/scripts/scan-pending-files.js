import path from 'node:path';
import { lstat } from 'node:fs/promises';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { FileRecord } from '../models/file.js';
import { AuditLog } from '../models/audit-log.js';
import { storagePath, scanFile } from '../services/private-files.js';

if (!path.isAbsolute(env.malwareScanner)) throw new Error('Mutlak MALWARE_SCANNER_PATH yapılandırılmalı.');
const scanner = await lstat(env.malwareScanner);
if (!scanner.isFile() || scanner.isSymbolicLink()) throw new Error('Tarayıcı yürütülebilir dosyası geçersiz.');
await connectDatabase();
try {
  const pending = await FileRecord.find({ scanStatus: 'pending', deletedAt: null }).select('+storageKey').limit(50);
  const totals = { clean: 0, rejected: 0, pending: 0 };
  for (const file of pending) {
    const target = await storagePath(file.storageKey);
    const stat = await lstat(target).catch(() => null);
    if (!stat?.isFile() || stat.isSymbolicLink()) { totals.pending++; continue; }
    const status = await scanFile(target); totals[status]++;
    if (status === 'pending') continue;
    const result = await FileRecord.updateOne({ _id: file.id, scanStatus: 'pending', deletedAt: null }, { $set: { scanStatus: status } });
    if (result.modifiedCount) await AuditLog.create({ action: 'file.scanned', resourceType: 'File', resourceId: file.id, after: { scanStatus: status } });
  }
  console.log(JSON.stringify({ scannedBatch: pending.length, ...totals }));
} finally { await disconnectDatabase(); }
