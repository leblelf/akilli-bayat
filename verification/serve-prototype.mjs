import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'artifacts/mobile-prototype/web');
const info=JSON.parse(await readFile(resolve(root,'build-info.json'),'utf8'));
const files=new Set([...info.files,'build-info.json']);
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',json:'application/json',webmanifest:'application/manifest+json'};
http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://127.0.0.1'),file=url.pathname==='/'?'prototype.html':decodeURIComponent(url.pathname.slice(1));if(req.method!=='GET'||!files.has(file)){res.writeHead(404).end();return;}const body=await readFile(resolve(root,file));res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"}).end(body);}catch{res.writeHead(404).end();}}).listen(4186,'127.0.0.1',()=>console.log('Prototype ready: http://127.0.0.1:4186/prototype.html'));
