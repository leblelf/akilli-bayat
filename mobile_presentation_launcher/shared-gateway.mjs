import http from 'node:http';
import os from 'node:os';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const directory=dirname(fileURLToPath(import.meta.url));
export function isPrivateIPv4(value){const a=value.split('.').map(Number);return a.length===4&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&(a[0]===10||(a[0]===172&&a[1]>=16&&a[1]<=31)||(a[0]===192&&a[1]===168));}
export function permittedCitizenRoute(method,path){
  if(method==='GET'&&path==='/api/v1/public/addresses')return true;
  if(['GET','PUT','DELETE'].includes(method)&&path==='/api/v1/profile/avatar')return true;
  const id='[a-fA-F0-9]{24}';
  if(method==='POST'&&new RegExp('^/api/v1/requests/'+id+'/explanation$').test(path))return true;
  if(method==='GET'&&new RegExp('^/api/v1/citizen/surveys/'+id+'/results$').test(path))return true;
  const platform={GET:[`capabilities`,`departments`,`slots`,`bookings`,`slots/${id}/ticket`,`deliveries`,`privacy`,`payments`,`search`],POST:[`verification`,`verification/confirm`,`slots/${id}/(book|cancel|reschedule)`,`deliveries/${id}/read`,`privacy`,`payments/${id}/sandbox-pay`]};
  if((platform[method]||[]).some(rule=>new RegExp('^/api/v1/citizen/platform/'+rule+'$').test(path)))return true;
  if(method==='GET'&&['/api/v1/auth/sessions','/api/v1/auth/security'].includes(path))return true;
  if(method==='DELETE'&&/^\/api\/v1\/auth\/sessions\/[a-f0-9-]{36}$/.test(path))return true;
  if(method==='POST'&&/^\/api\/v1\/auth\/mfa\/(enroll|confirm|disable)$/.test(path))return true;
  const rules={GET:[`/health`,`/auth/me`,`/public/(home|municipality|content|content/${id})`,`/profile`,`/requests/(my|tracking/BYT-[0-9]{4}-[A-Z0-9]{6}|${id}|${id}/attachments)`,`/citizen/(preferences|favorites|notifications|content|content/${id})`,`/files/${id}/download`],POST:[`/auth/(citizen/register|citizen/login|mfa/verify|refresh-token|logout|forgot-password|reset-password)`,`/requests`,`/requests/${id}/(rating|attachments)`,`/citizen/(favorites/${id}|notifications/read-all|notifications/${id}/read|surveys/${id}/respond)`],PATCH:[`/profile`,`/profile/password`,`/citizen/preferences`],DELETE:[`/profile`,`/requests/${id}`,`/files/${id}`,`/citizen/favorites/${id}`]};
  return (rules[method]||[]).some(rule=>new RegExp('^/api/v1'+rule+'$').test(path));
}
const staticFiles=new Set(['connected.html','connection.html','connection.js','connection.css','shared-connection.js','prototype.html','prototype-data.js','prototype-api.js','sw.js','manifest.webmanifest','api-client.js','official-site.js','functional-flows.js','premium.js','premium.css','citizen-experience.js','citizen-experience.css','icon-192.png','icon-512.png']);
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webmanifest:'application/manifest+json'};
for(const file of ['platform.css','platform-i18n.js','platform.js','platform-account.js'])staticFiles.add(file);
staticFiles.add('platform-content.js');
for(const file of ['leaflet.css','leaflet.js','qrcode.js','platform-map.js','platform-surveys.js'])staticFiles.add(file);
export function createCitizenGateway({root,port=4188,lanHost='',upstream='http://127.0.0.1:4100',fetchImpl=fetch}){
  const upstreamUrl=new URL(upstream);if(upstreamUrl.hostname!=='127.0.0.1'||upstreamUrl.protocol!=='http:'||upstreamUrl.pathname!=='/'||upstreamUrl.search||upstreamUrl.hash||upstreamUrl.username||upstreamUrl.password)throw new Error('Only fixed loopback backend is allowed.');
  if(lanHost&&!isPrivateIPv4(lanHost))throw new Error('Only private IPv4 LAN binding is allowed.');
  const origins=new Set([`http://127.0.0.1:${port}`,`http://localhost:${port}`,...(lanHost?[`http://${lanHost}:${port}`]:[])]);
  let lastHealth=0,healthy=false;
  async function ready(){if(Date.now()-lastHealth<3000)return healthy;lastHealth=Date.now();try{const r=await fetchImpl(upstream+'/api/v1/health',{redirect:'error',signal:AbortSignal.timeout(3000)});const h=await r.json();healthy=r.ok&&h.data?.demo===true&&h.data?.instance==='akilli-bayat-demo-v270';}catch{healthy=false;}return healthy;}
  const json=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    try{
      const origin='http://'+req.headers.host;if(!origins.has(origin))return json(res,403,{message:'Geçersiz sunum adresi.'});
      if(req.headers.origin&&!origins.has(req.headers.origin))return json(res,403,{message:'Bu kaynağa izin verilmiyor.'});
      const url=new URL(req.url,origin);
      if(url.pathname==='/connection-info'&&req.method==='GET')return json(res,200,{mode:'shared-demo',lanUrl:lanHost?`http://${lanHost}:${port}`:null,backendReady:await ready()});
      if(url.pathname.startsWith('/api/')){
        if(!permittedCitizenRoute(req.method,url.pathname))return json(res,403,{message:'Bu bağlantı yalnız vatandaş işlemleri içindir.',code:'MOBILE_ROUTE_FORBIDDEN'});
        if(!await ready())return json(res,503,{message:'Yönetici demo sunucusu kapalı. Bilgisayarda Akıllı Bayat Yönetim uygulamasını açın.',code:'SHARED_BACKEND_UNAVAILABLE'});
        const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>11*1024*1024)return json(res,413,{message:'Dosya boyut sınırı aşıldı.'});chunks.push(chunk);}
        const headers={};for(const key of ['authorization','content-type','accept'])if(req.headers[key])headers[key]=req.headers[key];
        const result=await fetchImpl(upstream+url.pathname+url.search,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks),redirect:'error',signal:AbortSignal.timeout(25000)});
        const payload=Buffer.from(await result.arrayBuffer());res.statusCode=result.status;
        for(const key of ['content-type','content-disposition','retry-after','api-version'])if(result.headers.has(key))res.setHeader(key,result.headers.get(key));
        res.end(payload);return;
      }
      const file=url.pathname==='/'?'connection.html':url.pathname.slice(1);
      if(req.method!=='GET'||!staticFiles.has(file))return json(res,404,{message:'Sayfa bulunamadı.'});
      res.setHeader('Content-Type',types[file.split('.').at(-1)]||'application/octet-stream');
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
      res.end(await readFile(resolve(root,file)));
    }catch(error){if(!res.headersSent)json(res,502,{message:'Ortak sunucuya ulaşılamadı. İşlem gönderilmedi veya yanıt alınamadı; tekrar deneyin.'});else res.end();}
  };
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const adapters=Object.entries(os.networkInterfaces()).filter(([name])=>!/loopback|virtual|vethernet|vpn|tailscale|zerotier|docker/i.test(name)).sort(([a],[b])=>Number(/wi-?fi|wlan/i.test(b))-Number(/wi-?fi|wlan/i.test(a)));
  const lan=adapters.flatMap(([,list])=>list||[]).find(a=>a.family==='IPv4'&&!a.internal&&isPrivateIPv4(a.address))?.address||'';
  const port=4188,root=resolve(process.argv[2]||resolve(directory,'web')),servers=[];
  const handler=createCitizenGateway({root,port,lanHost:lan});
  for(const host of ['127.0.0.1',...(lan?[lan]:[])]){
    const server=http.createServer(handler);server.requestTimeout=30000;server.headersTimeout=10000;server.maxHeadersCount=40;
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});servers.push(server);
  }
  console.log('SHARED_MOBILE_READY http://127.0.0.1:4188/connection.html');
  const close=()=>{for(const server of servers)server.close();};process.on('SIGINT',close);process.on('SIGTERM',close);
}
