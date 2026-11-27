import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { ContentItem } from '../models/content-item.js';
import { MunicipalitySite } from '../models/municipality-site.js';
import { AuditLog } from '../models/audit-log.js';

export const WEBSITE = 'https://www.corumbayat.bel.tr/';
const LABELS = { news: 'Haber', announcement: 'Duyuru', event: 'Etkinlik', service: 'Hizmet', tourism: 'Kent Rehberi' };
const clean = (value) => String(value || '').replace(/\s+/gu, ' ').trim();
export function officialUrl(value) {
  try {
    const url = new URL(clean(value), WEBSITE);
    if (url.protocol !== 'https:' || !['corumbayat.bel.tr', 'www.corumbayat.bel.tr'].includes(url.hostname) ||
        url.username || url.password || (url.port && url.port !== '443')) return null;
    url.hostname = 'www.corumbayat.bel.tr'; url.hash = '';
    return url.href;
  } catch { return null; }
}

export function parseSourceDate(value) {
  const months = ['ocak','şubat','mart','nisan','mayıs','haziran','temmuz','ağustos','eylül','ekim','kasım','aralık'];
  const text = clean(value).toLocaleLowerCase('tr');
  const match = text.match(/(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+(20\d{2})(?:[, ]+(\d{1,2}):(\d{2}))?/u);
  const numeric = text.match(/(\d{2})[-/.](\d{2})[-/.](20\d{2})(?:\s+(\d{1,2}):(\d{2}))?/u);
  const data = match ? [match[3], months.indexOf(match[2]) + 1, match[1], match[4] || '00', match[5] || '00'] :
    numeric ? [numeric[3], numeric[2], numeric[1], numeric[4] || '00', numeric[5] || '00'] : null;
  if (!data) return null;
  const date = new Date(data[0] + '-' + String(data[1]).padStart(2, '0') + '-' + String(data[2]).padStart(2, '0') +
    'T' + data[3].padStart(2, '0') + ':' + data[4] + ':00+03:00');
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseWebsiteEntry(html, url, type, fallbackTitle = '') {
  const dom = load(html);
  dom('script,style,noscript').remove();
  const title = clean(dom('meta[property="og:title"]').attr('content') ||
    dom('.page-content .page-title').first().clone().children('span,small').remove().end().text() || fallbackTitle);
  if (title.length < 3) throw new Error('İçerik başlığı bulunamadı.');
  const sourceDate = parseSourceDate(dom('.page-content .page-title').first().text()) ||
    parseSourceDate(dom('.page-content').first().text());
  // Metnin tamamını yeniden yayımlamak yerine başlık/tarih ve özgün kaynağa erişim sunulur.
  const summary = 'Bayat Belediyesinin resmî sitesindeki ' + LABELS[type].toLocaleLowerCase('tr') +
    ' kaydı. Ayrıntılar ve varsa belgeler için resmî kaynağı açın.';
  return { type, title: title.slice(0, 180), summary, body: summary,
    category: type === 'tourism' ? 'Kent Rehberi' : 'Resmî Belediye Sitesi',
    status: type === 'event' && sourceDate && new Date(sourceDate) < new Date() ? 'archived' : 'published',
    publishAt: sourceDate, startAt: type === 'event' ? sourceDate : undefined,
    source: { provider: 'municipalWebsite', url: officialUrl(url) } };
}

const fingerprint = (item) => createHash('sha256').update(JSON.stringify({
  type: item.type, title: item.title, summary: item.summary, body: item.body, category: item.category,
  status: item.status, publishAt: item.publishAt ? new Date(item.publishAt).toISOString() : null,
  startAt: item.startAt ? new Date(item.startAt).toISOString() : null,
})).digest('hex');

async function download(url) {
  let current = officialUrl(url);
  if (!current) throw new Error('Resmî site dışına istek gönderilemez.');
  for (let redirect = 0; redirect < 4; redirect++) {
    const response = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(18000),
      headers: { 'User-Agent': 'AkilliBayatAdmin official website content sync' } });
    if ([301,302,303,307,308].includes(response.status)) {
      current = officialUrl(new URL(response.headers.get('location'), current).href);
      if (!current) throw new Error('Resmî site dışına yönlendirme reddedildi.');
      continue;
    }
    if (!response.ok) throw new Error('HTTP ' + response.status);
    if (Number(response.headers.get('content-length') || 0) > 5_000_000) {
      await response.body?.cancel();
      throw new Error('Sayfa boyutu sınırı aşıldı.');
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Sayfa içeriği okunamadı.');
    const chunks = []; let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > 5_000_000) throw new Error('Sayfa boyutu sınırı aşıldı.');
        chunks.push(Buffer.from(value));
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    return Buffer.concat(chunks, total).toString('utf8');
  }
  throw new Error('Çok fazla yönlendirme.');
}

export async function collectWebsiteData() {
  const homeHtml = await download(WEBSITE);
  const home = load(homeHtml);
  const profile = { name: 'Çorum Bayat Belediyesi', website: WEBSITE,
    mayorName: clean(home('h4').filter((_, el) => /AHMET BAHADIR/iu.test(home(el).text())).first().text()),
    address: '', phone: '', fax: '', email: '' };
  const resources = new Map();
  const entries = new Map();
  const warnings = [];
  const addResource = (title, category, url, external = false) => {
    const href = external ? url : officialUrl(url);
    if (!href || !clean(title)) return;
    if (!resources.has(href)) resources.set(href, { title: clean(title).slice(0, 180), category, url: href });
  };
  const queue = (url, type, title = '') => {
    const href = officialUrl(url);
    if (href && !entries.has(href)) entries.set(href, { url: href, type, title });
  };
  // Bağlantılar yalnızca herkese açık sayfalardan okunur; iletişim/ödeme formları gönderilmez.
  const sections = [
    ['/duyurular', 'Duyurular', '/duyuru/', 'announcement'],
    ['/etkinlikler', 'Etkinlikler', '/etkinlik/', 'event'],
    ['/hizmetler', 'Hizmetler', '/hizmet/', 'service'],
    ['/birimler', 'Birimler', '/birim/', null],
    ['/meclis-kararlari', 'Meclis Kararları', '/karar/', null],
    ['/faaliyet-raporlari', 'Faaliyet Raporları', null, null],
    ['/ihaleler', 'İhaleler', '/ihale/', null],
    ['/ilanlar', 'İlanlar', '/ilan/', null],
    ['/profiller', 'Meclis ve Yönetim', null, null],
  ];
  for (const [path, category, prefix, type] of sections) {
    addResource(category, 'Kurumsal', path);
    try {
      const dom = load(await download(path));
      dom('.page-content a[href]').each((_, element) => {
        const title = clean(dom(element).text());
        const url = officialUrl(dom(element).attr('href'));
        if (!url || !title || (prefix && !new URL(url).pathname.startsWith(prefix))) return;
        if (!prefix && /^\d+$/u.test(title)) return;
        if (type) queue(url, type, title);
        addResource(title, category, url);
      });
    } catch (error) { warnings.push(category + ': ' + error.message); }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  home('a[href]').each((_, element) => {
    const url = officialUrl(home(element).attr('href'));
    if (url && ['/icerik/tarihce','/icerik/el-sanatlari','/icerik/kulturel-zenginlik',
      '/icerik/kentsel-doku','/icerik/dogal-guzellikler','/icerik/av-turizmi'].includes(new URL(url).pathname)) {
      queue(url, 'tourism', clean(home(element).text()));
      addResource(home(element).text(), 'Kent Rehberi', url);
    }
  });
  try {
    const sitemap = load(await download('/sitemap.xml'), { xmlMode: true });
    [...new Set(sitemap('loc').map((_, element) => officialUrl(sitemap(element).text())).get()
      .filter((url) => url && new URL(url).pathname.startsWith('/haber/')))].slice(0, 40)
      .forEach((url) => queue(url, 'news'));
  } catch (error) {
    warnings.push('Haber dizini: ' + error.message);
    home('a[href]').each((_, element) => {
      const url = officialUrl(home(element).attr('href'));
      if (url && new URL(url).pathname.startsWith('/haber/')) queue(url, 'news', clean(home(element).text()));
    });
  }
  const contact = load(await download('/iletisim'));
  contact('.iletisim-adres-bilgi').each((_, element) => {
    const title = clean(contact(element).find('.title').text());
    const text = clean(contact(element).find('.text').text());
    if (title === 'ADRES') profile.address = text;
    if (title === 'TELEFON') profile.phone = text;
    if (title === 'FAX') profile.fax = text;
    if (title === 'MAİL') {
      const encoded = contact(element).find('[data-cfemail]').attr('data-cfemail');
      if (encoded && /^[0-9a-f]+$/iu.test(encoded) && encoded.length % 2 === 0) {
        const bytes = Buffer.from(encoded, 'hex');
        profile.email = [...bytes.subarray(1)].map((byte) => String.fromCharCode(byte ^ bytes[0])).join('');
      } else profile.email = (contact(element).find('a[href^="mailto:"]').attr('href') || '').replace('mailto:', '');
    }
  });
  if (!profile.address || !/^0\d{10}$/u.test(profile.phone)) throw new Error('Belediye iletişim bilgileri doğrulanamadı.');
  addResource('İletişim', 'Belediye', '/iletisim');
  addResource('Başkan ve Özgeçmiş', 'Belediye', '/profil/ahmet-bahadir-unlu');
  home('a[href]').each((_, element) => {
    if (/K\.?V\.?K\.?K/iu.test(clean(home(element).text())))
      addResource('KVKK', 'Belediye', home(element).attr('href'));
  });
  addResource('Haber Arşivi', 'Kurumsal', '/haberler');
  for (const [title, url] of [
    ['E-Belediye', 'https://online.corumbayat.bel.tr/ebelediye/pages/main/index.xhtml'],
    ['Cadde/Sokak Rayiç Sorgulama', 'https://online.corumbayat.bel.tr/ebelediye/pages/querying/caddeSokakRayic.xhtml'],
    ['CİMER', 'https://www.cimer.gov.tr/'],
  ]) addResource(title, 'Online Hizmetler', url, true);
  const items = [];
  const pending = [...entries.values()];
  for (let offset = 0; offset < pending.length; offset += 2) {
    const batch = await Promise.allSettled(pending.slice(offset, offset + 2).map(async (entry) =>
      parseWebsiteEntry(await download(entry.url), entry.url, entry.type, entry.title)));
    batch.forEach((result, index) => {
      if (result.status === 'fulfilled') items.push(result.value);
      else warnings.push(pending[offset + index].url + ': ' + result.reason.message);
    });
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  if (!items.some((item) => item.type === 'news')) throw new Error('Haberler doğrulanamadı; mevcut içerik korundu.');
  return { profile, resources: [...resources.values()], items, warnings, syncedAt: new Date().toISOString() };
}

export async function importWebsiteData(data, actorId) {
  const result = { created: 0, updated: 0, preserved: 0, total: data.items.length };
  for (const item of data.items) {
    const existing = await ContentItem.findOne({ 'source.url': item.source.url });
    if (existing && (existing.deletedAt || existing.source?.localOverride ||
        (existing.source?.fingerprint && existing.source.fingerprint !== fingerprint(existing)))) {
      result.preserved++; continue;
    }
    const value = { ...item, publishAt: item.publishAt || existing?.publishAt || data.syncedAt };
    const hash = fingerprint(value);
    if (existing && existing.source?.fingerprint === hash) { result.preserved++; continue; }
    const document = existing || new ContentItem({ createdBy: actorId });
    Object.assign(document, value, { updatedBy: actorId,
      source: { ...item.source, fetchedAt: data.syncedAt, fingerprint: hash, localOverride: false } });
    await document.save();
    result[existing ? 'updated' : 'created']++;
  }
  const counts = Object.fromEntries([...new Set(data.items.map((item) => item.type))]
    .map((type) => [type, data.items.filter((item) => item.type === type).length]));
  await MunicipalitySite.findOneAndUpdate({ key: 'corumbayat' },
    { $set: { ...data.profile, resources: data.resources, syncedAt: data.syncedAt, counts, warnings: data.warnings } },
    { new: true, upsert: true, runValidators: true });
  await AuditLog.create({ actor: actorId, action: 'municipalWebsite.synchronized', resourceType: 'MunicipalitySite',
    after: { ...result, counts, resources: data.resources.length } });
  return { ...result, counts, resources: data.resources.length, warnings: data.warnings };
}

let synchronization;
export function synchronizeWebsite(actorId) {
  if (synchronization) return synchronization;
  synchronization = collectWebsiteData().then((data) => importWebsiteData(data, actorId))
    .finally(() => { synchronization = null; });
  return synchronization;
}
