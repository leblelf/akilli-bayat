// Map tiles are opt-in. Personal requests and tokens never enter map URLs.
function createCitizenMap(element, center=[40.642577,34.258556]) {
  if(!window.L)throw new Error('Harita bileşeni yüklenemedi.');
  const map=L.map(element,{zoomControl:true,scrollWheelZoom:false,zoomAnimation:!matchMedia('(prefers-reduced-motion: reduce)').matches}).setView(center,15);
  map.attributionControl.setPrefix(false);return map;
}
function enableCitizenTiles(map,button) {
  button.disabled=true;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map).on('tileerror',()=>{button.textContent='Harita zemini alınamadı; internet bağlantınızı kontrol edin.';});
  button.textContent='OpenStreetMap harita zemini açık';
}
selectMapLocation=async function(){
  const f=state.requestFlow;let selected=Number.isFinite(f.latitude)&&Number.isFinite(f.longitude)?[f.latitude,f.longitude]:null;
  const d=platformDialog('Haritadan Konum Seç',`<p>Haritaya dokunun veya merkezini seçin. Mahalle/sokak seçiminiz ayrıca korunur.</p><button type="button" class="pill-btn outline" id="load-map-tiles">Harita zeminini yükle</button><small>Harita sağlayıcısı IP adresinizi ve görüntülenen bölgeyi alır. Başvuru içeriğiniz paylaşılmaz.</small><div id="citizen-location-map" style="height:300px;border-radius:12px;overflow:hidden" role="region" aria-label="Konum seçim haritası"></div><button type="button" class="pill-btn outline" id="select-map-center">Harita merkezini seç</button><output aria-live="polite"></output><div class="platform-actions">${platformField('latitude','Enlem','number',selected?.[0]??'','required step="any" min="-90" max="90"')}${platformField('longitude','Boylam','number',selected?.[1]??'','required step="any" min="-180" max="180"')}</div>`,async data=>{
    const latitude=Number(data.get('latitude')),longitude=Number(data.get('longitude'));
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw new Error('Geçerli konum seçin.');
    Object.assign(f,{latitude,longitude,locationLabel:'Haritadan seçilen konum'});render();
  });
  const map=createCitizenMap(d.querySelector('#citizen-location-map'),selected||undefined);let pin;
  const choose=latlng=>{selected=[latlng.lat,latlng.lng];pin?.remove();pin=L.circleMarker(selected,{radius:10,color:'#0f3d91',fillColor:'#1976d2',fillOpacity:.85}).addTo(map);d.querySelector('[name=latitude]').value=selected[0].toFixed(6);d.querySelector('[name=longitude]').value=selected[1].toFixed(6);d.querySelector('output').textContent=selected.map(n=>n.toFixed(6)).join(', ');};
  if(selected)choose(L.latLng(selected));map.on('click',e=>choose(e.latlng));d.querySelector('#select-map-center').onclick=()=>choose(map.getCenter());d.querySelector('#load-map-tiles').onclick=e=>enableCitizenTiles(map,e.target);
  d.addEventListener('close',()=>map.remove(),{once:true});setTimeout(()=>map.invalidateSize(),60);
};
async function openCitizenPublicMap(){
  const types=[['service','Hizmetler'],['tourism','Turizm Rehberi'],['pharmacy','Nöbetçi Eczaneler'],['feedingPoint','Mama noktaları'],['assemblyArea','Toplanma alanları'],['event','Etkinlikler']];
  const d=platformDialog(translateUiText('Bayat Hizmet Haritası'),`<p>Yalnız yayınlanan hizmet noktaları gösterilir; vatandaşların özel başvuruları gösterilmez.</p><button id="load-map-tiles" type="button" class="pill-btn outline">Harita zeminini yükle</button><small>Harita sağlayıcısıyla IP adresi ve görünür bölge paylaşılır.</small><div id="public-service-map" style="height:330px" role="region" aria-label="Belediye hizmet noktaları"></div><label>${esc(translateUiText('Hizmet türü'))}<select id="map-type-filter"><option value="">${esc(tr('all'))}</option>${types.map(([key,label])=>`<option value="${key}">${esc(translateUiText(label))}</option>`).join('')}</select></label><label>${esc(tr('neighborhood'))}<select id="map-neighborhood-filter"><option value="">${esc(tr('all'))}</option></select></label><label>Mahalle ara<input id="map-neighborhood-search" type="search"></label><div id="map-neighborhoods"></div><button id="map-nearby" type="button" class="pill-btn outline">Yakınımdaki noktaları sırala</button><div id="map-service-list" aria-live="polite">${esc(tr('loading'))}</div>`);
  const map=createCitizenMap(d.querySelector('#public-service-map'));d.addEventListener('close',()=>map.remove(),{once:true});d.querySelector('#load-map-tiles').onclick=e=>enableCitizenTiles(map,e.target);setTimeout(()=>map.invalidateSize(),60);
  try{
    const records=(await Promise.all(types.map(([type])=>api.publicContent({type,limit:50})))).flat().filter(i=>Array.isArray(i.location?.coordinates)&&i.location.coordinates.length===2&&i.location.coordinates.every(Number.isFinite)&&Math.abs(i.location.coordinates[0])<=180&&Math.abs(i.location.coordinates[1])<=90);if(!d.open)return;
    const markers=L.layerGroup().addTo(map),kind=d.querySelector('#map-type-filter'),neighborhood=d.querySelector('#map-neighborhood-filter');let here;
    for(const name of [...new Set(records.map(r=>r.neighborhood).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'))){const option=document.createElement('option');option.value=name;option.textContent=name;neighborhood.append(option);}
    const list=()=>{const area=d.querySelector('#map-service-list');area.replaceChildren();markers.clearLayers();
      let items=records.filter(r=>(!kind.value||r.type===kind.value)&&(!neighborhood.value||r.neighborhood===neighborhood.value));
      if(here)items=items.map(r=>({...r,distance:here.distanceTo([r.location.coordinates[1],r.location.coordinates[0]])})).sort((a,b)=>a.distance-b.distance);
      for(const item of items){const [lng,lat]=item.location.coordinates,content=document.createElement('span');content.textContent=item.title;L.circleMarker([lat,lng],{radius:8,color:'#1976d2'}).bindPopup(content).addTo(markers);
        const b=document.createElement('button');b.type='button';b.className='module-card';b.textContent=item.title+(Number.isFinite(item.distance)?' · '+new Intl.NumberFormat(platformLanguage,{maximumFractionDigits:1}).format(item.distance/1000)+' km':'');b.onclick=()=>{d.close();openContent(item._id);};area.append(b);
      }if(!items.length)area.textContent=tr('empty');};kind.onchange=list;neighborhood.onchange=list;list();
    const addresses=await api.addresses();if(!d.open)return;const search=d.querySelector('#map-neighborhood-search');search.oninput=()=>{const area=d.querySelector('#map-neighborhoods');area.replaceChildren();addresses.filter(n=>n.name.toLocaleLowerCase('tr').includes(search.value.toLocaleLowerCase('tr'))).forEach(n=>{const entry=document.createElement('details'),heading=document.createElement('summary');heading.textContent=n.name;entry.append(heading);const streets=document.createElement('p');streets.textContent=n.streets.map(s=>s.name).join(' · ');entry.append(streets);area.append(entry);});};search.oninput();
    d.querySelector('#map-nearby').onclick=()=>{if(!navigator.geolocation){showToast('Konum desteği yok.');return;}navigator.geolocation.getCurrentPosition(pos=>{if(!d.open)return;here=L.latLng(pos.coords.latitude,pos.coords.longitude);map.setView(here,15);list();},()=>showToast('Konum izni alınamadı. HTTPS bağlantısı ve cihaz izni gerekir.'),{timeout:12000,maximumAge:60000});};
  }catch(e){if(d.open)d.querySelector('#map-service-list').textContent=e.message;}
}
const mapPlatformHome=screenHome;screenHome=function(){return mapPlatformHome()+`<div class="platform-hub"><button class="pill-btn outline full" onclick="openCitizenPublicMap()">${I.map} Bayat Hizmet Haritası</button></div>`;};
