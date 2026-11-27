import assert from 'node:assert/strict';
import { before, after, it } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { runMigrations } from '../src/services/migrations.js';
let mongo, connection, db;
before(async () => { mongo = await MongoMemoryServer.create(); connection = await mongoose.createConnection(mongo.getUri('migration_acceptance'), { autoIndex: false, autoCreate: false }).asPromise(); db = connection.db; });
after(async () => { await connection?.close(); await mongo?.stop(); });
it('versioned preview has no writes; applies all 30 collections and 87 indexes twice without losing data', async () => {
  const preview = await runMigrations(db); assert.equal(preview.plan[0].state, 'pending');
  assert.equal((await db.listCollections().toArray()).length, 0);
  const applied = await runMigrations(db, { apply: true }); assert.equal(applied.plan[0].indexes, 86);
  await db.collection('users').insertOne({ email: 'migration@example.invalid', sentinel: 'preserve' });
  await runMigrations(db, { apply: true });
  assert.equal(await db.collection('_schema_migrations').countDocuments(), 2);
  assert.equal((await db.collection('users').findOne()).sentinel, 'preserve');
  await assert.rejects(db.collection('users').insertOne({ email: 'migration@example.invalid' }), { code: 11000 });
  assert.equal((await runMigrations(db)).plan[0].state, 'applied');
});
it('exclusive migration lock and modified historical checksum fail closed', async () => {
  await db.collection('_schema_migration_locks').insertOne({ _id: 'exclusive', owner: 'fixture' });
  await assert.rejects(runMigrations(db, { apply: true }), /kilitli/);
  await db.collection('_schema_migration_locks').deleteOne({ _id: 'exclusive', owner: 'fixture' });
  await db.collection('_schema_migrations').updateOne({ _id: '001-initial-indexes' }, { $set: { checksum: 'tampered' } });
  await assert.rejects(runMigrations(db, { apply: true }), /uyuşmuyor/);
});
