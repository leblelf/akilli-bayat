// Citizen UI orchestration. Records come from the shared API; no simulated submissions.
const categoryCodes = { 'Su arızası':'waterFault','Kanalizasyon':'sewage','Yol bozukluğu':'roadDamage',
  'Kaldırım sorunu':'sidewalkIssue','Çöp toplanmadı':'garbageNotCollected','Sokak lambası arızası':'streetlightFault',
  'Park ve bahçe sorunu':'parks','Tabela sorunu':'signage','Sahipsiz veya yaralı hayvan':'strayAnimal','Karla mücadele':'snowRemoval','Diğer':'other' };

function formDialog(title, fields, submitLabel = 'Kaydet') {
  return new Promise(resolve => {
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.style.cssText = 'max-width:440px;width:90%;border:1px solid var(--line);border-radius:16px;padding:24px;background:var(--card,#fff);color:var(--ink,#1f2937)';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<form><h3 style="margin-bottom:16px">${esc(title)}</h3>${fields.map(field =>
      `<div class="field"><label for="dlg-${esc(field.key)}">${esc(field.label)}</label><input id="dlg-${esc(field.key)}" name="${esc(field.key)}" type="${esc(field.type||'text')}" value="${esc(field.value||'')}" ${field.required===false?'':'required'} ${field.minLength?`minlength="${field.minLength}"`:''} maxlength="${field.maxLength||400}" autocomplete="${esc(field.autocomplete||'off')}"></div>`).join('')}
      <p role="alert" style="color:var(--danger,#b42318)"></p><div style="display:flex;gap:8px"><button class="pill-btn full" type="submit">${esc(submitLabel)}</button><button class="pill-btn outline full" type="button">Vazgeç</button></div></form>`;
    document.getElementById('screenWrap').append(dialog);
    const finish = value => { dialog.close(); dialog.remove(); if(previousFocus?.isConnected) previousFocus.focus(); resolve(value); };
    dialog.addEventListener('click', event => { if(event.target!==dialog)return; const bounds=dialog.getBoundingClientRect(); if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)finish(null); });
    dialog.querySelector('button[type=button]').onclick = () => finish(null);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault(); const values = Object.fromEntries(new FormData(event.target));
      if (values.password && (!/[\p{L}]/u.test(values.password) || !/[^\p{L}]/u.test(values.password) || new TextEncoder().encode(values.password).length > 72)) {
        dialog.querySelector('[role=alert]').textContent = 'Şifre en az 12 karakter olmalı; harf ve sayı veya sembol içermeli; en fazla 72 UTF-8 byte olabilir.'; return;
      }
      finish(values);
    };
    dialog.showModal(); dialog.querySelector('input')?.focus();
  });
}

registerUser = async function () {
  const values = await formDialog('Vatandaş Hesabı Oluştur', [
    { key:'firstName',label:'Ad',minLength:2,maxLength:60,autocomplete:'given-name' },
    { key:'lastName',label:'Soyad',minLength:2,maxLength:60,autocomplete:'family-name' },
    { key:'email',label:'E-posta (parola kurtarma için)',type:'email',autocomplete:'email' },
    { key:'phone',label:'Cep telefonu',type:'tel',required:false,maxLength:14,autocomplete:'tel' },
    { key:'password',label:'Şifre (en az 12 karakter)',type:'password',minLength:12,maxLength:72,autocomplete:'new-password' },
  ], 'Hesabı Oluştur');
  if (!values) return; if (!values.phone) delete values.phone;
  try { state.currentUser = await api.register(values); await loadCitizenData(); go('home'); showToast('Hesabınız oluşturuldu.'); }
  catch (error) { showToast(error.message); }
};
async function restoreCitizenSession() {
  if (!api.hasSession()) return showToast('Kayıtlı oturum yok. Telefon/e-posta ve şifrenizle giriş yapın.');
  try { await loadCitizenData(); go('home'); } catch (error) { showToast(error.message); }
}
async function forgotPasswordFlow() {
  const values = await formDialog('Şifre Kurtarma', [{ key:'identifier', label:'E-posta veya telefon' }], 'Kurtarma İsteği Gönder');
  if (!values) return;
  try { await api.forgotPassword(values.identifier); showToast('Talebiniz alındı. Hesap uygunsa e-posta kurtarma işlemi başlatılır.'); }
  catch (error) { showToast(error.message); }
}
async function resetPasswordFlow(token = '') {
  const values = await formDialog('Yeni Şifre Belirle', [
    { key:'token',label:'E-postadaki kurtarma kodu',value:token,maxLength:80 },
    { key:'password',label:'Yeni şifre (en az 12 karakter)',type:'password',minLength:12,maxLength:72,autocomplete:'new-password' },
  ], 'Şifreyi Yenile');
  if (!values) return;
  try { await api.resetPassword(values.token,values.password); api.clearTokens(); clearCitizenView(); go('login'); showToast('Şifreniz yenilendi. Yeni şifrenizle giriş yapın.'); }
  catch (error) { showToast(error.message); }
}
async function changeCitizenPassword() {
  const values = await formDialog('Şifremi Değiştir', [
    { key:'currentPassword',label:'Mevcut şifre',type:'password',autocomplete:'current-password' },
    { key:'password',label:'Yeni şifre',type:'password',minLength:12,maxLength:72,autocomplete:'new-password' },
  ], 'Şifreyi Güncelle');
  if (!values) return;
  try { await api.changePassword(values.currentPassword,values.password); showToast('Şifre güncellendi. Diğer cihaz oturumları kapatıldı.'); }
  catch (error) { showToast(error.message); }
}
function clearCitizenView() {
  state.currentUser=null; myRequests.length=0; notifications.length=0;
  state.requestFlow={step:0,category:null,urgency:null}; window._trackData=null; window._trackId=null;
  chatHistory.splice(0,chatHistory.length,{who:'bot',t:'Belediye hizmetleri hakkında yönlendirme sağlayabilirim. Bu asistan otomatik işlem veya acil yardım başlatmaz.'});
  for (const key of Object.keys(localStorage)) if (key.startsWith('favorite:')) localStorage.removeItem(key);
  localStorage.removeItem('akilli-bayat-offline-queue'); sessionStorage.removeItem('akilli-bayat-session');
}
logoutUser = async function () {
  try { await api.logout(); } catch (_) { showToast('Sunucuya ulaşılamadı; bu cihazdaki oturum temizlendi. Diğer oturumları profil güvenliğinden kapatabilirsiniz.'); }
  clearCitizenView(); go('login');
};
saveAppData = function () { localStorage.setItem(STORAGE_KEY,JSON.stringify({theme:state.theme,fontScale:state.fontScale})); };
// Old versions persisted personal requests/chat. Keep only non-personal UI preferences.
saveAppData(); myRequests.length=0; notifications.length=0;

async function loadRequestAddresses(){
  try{state.addressCatalog=await api.addresses();state.addressCatalogError='';}
  catch{state.addressCatalog=[];state.addressCatalogError='Adres listesi alınamadı. Yeniden deneyebilir veya adresinizi elle yazabilirsiniz.';}
}
function requestAddressFields(){
  const f=state.requestFlow,list=state.addressCatalog||[],selected=list.find(n=>n._id===f.neighborhoodId);
  const manual=f.neighborhoodId==='manual'||!list.length;
  const manualStreet=manual||f.streetId==='manual'||(selected&&!selected.streets.length);
  return `${state.addressCatalogError?'<p role="status">'+esc(state.addressCatalogError)+'</p>':''}<button type="button" class="pill-btn outline" onclick="refreshRequestAddresses()">Adres listesini yenile</button>
    <div class="field"><label for="request-neighborhood">Mahalle</label><select id="request-neighborhood" onchange="chooseRequestNeighborhood(this.value)"><option value="">Mahalle seçin</option>${list.map(n=>`<option value="${esc(n._id)}" ${n._id===f.neighborhoodId?'selected':''}>${esc(n.name)}</option>`).join('')}<option value="manual" ${manual?'selected':''}>Listede yok / elle yaz</option></select></div>
    ${manual?`<div class="field"><label for="request-neighborhood-manual">Mahalle adı</label><input id="request-neighborhood-manual" maxlength="100" value="${esc(f.neighborhood||'')}" oninput="state.requestFlow.neighborhood=this.value"></div>`:''}
    ${selected?.streets.length?`<div class="field"><label for="request-street">Cadde / sokak</label><select id="request-street" onchange="chooseRequestStreet(this.value)"><option value="">Cadde / sokak seçin</option>${selected.streets.map(s=>`<option value="${esc(s._id)}" ${s._id===f.streetId?'selected':''}>${esc(s.name)}</option>`).join('')}<option value="manual" ${manualStreet?'selected':''}>Listede yok / elle yaz</option></select></div>`:''}
    ${manualStreet?`<div class="field"><label for="request-street-manual">Cadde / sokak adı</label><input id="request-street-manual" maxlength="120" value="${esc(f.street||'')}" oninput="state.requestFlow.street=this.value"></div>`:''}
    <div class="field"><label for="request-address-detail">Bina no ve adres tarifi</label><input id="request-address-detail" maxlength="260" value="${esc(f.addressDetail||'')}" oninput="state.requestFlow.addressDetail=this.value" placeholder="Örn: No: 12, parkın karşısı"></div>`;
}
function chooseRequestNeighborhood(id){const f=state.requestFlow;f.neighborhoodId=id;f.neighborhood=(state.addressCatalog||[]).find(n=>n._id===id)?.name||'';f.streetId='';f.street='';render();}
function chooseRequestStreet(id){const f=state.requestFlow;f.streetId=id;f.street=(state.addressCatalog||[]).find(n=>n._id===f.neighborhoodId)?.streets.find(s=>s._id===id)?.name||'';render();}
async function refreshRequestAddresses(){await loadRequestAddresses();const f=state.requestFlow,n=state.addressCatalog.find(n=>n._id===f.neighborhoodId);if(f.neighborhoodId!=='manual'&&!n){f.neighborhoodId='';f.neighborhood='';f.streetId='';f.street='';}else if(n&&!n.streets.some(s=>s._id===f.streetId)&&f.streetId!=='manual'){f.streetId='';f.street='';}if(state.screen==='request'&&f.step===1)render();}
nextRequestStep = async function () {
  const f=state.requestFlow; if(f.submitting)return;
  if(f.step===0&&!f.category)return showToast('Bir kategori seçin.');
  if(f.step===1){
    f.title=document.getElementById('request-title').value.trim();f.description=document.getElementById('request-description').value.trim();
    f.neighborhood=(document.getElementById('request-neighborhood-manual')?.value||f.neighborhood||'').trim();
    f.street=(document.getElementById('request-street-manual')?.value||f.street||'').trim();
    f.addressDetail=document.getElementById('request-address-detail').value.trim();f.address=[f.street,f.addressDetail].filter(Boolean).join(', ');
    if(f.neighborhood.length<2||!f.street||!f.addressDetail||f.address.length<5||f.title?.length<5||f.description?.length<10)return showToast('Mahalle, sokak ve adres tarifini doldurun. Başlık en az 5, açıklama en az 10 karakter olmalı.');
  }
  if(f.step===2){
    if(!f.urgency)return showToast('Aciliyet seviyesini seçin.');
    if(!Number.isFinite(f.latitude)||!Number.isFinite(f.longitude))return showToast('Gerçek konumunuzu seçin. Konum alınamadığında otomatik konum atanmaz.');
  }
  if(f.step===3){
    if(!document.querySelector('.kvkk-box input')?.checked)return showToast('Başvuru bilgilerinizi kontrol edip aydınlatma onayını işaretleyin.');
    if(!navigator.onLine&&!api.isPrototype)return showToast('Çevrimdışısınız. Talebiniz henüz gönderilmedi; bağlantı geldiğinde yeniden deneyin.');
    if(!api.hasSession()){go('login');return;}
    f.submitting=true;const button=document.querySelector('[onclick="nextRequestStep()"]');if(button){button.disabled=true;button.textContent='Gönderiliyor…';}
    try {
      f.created ||= await api.createRequest({clientRequestId:f.clientRequestId||(f.clientRequestId=bayatClientRequestId()),category:categoryCodes[f.category]||'other',
        title:f.title,description:f.description,neighborhood:f.neighborhood,street:f.street,address:f.address,latitude:f.latitude,longitude:f.longitude,
        ...(f.neighborhoodId&&f.streetId&&f.neighborhoodId!=='manual'&&f.streetId!=='manual'?{neighborhoodId:f.neighborhoodId,streetId:f.streetId}:{}),
        urgency:{Düşük:'low',Orta:'medium',Yüksek:'high'}[f.urgency]||'medium'});
      for(const item of f.files||[])if(!item.uploaded){await api.uploadAttachment(f.created._id,item.file);item.uploaded=true;}
      f.code=f.created.trackingNumber;const mapped=mapRequest(f.created);
      if(!myRequests.some(item=>item.dbId===mapped.dbId))myRequests.unshift(mapped);
      f.step=4;showToast(api.isPrototype?'Örnek başvuru bu cihaza kaydedildi.':f.files?.length?'Talep ve dosyalar kaydedildi. Dosyaların tarama durumunu detayda görebilirsiniz.':'Talebiniz kaydedildi.');
    } catch(error){showToast((f.created?'Talep kaydedildi; dosya aktarımı tamamlanmadı. Aynı başvuruya yeniden denemek için: ':'')+error.message);}
    finally{f.submitting=false;render();} return;
  }
  if(f.step===0)await loadRequestAddresses();
  f.step++;render();
};
function removeSelectedFile(index){state.requestFlow.files?.splice(index,1);render();}
async function selectMapLocation(){
  const f=state.requestFlow;
  window.open('https://www.google.com/maps/search/?api=1&query=40.642577%2C34.258556','_blank','noopener,noreferrer');
  const values=await formDialog('Konum Koordinatları',[{key:'latitude',label:'Enlem (haritadan kopyalayın)',value:String(f.latitude??'')},{key:'longitude',label:'Boylam',value:String(f.longitude??'')}],'Konumu Seç');
  if(!values)return;const lat=Number(values.latitude.replace(',','.')),lng=Number(values.longitude.replace(',','.'));
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat< -90||lat>90||lng< -180||lng>180)return showToast('Koordinatlar geçersiz.');
  f.latitude=lat;f.longitude=lng;render();
}
const controlsBeforeFlows=attachWorkingControls;
attachWorkingControls=function(){
  controlsBeforeFlows();
  const locationButton=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Mevcut Konumu Kullan'));
  if(locationButton)locationButton.onclick=()=>{
    if(!navigator.geolocation)return showToast('Konum desteği yok. Koordinat girerek devam edebilirsiniz.');
    locationButton.disabled=true;
    navigator.geolocation.getCurrentPosition(pos=>{Object.assign(state.requestFlow,{latitude:pos.coords.latitude,longitude:pos.coords.longitude});render();},()=>{locationButton.disabled=false;showToast('Konum alınamadı. İzin verin veya haritadan koordinat girin.');},{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
  };
  document.querySelectorAll('.upload-box').forEach(box=>box.onclick=()=>{
    const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,application/pdf';
    if(box.textContent.includes('Fotoğraf Çek')){input.accept='image/jpeg,image/png';input.capture='environment';}
    input.onchange=()=>{
      const file=input.files?.[0];if(!file)return;
      if(file.size>10485760)return showToast('Dosya en fazla 10 MB olabilir.');
      if(!['image/jpeg','image/png','application/pdf'].includes(file.type))return showToast('JPG, PNG veya PDF seçin.');
      const f=state.requestFlow;f.files||=[];if(f.files.length>=5)return showToast('En fazla 5 dosya seçebilirsiniz.');
      f.files.push({file,uploaded:false});render();showToast(api.isPrototype?'Dosya seçildi. Gönder dediğinizde bu cihaza kaydedilecek.':'Dosya seçildi. Gönder düğmesine bastığınızda sunucuya aktarılacak.');
    };input.click();
  });
  const forgot=[...document.querySelectorAll('span')].find(x=>x.textContent==='Şifremi unuttum');if(forgot)forgot.onclick=forgotPasswordFlow;
};
markAllRead=async function(){try{await api.markAllRead();await loadCitizenData();render();showToast('Bildirimler okundu olarak kaydedildi.');}catch(error){showToast(error.message);}};
async function readNotification(id){try{await api.markRead(id);await loadCitizenData();render();}catch(error){showToast(error.message);}}
screenNotifications=function(){return `<div class="topbar"><h3>Bildirimler</h3><button class="pill-btn outline" onclick="markAllRead()">Tümünü Okundu İşaretle</button></div>${notifications.flatMap(g=>g.items).map(n=>`<button class="list-row" style="width:100%;text-align:left;color:var(--ink);background:var(--card);opacity:${n.isRead?'.65':'1'}" onclick="readNotification('${esc(n.id)}')"><div class="ic">${n.icon}</div><div class="meta"><h5>${n.t}</h5><p>${n.d}</p><small>${n.isRead?'Okundu':'Yeni'}</small></div></button>`).join('')||'<p style="padding:24px">Henüz bildiriminiz bulunmuyor.</p>'}`;};
const loadCitizenBeforeFlows=loadCitizenData;
loadCitizenData=async function(){await loadCitizenBeforeFlows();const inbox=await api.notifications();notifications.splice(0,notifications.length,{g:'Bildirimler',items:inbox.map(item=>({id:item._id,t:esc(item.title),d:esc(item.message),isRead:item.isRead,icon:item.isCritical?I.siren:I.bell}))});};
toggleNotif=async function(key){
  const map={basvuru:'requestUpdates',duyuru:'announcements',acil:'emergencies',tarim:'agriculture'},old=state.notifPrefs[key];
  try{await api.updatePreferences({[map[key]]:!old});state.notifPrefs[key]=!old;render();}catch(error){showToast(error.message);}
};
const detailBeforeFlows=screenDetail;
let moduleItems=[];
async function openModuleContents(type,title){
  detailInfo={t:title,cat:'İçerikler',type,mode:'list',loading:true};go('detail');
  try{moduleItems=await api.publicContent({type,limit:50});detailInfo.loading=false;}
  catch(error){detailInfo.loading=false;detailInfo.error=error.message;}render();
}
screenDetail=function(){
  if(detailInfo.mode==='attachments')return `<div class="topbar"><button class="icon-btn" onclick="go('tracking')" aria-label="Geri">${I.back}</button><h3>Başvuru Ekleri</h3></div><div style="padding:20px">${(detailInfo.files||[]).map(file=>`<div class="list-row"><div class="meta"><h5>${esc(file.originalName)}</h5><p>${file.scanStatus==='clean'?'Tarama tamamlandı':file.scanStatus==='rejected'?'Reddedildi':'Tarama bekliyor'}</p><button class="pill-btn outline" data-download-file="${esc(file._id)}" ${file.scanStatus==='clean'?'':'disabled'}>İndir</button><button class="pill-btn outline" data-delete-file="${esc(file._id)}">Kaldır</button></div></div>`).join('')||'Bu başvuruda ek bulunmuyor.'}</div>`;
  if(detailInfo.mode!=='list')return detailBeforeFlows();
  return `<div class="topbar"><button class="icon-btn" onclick="go('hizmetler')" aria-label="Geri">${I.back}</button><h3>${esc(detailInfo.t)}</h3></div>${detailInfo.loading?'<p style="padding:24px" role="status">Yükleniyor…</p>':detailInfo.error?`<p style="padding:24px" role="alert">${esc(detailInfo.error)}</p>`:moduleItems.map(item=>`<button class="list-row" style="width:100%;text-align:left;background:var(--card);color:var(--ink)" onclick="openContent('${esc(item._id)}')"><div class="meta"><h5>${esc(item.title)}</h5><p>${esc(item.summary||'')}</p></div>${I.chevr}</button>`).join('')||'<p style="padding:24px">Henüz yayınlanmış içerik bulunmuyor.</p>'}`;
};
const openDetailBeforeFlows=openDetail;
openDetail=function(title,category){
  const types={'Sokak Hayvanları':'streetAnimal','Tarım ve Çiftçi':'agriculture','Turizm Rehberi':'tourism','Nöbetçi Eczaneler':'pharmacy','Afet ve Acil Durum':'emergency'};
  if(types[title])return openModuleContents(types[title],title);
  if(title==='Favorilerim')return openFavorites();
  if(title.includes('Biyometrik'))return showToast('Bu PWA sürümünde biyometrik kimlik doğrulama yok. Kayıtlı oturumla devam edebilirsiniz.');
  if(title==='İletişim ve Destek'){go('hizmetler');return;}
  if(category==='Hizmet'){
    if(title==='Dilekçe Gönder'){startRequestFlow();return;}
    go('hizmetler');showToast('İlgili resmî hizmet bağlantısını aşağıdaki Belediye Bilgileri bölümünden açın. Bu uygulamada tahsilat yapılmaz.');return;
  }
  openDetailBeforeFlows(title,category);
};
async function openFavorites(){
  try{moduleItems=await api.favorites();detailInfo={t:'Favorilerim',mode:'list'};go('detail');}catch(error){showToast(error.message);}
}
const profileBeforeFlows=screenProfile;
screenProfile=function(){return profileBeforeFlows()+`<div style="padding:0 20px 24px"><button class="pill-btn outline full" onclick="changeCitizenPassword()">Şifremi Değiştir</button><button class="pill-btn outline full" style="margin-top:12px" onclick="closeCitizenAccount()">Hesabımı Kapat</button></div>`;};
async function closeCitizenAccount(){
  if(!confirm('Hesabınız kapatılacak ve oturumlarınız sonlandırılacak. Devam edilsin mi?'))return;
  const values=await formDialog('Hesap Kapatma',[{key:'password',label:'Mevcut şifre',type:'password'}],'Hesabımı Kapat');
  if(!values)return;try{await api.deleteAccount(values.password);api.clearTokens();clearCitizenView();go('login');showToast('Hesabınız kapatıldı.');}catch(error){showToast(error.message);}
}
botReply=function(question){
  if(question.toLocaleLowerCase('tr').includes('durum'))return myRequests.length?`${myRequests[0].id}: ${myRequests[0].status}. Tüm kayıtlarınız için Başvuru Takibi ekranını açın.`:'Başvurularınızı görmek için giriş yapın ve Başvuru Takibi ekranını açın.';
  return 'Bu yerel yardımcı yalnızca yönlendirme yapar; işlem başlatmaz ve bir personelle görüşme açmaz. Güncel hizmet bilgileri için Hizmetler > Belediye Bilgileri bölümünü kullanın. Hayati tehlikede 112’yi arayın.';
};
const trackingBeforeFlows=screenTrackingDetail;
screenTrackingDetail=function(){
  const row=window._trackData?.id===window._trackId?window._trackData:myRequests.find(x=>x.id===window._trackId);
  if(!row)return '<p style="padding:24px">Başvuru yüklenemedi. Başvuru Takibi ekranından yeniden deneyin.</p>';
  return `<div class="topbar"><button class="icon-btn" onclick="go('tracking')" aria-label="Geri">${I.back}</button><h3>Başvuru Detayı</h3></div><div style="padding:20px"><small>${esc(row.id)}</small><h3>${row.title}</h3><p>${row.addr}</p><p>${esc(row.status)}</p><h4 style="margin-top:20px">Süreç</h4>${(row.history||[]).map(entry=>`<div class="list-row"><div class="meta"><h5>${esc(requestStatusMeta[entry.status]?.[0]||entry.status)}</h5><p>${new Date(entry.changedAt).toLocaleString('tr-TR')}</p><p>${esc(entry.note||'')}</p></div></div>`).join('')||'<p>Henüz süreç kaydı yok.</p>'}${row.rawStatus==='completed'?`<button class="pill-btn full" onclick="rateCitizenRequest('${esc(row.dbId)}')">Hizmeti Değerlendir</button>`:['received','underReview'].includes(row.rawStatus)?`<button class="pill-btn outline full" onclick="cancelCitizenRequest('${esc(row.dbId)}')">Başvuruyu İptal Et</button>`:''}<button class="pill-btn outline full" style="margin-top:12px" onclick="showRequestAttachments('${esc(row.dbId)}')">Ekleri Görüntüle</button></div>`;
};
async function cancelCitizenRequest(id){if(!confirm('Başvuru iptal edilsin mi?'))return;try{await api.cancelRequest(id);await loadCitizenData();go('tracking');showToast('Başvuru iptal edildi.');}catch(error){showToast(error.message);}}
async function rateCitizenRequest(id){
  const values=await formDialog('Hizmeti Değerlendir',[{key:'rating',label:'Puan (1–5)',type:'number',maxLength:1},{key:'comment',label:'Yorum',required:false,maxLength:500}]);
  if(!values)return;const rating=Number(values.rating);if(!Number.isInteger(rating)||rating<1||rating>5)return showToast('1 ile 5 arasında puan girin.');
  try{await api.rateRequest(id,rating,values.comment);showToast('Değerlendirmeniz kaydedildi.');}catch(error){showToast(error.message);}
}
async function showRequestAttachments(id){
  try{const files=await api.attachments(id);detailInfo={t:'Başvuru Ekleri',mode:'attachments',requestId:id,files};go('detail');}
  catch(error){showToast(error.message);}
}
document.addEventListener('click',async event=>{
  const download=event.target.closest('[data-download-file]'),remove=event.target.closest('[data-delete-file]');
  if(!download&&!remove)return;
  const button=download||remove,id=download?.dataset.downloadFile||remove.dataset.deleteFile;
  const file=detailInfo.files?.find(item=>item._id===id);if(!file)return;
  if(remove&&!confirm('Bu dosya başvurudan kaldırılsın mı?'))return;
  button.disabled=true;
  try{
    if(download){const blob=await api.downloadAttachment(id),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=file.originalName;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
    else{await api.deleteAttachment(id);await showRequestAttachments(detailInfo.requestId);showToast('Dosya kaldırıldı.');}
  }catch(error){showToast(error.message);}finally{button.disabled=false;}
});
toggleFavorite=async function(){
  if(!detailInfo.id)return showToast('Favorilere eklemek için yayınlanmış bir içerik açın.');
  if(!api.hasSession()){go('login');return;}
  try{const favorites=await api.favorites(),exists=favorites.some(item=>item._id===detailInfo.id);if(exists)await api.removeFavorite(detailInfo.id);else await api.addFavorite(detailInfo.id);showToast(exists?'Favoriden çıkarıldı.':'Favorilere kaydedildi.');}
  catch(error){showToast(error.message);}
};
if(location.hash.startsWith('#reset-token=')){const token=decodeURIComponent(location.hash.slice(13));history.replaceState(null,'',location.pathname+location.search);resetPasswordFlow(token);}
render();
