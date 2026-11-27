import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const target=resolve(process.argv[2]||resolve(root,'artifacts/mobile-prototype/web'));
await mkdir(target,{recursive:true});
const files=['api-client.js','official-site.js','functional-flows.js','premium.js','premium.css','citizen-experience.js','citizen-experience.css','shared-connection.js','prototype-data.js','prototype-api.js','icon-192.png','icon-512.png'];
for(const file of files)await copyFile(resolve(root,'mobile_app',file),resolve(target,file));
for(const file of ['platform.css','platform-i18n.js','platform.js','platform-account.js']){files.push(file);await copyFile(resolve(root,'mobile_app',file),resolve(target,file));}
files.push('platform-content.js');await copyFile(resolve(root,'mobile_app/platform-content.js'),resolve(target,'platform-content.js'));
for(const file of ['leaflet.css','leaflet.js','qrcode.js','platform-map.js','platform-surveys.js']){files.push(file);await copyFile(resolve(root,'mobile_app',file),resolve(target,file));}
for(const file of ['LEAFLET-LICENSE.txt','VENDOR-NOTICES.md'])await copyFile(resolve(root,'mobile_app',file),resolve(target,file));
let html=await readFile(resolve(root,'mobile_app/index.html'),'utf8');
html=html.replace('<head>','<head>\n<meta name="bayat-mode" content="prototype">').replace('<script src="api-client.js"></script>','<script src="prototype-data.js"></script>\n<script src="prototype-api.js"></script>\n<script src="api-client.js"></script>');
// Standalone demo cannot accidentally discover or connect to a local/production API.
html=html.replace(/<meta name="api-base-url"[^>]*>/g,'').replace(/index\.html/g,'prototype.html');
await writeFile(resolve(target,'prototype.html'),html);
await writeFile(resolve(target,'manifest.webmanifest'),JSON.stringify({name:'Akıllı Bayat · Sunum',short_name:'Bayat Demo',lang:'tr',start_url:'./prototype.html',display:'standalone',background_color:'#f5f7fb',theme_color:'#0b2545',icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]},null,2));
files.push('prototype.html','manifest.webmanifest');
const digest=crypto.createHash('sha256');for(const file of files)digest.update(await readFile(resolve(target,file)));
const version=digest.digest('hex').slice(0,12);
await writeFile(resolve(target,'sw.js'),`// Public demo assets only. No API responses or credentials are cached.\nconst CACHE='bayat-demo-${version}';const ASSETS=${JSON.stringify(files)};\nself.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));});\nself.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bayat-demo-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));\nself.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;const name=u.pathname.split('/').pop();if(!ASSETS.includes(name))return;e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)));});\n`);
await writeFile(resolve(target,'build-info.json'),JSON.stringify({version:'1.5.0-prototype',assetVersion:version,mode:'prototype',generatedAt:new Date().toISOString(),files:[...files,'sw.js']},null,2));
console.log('Prototype assets: '+target+' / '+version);
