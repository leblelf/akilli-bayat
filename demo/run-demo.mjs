// Local isolated presentation host. Never reads the installed application's .env.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtime = path.resolve(process.env.AKILLI_BAYAT_DEMO_HOME || path.join(root, 'demo', '.runtime'));
const apiPort = Number(process.env.AKILLI_BAYAT_DEMO_PORT || 4100);
const mongoPort = Number(process.env.AKILLI_BAYAT_DEMO_MONGO_PORT || 47117);
if (!Number.isInteger(apiPort) || !Number.isInteger(mongoPort) || apiPort < 1024 || mongoPort < 1024 || apiPort > 65535 || mongoPort > 65535 || apiPort === mongoPort)
  throw new Error('Geçersiz yerel demo portu.');
if (runtime === root || runtime === path.parse(runtime).root) throw new Error('Güvenli ayrı demo dizini gerekli.');
const exists = async file => fs.access(file).then(() => true, () => false);
const regularFile = async file => fs.lstat(file).then(stat => stat.isFile() && !stat.isSymbolicLink(), () => false);
await fs.mkdir(runtime, { recursive: true });
if ((await fs.lstat(runtime)).isSymbolicLink()) throw new Error('Demo dizini bağlantı olamaz.');
const ownerFile = path.join(runtime, 'demo-owner.json');
if (!await exists(ownerFile)) {
  if ((await fs.readdir(runtime)).length) throw new Error('Demo yeni boş dizin veya doğrulanmış demo dizini gerektirir.');
  await fs.writeFile(ownerFile, JSON.stringify({ application: 'akilli-bayat-demo-v270', createdAt: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
}
if (JSON.parse(await fs.readFile(ownerFile, 'utf8')).application !== 'akilli-bayat-demo-v270') throw new Error('Demo sahiplik işareti uyuşmuyor.');
if (process.platform === 'win32') {
  const account = `${process.env.USERDOMAIN}\\${process.env.USERNAME}`;
  const acl = spawnSync('icacls.exe', [runtime, '/inheritance:r', '/grant:r', `${account}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F'], { windowsHide: true });
  if (acl.status !== 0) throw new Error('Demo sır dizini erişimi sınırlandırılamadı.');
}
const configFile = path.join(runtime, 'private-config.json');
if (!await exists(configFile)) {
  if (await exists(path.join(runtime, 'mongodb-data', 'WiredTiger'))) throw new Error('Mevcut demo sır dosyası eksik. Sessizce yeni anahtar oluşturulmadı; yedekten geri yükleyin.');
  await fs.writeFile(configFile, JSON.stringify({ access: crypto.randomBytes(48).toString('base64url'), refresh: crypto.randomBytes(48).toString('base64url'), encryption: crypto.randomBytes(32).toString('base64'), control: crypto.randomBytes(32).toString('base64url') }), { flag: 'wx', mode: 0o600 });
}
const config = JSON.parse(await fs.readFile(configFile, 'utf8'));
const { findWindowsDefender } = await import('../backend/src/services/scanner-discovery.js');
const demoScanner = await findWindowsDefender();
Object.assign(process.env, { NODE_ENV: 'development', DOTENV_CONFIG_PATH: path.join(runtime, 'unused.env'), AKILLI_BAYAT_DEMO: '1',
  PORT: String(apiPort), API_HOST: '127.0.0.1', MONGODB_URI: `mongodb://127.0.0.1:${mongoPort}/akilli_bayat_demo_v270`, MONGODB_TLS: '0',
  JWT_ACCESS_SECRET: config.access, JWT_REFRESH_SECRET: config.refresh, SECURITY_ENCRYPTION_KEY: config.encryption,
  JWT_ACCESS_TTL: '10m', JWT_REFRESH_TTL_DAYS: '30', MFA_REQUIRED_ROLES: '', TRUST_PROXY: '0', TRUSTED_PROXY_IPS: '',
  CORS_ORIGINS: `http://127.0.0.1:${apiPort}`, PRIVATE_STORAGE_PATH: path.join(runtime, 'private-storage'), MAIL_PROVIDER: '', MALWARE_SCANNER_PATH: demoScanner, MALWARE_SCANNER_KIND: 'defender',
  PASSKEY_ORIGIN: '', PASSKEY_RP_ID: '', WEB_PUSH_PUBLIC_KEY: '', WEB_PUSH_PRIVATE_KEY: '', WEB_PUSH_SUBJECT: '' });
const listening = port => new Promise(resolve => { const socket = net.connect({ host: '127.0.0.1', port }); socket.setTimeout(700); socket.once('connect', () => { socket.destroy(); resolve(true); }); socket.once('error', () => resolve(false)); socket.once('timeout', () => { socket.destroy(); resolve(false); }); });
if (await listening(apiPort) || await listening(mongoPort)) throw new Error('Demo portları kullanımda. Çalışan demo varsa onu kullanın; farklı servise bağlanılmadı.');
let mongod = process.env.AKILLI_BAYAT_DEMO_MONGOD;
let mongoSource = mongod ? 'environment' : '';
const bundledMongo = path.join(root, 'runtime', 'mongodb', 'bin', process.platform === 'win32' ? 'mongod.exe' : 'mongod');
if (!mongod && await regularFile(bundledMongo)) {
  mongod = bundledMongo;
  mongoSource = 'bundled';
}
if (!mongod && process.platform === 'win32') {
  const serverRoot = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'MongoDB', 'Server');
  if (await exists(serverRoot)) for (const version of (await fs.readdir(serverRoot)).sort().reverse()) { const candidate = path.join(serverRoot, version, 'bin', 'mongod.exe'); if (await regularFile(candidate)) { mongod = candidate; mongoSource = 'system'; break; } }
}
if (!mongod) throw new Error('MongoDB bileşeni bulunamadı. Uygulama kurulumunu onarın.');
console.log(`DEMO_RUNTIME MongoDB: ${mongoSource || 'custom'}`);
const dbPath = path.join(runtime, 'mongodb-data'); await fs.mkdir(dbPath, { recursive: true });
const mongo = spawn(mongod, ['--dbpath', dbPath, '--bind_ip', '127.0.0.1', '--port', String(mongoPort), '--logpath', path.join(runtime, 'mongodb.log'), '--logappend'], { windowsHide: true, stdio: 'ignore' });
mongo.on('error', error => { console.error('Demo MongoDB başlatılamadı:', error.message); process.exitCode = 1; });
let ready = false;
for (let i = 0; i < 40; i++) { if (await listening(mongoPort)) { ready = true; break; } await new Promise(resolve => setTimeout(resolve, 250)); }
if (!ready) { mongo.kill(); throw new Error('Demo MongoDB hazır olmadı. Gerçek veritabanına geçilmedi.'); }
let server, stopQueue, stopping = false;
const mongoose = (await import('../backend/node_modules/mongoose/index.js')).default;
async function stop() {
  if (stopping) return; stopping = true;
  stopQueue?.();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState) {
    try { await mongoose.connection.db.admin().command({ shutdown: 1 }); } catch { /* shutdown closes its own connection */ }
    await mongoose.disconnect();
  } else if (mongo.exitCode === null) mongo.kill();
}
process.once('SIGINT', () => void stop()); process.once('SIGTERM', () => void stop());
try {
  const { connectDatabase } = await import('../backend/src/config/database.js'); await connectDatabase();
  const { runMigrations } = await import('../backend/src/services/migrations.js');
  await runMigrations(mongoose.connection.db, { apply: true });
  const { seedDemo, makeDemoAccounts } = await import('../backend/src/services/demo-data.js');
  const { User } = await import('../backend/src/models/user.js');
  const credentialsFile = path.join(runtime, 'demo-accounts.json');
  if (!await exists(credentialsFile)) {
    if (await User.countDocuments()) throw new Error('Mevcut demo hesap dosyası eksik; çalışan parolalar değiştirilmedi. Yedekten geri yükleyin.');
    await fs.writeFile(credentialsFile, JSON.stringify(makeDemoAccounts(), null, 2), { flag: 'wx', mode: 0o600 });
  }
  const inventory = await seedDemo(JSON.parse(await fs.readFile(credentialsFile, 'utf8')));
  const { makeCitizenDemoAccounts, seedCitizenPlatform } = await import('../backend/src/services/demo-citizen-platform.js');
  const platformCredentials = path.join(runtime, 'citizen-platform-accounts.json');
  if (!await exists(platformCredentials)) {
    if (await User.exists({ email: /^citizen\.platform\.\d+@bayat\.example\.invalid$/ }))
      throw new Error('Vatandaş demo hesap dosyası eksik; mevcut parolalar değiştirilmedi. Yedekten geri yükleyin.');
    await fs.writeFile(platformCredentials, JSON.stringify(makeCitizenDemoAccounts(),null,2), { flag:'wx', mode:0o600 });
  }
  const platformInventory = await seedCitizenPlatform(JSON.parse(await fs.readFile(platformCredentials,'utf8')));
  await fs.writeFile(path.join(runtime,'citizen-platform-inventory.json'),JSON.stringify(platformInventory,null,2),{mode:0o600});
  await fs.writeFile(path.join(runtime, 'demo-inventory.json'), JSON.stringify(inventory, null, 2));
  console.log(`DEMO — ÖRNEK VERİ: ${inventory.total} iş kaydı. Parolalar yalnız korumalı demo dizininde.`);
  console.log(`Hesap dosyası: ${credentialsFile}`);
  const { app } = await import('../backend/src/app.js');
  const { startDeliveryQueue } = await import('../backend/src/services/delivery-queue.js');
  stopQueue = startDeliveryQueue();
  server = http.createServer((req, res) => {
    if (req.url === '/__demo/stop' && req.method === 'POST') {
      if (!config.control || req.headers['x-demo-control'] !== config.control) { res.writeHead(403); res.end(); return; }
      res.writeHead(200); res.end('Demo durduruluyor.'); setTimeout(() => void stop(), 100); return;
    }
    app(req, res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(apiPort, '127.0.0.1', resolve); });
  console.log(`DEMO_READY http://127.0.0.1:${apiPort}/api/v1/health`);
  if (process.argv.includes('--desktop')) {
    const executable = process.env.AKILLI_BAYAT_DEMO_EXE || path.join(root, 'desktop', 'AkilliBayatAdmin.exe');
    if (!await exists(executable)) throw new Error('Demo masaüstü dosyası bulunamadı. AKILLI_BAYAT_DEMO_EXE yolunu veya teslim paketini kontrol edin.');
    const desktop = spawn(executable, [], { windowsHide: false, stdio: 'ignore', env: { ...process.env, AKILLI_BAYAT_API_URL: `http://127.0.0.1:${apiPort}/api/v1/`, AKILLI_BAYAT_ENABLE_LOCAL_DEV: '1' } });
    desktop.once('error', async error => { console.error(error.message); await stop(); });
    desktop.once('exit', () => void stop());
  }
} catch (error) { await stop(); throw error; }
