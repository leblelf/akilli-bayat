// Connected citizen client. There are no demo credentials and no local success simulation here.
function bayatClientRequestId(){
  if(crypto.randomUUID)return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
if(!api.isPrototype){
  const connectedDemo=document.querySelector('meta[name="bayat-mode"]')?.content==='connected-demo';
  let syncing=false,lastSync=null;
  const status=document.createElement('div');status.className='connection-status';status.innerHTML='<span>Ortak sunucuya bağlanıyor…</span><button type="button">Yenile</button>';screenWrap.prepend(status);
  function connectionText(text,error=false){status.querySelector('span').textContent=text;status.dataset.error=String(error);}
  window.refreshSharedCitizenData=async function(manual=false){
    if(syncing||api.isPrototype)return;syncing=true;status.querySelector('button').disabled=true;
    const screen=state.screen,focused=document.activeElement;
    // Never replace an in-progress form, dialog or edited field during background refresh.
    const canRender=()=>state.screen===screen&&!document.querySelector('dialog[open]')&&!['request','login','assistant'].includes(screen)&&!contentEl.contains(document.activeElement?.closest('input,textarea,select'));
    try{
      const health=await api.request('/health');
      if(connectedDemo&&health.demo!==true)throw new Error('Yerel sunum yalnız demo yönetim sunucusuna bağlanabilir.');
      if(api.hasSession()&&manual)await loadCitizenData();
      else if(api.hasSession()){
        const [requests,inbox]=await Promise.all([api.myRequests(),api.notifications()]);
        myRequests.splice(0,myRequests.length,...requests.map(mapRequest));state.citizenInbox=inbox;
        notifications.splice(0,notifications.length,{g:'Bildirimler',items:inbox.map(item=>({id:item._id,t:esc(item.title),d:esc(item.message),isRead:item.isRead,icon:item.isCritical?I.siren:I.bell}))});
      }
      if(manual||screen==='home')await loadPublicData();
      if(screen==='tracking-detail'&&window._trackData?.dbId&&api.hasSession()){
        const fresh=await api.requestDetail(window._trackData.dbId);if(state.screen===screen&&window._trackId===fresh.trackingNumber)window._trackData=mapRequest(fresh);
      }
      lastSync=new Date();connectionText((connectedDemo?'ORTAK DEMO':'ORTAK SUNUCU')+' · '+lastSync.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+' güncellendi');
      if(canRender()){const scroll=contentEl.scrollTop;render();contentEl.scrollTop=scroll;}
      if(manual)showToast('Yönetim sunucusundaki güncel bilgiler alındı.');
    }catch(error){connectionText('Bağlantı yok · bilgiler güncel olmayabilir',true);if(manual)showToast(error.message);}
    finally{syncing=false;status.querySelector('button').disabled=false;}
  };
  status.querySelector('button').onclick=()=>refreshSharedCitizenData(true);
  const previousLogin=screenLogin;
  screenLogin=function(){return previousLogin()+`<div class="module-body"><div class="notice-box">${connectedDemo?'Bu hesap yönetici uygulamasının ortak demo veritabanında açılır. Gerçek kişisel bilgi kullanmayın.':'Vatandaş hesabınız ortak belediye sunucusunda tutulur.'} Giriş yapmak için vatandaş hesabınızı kullanın veya Kayıt Ol seçeneğiyle oluşturun. Çevrimdışı prototip hesabı burada geçerli değildir.</div>${connectedDemo?'<a class="pill-btn outline full" href="/connection.html">Telefon bağlantı bilgileri</a>':''}</div>`;};
  const previousTracking=screenTrackingDetail;
  screenTrackingDetail=function(){const row=window._trackData;return previousTracking()+(row?`<div class="module-body">${row.departmentName?`<div class="notice-box"><strong>İlgili müdürlük</strong><br>${esc(row.departmentName)}</div>`:''}${row.citizenNotes?.length?'<h3>Başvuru yazışmaları</h3>'+row.citizenNotes.map(n=>`<div class="module-card"><p>${esc(n.text)}</p><small>${esc(uiDate(n.createdAt))}</small></div>`).join(''):''}</div>`:'');};
  const previousMapping=mapRequest;
  mapRequest=function(item){return {...previousMapping(item),departmentName:item.department?.name||'',citizenNotes:item.citizenNotes||[]};};
  if(connectedDemo){
    window.selectSharedDemoLocation=function(){Object.assign(state.requestFlow,{latitude:40.642577,longitude:34.258556});render();showToast('Sunum için örnek Bayat konumu seçildi.');};
    const previousRequest=screenRequest;
    screenRequest=function(){const html=previousRequest();return state.requestFlow.step===2?html.replace('<div class="form-block">','<div class="form-block"><div class="notice-box warning">Yerel sunumda GPS kullanılamayabilir. Kurgusal başvurunuz için örnek konumu seçebilir veya koordinat girebilirsiniz.</div><button class="pill-btn full" onclick="selectSharedDemoLocation()">Örnek Bayat konumunu seç</button>'):html;};
  }
  const previousNavigate=go;
  go=function(screen,opts={}){previousNavigate(screen,opts);if(['home','tracking','notifications'].includes(screen))void refreshSharedCitizenData();};
  const interval=setInterval(()=>{if(!document.hidden&&api.hasSession()&&!['request','login','assistant'].includes(state.screen)&&!document.querySelector('dialog[open]'))void refreshSharedCitizenData();},45000);
  window.addEventListener('pagehide',()=>clearInterval(interval),{once:true});
  window.addEventListener('online',()=>refreshSharedCitizenData());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshSharedCitizenData();});
  if(connectedDemo){document.body.classList.add('presentation');document.querySelector('.side-note').innerHTML='<b>Birlikte çalışan belediye.</b>Vatandaş uygulaması ile yönetim masası aynı verileri kullanır.<br><br>1. Vatandaş hesabı oluşturun.<br>2. Başvurunuzu gönderin.<br>3. Masaüstünde Talepler → Yenile.<br>4. Durumu güncelleyip mobile dönün.<small>Yalnız kurgusal sunum verisi kullanın. Bu ortam canlı belediye sistemi değildir.</small>';document.querySelector('#rightNote b').textContent='Ortak veri akışı';Object.assign(NOTES,{home:'Gönderilen başvurular yönetici uygulamasında işlenir. Durumlar, vatandaş mesajları ve bildirimler bu ekrana geri gelir.',login:'Çevrimdışı demo hesabı yerine ortak sunucuda vatandaş hesabı oluşturun.',request:'Başvuru ve seçtiğiniz ekler ortak sunucuya kaydedilir. Bağlantı yoksa gönderildi olarak gösterilmez.'});go('login');}
  void refreshSharedCitizenData();
}
