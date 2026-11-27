// Shared citizen experience. Simulation controls exist only in the explicit demo build.
const citizenModules = {
  animals:{title:'Sokak Hayvanları',icon:'paw',intro:'Bir cana yardım edin. Bildirimleri, sahiplendirme ilanlarını ve mama noktalarını keşfedin.',tabs:[['streetAnimal','Bildirimler'],['adoption','Sahiplendirme'],['feedingPoint','Mama noktaları']]},
  agriculture:{title:'Tarım ve Çiftçi',icon:'wheat',intro:'Üreticinin yanında: destekler, duyurular ve mevsimsel bilgilendirmeler.',tabs:[['agriculture','Tüm içerikler']]},
  tourism:{title:'Bayat’ı Keşfet',icon:'compass',intro:'Doğa, kültür ve yerel yaşam. Kaydettiğiniz yerlerden kendi gezi listenizi oluşturun.',tabs:[['tourism','Gezi rehberi']]},
  emergency:{title:'Afet ve Acil Durum',icon:'siren',intro:'Hazırlıklı olun. Yayınlanan uyarıları ve toplanma alanı bilgilerini inceleyin.',tabs:[['emergency','Duyurular'],['assemblyArea','Toplanma alanları']]},
  pharmacy:{title:'Nöbetçi Eczaneler',icon:'building',intro:'Yayınlanan eczane bilgilerini ve konumlarını inceleyin. Gitmeden önce nöbet bilgisini doğrulayın.',tabs:[['pharmacy','Nöbet listesi']]},
  surveys:{title:'Söz Sizin',icon:'megaphone',intro:'Bayat’ın geleceğini birlikte şekillendirelim. Görüşünüzü anketlerle paylaşın.',tabs:[['survey','Anketler']]},
  events:{title:'Etkinlik Takvimi',icon:'calendar',intro:'Kültürden doğaya, Bayat’ta birlikte yapacak çok şey var.',tabs:[['event','Yaklaşan etkinlikler']]},
};
const uiDate=value=>value?new Date(value).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'}):'Tarih belirtilmedi';
const uiTime=value=>value?new Date(value).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}):'';
function moduleHeader(title,back="go('hizmetler')") { return `<div class="topbar"><button class="icon-btn" onclick="${back}" aria-label="Geri dön">${I.back}</button><h3>${esc(title)}</h3><button class="icon-btn" onclick="toggleTheme()" aria-label="Temayı değiştir">${state.theme==='light'?I.moon:I.sun}</button></div>`; }
function demoNotice(text='Sunum ortamı: bilgiler kurgusaldır. İşlemler yalnızca bu cihaza kaydedilir.') { return api.isPrototype?`<div class="notice-box warning">${esc(text)}</div>`:''; }
function schematicMap(item,selectable=false) {
  return `<div class="map-schematic" ${selectable?'role="button" tabindex="0" aria-label="Örnek Bayat konumunu seç" onclick="selectDemoLocation()"':''}>
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="240" fill="var(--turq-dim)"/><path d="M0 0H100L140 80L65 130H0ZM400 140L315 160L280 240H400" fill="var(--green-dim)"/><g fill="var(--card)" stroke="var(--line)" stroke-width="1"><rect x="140" y="15" width="70" height="40" rx="6"/><rect x="235" y="20" width="60" height="50" rx="6"/><rect x="160" y="100" width="50" height="35" rx="6"/><rect x="260" y="105" width="75" height="40" rx="6"/><rect x="80" y="170" width="70" height="45" rx="6"/><rect x="185" y="170" width="60" height="45" rx="6"/></g><g fill="none" stroke="var(--card)" stroke-width="14"><path d="M0 90L400 83M120 0L175 240M230 0L238 145L310 240M0 158H400"/></g><path d="M20 0Q60 80 40 160T70 240" stroke="var(--blue)" opacity=".3" stroke-width="14" fill="none"/></svg>
    <span class="map-pin" style="left:52%;top:48%">${I.pin}</span><span class="map-label">Bayat · şematik gösterim, gerçek harita değildir</span></div>`;
}
async function openCitizenModule(key,type) {
  const module=citizenModules[key];if(!module)return;
  const view={t:module.title,mode:'citizen-module',moduleKey:key,type:type||module.tabs[0][0],loading:true,items:[]};
  detailInfo=view;go('detail');
  try { view.items=await api.publicContent({type:view.type,limit:50}); } catch(error) { view.error=error.message; }
  view.loading=false;if(detailInfo===view&&state.screen==='detail')render();
}
const originalModuleContents=openModuleContents;
openModuleContents=async function(type,title) {
  const key=Object.keys(citizenModules).find(k=>citizenModules[k].tabs.some(t=>t[0]===type));
  if(key)return openCitizenModule(key,type);
  const view={t:title,cat:'İçerikler',type,mode:'list',loading:true};detailInfo=view;go('detail');
  try { const items=await api.publicContent({type,limit:50});if(detailInfo!==view)return;moduleItems=items; }
  catch(error){view.error=error.message;}view.loading=false;if(detailInfo===view&&state.screen==='detail')render();
};
function moduleList(view) {
  const mod=citizenModules[view.moduleKey];
  return moduleHeader(mod.title)+`<section class="module-hero">${I[mod.icon]}<h2>${esc(mod.title)}</h2><p>${esc(mod.intro)}</p></section>`+
    `<div class="module-filters" role="group" aria-label="${esc(mod.title)}">${mod.tabs.map(([type,title])=>`<button aria-pressed="${view.type===type}" data-type="${type}" onclick="openCitizenModule('${view.moduleKey}',this.dataset.type)">${title}</button>`).join('')}</div>`+
    (view.loading?loadingState():view.error?`<div class="module-body"><div class="notice-box danger" role="alert">${esc(view.error)}</div><button class="pill-btn" onclick="openCitizenModule('${view.moduleKey}','${view.type}')">Tekrar dene</button></div>`:
    `<div class="module-body">${demoNotice()}${view.moduleKey==='emergency'?'<div class="notice-box danger">Hayati tehlikede 112’yi arayın. Bu uygulama bir acil yardım çağrı kanalı değildir.</div>':''}
    ${view.moduleKey==='animals'?`<button class="pill-btn full" onclick="animalRequest()">${I.plus} Hayvan bildirimi oluştur</button>`:''}
    ${view.items.length?view.items.map(item=>`<button class="module-card" data-id="${esc(item._id)}" onclick="openContent(this.dataset.id)"><span class="module-icon">${I[mod.icon]}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary||'Ayrıntıları görüntüleyin.')}</p><div class="card-footer"><span>${esc(item.startAt?uiDate(item.startAt)+' · '+uiTime(item.startAt):item.details?.section||contentTypeLabel(item.type))}</span>${I.chevr}</div></button>`).join(''):emptyState('Henüz içerik bulunmuyor','Yayınlanan bilgiler burada görünecek.',I[mod.icon])}</div>`);
}
function animalRequest(){startRequestFlow();if(state.screen==='request'){state.requestFlow.category='Sahipsiz veya yaralı hayvan';render();}}
quickAction=function(name){if(name==='Acil Durum')return openCitizenModule('emergency');if(name==='E-Belediye')return openDetail('E-Belediye','Hizmet');startRequestFlow();if(state.screen==='request'&&catMap[name]){state.requestFlow.category=catMap[name];render();}};
let contentRequestSequence=0;
openContent=async function(id){
  const seq=++contentRequestSequence,view={t:'İçerik',mode:'citizen-loading'};detailInfo=view;go('detail');
  try{const item=await api.contentDetail(id);if(seq!==contentRequestSequence||detailInfo!==view)return;
    detailInfo={id:item._id,t:item.title,cat:contentTypeLabel(item.type),body:item.body||item.summary,date:item.publishAt,sourceUrl:item.sourceUrl,coverImageUrl:item.coverImageUrl,gallery:item.gallery,item};render();
  }catch(error){if(detailInfo===view){view.error=error.message;view.retryId=id;render();}}
};
function contentActions(item){
  const coord=item.location?.coordinates,valid=Array.isArray(coord)&&Number.isFinite(coord[0])&&Number.isFinite(coord[1]);
  let html='';
  if(item.type==='event')html+=`<div class="module-card"><span class="badge">${esc(uiDate(item.startAt))}</span><h3>${esc(uiTime(item.startAt))}${item.endAt?' – '+esc(uiTime(item.endAt)):''}</h3><p>${esc(item.address||'Konum belirtilmedi')}</p><button class="pill-btn full" onclick="planEvent()">${I.calendar} ${api.isPrototype&&api.data.eventPlans.includes(item._id)?'Planımdan çıkar':'Planıma ekle'}</button><p>Bu işlem kontenjan ayırmaz veya katılım kaydı oluşturmaz.</p></div>`;
  if(item.type==='survey')html+=surveyPanel(item);
  if(item.type==='adoption')html+=`<button class="pill-btn full" onclick="adoptionInquiry()">${I.paw} Sahiplendirme hakkında bilgi iste</button>`;
  if(valid&&['tourism','event','pharmacy','feedingPoint','assemblyArea','adoption'].includes(item.type))html+=`<div class="module-card"><h3>Konum</h3>${schematicMap(item)}<p>${esc(item.address||item.neighborhood||'Bayat')}</p>${api.isPrototype&&['pharmacy','assemblyArea'].includes(item.type)?'<p>Sunum kaydı olduğu için gerçek yönlendirme kapalıdır.</p>':`<a class="pill-btn outline full" rel="noopener noreferrer" target="_blank" href="https://www.google.com/maps/search/?api=1&amp;query=${coord[1]},${coord[0]}">Haritada aç ${I.map}</a>`}</div>`;
  return html?`<div class="module-body">${html}</div>`:'';
}
function surveyPanel(item){
  const answered=api.isPrototype?api.data.surveyAnswers[item._id]:state.surveyAnswers?.[item._id];
  const questions=citizenSurveyQuestions(item);
  if(!Array.isArray(questions)||!questions.length)return '<div class="notice-box">Anket soruları henüz yayınlanmadı.</div>';
  if(answered)return `<div class="demo-result">${I.check}<h3>Görüşünüz kaydedildi</h3><p>Katılımınız için teşekkür ederiz.</p>${questions.map(q=>`<p><strong>${esc(q.title)}</strong><br>${esc(answered.find(a=>a.questionId===q.id)?.value||'')}</p>`).join('')}</div>`;
  return `<form class="module-card" id="citizen-survey" onsubmit="submitCitizenSurvey(event)">${questions.map((q,index)=>`<fieldset style="border:0"><legend>${esc(q.title)}</legend>${(q.options||[]).map(option=>`<label class="choice"><input type="radio" name="question-${index}" value="${esc(option)}" required>${esc(option)}</label>`).join('')}</fieldset>`).join('')}<button class="pill-btn full" type="submit">Yanıtımı gönder</button></form>`;
}
function citizenSurveyQuestions(item){return Array.isArray(item.details?.questions)?item.details.questions:item.details?.question&&Array.isArray(item.details?.options)?[{id:'question',title:item.details.question,options:item.details.options}]:[];}
async function submitCitizenSurvey(event){event.preventDefault();if(!api.hasSession()){go('login');return;}
  const form=event.target,button=form.querySelector('button'),item=detailInfo.item;button.disabled=true;
  try{const data=new FormData(form),answers=citizenSurveyQuestions(item).map((q,i)=>({questionId:q.id,value:data.get('question-'+i)}));await api.answerSurvey(item._id,answers);state.surveyAnswers||={};state.surveyAnswers[item._id]=answers;render();showToast('Yanıtınız kaydedildi.');}catch(error){showToast(error.message);}finally{button.disabled=false;}
}
async function planEvent(){const item=detailInfo.item;if(!item)return;if(api.isPrototype){const list=api.data.eventPlans;const index=list.indexOf(item._id);if(index<0)list.push(item._id);else list.splice(index,1);api.save();render();showToast(index<0?'Sunum planınıza eklendi.':'Planınızdan çıkarıldı.');return;}
  // Calendar file is a local reminder, never a booking.
  if(!item.startAt)return showToast('Etkinlik tarihi henüz yayınlanmadı.');
  const clean=s=>String(s||'').replace(/[\r\n]/g,' ').replace(/[;,\\]/g,c=>'\\'+c);
  const stamp=s=>new Date(s).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  downloadLocal(new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Akilli Bayat//TR\r\nBEGIN:VEVENT\r\nUID:${clean(item._id)}@bayat\r\nDTSTAMP:${stamp(new Date())}\r\nDTSTART:${stamp(item.startAt)}\r\nSUMMARY:${clean(item.title)}\r\nLOCATION:${clean(item.address)}\r\nEND:VEVENT\r\nEND:VCALENDAR`],{type:'text/calendar'}),'bayat-etkinlik.ics');showToast('Takvim dosyası hazır. Katılım rezervasyonu değildir.');
}
function downloadLocal(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function adoptionInquiry(){const title=detailInfo.t;startRequestFlow();if(state.screen!=='request')return;Object.assign(state.requestFlow,{category:'Sahipsiz veya yaralı hayvan',title:'Sahiplendirme hakkında bilgi talebi',description:title+' ilanı hakkında bilgi almak istiyorum.',step:1});render();}

// Service destinations share layouts but maintain an explicit live/demo boundary.
const citizenOpenDetail=openDetail;
openDetail=function(title,category){
  const map={'Sokak Hayvanları':'animals','Tarım ve Çiftçi':'agriculture','Turizm Rehberi':'tourism','Nöbetçi Eczaneler':'pharmacy','Afet ve Acil Durum':'emergency','Anketler':'surveys','Etkinlikler':'events'};
  if(map[title])return openCitizenModule(map[title]);
  if(['Borç Sorgulama','Su Faturası','İmar Durumu','Ruhsat Başvurusu','Nikâh İşlemleri','E-Belediye'].includes(title)){detailInfo={t:title,mode:'service-form'};go('detail');return;}
  if(['KVKK İzinleri','Dil: Türkçe','Biyometrik Giriş','İletişim ve Destek'].includes(title)){detailInfo={t:title,mode:'information'};go('detail');return;}
  return citizenOpenDetail(title,category);
};
function servicePage(){
  const title=detailInfo.t,finance=['Borç Sorgulama','Su Faturası','E-Belediye'].includes(title);
  const header=moduleHeader(title)+`<section class="module-hero">${finance?I.building:I.calendar}<h2>${esc(title)}</h2><p>${finance?'Belediye borç ve tahsilat işlemleriniz.':'İşleminiz için bilgilerinizi hazırlayın.'}</p></section>`;
  if(!api.isPrototype)return header+`<div class="module-body"><div class="notice-box">Bu hizmetin kurumsal işlem bağlantısı henüz uygulamaya tanımlanmadı. Buradan ödeme alınmaz veya resmî randevu oluşturulmaz.</div><a class="pill-btn full" href="https://www.corumbayat.bel.tr/" target="_blank" rel="noopener noreferrer">Belediyenin resmî sitesini aç</a></div>`;
  const records=api.data.serviceDrafts.filter(r=>r.service===title);
  return header+`<div class="module-body">${demoNotice(finance?'Ödeme simülasyonu. Gerçek borç sorgulanmaz, para çekilmez. Kart bilgisi girmeyin.':'Başvuru hazırlık simülasyonu. Resmî evrak veya randevu değildir.')}
  ${finance?`<div class="module-card"><span class="badge">ÖRNEK TAHAKKUK</span><h3>${title==='Su Faturası'?'Su kullanım bedeli':'Belediye hizmet bedeli'}</h3><p>Demo abone: 000001 · ${uiDate(new Date())}</p><h2>${new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(245.5)}</h2><button class="pill-btn full" onclick="simulateServicePayment()" ${records.length?'disabled':''}>${records.length?'Demo ödeme tamamlandı':'Ödeme akışını dene'}</button></div>`:
  `<form class="module-card" onsubmit="saveServiceDraft(event)"><label for="service-subject">${title==='İmar Durumu'?'Ada / parsel bilgisi':'İşlem konusu'}</label><input id="service-subject" name="subject" required minlength="3" maxlength="150" placeholder="Örnek işlem bilgisi"><label for="service-date">Tercih edilen tarih</label><input id="service-date" name="date" type="date" required min="${new Date().toISOString().slice(0,10)}"><label for="service-description">Açıklama</label><textarea id="service-description" name="description" required minlength="10" maxlength="1000" placeholder="İşleminizi kısaca açıklayın"></textarea><button class="pill-btn full" type="submit">Örnek taslağı kaydet</button></form>`}
  ${records.map(r=>`<div class="demo-result"><strong>${esc(r.code)}</strong><p>${esc(r.subject)}</p><small>${esc(uiDate(r.createdAt))} · Yalnızca sunum kaydı</small></div>`).join('')}</div>`;
}
async function simulateServicePayment(){if(!api.isPrototype)return;if(!api.hasSession()){go('login');return;}if(!await citizenConfirm('Ödeme simülasyonu','245,50 TL tutarındaki örnek kaydı ödenmiş olarak göstermek istiyor musunuz? Gerçek para hareketi olmayacak.','Simülasyonu tamamla'))return;
  if(api.data.serviceDrafts.some(r=>r.service===detailInfo.t))return;
  api.data.serviceDrafts.push({service:detailInfo.t,subject:'Örnek ödeme tamamlandı — para çekilmedi',code:'DEMO-ODEME-'+String(api.data.serviceDrafts.length+1).padStart(3,'0'),createdAt:new Date().toISOString()});api.save();render();showToast('Ödeme simülasyonu tamamlandı.');
}
async function saveServiceDraft(event){event.preventDefault();if(!api.isPrototype)return;if(!api.hasSession()){go('login');return;}const data=Object.fromEntries(new FormData(event.target));api.data.serviceDrafts.unshift({...data,service:detailInfo.t,code:'DEMO-ISLEM-'+String(api.data.serviceDrafts.length+1).padStart(3,'0'),createdAt:new Date().toISOString()});api.save();render();showToast('Örnek taslak bu cihaza kaydedildi.');}
function informationPage(){let body='';switch(detailInfo.t){
  case 'KVKK İzinleri':body='<h3>Gizlilik ve veri kullanımı</h3><p>Başvuru için kimlik, iletişim, adres ve seçtiğiniz ekler kullanılır. Bildirim tercihlerinizi Profil ekranından değiştirebilirsiniz.</p><p>Canlı kullanım öncesinde belediyenin onaylı aydınlatma metni, saklama süreleri ve veri sorumlusu iletişim bilgileri yayınlanmalıdır. Bu açıklama onaylı bir hukuk metni değildir.</p>';break;
  case 'Biyometrik Giriş':body='<h3>Güvenli oturum</h3><p>Bu sürümde parmak izi / yüz tanıma doğrulaması bulunmuyor. Biyometrik ekranı gerçek doğrulama gibi gösterilmez.</p><p>Android demo oturumu bu cihazda korunur. Gerçek sürüm için güvenli cihaz anahtar deposu ve oturum politikası ayrıca doğrulanmalıdır.</p>';break;
  case 'Dil: Türkçe':body='<h3>Uygulama dili</h3><p>Tüm ekranlar, tarihler ve işlem açıklamaları Türkçedir. Başka bir dil bu sürümde sunulmuyor.</p>';break;
  default:body='<h3>Yanınızdayız</h3><p>Başvurunuzu alt menüdeki + düğmesiyle oluşturabilir, Başvurularım ekranından takip edebilirsiniz.</p><p>Güncel iletişim bilgileri için belediyenin resmî web sitesini kullanın.</p><a class="pill-btn full" href="https://www.corumbayat.bel.tr/" target="_blank" rel="noopener noreferrer">Resmî siteyi aç</a><p>Acil yardım için 112. Uygulama üzerinden acil yardım çağrısı alınmaz.</p>';}
  return moduleHeader(detailInfo.t,"go('profile')")+`<div class="module-body">${demoNotice()}<article class="module-card">${body}</article></div>`;
}
const experienceDetail=screenDetail;
screenDetail=function(){
  if(detailInfo.mode==='citizen-module')return moduleList(detailInfo);
  if(detailInfo.mode==='service-form')return servicePage();
  if(detailInfo.mode==='information')return informationPage();
  if(detailInfo.mode==='citizen-loading')return moduleHeader('İçerik')+(detailInfo.error?`<div class="module-body"><div class="notice-box danger">${esc(detailInfo.error)}</div><button class="pill-btn" data-id="${esc(detailInfo.retryId)}" onclick="openContent(this.dataset.id)">Tekrar dene</button></div>`:loadingState());
  if(detailInfo.mode==='attachments'&&api.isPrototype)return moduleHeader('Başvuru Ekleri',"go('tracking')")+`<div class="module-body">${demoNotice('Ekler yalnızca bu cihazda saklanır. Demo ortamında güvenlik taraması yapılmaz.')} ${(detailInfo.files||[]).map(f=>`<div class="module-card"><h3>${esc(f.originalName)}</h3><p>${Math.ceil(f.size/1024)} KB · Demo eki</p><div class="module-actions"><button class="pill-btn outline" data-id="${esc(f._id)}" onclick="previewDemoAttachment(this.dataset.id)">Görüntüle</button><button class="pill-btn outline" data-delete-file="${esc(f._id)}">Kaldır</button></div></div>`).join('')||emptyState('Henüz dosya eklenmemiş','Başvuru oluştururken fotoğraf veya belge ekleyebilirsiniz.',I.image)}</div>`;
  return experienceDetail()+(detailInfo.item?contentActions(detailInfo.item):'');
};
async function previewDemoAttachment(id){if(!api.isPrototype)return;try{const blob=await api.downloadAttachment(id);if(blob.type==='application/pdf'){downloadLocal(blob,'basvuru-eki.pdf');showToast('PDF eki indiriliyor. Android’de dosya indirme desteği cihaza bağlıdır.');return;}const url=URL.createObjectURL(blob),dialog=document.createElement('dialog');dialog.className='attachment-dialog';dialog.innerHTML='<button class="pill-btn outline">Kapat</button><img alt="Seçtiğiniz başvuru eki">';dialog.querySelector('img').src=url;dialog.querySelector('button').onclick=()=>dialog.close();dialog.onclose=()=>{URL.revokeObjectURL(url);dialog.remove();};screenWrap.append(dialog);dialog.showModal();}catch(error){showToast(error.message);}}

// Tracking search and filters work together without discarding focus or query text.
let citizenTrackQuery='',citizenTrackFilter='all';
screenTracking=function(){return moduleHeader('Başvurularım',"go('home')")+`<div class="stats-mini"><div><strong>${myRequests.length}</strong><small>Toplam</small></div><div><strong>${myRequests.filter(r=>!['completed','cancelled','rejected'].includes(r.rawStatus)).length}</strong><small>Devam eden</small></div><div><strong>${myRequests.filter(r=>r.rawStatus==='completed').length}</strong><small>Tamamlanan</small></div></div><input class="module-search" id="track-search" type="search" value="${esc(citizenTrackQuery)}" placeholder="Başlık, adres veya takip no ara" aria-label="Başvuru ara" oninput="filterCitizenRequests(this.value)"><div class="module-filters">${[['all','Tümü'],['open','Devam eden'],['completed','Tamamlanan'],['closed','Kapanan']].map(([key,label])=>`<button aria-selected="${citizenTrackFilter===key}" onclick="setCitizenTrackFilter('${key}')">${label}</button>`).join('')}</div><div id="track-results">${citizenRequestResults()}</div><div class="module-body"><button class="pill-btn outline full" onclick="findTrackingNumber()">${I.search} Takip numarasıyla sorgula</button></div>`;};
function citizenRequestResults(){const query=citizenTrackQuery.toLocaleLowerCase('tr');const rows=myRequests.filter(r=>(r.title+' '+r.addr+' '+r.id).toLocaleLowerCase('tr').includes(query)).filter(r=>citizenTrackFilter==='all'||(citizenTrackFilter==='completed'?r.rawStatus==='completed':citizenTrackFilter==='closed'?['cancelled','rejected'].includes(r.rawStatus):!['completed','cancelled','rejected'].includes(r.rawStatus)));return rows.length?rows.map(trackCardHTML).join(''):emptyState('Bu filtrelere uygun başvuru yok','Aramayı değiştirin veya yeni başvuru oluşturun.',I.search);}
function filterCitizenRequests(value){citizenTrackQuery=value;document.getElementById('track-results').innerHTML=citizenRequestResults();enhancePresentation();}
function setCitizenTrackFilter(value){citizenTrackFilter=value;render();}
async function findTrackingNumber(){const v=await formDialog('Başvuru Sorgula',[{key:'number',label:'Takip numarası',value:citizenTrackQuery}],'Sorgula');if(!v)return;try{const row=await api.track(v.number);window._trackData=mapRequest(row);window._trackId=row.trackingNumber;go('tracking-detail');}catch(error){showToast(error.message);}}
const experienceTrackDetail=screenTrackingDetail;
trackCardHTML=function(r){return `<button class="track-card citizen-track-card" data-id="${esc(r.id)}" onclick="openTrackingDetail(this.dataset.id)"><div class="track-top"><div><strong>${r.title}</strong><small>${esc(r.id)}</small></div><span class="badge ${r.rawStatus==='completed'?'green':''}">${esc(r.status)}</span></div><p>${r.addr}</p><div class="request-progress"><span style="width:${Number(r.pct)||0}%"></span></div></button>`;};
screenTrackingDetail=function(){const html=experienceTrackDetail(),row=window._trackData?.id===window._trackId?window._trackData:myRequests.find(r=>r.id===window._trackId);return html+(api.isPrototype&&row&&!['completed','rejected','cancelled'].includes(row.rawStatus)?`<div class="module-body">${demoNotice('Sunum kontrolü: belediye personelinin işlemini örneklemek için süreci bir adım ilerletebilirsiniz.')}<button class="pill-btn outline" data-id="${esc(row.dbId)}" onclick="advanceDemoRequest(this.dataset.id)">Örnek süreci ilerlet</button></div>`:'');};
openTrackingDetail=async function(id,code){const tracking=id||code,row=myRequests.find(r=>r.id===tracking||r.dbId===tracking);if(!row)return showToast('Başvuru bulunamadı. Listeyi yenileyin.');window._trackId=row.id;window._trackData=row;go('tracking-detail');try{const fresh=await api.requestDetail(row.dbId);if(state.screen==='tracking-detail'&&window._trackId===row.id){window._trackData=mapRequest(fresh);render();}}catch(error){showToast(error.message);}};
async function advanceDemoRequest(id){if(!api.isPrototype)return;try{const row=await api.advanceRequest(id);await loadCitizenData();window._trackData=mapRequest(row);window._trackId=row.trackingNumber;render();showToast('Örnek süreç güncellendi.');}catch(error){showToast(error.message);}}

// Accessible profile editor; no prompt() fields and no password persistence.
editProfile=async function(){const user=state.currentUser||{},fields=[['firstName','Ad'],['lastName','Soyad'],['phone','Telefon'],['neighborhood','Mahalle'],['address','Adres']].map(([key,label])=>({key,label,value:user[key]||'',required:!['phone','address'].includes(key),maxLength:key==='address'?400:100}));const values=await formDialog('Kişisel Bilgiler',fields);if(!values)return;try{state.currentUser=await api.updateProfile(values);render();showToast('Bilgileriniz kaydedildi.');}catch(error){showToast(error.message);}};
const experienceCitizenLoad=loadCitizenData;
loadCitizenData=async function(){await experienceCitizenLoad();if(!api.hasSession())return;const inbox=await api.notifications();state.citizenInbox=inbox;};
const experienceNotifications=screenNotifications;
screenNotifications=function(){if(!state.citizenInbox?.length)return experienceNotifications();return moduleHeader('Bildirimler',"go('home')")+`<div class="module-body"><button class="pill-btn outline" onclick="markAllRead()">Tümünü okundu işaretle</button>${state.citizenInbox.map(n=>`<button class="module-card" data-id="${esc(n._id)}" onclick="openCitizenNotification(this.dataset.id)"><span class="badge">${n.isRead?'Okundu':'Yeni bildirim'}</span><h3>${esc(n.title)}</h3><p>${esc(n.message)}</p><div class="card-footer"><span>${esc(uiDate(n.createdAt))}</span>${I.chevr}</div></button>`).join('')}</div>`;};
async function openCitizenNotification(id){const n=state.citizenInbox?.find(x=>x._id===id);if(!n)return;try{await api.markRead(id);await loadCitizenData();const target=String(n.linkedPage||'').split('/').filter(Boolean);if(target[0]==='requests'){const row=myRequests.find(r=>r.dbId===target[1]);if(row)return openTrackingDetail(row.id);}if(target[0]==='content'&&target[1])return openContent(target[1]);render();showToast('Bildirim okundu.');}catch(error){showToast(error.message);}}
const experienceClearCitizen=clearCitizenView;
clearCitizenView=function(){experienceClearCitizen();state.citizenInbox=[];state.surveyAnswers={};citizenTrackQuery='';citizenTrackFilter='all';};

function citizenConfirm(title,message,label='Onayla'){return new Promise(resolve=>{const previous=document.activeElement,d=document.createElement('dialog');d.className='citizen-confirm';d.setAttribute('aria-label',title);d.innerHTML=`<h3>${esc(title)}</h3><p>${esc(message)}</p><div class="module-actions"><button class="pill-btn outline" data-result="no">Vazgeç</button><button class="pill-btn" data-result="yes">${esc(label)}</button></div>`;screenWrap.append(d);const finish=result=>{d.close();d.remove();previous?.isConnected&&previous.focus();resolve(result);};d.querySelectorAll('button').forEach(b=>b.onclick=()=>finish(b.dataset.result==='yes'));d.oncancel=e=>{e.preventDefault();finish(false);};d.showModal();});}
async function demoLogin(){if(!api.isPrototype)return;try{await api.login('sunum@bayat.demo','BayatDemo2026!');await loadCitizenData();go('home');showToast('Demo hesabı açıldı.');}catch(error){showToast(error.message);}}
async function resetPresentation(){if(!api.isPrototype||!await citizenConfirm('Sunum verisini sıfırla','Bu cihazda oluşturduğunuz demo başvuruları, ekler ve tercihler kaldırılacak. Gerçek uygulama verileri etkilenmez.','Örnek verileri yenile'))return;await api.resetDemo();clearCitizenView();await loadPublicData();go('login');showToast('Başlangıçtaki örnek veriler yüklendi.');}
function selectDemoLocation(){if(!api.isPrototype)return;Object.assign(state.requestFlow,{latitude:40.642577,longitude:34.258556,locationLabel:'Örnek Bayat konumu'});render();showToast('Örnek Bayat konumu seçildi.');}
const experienceLogin=screenLogin;
screenLogin=function(){const html=experienceLogin();return api.isPrototype?html.replace('<div class="auth">','<div class="auth"><button class="pill-btn full demo-login" onclick="demoLogin()">Demo hesabıyla keşfet</button>')+`<div class="module-body">${demoNotice('Ortak demo hesabı: sunum@bayat.demo / BayatDemo2026! · Gerçek kişisel bilgi girmeyin.')}</div>`:html;};
const experienceHome=screenHome;
screenHome=function(){return experienceHome()+sectionHeading('Katılın, keşfedin')+`<div class="module-body"><div class="module-grid"><button onclick="openCitizenModule('surveys')">${I.megaphone} Anketlere katıl</button><button onclick="openCitizenModule('events')">${I.calendar} Etkinlik takvimi</button><button onclick="openCitizenModule('tourism')">${I.compass} Bayat’ı keşfet</button><button onclick="openFavorites()">${I.star} Kaydettiklerim</button></div></div>`;};
if(!services.some(s=>s.t==='Anketler'))services.push({t:'Anketler',d:'Görüşünüzü paylaşın',icon:I.megaphone},{t:'Etkinlikler',d:'Takvim ve planlama',icon:I.calendar});
const guide=services.find(s=>s.t==='Yapay Zekâ Asistanı');if(guide){guide.t='Belediye Rehberi';guide.d='Yerel yönlendirme yardımcısı';}
const beforeGuideDetail=openDetail;openDetail=function(title,category){if(title==='Belediye Rehberi'){go('assistant');return;}return beforeGuideDetail(title,category);};
const experienceRequest=screenRequest;
screenRequest=function(){let html=experienceRequest();if(api.isPrototype&&state.requestFlow.step===2)html=html.replace('<div class="form-block">',`<div class="form-block"><div class="notice-box warning">Sunum için gerçek GPS yerine örnek Bayat konumunu seçebilirsiniz.</div><button class="pill-btn full" onclick="selectDemoLocation()" style="margin:12px 0">${I.pin} Örnek Bayat konumunu seç</button>`);if(api.isPrototype&&state.requestFlow.step===4)html+=`<div class="module-body">${demoNotice('Başvurunuz yalnızca bu cihazdaki sunum verisine kaydedildi; belediyeye gönderilmedi.')}</div>`;return html;};
const experienceControls=attachWorkingControls;
attachWorkingControls=function(){experienceControls();if(state.screen==='login'){const input=contentEl.querySelector('input[type=password]');if(input&&!document.getElementById('show-password')){const b=document.createElement('button');b.type='button';b.id='show-password';b.className='text-action';b.textContent='Şifreyi göster';b.setAttribute('aria-pressed','false');b.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';b.textContent=show?'Şifreyi gizle':'Şifreyi göster';b.setAttribute('aria-pressed',String(show));};input.after(b);}}};
window.bayatBack=function(){if(document.querySelector('dialog[open]')){document.querySelector('dialog[open]').dispatchEvent(new Event('cancel',{cancelable:true}));return;}if(state.screen==='request'){backRequestStep();return;}go(state.screen==='tracking-detail'?'tracking':state.screen==='home'?'hizmetler':'home');};
if(api.isPrototype){
  Object.assign(NOTES,{home:'Hızlı hizmetler, belediye duyuruları ve başvuru takibi. Sunumda yeni bir talep oluşturup örnek süreci ilerletebilirsiniz.',detail:'Hizmet ayrıntıları, anket yanıtı ve etkinlik planı. Ödeme ve randevu akışları yalnızca simülasyondur.',login:'Demo hesabıyla keşfet düğmesine basın. Gerçek kişisel bilgi veya kart bilgisi girmeyin.',hizmetler:'Hizmetleri Türkçe arayın. Anket, etkinlik, turizm ve diğer modülleri deneyin.',request:'Kategori → bilgiler → fotoğraf ve örnek konum → kontrol ve onay. Kayıt sadece bu cihazda tutulur.',profile:'Profil bilgileri, bildirim tercihleri, açık/koyu tema ve kayıtlı içerikler.'});
  document.body.classList.add('presentation');
  const bar=document.createElement('div');bar.className='prototype-bar';bar.innerHTML='<span>SUNUM MODU · KURGUSAL VERİ</span><button onclick="resetPresentation()">Sıfırla</button>';screenWrap.prepend(bar);
  const left=document.querySelector('.side-note');left.innerHTML='<b>Bayat, cebinizde.</b>Vatandaş mobil uygulaması<br>Android ve bilgisayar sunumu<button onclick="demoLogin()">1. Demo hesabını aç</button><button onclick="startRequestFlow()">2. Başvuru oluştur</button><button onclick="go(\'tracking\')">3. Süreci takip et</button><button onclick="openCitizenModule(\'surveys\')">4. Görüşünü paylaş</button><small>Gerçek kişisel bilgi girmeyin.<br>Örnekler yalnızca bu cihazda saklanır.</small>';
  document.querySelector('#rightNote b').textContent='Sunum rehberi';
  if(api.hasSession())loadCitizenData().then(()=>go('home')).catch(()=>go('login'));else go('login');
}else render();
