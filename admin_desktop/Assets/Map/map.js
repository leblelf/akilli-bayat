'use strict';
const $ = id => document.getElementById(id);
const send = payload => window.chrome?.webview?.postMessage(payload);
const map = L.map('map', { center: [40.642577, 34.258556], zoom: 14, minZoom: 10, maxZoom: 19 });
const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları' }).addTo(map);
tiles.on('tileerror', () => $('tileStatus').textContent = 'Harita zemini alınamadı. İnternet bağlantısı gerekli; kayıt konumları yerel veriden gösterilir.');
tiles.on('load', () => $('tileStatus').textContent = 'OpenStreetMap · Çevrim içi harita zemini');
const layer = L.layerGroup().addTo(map), areas = L.layerGroup().addTo(map), sketch = L.layerGroup().addTo(map);
let records = [], regions = [], selected = null, drawing = false, vertices = [], canManage = false;
const labels = { received: 'Alındı', underReview: 'İnceleniyor', forwarded: 'Yönlendirildi', assigned: 'Atandı', inProgress: 'İşlemde', completed: 'Tamamlandı', rejected: 'Reddedildi', cancelled: 'İptal' };
function valid(item) { const p = item.location?.coordinates; return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90; }
function filtered() { return records.filter(item => (!$('status').value || item.status === $('status').value) && (!$('category').value || item.category === $('category').value) && (!$('neighborhood').value || item.neighborhood === $('neighborhood').value) && (!$('critical').checked || item.urgency === 'critical')); }
function select(item) { selected = item; $('detail').hidden = false; $('detailTitle').textContent = item.title; $('detailNumber').textContent = item.trackingNumber; $('detailInfo').textContent = `${item.neighborhood} · ${labels[item.status] || item.status}`; }
function render() {
  layer.clearLayers(); const items = filtered(), mode = $('mode').value;
  const groups = new Map();
  for (const item of items) {
    const [lon, lat] = item.location.coordinates, point = map.project([lat, lon], map.getZoom());
    const key = mode === 'cluster' && map.getZoom() < 17 ? `${Math.floor(point.x / 48)},${Math.floor(point.y / 48)}` : item._id;
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item);
  }
  for (const group of groups.values()) {
    const item = group[0], center = [group.reduce((sum, row) => sum + row.location.coordinates[1], 0) / group.length, group.reduce((sum, row) => sum + row.location.coordinates[0], 0) / group.length];
    if (mode === 'heat') {
      for (const radius of [42, 30, 18, 8]) L.circleMarker(center, { radius, stroke: false, fillColor: item.urgency === 'critical' ? '#ed6238' : '#08b5a9', fillOpacity: .08 }).addTo(layer);
    } else if (group.length > 1) L.marker(center, { icon: L.divIcon({ className: 'cluster', html: String(group.length), iconSize: [38, 38] }) }).on('click', () => map.setView(center, map.getZoom() + 2)).addTo(layer);
    else L.circleMarker(center, { radius: 8, color: '#fff', weight: 2, fillOpacity: .95, fillColor: item.urgency === 'critical' ? '#e54945' : item.status === 'completed' ? '#13a77f' : '#2571d3' }).on('click', () => select(item)).bindTooltip(() => { const node = document.createElement('span'); node.textContent = item.title; return node; }).addTo(layer);
  }
  const complete = items.filter(item => item.status === 'completed').length, percent = items.length ? Math.round(100 * complete / items.length) : 0;
  $('total').textContent = items.length; $('percent').textContent = `${percent}%`; $('ring').style.background = `conic-gradient(#22bdab ${percent}%,#405266 0)`;
  $('criticalCount').textContent = items.filter(item => item.urgency === 'critical').length; $('active').textContent = items.filter(item => item.status === 'inProgress').length;
  $('bars').replaceChildren();
  for (const status of ['received', 'inProgress', 'completed', 'rejected']) { const count = items.filter(item => item.status === status).length, row = document.createElement('div'), bar = document.createElement('i'); row.textContent = `${labels[status]} · ${count}`; bar.style.width = `${items.length ? 100 * count / items.length : 0}%`; row.append(bar); $('bars').append(row); }
  if (selected && !items.some(item => item._id === selected._id)) $('detail').hidden = true;
}
function renderAreas() {
  areas.clearLayers(); for (const region of regions) {
    const polygon = L.polygon(region.coordinates.map(point => [point[1], point[0]]), { color: '#854bd5', weight: 2, fillOpacity: .08 }).addTo(areas);
    const box = document.createElement('div'); box.textContent = `${region.name} — çalışma alanı; resmî mahalle sınırı değildir.`;
    if (canManage) { const button = document.createElement('button'); button.textContent = 'Alanı Arşivle'; button.onclick = () => send({ action: 'archive-region', id: region._id }); box.append(button); } polygon.bindPopup(box);
  }
}
window.chrome?.webview?.addEventListener('message', event => {
  const data = event.data;
  if (data.type === 'clear') {
    records = []; regions = []; selected = null; canManage = false; endDrawing();
    $('regionName').value = ''; $('detail').hidden = true; $('regionTools').hidden = true;
    $('neighborhood').replaceChildren(new Option('Tüm mahalleler', '')); $('feedback').textContent = ''; render(); renderAreas();
  } else if (data.type === 'data') {
    records = data.payload.items.filter(valid); regions = data.payload.regions || []; canManage = data.canManage === true;
    $('demo').textContent = data.demo ? 'DEMO — ÖRNEK VERİ' : ''; $('regionTools').hidden = !canManage;
    const prior = $('neighborhood').value; $('neighborhood').replaceChildren(new Option('Tüm mahalleler', ''));
    for (const name of [...new Set(records.map(item => item.neighborhood))].sort()) $('neighborhood').add(new Option(name, name)); $('neighborhood').value = prior;
    $('feedback').textContent = data.payload.truncated ? 'İlk 5.000 kayıt gösteriliyor. Filtreyi daraltın.' : 'Kayıtlar yetki kapsamınızla sınırlıdır.'; render(); renderAreas();
  } else if (data.type === 'error') $('feedback').textContent = data.message;
});
for (const id of ['status', 'category', 'neighborhood', 'critical', 'mode']) $(id).onchange = render;
$('reset').onclick = () => map.setView([40.642577, 34.258556], 14); $('refresh').onclick = () => send({ action: 'refresh' });
$('closeDetail').onclick = () => $('detail').hidden = true; $('openDetail').onclick = () => selected && send({ action: 'open-request', id: selected._id });
function endDrawing() { drawing = false; vertices = []; sketch.clearLayers(); $('saveRegion').hidden = $('cancelRegion').hidden = true; }
$('draw').onclick = () => { drawing = true; vertices = []; sketch.clearLayers(); $('saveRegion').hidden = $('cancelRegion').hidden = false; $('feedback').textContent = 'En az üç köşe seçin, ardından Alanı Kaydet düğmesine basın.'; };
$('cancelRegion').onclick = endDrawing;
map.on('click', event => { if (!drawing || vertices.length >= 199) return; vertices.push([event.latlng.lng, event.latlng.lat]); sketch.clearLayers(); L.polyline(vertices.map(point => [point[1], point[0]]), { color: '#b66bf1' }).addTo(sketch); });
$('saveRegion').onclick = () => { if (vertices.length < 3 || $('regionName').value.trim().length < 3) { $('feedback').textContent = 'Alan adı ve en az üç köşe gerekli.'; return; } send({ action: 'save-region', name: $('regionName').value.trim(), coordinates: [...vertices, vertices[0]] }); endDrawing(); };
map.on('zoomend moveend', render); send({ action: 'ready' });
