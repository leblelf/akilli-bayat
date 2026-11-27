const CACHE="akilli-bayat-v10-citizen-shell";
const ASSETS=["./","index.html","api-client.js","official-site.js","functional-flows.js","premium.css","premium.js","citizen-experience.css","citizen-experience.js","shared-connection.js","manifest.webmanifest","icon-192.png","icon-512.png","platform.css","platform-i18n.js","platform.js","platform-account.js","platform-content.js","leaflet.css","leaflet.js","qrcode.js","platform-map.js","platform-surveys.js"];
self.addEventListener("install",event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('push',event=>{
  // Never display arbitrary provider text/URLs or personal account details.
  let payload;try{payload=event.data?.json();}catch{return;}
  if(payload?.type!=='inbox')return;
  const notices={tr:'Yeni bir bildiriminiz var. Görüntülemek için uygulamayı açın.',en:'You have a new notification. Open the app to view it.',de:'Neue Benachrichtigung. Öffnen Sie die App.',ru:'Новое уведомление. Откройте приложение.',ar:'لديك إشعار جديد. افتح التطبيق لعرضه.',fr:'Nouvelle notification. Ouvrez l’application pour la consulter.'};
  const language=Object.hasOwn(notices,payload.language)?payload.language:'tr';
  event.waitUntil(self.registration.showNotification('Akıllı Bayat',{body:notices[language],lang:language,dir:language==='ar'?'rtl':'ltr',icon:'icon-192.png',tag:/^[a-f0-9]{24}$/.test(payload.tag)?payload.tag:'bayat-inbox',data:{inbox:true}}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL('./index.html#notifications',self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{
    const found=windows.find(w=>new URL(w.url).origin===self.location.origin);
    if(found){await found.focus();found.postMessage({type:'bayat-open-inbox'});return;}
    await self.clients.openWindow(target);
  }));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith('akilli-bayat-')&&key!==CACHE).map(key=>caches.delete(key))
  )).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  const staticUrls=new Set(ASSETS.map(asset=>new URL(asset,self.registration.scope).href));
  // Only the public app shell is cacheable. Never store authenticated/API responses.
  if(event.request.headers.has('Authorization')||url.origin!==self.location.origin||!staticUrls.has(url.href))return;
  event.respondWith(fetch(event.request)
    .then(response=>{
      if(response.ok&&!/no-store|private/i.test(response.headers.get('Cache-Control')||'')){
        const copy=response.clone();
        event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));
      }
      return response;
    })
    .catch(()=>caches.match(event.request).then(cached=>cached||Response.error())));
});
