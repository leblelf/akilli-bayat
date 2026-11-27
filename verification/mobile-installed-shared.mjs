// Read-only smoke check against the installed demo. Creates no citizens or requests.
import {createRequire} from 'node:module';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1112-737-0_26.1112.737.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const root=resolve('artifacts/mobile-connected/installed-verification');await mkdir(root,{recursive:true});
let info;
for(let attempt=0;attempt<20;attempt++){try{info=await fetch('http://127.0.0.1:4188/connection-info',{signal:AbortSignal.timeout(3000)}).then(r=>r.json());break;}catch(error){if(attempt===19)throw error;await delay(500);}}
assert.equal(info.mode,'shared-demo');assert.equal(info.backendReady,true);assert.ok(info.lanUrl);
const health=await fetch(info.lanUrl+'/api/v1/health').then(r=>r.json());assert.equal(health.data.demo,true);
assert.equal((await fetch(info.lanUrl+'/api/v1/admin/requests')).status,403);
assert.equal((await fetch(info.lanUrl+'/api/v1/auth/admin/login',{method:'POST'})).status,403);
assert.equal((await fetch(info.lanUrl+'/__demo/stop',{method:'POST'})).status,404);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},locale:'tr-TR'});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(info.lanUrl+'/connection.html');await page.getByText('Yönetici sunucusu hazır. Vatandaş hesabıyla giriş yapabilirsiniz.').waitFor();
  await page.screenshot({path:resolve(root,'02-ortak-baglanti.png')});
  await page.getByText('Bu bilgisayarda vatandaş ekranını aç').click();await page.getByText('Kayıt Ol',{exact:true}).waitFor();
  assert.equal(await page.evaluate('Boolean(api.isPrototype)'),false);
  await page.screenshot({path:resolve(root,'03-bilgisayar-vatandas.png')});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await page.screenshot({path:resolve(root,'04-telefon-giris.png')});
  assert.deepEqual(errors,[]);
  await writeFile(resolve(root,'results.json'),JSON.stringify({passed:true,mode:info.mode,lanUrl:info.lanUrl,backendReady:true,adminRoutesDenied:true,noJavaScriptErrors:true,readOnly:true,physicalPhoneTest:false,at:new Date().toISOString()},null,2));
  console.log('PASS Installed shared gateway, LAN address, isolated admin routes, desktop and phone browser layouts. No installed records changed.');
}finally{await browser.close();}
