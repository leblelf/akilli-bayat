import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { officialUrl, parseSourceDate, parseWebsiteEntry, importWebsiteData } from '../src/services/municipality-website.js';
import { ContentItem } from '../src/models/content-item.js';
import { User } from '../src/models/user.js';
import { MunicipalitySite } from '../src/models/municipality-site.js';

process.env.NODE_ENV = 'test';
process.env.JWT_REFRESH_TTL_DAYS = '30';
let mongo, disconnect, actor;
before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  const db = await import('../src/config/database.js');
  disconnect = db.disconnectDatabase;
  await db.connectDatabase(process.env.MONGODB_URI);
  actor = await User.create({ firstName: 'Test', lastName: 'Yönetici', role: 'superAdmin', passwordHash: 'test-only' });
});
after(async () => { if (disconnect) await disconnect(); if (mongo) await mongo.stop(); });

describe('Resmî web sitesi bağlantısı', () => {
  it('istekleri resmî alan adıyla sınırlar ve Türkçe kaynak tarihini korur', () => {
    assert.equal(officialUrl('https://example.org/page'), null);
    assert.equal(officialUrl('https://corumbayat.bel.tr.evil.example/page'), null);
    assert.equal(officialUrl('javascript:alert(1)'), null);
    assert.equal(officialUrl('https://corumbayat.bel.tr/haber/test#x'), 'https://www.corumbayat.bel.tr/haber/test');
    assert.equal(parseSourceDate('19 Ekim 2026, 14:32'), '2026-10-19T11:32:00.000Z');
    assert.equal(parseSourceDate('08-09-2026 10:46'), '2026-09-08T07:46:00.000Z');
  });
  it('başlık ve kaynak bağlantısı taşır; tam sayfa HTML veya site betiklerini kopyalamaz', () => {
    const html = '<meta property="og:title" content="Deneme haberi"><div class="page-content">' +
      '<h2 class="page-title">Deneme haberi <small>19 Ekim 2026, 14:32</small></h2>' +
      '<div class="detay"><p>Uzun özgün metin</p><script>alert(1)</script></div></div>';
    const item = parseWebsiteEntry(html, 'https://www.corumbayat.bel.tr/haber/test', 'news');
    assert.equal(item.title, 'Deneme haberi');
    assert.equal(item.publishAt, '2026-10-19T11:32:00.000Z');
    assert.equal(item.body.includes('alert'), false);
    assert.equal(item.body.includes('Uzun özgün metin'), false);
    assert.equal(parseWebsiteEntry(html, 'https://www.corumbayat.bel.tr/etkinlik/test', 'event').status, 'archived');
  });
  it('ikinci aktarımda çoğaltmaz; yerel düzenlemeleri ve silme kararlarını korur', async () => {
    const item = parseWebsiteEntry('<meta property="og:title" content="Deneme haberi">', 'https://www.corumbayat.bel.tr/haber/test', 'news');
    const data = { profile: { name: 'Çorum Bayat Belediyesi', website: 'https://www.corumbayat.bel.tr/' },
      syncedAt: new Date().toISOString(), resources: [], warnings: [], items: [item] };
    assert.equal((await importWebsiteData(data, actor.id)).created, 1);
    assert.equal((await importWebsiteData(data, actor.id)).created, 0);
    const doc = await ContentItem.findOne();
    doc.body = 'Yöneticinin yerel düzenlemesi'; await doc.save();
    assert.equal((await importWebsiteData(data, actor.id)).preserved, 1);
    assert.equal((await ContentItem.findById(doc.id)).body, 'Yöneticinin yerel düzenlemesi');
    doc.deletedAt = new Date(); await doc.save();
    await importWebsiteData(data, actor.id);
    assert.ok((await ContentItem.findById(doc.id)).deletedAt);
    assert.equal(await ContentItem.countDocuments(), 1);
    assert.equal((await MunicipalitySite.findOne()).name, 'Çorum Bayat Belediyesi');
  });
});
