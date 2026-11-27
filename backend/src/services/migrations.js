import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Published migrations are immutable. Add a new numbered file for schema changes.
export async function migrationCatalog() {
  return Promise.all(['001-initial-indexes', '002-map-regions'].map(async id => {
    const source = await readFile(new URL(`../migrations/${id}.json`, import.meta.url), 'utf8');
    return { id, checksum: crypto.createHash('sha256').update('additive-index-engine-v1\n' + source).digest('hex'), collections: JSON.parse(source) };
  }));
}
export async function runMigrations(db, { apply = false } = {}) {
  const catalog = await migrationCatalog();
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(item => item.name);
  const ledger = db.collection('_schema_migrations');
  const applied = names.includes('_schema_migrations') ? await ledger.find().toArray() : [];
  for (const record of applied) {
    const known = catalog.find(item => item.id === record._id);
    if (!known || known.checksum !== record.checksum) throw new Error('Migration geçmişi bu kaynak sürümüyle uyuşmuyor: ' + record._id);
  }
  const plan = catalog.map(item => ({ id: item.id, checksum: item.checksum, state: applied.some(record => record._id === item.id) ? 'applied' : 'pending', collections: item.collections.length, indexes: item.collections.reduce((n, entry) => n + entry.indexes.length, 0) }));
  if (!apply) return { dryRun: true, database: db.databaseName, plan };
  const locks = db.collection('_schema_migration_locks'), owner = crypto.randomUUID();
  try { await locks.insertOne({ _id: 'exclusive', owner, startedAt: new Date() }); }
  catch (error) { if (error.code === 11000) throw new Error('Migration kilitli; başka işlemi veya yarım kalmış çalışmayı kontrol edin.'); throw error; }
  try {
    // Read again after the lock: another runner may have completed since preview.
    for (const migration of catalog) {
      const prior = await ledger.findOne({ _id: migration.id });
      if (prior) {
        if (prior.checksum !== migration.checksum) throw new Error('Migration checksum değişti.');
        continue;
      }
      for (const spec of migration.collections) {
        try { await db.createCollection(spec.collection); } catch (error) { if (error.code !== 48) throw error; }
        if (spec.indexes.length) await db.collection(spec.collection).createIndexes(spec.indexes.map(index => ({
          ...index, name: index.name || Object.entries(index.key).map(([key, value]) => `${key}_${value}`).join('_'),
        })), { maxTimeMS: 120000 });
      }
      await ledger.insertOne({ _id: migration.id, checksum: migration.checksum, appliedAt: new Date(), engine: 1 });
    }
    return { dryRun: false, database: db.databaseName, plan: plan.map(item => ({ ...item, state: 'applied' })) };
  } finally { await locks.deleteOne({ _id: 'exclusive', owner }); }
}
