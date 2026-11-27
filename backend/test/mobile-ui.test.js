import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { JSDOM } from 'jsdom';
Object.assign(process.env, { NODE_ENV:'test',DOTENV_CONFIG_PATH:'__isolated_no_env__',
  JWT_ACCESS_SECRET:'mobile-ui-test-access-secret-with-32-characters',JWT_REFRESH_SECRET:'mobile-ui-test-refresh-secret-with-32-characters',
  JWT_ACCESS_TTL:'10m',JWT_REFRESH_TTL_DAYS:'30',MFA_REQUIRED_ROLES:'',TRUSTED_PROXY_IPS:'',TRUST_PROXY:'0' });
let mongo, disconnect, dom, apiRequest, MunicipalityRequest, User, w, context;
let offline=false; const errors=[];
const run = source => vm.runInContext(source,context);
before(async()=>{
  mongo=await MongoMemoryServer.create();process.env.MONGODB_URI=mongo.getUri();
  const db=await import('../src/config/database.js');disconnect=db.disconnectDatabase;await db.connectDatabase();
  const {app}=await import('../src/app.js');apiRequest=(await import('supertest')).default(app);
  ({MunicipalityRequest}=await import('../src/models/municipality-request.js'));({User}=await import('../src/models/user.js'));
  const html=await readFile(new URL('../../mobile_app/index.html',import.meta.url),'utf8');
  dom=new JSDOM(html,{url:'http://localhost:3000/',runScripts:'outside-only',pretendToBeVisual:true});w=dom.window;context=dom.getInternalVMContext();
  w.Headers=Headers;w.AbortSignal=AbortSignal;w.TextEncoder=TextEncoder;
  w.crypto.randomUUID=crypto.randomUUID;w.confirm=()=>true;w.open=()=>null;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.addEventListener('error',event=>errors.push(event.error?.message||event.message));
  w.fetch=async(url,options={})=>{
    if(offline)throw new Error('test offline');
    const endpoint=new URL(url);assert.ok(['127.0.0.1','localhost'].includes(endpoint.hostname));
    const call=apiRequest[(options.method||'GET').toLowerCase()](endpoint.pathname+endpoint.search);
    for(const [key,value] of new Headers(options.headers||{}))call.set(key,value);
    if(options.body)call.send(JSON.parse(options.body));
    const response=await call;return new Response(response.status===204?null:response.text,{status:response.status,headers:response.headers});
  };
  // Execute only project-owned scripts; no remote script, image or map access.
  for(const script of w.document.querySelectorAll('script')){
    const source=script.src?await readFile(new URL('../../mobile_app/'+new URL(script.src).pathname.split('/').at(-1),import.meta.url),'utf8'):script.textContent;
    vm.runInContext(source,context,{filename:script.src||'mobile-inline'});
  }
  await new Promise(resolve=>setTimeout(resolve,100));run("state.screen='home';render()");
});
after(async()=>{dom?.window.close();if(disconnect)await disconnect();if(mongo)await mongo.stop();});
describe('Mobil PWA gerçek API ve DOM akışları',()=>{
  it('örnek vatandaş/başvuru ve sahte hava/eczane bilgisi göstermez',()=>{
    assert.equal(run('myRequests.length'),0);assert.doesNotMatch(w.document.getElementById('content').textContent,/BYT-2026-00482|27°|Bayat Eczanesi|0532 xxx/u);
    assert.deepEqual(errors,[]);
  });
  it('kayıt/giriş oturumunu gerçek API üzerinden açar; kalıcı localStorage token bırakmaz',async()=>{
    await run("api.register({firstName:'Mobil',lastName:'Vatandaş',email:'mobile-ui@example.com',password:'IsolatedMobile123!'})");
    await run('loadCitizenData()');run("go('profile')");
    assert.match(w.document.getElementById('content').textContent,/Mobil Vatandaş/u);
    assert.ok(w.sessionStorage.getItem('refreshToken'));assert.equal(w.localStorage.getItem('refreshToken'),null);
  });
  it('tema değişir; profil adı ve sohbet girdisi HTML olarak çalıştırılmaz',async()=>{
    run("toggleTheme()");assert.equal(w.document.getElementById('screenWrap').dataset.theme,'dark');
    const user=await User.findOne({email:'mobile-ui@example.com'});user.firstName='<img src=x onerror=alert(1)>';await user.save();
    await run('loadCitizenData()');run("go('profile')");assert.equal(w.document.querySelector('.profile-head img'),null);
    run("chatHistory.push({who:'user',t:'<img id=xss-test src=x onerror=alert(1)>'});go('assistant')");
    assert.equal(w.document.getElementById('xss-test'),null);
  });
  it('başvuru sihirbazı zorunlu alan ve gerçek konum kontrolü uygular',async()=>{
    run("startRequestFlow()");await run('nextRequestStep()');assert.equal(run('state.requestFlow.step'),0);
    run("selectCategory('Su arızası')");await run('nextRequestStep()');
    w.document.getElementById('request-neighborhood-manual').value='Merkez';w.document.getElementById('request-street-manual').value='Test Sokak';w.document.getElementById('request-address-detail').value='No 1';w.document.getElementById('request-title').value='Mobil su arızası';w.document.getElementById('request-description').value='Test sokağında su kaçağı var.';
    await run('nextRequestStep()');run("selectUrgency('Orta')");await run('nextRequestStep()');assert.equal(run('state.requestFlow.step'),2);
    run('state.requestFlow.latitude=40.642577;state.requestFlow.longitude=34.258556');await run('nextRequestStep()');assert.equal(run('state.requestFlow.step'),3);
  });
  it('gönderilemeyen başvuruyu alınmış veya çevrimdışı güvenli kuyruk olarak göstermez',async()=>{
    w.document.querySelector('.kvkk-box input').checked=true;offline=true;await run('nextRequestStep()');offline=false;
    assert.equal(run('state.requestFlow.step'),3);assert.equal(await MunicipalityRequest.countDocuments(),0);
    assert.equal(w.localStorage.getItem('akilli-bayat-offline-queue'),null);
  });
  it('gerçek talep oluşturur ve sunucunun takip numarasını gösterir',async()=>{
    w.document.querySelector('.kvkk-box input').checked=true;await run('nextRequestStep()');
    assert.equal(run('state.requestFlow.step'),4);assert.equal(await MunicipalityRequest.countDocuments(),1);
    assert.match(w.document.querySelector('.track-code').textContent,/^BYT-\d{4}-[A-Z0-9]{6}$/u);
    const cached=JSON.parse(w.localStorage.getItem('akilli-bayat-v1'));assert.equal(cached.requests,undefined);assert.equal(cached.chatHistory,undefined);
  });
  it('API hata yanıtını ve boş bildirim durumunu gerçek ekranlarda gösterir',async()=>{
    await run('loadCitizenData()');run("go('notifications')");assert.match(w.document.getElementById('content').textContent,/Henüz bildiriminiz bulunmuyor/u);
    run("go('login')");await new Promise(resolve=>setTimeout(resolve,40));
    w.document.querySelectorAll('.auth input')[0].value='mobile-ui@example.com';w.document.querySelectorAll('.auth input')[1].value='wrong-password';
    await run('login()');assert.match(w.document.querySelector('.app-toast').textContent,/Hesap bilgileri/u);
  });
  it('çıkışta oturum ve başka hesaba sızabilecek kişisel görünümü temizler',async()=>{
    await run('logoutUser()');assert.equal(w.sessionStorage.getItem('refreshToken'),null);assert.equal(run('myRequests.length'),0);
    assert.equal(run('notifications.length'),0);assert.equal(run('state.currentUser'),null);assert.deepEqual(errors,[]);
  });
  it('premium gezinme klavyeyle kullanılabilir; hizmet araması Türkçe ve boş durum destekler',async()=>{
    run("go('hizmetler')");
    assert.equal(w.document.querySelector('.svc-card').getAttribute('role'),'button');
    assert.equal(w.document.querySelector('.svc-card').tabIndex,0);
    run("filterPremiumServices('TARIM')");
    assert.equal(w.document.querySelectorAll('.svc-card:not([hidden])').length,1);
    assert.match(w.document.querySelector('.svc-card:not([hidden])').textContent,/Tarım/u);
    run("filterPremiumServices('eşleşmeyen-hizmet')");
    assert.equal(w.document.getElementById('service-empty').hidden,false);
    run("filterPremiumServices('');go('login')");await new Promise(resolve=>setTimeout(resolve,40));
    const forgot=[...w.document.querySelectorAll('[role=button]')].find(el=>el.textContent==='Şifremi unuttum');
    assert.equal(forgot?.tabIndex,0);
    for(const label of w.document.querySelectorAll('.field label'))assert.ok(w.document.getElementById(label.htmlFor));
    run("go('home')");w.document.getElementById('theme-toggle').focus();run('toggleTheme()');
    assert.equal(w.document.activeElement.id,'theme-toggle');
    run("startRequestFlow()");assert.equal(run('state.screen'),'login');
  });
  it('içerik listesinde skeleton, hata ve boş durumlar birbirinden ayrılır',()=>{
    run("detailInfo={t:'Duyurular',mode:'list',loading:true};go('detail')");
    assert.ok(w.document.querySelector('.skeleton-group[role=status]'));
    run("detailInfo.loading=false;detailInfo.error='Test bağlantı hatası';render()");
    assert.match(w.document.querySelector('[role=alert]').textContent,/Tekrar dene/u);
    run("delete detailInfo.error;moduleItems=[];render()");
    assert.match(w.document.querySelector('.empty-state').textContent,/Henüz yayınlanmış/u);
    assert.equal(w.document.querySelector('.error-state'),null);
  });
  it('yalnız güvenli içerik görsellerini sunar; başlık ve gövdeyi HTML olarak çalıştırmaz',()=>{
    assert.equal(run("contentImage('javascript:alert(1)','başlık')"),'');
    assert.equal(run("contentImage('https://user:pass@example.com/image.jpg','başlık')"),'');
    assert.match(run("contentImage('https://example.com/image.jpg','Görsel')"),/referrerpolicy="no-referrer"/u);
    run("detailInfo={id:'isolated-ui-only',t:'<img id=title-xss>',cat:'Haber',body:'<script id=body-xss>bad</script>'};go('detail')");
    assert.equal(w.document.getElementById('title-xss'),null);assert.equal(w.document.getElementById('body-xss'),null);
    assert.ok(w.document.querySelector('.content-article'));assert.deepEqual(errors,[]);
  });
});
