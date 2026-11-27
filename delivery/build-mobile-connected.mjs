import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),target=resolve(process.argv[2]||resolve(root,'artifacts/mobile-connected/web'));
await mkdir(target,{recursive:true});
const files=['api-client.js','official-site.js','functional-flows.js','premium.js','premium.css','citizen-experience.js','citizen-experience.css','shared-connection.js','connection.html','connection.js','connection.css','icon-192.png','icon-512.png'];
for(const file of files)await copyFile(resolve(root,'mobile_app',file),resolve(target,file));
for(const file of ['platform.css','platform-i18n.js','platform.js','platform-account.js']){files.push(file);await copyFile(resolve(root,'mobile_app',file),resolve(target,file));}
files.push('platform-content.js');await copyFile(resolve(root,'mobile_app/platform-content.js'),resolve(target,'platform-content.js'));
for(const file of ['leaflet.css','leaflet.js','qrcode.js','platform-map.js','platform-surveys.js']){files.push(file);await copyFile(resolve(root,'mobile_app',file),resolve(target,file));}
for(const file of ['LEAFLET-LICENSE.txt','VENDOR-NOTICES.md'])await copyFile(resolve(root,'mobile_app',file),resolve(target,file));
let html=await readFile(resolve(root,'mobile_app/index.html'),'utf8');
html=html.replace('<head>','<head>\n<meta name="bayat-mode" content="connected-demo">\n<meta name="api-base-url" content="/api/v1">');
// The connected client does not install the prototype service worker or fixtures.
html=html.replace(/<link rel="manifest"[^>]*>/,'').replace("if('serviceWorker' in navigator)","if(false && 'serviceWorker' in navigator)");
// A previously opened offline prototype may have a cache-first service worker on
// this origin. Versioned shared assets bypass its old unversioned cache entries.
const digest=createHash('sha256');for(const file of files)digest.update(await readFile(resolve(target,file)));
const assetVersion=digest.digest('hex').slice(0,12);
html=html.replace(/(src|href)="([a-z-]+\.(?:js|css))"/g,(_,attribute,file)=>`${attribute}="${file}?v=${assetVersion}"`);
await writeFile(resolve(target,'connected.html'),html);
await writeFile(resolve(target,'connected-build-info.json'),JSON.stringify({version:'1.5.0-demo',mode:'connected-demo',assetVersion,files:[...files,'connected.html','LEAFLET-LICENSE.txt','VENDOR-NOTICES.md']},null,2));
console.log('Connected citizen assets: '+target);
