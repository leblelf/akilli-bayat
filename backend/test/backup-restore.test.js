import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { backupLocalDatabase, restoreLocalDatabase } from '../src/services/local-backup.js';
import { runMigrations } from '../src/services/migrations.js';
const toolsDirectory = process.env.MONGODB_TOOLS_DIRECTORY;
let mongo, connection, restored, temporary, source, directory, uri, storageRoot;
before(async () => {
  if (!toolsDirectory) return;
  temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'bayat-backup-acceptance-'));
  mongo = await MongoMemoryServer.create(); source = mongo.getUri('akilli_bayat_backup_fixture'); uri = mongo.getUri('akilli_bayat_restore_acceptance');
  connection = await mongoose.createConnection(source, { autoCreate: false, autoIndex: false }).asPromise();
  await runMigrations(connection.db, { apply: true });
  const department = new mongoose.Types.ObjectId(), user = new mongoose.Types.ObjectId();
  await connection.db.collection('departments').insertOne({ _id: department, name: 'DEMO birim', code: 'DEMO' });
  await connection.db.collection('users').insertOne({ _id: user, email: 'backup@example.invalid', department });
  await connection.db.collection('operationrecords').insertOne({ number: 'DEMO-1', createdBy: user, department, createdAt: new Date('2026-11-25T09:00:00Z'), revision: 2 });
  storageRoot = path.join(temporary, 'source-files'); await fs.mkdir(storageRoot);
  await fs.writeFile(path.join(storageRoot, '12345678-1234-1234-1234-123456789abc.bin'), '%PDF-1.7\nDEMO\n%%EOF');
  directory = path.join(temporary, 'backup');
});
after(async () => {
  await restored?.close(); await connection?.close(); await mongo?.stop();
  if (temporary && path.dirname(temporary) === path.resolve(os.tmpdir()) && path.basename(temporary).startsWith('bayat-backup-acceptance-')) await fs.rm(temporary, { recursive: true });
});
it('mongodump/mongorestore round-trip retains BSON relations, dates, indexes, migration ledger and private file bytes', { skip: !toolsDirectory && 'MONGODB_TOOLS_DIRECTORY required; not verified without official tools' }, async () => {
  await assert.rejects(backupLocalDatabase({ uri: source, directory, toolsDirectory }), /quiesced/);
  await backupLocalDatabase({ uri: source, directory, toolsDirectory, storageRoot, quiesced: true });
  const out = path.join(temporary, 'restored-files');
  await restoreLocalDatabase({ uri, directory, toolsDirectory, storageRoot: out });
  restored = await mongoose.createConnection(uri, { autoCreate: false, autoIndex: false }).asPromise();
  for (const { name } of await connection.db.listCollections().toArray()) {
    assert.deepEqual(await restored.db.collection(name).find().sort({ _id: 1 }).toArray(), await connection.db.collection(name).find().sort({ _id: 1 }).toArray(), name);
    const normalize = indexes => indexes.map(index => ({ ...index, orderedKey: Object.entries(index.key) })).sort((a, b) => a.name.localeCompare(b.name));
    assert.deepEqual(normalize(await restored.db.collection(name).indexes()), normalize(await connection.db.collection(name).indexes()), name + ' indexes');
  }
  assert.deepEqual(await fs.readFile(path.join(out, '12345678-1234-1234-1234-123456789abc.bin')), await fs.readFile(path.join(storageRoot, '12345678-1234-1234-1234-123456789abc.bin')));
  await assert.rejects(restoreLocalDatabase({ uri, directory, toolsDirectory, storageRoot: out }), /boş değil/);
  await assert.rejects(restoreLocalDatabase({ uri: source, directory, toolsDirectory }), /akilli_bayat_restore/);
  await fs.appendFile(path.join(directory, 'database.archive.gz'), 'tampered');
  await assert.rejects(restoreLocalDatabase({ uri: mongo.getUri('akilli_bayat_restore_corrupt'), directory, toolsDirectory }), /bütünlük/);
});
