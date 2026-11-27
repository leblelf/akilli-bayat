export const MUNICIPAL_ADDRESS_URL =
  'https://online.corumbayat.bel.tr/ebelediye/pages/querying/caddeSokakRayic.xhtml';
export const CENTRAL_NEIGHBORHOODS = [
  ['Dere Mahallesi', 'DERE MAHALLESİ'],
  ['Kayabaşı Mahallesi', 'KAYABAŞI MAHALLESİ'],
  ['Tepebayat Mahallesi', 'TEPEBAYAT MAHALLESİ'],
  ['Yatukcu Mahallesi', 'YATUKCU MAHALLESİ'],
  ['Yeni Mahallesi', 'YENİ MAHALLESİ'],
];

export function addressKey(value) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleUpperCase('tr-TR');
}

export function neighborhoodKey(value) {
  return addressKey(value).replace(/(?:MAHALLESİ|MAHALLE|MAH\.?)$/u, '')
    .replace(/\s+/gu, '').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/ı/gu, 'I');
}

function decodeHtml(value) {
  const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/giu, (match, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return entities[entity.toLowerCase()] ?? match;
  });
}

export function parseStreetOptions(html) {
  const select = html.match(/<select\b[^>]*id=["']form1:caddeSokak_input["'][^>]*>([\s\S]*?)<\/select>/iu);
  if (!select) throw new Error('Belediye cadde/sokak listesi yanıtı bulunamadı.');
  const streets = new Map();
  for (const option of select[1].matchAll(/<option\b[^>]*value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/giu)) {
    if (!option[1].trim()) continue;
    const name = decodeHtml(option[2].replace(/<[^>]*>/gu, '')).normalize('NFKC').trim().replace(/\s+/gu, ' ');
    if (name.length < 2 || name.length > 120) throw new Error('Kaynakta geçersiz cadde/sokak adı bulundu.');
    if (!streets.has(addressKey(name))) streets.set(addressKey(name), { name });
  }
  if (streets.size === 0) throw new Error('Belediye cadde/sokak listesi boş döndü; aktarım durduruldu.');
  return [...streets.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export function validateCatalog(catalog) {
  if (catalog?.sourceUrl !== MUNICIPAL_ADDRESS_URL || catalog?.version !== 1 ||
      !Array.isArray(catalog.neighborhoods) || catalog.neighborhoods.length !== CENTRAL_NEIGHBORHOODS.length ||
      Number.isNaN(Date.parse(catalog.fetchedAt))) throw new Error('Adres kataloğu geçersiz.');
  const keys = new Set();
  for (const item of catalog.neighborhoods) {
    const expected = CENTRAL_NEIGHBORHOODS.find(([name]) => neighborhoodKey(name) === neighborhoodKey(item.name || ''));
    if (!expected || item.sourceName !== expected[1] || keys.has(neighborhoodKey(item.name)) ||
        !Array.isArray(item.streets) || item.streets.length === 0) throw new Error('Mahalle eşleştirmesi geçersiz.');
    keys.add(neighborhoodKey(item.name));
    const streetKeys = new Set();
    for (const street of item.streets) {
      if (typeof street.name !== 'string' || street.name.trim().length < 2 || street.name.length > 120 ||
          streetKeys.has(addressKey(street.name))) throw new Error('Cadde/sokak listesinde hatalı veya yinelenen kayıt var.');
      streetKeys.add(addressKey(street.name));
    }
  }
  return catalog;
}

export async function fetchMunicipalAddressCatalog(fetcher = fetch) {
  const cookies = new Map();
  const request = async (options = {}) => {
    const response = await fetcher(MUNICIPAL_ADDRESS_URL, {
      ...options, signal: AbortSignal.timeout(25000),
      headers: { 'User-Agent': 'AkilliBayatAdmin municipal address import',
        Cookie: [...cookies].map(([name, value]) => name + '=' + value).join('; '), ...options.headers },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [name, ...value] = cookie.split(';')[0].split('=');
      cookies.set(name, value.join('='));
    }
    if (!response.ok) throw new Error('Belediye adres kaynağına erişilemedi: HTTP ' + response.status);
    return response.text();
  };
  const page = await request();
  const form = page.match(/<form\b[^>]*id=["']form1["'][^>]*>([\s\S]*?)<\/form>/iu)?.[1];
  let state = decodeHtml(form?.match(/name=["']javax.faces.ViewState["'][^>]*value=["']([^"']+)["']/iu)?.[1] || '');
  if (!state) throw new Error('Belediye sorgu formu değişmiş; aktarım durduruldu.');
  const neighborhoods = [];
  for (const [name, sourceName] of CENTRAL_NEIGHBORHOODS) {
    if (!form.includes('value="' + sourceName + '"')) throw new Error('Kaynak mahalle bulunamadı: ' + sourceName);
    const body = new URLSearchParams({
      'javax.faces.partial.ajax': 'true', 'javax.faces.source': 'form1:mahalle',
      'javax.faces.partial.execute': 'form1:mahalle', 'javax.faces.partial.render': 'form1:caddeSokak',
      'javax.faces.behavior.event': 'change', 'javax.faces.partial.event': 'change',
      form1: 'form1', 'form1:mahalle_input': sourceName, 'javax.faces.ViewState': state,
    });
    const xml = await request({ method: 'POST', body,
      headers: { 'Faces-Request': 'partial/ajax', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' } });
    const update = xml.match(/<update\b[^>]*id=["']form1:caddeSokak["'][^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/update>/iu)?.[1];
    if (!update) throw new Error('Belediye sorgusu beklenen listeyi döndürmedi: ' + name);
    neighborhoods.push({ name, sourceName, streets: parseStreetOptions(update) });
    const newState = xml.match(/<update\b[^>]*id=["'][^"']*javax.faces.ViewState[^"']*["'][^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>/iu)?.[1];
    if (newState) state = decodeHtml(newState);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return validateCatalog({ version: 1, sourceUrl: MUNICIPAL_ADDRESS_URL,
    sourceLabel: 'Bayat Belediyesi e-Belediye Cadde/Sokak Rayiç Listesi',
    fetchedAt: new Date().toISOString(),
    note: 'İlçe merkeziyle sınırlıdır. Rayiç listesinde eski adlar ve mevki kayıtları da bulunabilir; güncel numarataj onayı yerine geçmez.',
    neighborhoods });
}
