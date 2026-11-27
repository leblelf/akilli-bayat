import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import { readFile } from 'node:fs/promises';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { addressKey, neighborhoodKey, parseStreetOptions, validateCatalog } from '../src/services/address-catalog.js';
import { Neighborhood } from '../src/models/neighborhood.js';
import { planAddressImport, applyAddressImport } from '../src/services/import-address-catalog.js';

process.env.NODE_ENV = 'test';
process.env.JWT_REFRESH_TTL_DAYS = '30';
let mongo;
let disconnectDatabase;
const catalog = JSON.parse(await readFile(new URL('../data/bayat-address-catalog.json', import.meta.url), 'utf8'));

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  const db = await import('../src/config/database.js');
  disconnectDatabase = db.disconnectDatabase;
  await db.connectDatabase(process.env.MONGODB_URI);
});
after(async () => {
  if (disconnectDatabase) await disconnectDatabase();
  if (mongo) await mongo.stop();
});

describe('Belediye adres aktarımı', () => {
  it('doğru select alanını okur; Türkçe karakterleri korur, boş ve yinelenen seçenekleri ayıklar', () => {
    const html = '<select id="unrelated"><option value="x">Yanlış</option></select>' +
      '<select id="form1:caddeSokak_input"><option value=""></option>' +
      '<option value="a">ŞEHİT CADDESİ</option><option value="b">ŞEHİT   CADDESİ</option>' +
      '<option value="c">1. &amp; 2. Sokak</option></select>';
    assert.deepEqual(parseStreetOptions(html).map((item) => item.name), ['1. & 2. Sokak', 'ŞEHİT CADDESİ']);
    assert.throws(() => parseStreetOptions('<html>Hata</html>'));
    assert.equal(neighborhoodKey('Yatukçu Mah.'), neighborhoodKey('YATUKCU MAHALLESİ'));
    assert.equal(neighborhoodKey('Yeni'), neighborhoodKey('Yeni Mahallesi'));
    assert.notEqual(neighborhoodKey('Yenişehir'), neighborhoodKey('Yeni Mahallesi'));
  });

  it('katalog kaynağını ve mahalle eşleşmelerini doğrular', () => {
    assert.equal(validateCatalog(catalog).neighborhoods.length, 5);
    const changed = structuredClone(catalog);
    changed.neighborhoods[0].sourceName = 'YANLIŞ YERLEŞİM';
    assert.throws(() => validateCatalog(changed));
  });

  it('mevcut sokakları koruyarak ekler; ikinci aktarımda kayıt çoğaltmaz', async () => {
    const source = catalog.neighborhoods.find((item) => item.name === 'Yeni Mahallesi');
    const existing = await Neighborhood.create({ name: 'Yeni', city: 'Çorum', district: 'Bayat', streets: [
      { name: 'Kullanıcı Sokağı', isActive: true }, { name: source.streets[0].name, isActive: false },
    ] });
    const result = await applyAddressImport(catalog, await planAddressImport(catalog));
    const sourceTotal = catalog.neighborhoods.reduce((total, area) => total + area.streets.length, 0);
    assert.equal(result.neighborhoodsCreated, 4);
    assert.equal(result.streetsAdded, sourceTotal - 1);
    const saved = await Neighborhood.findById(existing.id);
    assert.equal(saved.name, 'Yeni');
    assert.ok(saved.streets.some((street) => street.name === 'Kullanıcı Sokağı'));
    assert.equal(saved.streets.find((street) => addressKey(street.name) === addressKey(source.streets[0].name)).isActive, false);
    assert.ok(saved.addressSource.url);
    const again = await applyAddressImport(catalog, await planAddressImport(catalog));
    assert.equal(again.streetsAdded, 0);
    assert.equal(again.neighborhoodsCreated, 0);
    assert.equal(await Neighborhood.countDocuments(), 5);
  });

  it('silinmiş veya pasif mahalleyi yeniden etkinleştirmez', async () => {
    const existing = await Neighborhood.findOne({ name: 'Dere Mahallesi' });
    existing.deletedAt = new Date(); existing.isActive = false; await existing.save();
    const plan = await planAddressImport(catalog);
    assert.equal(plan.find((item) => item.source.name === 'Dere Mahallesi').skipped, true);
  });
});
