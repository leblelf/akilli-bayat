// Local, public-shell-only preview. No database, proxy, session or API emulation.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
const files = new Set(['index.html','api-client.js','official-site.js','functional-flows.js','premium.js','premium.css','citizen-experience.js','citizen-experience.css','shared-connection.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']);
for(const file of ['platform.css','platform-i18n.js','platform.js','platform-account.js','platform-content.js','leaflet.css','leaflet.js','qrcode.js','platform-map.js','platform-surveys.js'])files.add(file);
const types = { html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webmanifest:'application/manifest+json' };
http.createServer(async (req,res) => {
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  const file = path==='/'?'index.html':path.slice(1);
  if(req.method!=='GET'||!files.has(file)){res.writeHead(404).end();return;}
  try{const body=await readFile(new URL('../mobile_app/'+file,import.meta.url));res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)],'Cache-Control':'no-store'}).end(body);}
  catch{res.writeHead(404).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Mobile preview: http://127.0.0.1:4173'));
