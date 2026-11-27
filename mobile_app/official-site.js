// Resmî belediye bilgileri, aynı API üzerinden masaüstü ve vatandaş uygulamasına gelir.
let officialMunicipality = null;
let officialResourceCategory = 'Tümü';
let officialResourceQuery = '';

function officialSourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['www.corumbayat.bel.tr','corumbayat.bel.tr',
      'online.corumbayat.bel.tr','www.cimer.gov.tr'].includes(url.hostname) ? url.href : '';
  } catch { return ''; }
}
function officialSourceLink(value) {
  const url = officialSourceUrl(value);
  return url ? '<a class="pill-btn full" style="margin:16px 0;" target="_blank" rel="noopener noreferrer" href="' +
    esc(url) + '">Resmî Kaynağı Aç</a>' : '';
}
function setOfficialResourceCategory(category) { officialResourceCategory = category; render(); }
function filterOfficialResources(value) { officialResourceQuery = value; render(); }

function municipalInformationSection() {
  if (!officialMunicipality) return '<section style="padding:20px;"><h3>Belediye Bilgileri</h3><p>Bağlantı kurulduğunda resmî belediye bilgileri burada gösterilir.</p>' +
    officialSourceLink('https://www.corumbayat.bel.tr/') + '</section>';
  const info = officialMunicipality;
  const categories = ['Tümü', ...new Set((info.resources || []).map(item => item.category))];
  const resources = (info.resources || []).filter(item =>
    (officialResourceCategory === 'Tümü' || item.category === officialResourceCategory) &&
    (item.title + ' ' + item.category).toLocaleLowerCase('tr').includes(officialResourceQuery.toLocaleLowerCase('tr')));
  return '<section style="padding:20px;"><h3>Belediye Bilgileri</h3>' +
    '<div class="list-row"><div class="meta"><h5>' + esc(info.name) + '</h5><p>Belediye Başkanı: ' + esc(info.mayorName) +
    '</p><p>' + esc(info.address) + '</p><p>Telefon: ' + esc(info.phone) + '</p><p>E-posta: ' + esc(info.email) + '</p></div></div>' +
    '<p style="font-size:11px;color:var(--ink-2);">Son kontrol: ' +
    (info.syncedAt ? new Date(info.syncedAt).toLocaleString('tr-TR') : 'Henüz yapılmadı') + '</p>' +
    '<h4>Kurumsal Kaynaklar ve Hizmetler</h4><div style="display:flex;gap:8px;overflow:auto;padding:12px 0;">' +
    categories.map(category => '<button class="pill-btn ' + (category === officialResourceCategory ? '' : 'outline') +
      '" data-official-category="' + esc(category) + '">' + esc(category) + '</button>').join('') + '</div>' +
    '<input class="field" style="width:100%;padding:12px;" aria-label="Resmî kaynaklarda ara" placeholder="Başlık veya bölüm ara…" value="' +
    esc(officialResourceQuery) + '" onchange="filterOfficialResources(this.value)">' +
    resources.map(item => '<a class="list-row" style="text-decoration:none;color:var(--ink);" href="' + esc(officialSourceUrl(item.url)) +
      '" target="_blank" rel="noopener noreferrer"><div class="meta"><h5>' + esc(item.title) + '</h5><p>' + esc(item.category) +
      '</p></div><span aria-hidden="true">↗</span></a>').join('') +
    (resources.length ? '' : '<p>Bu filtreye uygun kaynak bulunmuyor.</p>') + '</section>';
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-official-category]');
  if (button) setOfficialResourceCategory(button.dataset.officialCategory);
});
const servicesBeforeOfficialIntegration = screenHizmetler;
screenHizmetler = function () { return servicesBeforeOfficialIntegration() + municipalInformationSection(); };
api.municipality().then(info => { officialMunicipality = info; render(); })
  .catch(() => { officialMunicipality = null; });
