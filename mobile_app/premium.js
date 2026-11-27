// Presentation-only layer: API operations and saved-session policy are unchanged.
function emptyState(title, description, icon = I.grid, action = '') {
  return `<section class="empty-state">${icon}<h4>${esc(title)}</h4><p>${esc(description)}</p>${action}</section>`;
}
function loadingState(label = 'İçerikler yükleniyor') {
  return `<div class="skeleton-group" role="status" aria-label="${esc(label)}"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>`;
}
function publicErrorState() {
  return `<section class="empty-state error-state" role="alert">${I.megaphone}<h4>İçerikler yüklenemedi</h4><p>Bağlantı kurulamadı. Kayıtların güncel durumunu doğrulamak için yeniden deneyin.</p><button class="text-action" onclick="syncRemoteData()">Tekrar dene</button></section>`;
}
function sectionHeading(title, action, label = 'Tümünü gör') {
  return `<div class="section-head"><h4>${esc(title)}</h4>${action ? `<button class="text-action" onclick="${action}">${label}</button>` : ''}</div>`;
}
// Only use images supplied by published content; never invent municipal photography.
function contentImage(url, title, className = '') {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    return `<figure class="content-image ${className}"><img src="${esc(parsed.href)}" alt="${esc(title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('figure').hidden=true"></figure>`;
  } catch { return ''; }
}
const detailBeforePremium = screenDetail;
screenDetail = function () {
  const header = `<div class="topbar"><button class="icon-btn" onclick="go('hizmetler')" aria-label="Hizmetlere dön">${I.back}</button><h3>${esc(detailInfo.t)}</h3></div>`;
  if (detailInfo.mode === 'list') {
    if (detailInfo.loading) return header + loadingState();
    if (detailInfo.error) return header + `<section class="empty-state error-state" role="alert">${I.megaphone}<h4>İçerikler yüklenemedi</h4><p>${esc(detailInfo.error)}</p><button class="text-action" onclick="retryContentList()">Tekrar dene</button></section>`;
    return header + (moduleItems.length ? `<div class="content-feed">${moduleItems.map(item=>`<button class="content-feed-card" onclick="openContent('${esc(item._id)}')">${contentImage(item.coverImageUrl,item.title)}<span class="content-feed-body"><span class="badge">${esc(contentTypeLabel(item.type))}</span><strong>${esc(item.title)}</strong><span>${esc(item.summary||'Ayrıntıları görüntüleyin.')}</span><small>${item.publishAt?esc(new Date(item.publishAt).toLocaleDateString('tr-TR')):'Belediye içeriği'}</small></span></button>`).join('')}</div>` : emptyState('Henüz yayınlanmış içerik bulunmuyor.','Yeni içerikler yayınlandığında burada görüntülenecek.',I.megaphone));
  }
  if (!detailInfo.id || detailInfo.mode === 'attachments') return detailBeforePremium();
  const gallery = Array.isArray(detailInfo.gallery) ? detailInfo.gallery : [];
  return `<div class="topbar"><button class="icon-btn" onclick="go('hizmetler')" aria-label="Hizmetlere dön">${I.back}</button><div style="display:flex;gap:8px"><button class="icon-btn" onclick="toggleFavorite()" aria-label="Favorilere ekle veya kaldır">${I.star}</button><button class="pill-btn outline" onclick="shareDetail()">Paylaş</button></div></div><article class="content-article">${contentImage(detailInfo.coverImageUrl,detailInfo.t)}<span class="badge">${esc(detailInfo.cat)}</span><h1>${esc(detailInfo.t)}</h1><p class="article-date">${detailInfo.date?esc(new Date(detailInfo.date).toLocaleDateString('tr-TR')):'Bayat Belediyesi'}</p><div class="article-body">${esc(detailInfo.body||'Bu içerik için ayrıntılı açıklama henüz yayınlanmadı.')}</div><div class="article-gallery">${gallery.map((url,index)=>contentImage(url,detailInfo.t+' — görsel '+(index+1))).join('')}</div>${typeof officialSourceLink==='function'?officialSourceLink(detailInfo.sourceUrl):''}<button class="pill-btn outline full" onclick="go('hizmetler')">Hizmetlere dön</button></article>`;
};
function retryContentList() {
  if (detailInfo.type) return openModuleContents(detailInfo.type, detailInfo.t);
  return openFavorites();
}
const loginBeforePremium = screenLogin;
screenLogin = function () {
  return loginBeforePremium() + '<div style="padding:0 24px 24px;text-align:center"><button class="text-action" onclick="go(\'home\')">Giriş yapmadan hizmetleri keşfet</button><p style="font-size:12px;color:var(--ink-2)">Başvuru oluşturmak ve kişisel bilgilerinizi görmek için giriş gerekir.</p></div>';
};
screenHome = function () {
  const unread = notifications.flatMap(group => group.items).filter(item => !item.isRead).length;
  const pending = myRequests.filter(item => !['completed','cancelled','rejected'].includes(item.rawStatus)).length;
  return `<div class="topbar"><div class="brand-lockup"><img src="icon-192.png" alt="Akıllı Bayat logosu"><div><strong>Akıllı Bayat</strong><small>ÇORUM · BAYAT BELEDİYESİ</small></div></div><div style="display:flex;gap:8px"><button class="icon-btn" onclick="toggleTheme()" aria-label="${state.theme==='light'?'Koyu':'Açık'} temaya geç">${state.theme==='light'?I.moon:I.sun}</button><button class="icon-btn" onclick="go('notifications')" aria-label="Bildirimler${unread?', '+unread+' okunmamış':''}">${I.bell}${unread?'<i class="notification-dot"></i>':''}</button></div></div>
    <section class="greet-card"><svg class="mountains" aria-hidden="true" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 50 L50 20 L100 45 L160 10 L220 42 L280 18 L340 46 L400 25 L400 60 L0 60Z" fill="#ffffff10"/></svg><div class="hero-content"><span class="eyebrow">BİRLİKTE DAHA GÜZEL BİR BAYAT</span><h2>Merhaba, ${esc(state.currentUser?.firstName||'Bayatlı')}.</h2><p>Belediyeniz bir dokunuş uzağınızda. İhtiyacınızı bildirin, sürecini birlikte takip edelim.</p><button class="pill-btn" onclick="startRequestFlow()">${I.plus} Yeni talep oluştur</button></div></section>
    <button class="home-track" onclick="go('tracking')">${I.search}<span><strong>Başvurularımı takip et</strong><small>${state.currentUser ? pending+' başvurunuzun süreci devam ediyor' : 'Takip numaranızla başvurunuzu sorgulayın'}</small></span>${I.chevr}</button>
    ${sectionHeading('Size nasıl yardımcı olabiliriz?')}<div class="qa-grid">${quickActions.map(item=>`<button class="qa-item" onclick="quickAction('${item.t}')"><div style="color:${item.color==='#c0392b'?'var(--danger)':item.color}">${item.icon}</div><span>${item.t}</span></button>`).join('')}</div>
    ${sectionHeading('Bayat’tan haberler',"openModuleContents('announcement','Duyurular')")}${state.publicLoadState==='error'?publicErrorState():state.remoteLoaded?(announcements.length?`<div class="hscroll">${announcements.slice(0,6).map(item=>`<button class="ann-card" onclick="openContent('${esc(item._id)}')"><span class="badge ${item.badge}">${item.cat}</span><h5>${item.t}</h5><p>${item.d}</p><small>İncele →</small></button>`).join('')}</div>`:emptyState('Henüz duyuru bulunmuyor','Yayınlanan belediye duyuruları burada görünecek.',I.megaphone)):loadingState()}
    ${sectionHeading('Yaklaşan etkinlikler',"openModuleContents('event','Etkinlikler')")}${state.publicLoadState==='error'?publicErrorState():events.length?`<div class="hscroll">${events.map(item=>`<button class="ann-card" onclick="openContent('${esc(item._id)}')"><span class="badge green">${item.date}</span><h5>${item.t}</h5><p>${item.loc}</p></button>`).join('')}</div>`:emptyState('Yeni etkinlikleri takip edin','Yayınlanan etkinliklerin tarih ve konumları burada yer alacak.',I.calendar)}
    ${sectionHeading('Son başvurularım',"go('tracking')")}${myRequests.length?myRequests.slice(0,2).map(trackCardHTML).join(''):emptyState('Her talep, daha iyi bir Bayat için','Başvurularınız ve güncel durumları bu alanda görünür.',I.road)}
    ${sectionHeading('Günlük hizmetler')}<button class="home-track" style="margin-top:0" onclick="openModuleContents('pharmacy','Nöbetçi Eczaneler')">${I.building}<span><strong>Nöbetçi eczaneler</strong><small>Yayınlanan güncel nöbet listesine ulaşın</small></span>${I.chevr}</button>
    <div class="alert-banner">${I.siren}<div><strong>Acil yardıma mı ihtiyacınız var?</strong><p style="margin:4px 0 0;font-size:12px;color:var(--ink-2)">Hayati tehlikede belediye başvurusunu beklemeyin. <a href="tel:112">112’yi arayın</a>.</p></div></div>`;
};

// Keep the official-source panel and all existing service destinations.
screenHizmetler = function () {
  return `<div class="topbar"><div><span class="eyebrow">BELEDİYENİZ YANINIZDA</span><h3>Hizmetler</h3></div></div><div class="search-sheet"><input id="service-query" type="search" aria-label="Hizmet ara" placeholder="Hangi hizmeti arıyorsunuz?" value="${esc(serviceQuery)}" oninput="filterPremiumServices(this.value)"></div><div class="svc-grid">${services.map(item=>`<div class="svc-card" onclick="${item.t==='Yapay Zekâ Asistanı'?"go('assistant')":`openDetail('${item.t}','Hizmet')`}"><div class="ic">${item.icon}</div><h5>${item.t}</h5><p>${item.d}</p></div>`).join('')}</div><div id="service-empty" hidden>${emptyState('Eşleşen hizmet bulunamadı','Farklı bir kelimeyle yeniden arayın.',I.search)}</div><div class="alert-banner"><div><strong>Resmî hizmet bağlantıları</strong><p style="font-size:12px;color:var(--ink-2)">Ödeme ve tahsilat işlemleri uygulama içinde yapılmaz; ilgili resmî hizmete yönlendirilirsiniz.</p></div></div>${municipalInformationSection()}`;
};
function filterPremiumServices(query) {
  serviceQuery=query;
  let count=0;
  document.querySelectorAll('.svc-card').forEach(card=>{ const match=card.textContent.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')); card.hidden=!match; if(match)count++; });
  const empty=document.getElementById('service-empty'); if(empty)empty.hidden=count>0;
}

const premiumTrackingDetail = screenTrackingDetail;
screenTrackingDetail = function () {
  const html=premiumTrackingDetail();
  // Transform only presentation: history remains the exact server-provided sequence.
  const template=document.createElement('template');template.innerHTML=html;
  const rows=[...template.content.querySelectorAll('.list-row')];
  if(rows.length){const timeline=document.createElement('div');timeline.className='premium-timeline';timeline.setAttribute('aria-label','Başvuru işlem geçmişi');rows[0].before(timeline);rows.forEach(row=>timeline.append(row));}
  return template.innerHTML;
};
const premiumNotifications = screenNotifications;
screenNotifications = function () {
  if(!notifications.flatMap(group=>group.items).length)return `<div class="topbar"><div><span class="eyebrow">GÜNCEL KALIN</span><h3>Bildirimler</h3></div></div>${emptyState('Henüz bildiriminiz bulunmuyor.','Başvurularınızdaki gelişmeler ve belediye bildirimleri burada yer alacak.',I.bell)}`;
  return premiumNotifications();
};
const nextStepBeforePremium = nextRequestStep;
nextRequestStep = async function () {
  const step=state.requestFlow.step;
  if(step===1){
    [['request-neighborhood',1,'Mahalle seçin.'],['request-neighborhood-manual',2,'Mahalle adını girin.'],['request-street',1,'Sokak seçin.'],['request-street-manual',1,'Sokak adını girin.'],['request-title',5,'Başlık en az 5 karakter olmalı.'],['request-description',10,'Açıklama en az 10 karakter olmalı.'],['request-address-detail',1,'Adres tarifi girin.']].forEach(([index,min,message])=>{
      const input=document.getElementById(index);if(!input)return;
      const field=input.closest('.field'),errorId='request-error-'+index;
      const validate=()=>{
        const invalid=input.value.trim().length<min;
        input.setAttribute('aria-invalid',String(invalid));input.setAttribute('aria-required','true');
        document.getElementById(errorId)?.remove();
        if(invalid&&field){const error=document.createElement('small');error.className='field-error';error.id=errorId;error.textContent=message;field.append(error);input.setAttribute('aria-describedby',errorId);}
        else input.removeAttribute('aria-describedby');
      };
      validate();input.addEventListener('input',validate,{once:true});
    });
  }
  await nextStepBeforePremium();
  if(state.requestFlow.step===step)contentEl.querySelector('[aria-invalid="true"]')?.focus();
};

// Non-native clickable cards now have keyboard semantics without replacing handlers.
function enhancePresentation() {
  document.getElementById('screenWrap').dataset.screen=state.screen;
  contentEl.setAttribute('role','main');
  navHolder.setAttribute('role','navigation');navHolder.setAttribute('aria-label','Ana gezinme');
  document.querySelectorAll('.navitem').forEach(button=>button.setAttribute('aria-current',button.classList.contains('active')?'page':'false'));
  contentEl.querySelectorAll('[onclick],.upload-box').forEach(element=>{
    if(element.matches('button,a,input,select,textarea'))return;
    if(element.querySelector('button,a,input,select,textarea,[onclick]'))return;
    element.tabIndex=0; element.setAttribute('role',element.classList.contains('toggle')?'switch':'button');
    if(element.classList.contains('toggle')){
      element.setAttribute('aria-checked',String(element.classList.contains('on')));
      element.setAttribute('aria-label',element.closest('.menu-row')?.querySelector('span')?.textContent || 'Bildirim tercihi');
    }
    element.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();element.click();}};
  });
  const forgot=[...contentEl.querySelectorAll('span')].find(element=>element.textContent==='Şifremi unuttum');
  if(forgot){forgot.tabIndex=0;forgot.setAttribute('role','button');forgot.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();forgot.click();}};}
  contentEl.querySelectorAll('.field').forEach((field,index)=>{
    const input=field.querySelector('input,textarea,select'),label=field.querySelector('label');
    if(input&&label){ input.id ||= 'field-'+index;label.htmlFor=input.id; }
  });
  contentEl.querySelectorAll('.module-filters button[aria-selected]:not([role="tab"])').forEach(button=>{
    button.setAttribute('aria-pressed',button.getAttribute('aria-selected'));button.removeAttribute('aria-selected');
  });
  contentEl.querySelectorAll('svg').forEach(svg=>{svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');});
  contentEl.querySelectorAll('.icon-btn').forEach(button=>{
    const action=button.getAttribute('onclick')||'';
    if(action.includes('toggleTheme'))button.id ||= 'theme-toggle';
    if(button.hasAttribute('aria-label'))return;
    button.setAttribute('aria-label',action.includes('Theme')?'Temayı değiştir':action.includes('back')||action.includes('home')?'Geri dön':action.includes('notifications')?'Bildirimler':'İşlemi aç');
  });
  contentEl.querySelectorAll('.track-card .badge').forEach(badge=>{badge.dataset.complete=String(badge.textContent==='Tamamlandı');});
  if(state.screen==='hizmetler')filterPremiumServices(serviceQuery);
  if(state.screen==='request'&&state.requestFlow.step<4){
    const stepper=contentEl.querySelector('.stepper');
    if(stepper&&!contentEl.querySelector('.step-context')){const label=document.createElement('p');label.className='step-context';label.textContent=`Adım ${state.requestFlow.step+1} / 4 · ${['Kategori seçimi','Başvuru bilgileri','Konum ve dosyalar','Kontrol ve onay'][state.requestFlow.step]}`;stepper.after(label);stepper.setAttribute('aria-label',label.textContent);}
  }
}
const controlsBeforePremium=attachWorkingControls;
attachWorkingControls=function(){controlsBeforePremium();enhancePresentation();};
const renderBeforePremium=render;
let lastPremiumScreen='';
render=function(){
  const changed=lastPremiumScreen!==state.screen;
  const previousFocus=document.activeElement;
  const focusId=previousFocus?.id;
  const wasHeading=previousFocus?.matches('h1,h2,h3');
  renderBeforePremium();enhancePresentation();
  if(changed&&lastPremiumScreen){const heading=contentEl.querySelector('h2,h3,h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
  else if(!changed){const target=focusId?document.getElementById(focusId):wasHeading?contentEl.querySelector('h2,h3,h1'):null;if(target){if(target.matches('h1,h2,h3'))target.tabIndex=-1;target.focus({preventScroll:true});}}
  lastPremiumScreen=state.screen;
};
const toastBeforePremium=showToast;
showToast=function(message){toastBeforePremium(message);const toast=document.querySelector('.app-toast');if(toast){toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.getElementById('screenWrap').append(toast);}};
render();
