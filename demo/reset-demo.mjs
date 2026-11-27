// Recoverable reset: moves only the verified, stopped demo runtime to a sibling backup.
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
const runtime = path.resolve(process.env.AKILLI_BAYAT_DEMO_HOME || path.join(path.dirname(fileURLToPath(import.meta.url)), '.runtime'));
if (!process.argv.includes('--confirm-demo-reset')) throw new Error('Yalnız demo sıfırlama için --confirm-demo-reset onayı gerekli.');
if (runtime === path.parse(runtime).root || (await fs.lstat(runtime)).isSymbolicLink()) throw new Error('Güvenli demo dizini gerekli.');
if (JSON.parse(await fs.readFile(path.join(runtime, 'demo-owner.json'), 'utf8')).application !== 'akilli-bayat-demo-v270') throw new Error('Demo sahiplik işareti geçersiz.');
for (const port of [4100, 47117]) {
  const busy = await new Promise(resolve => { const socket = net.connect({ host: '127.0.0.1', port }); socket.setTimeout(1000); socket.once('connect', () => { socket.destroy(); resolve(true); }); socket.once('error', () => resolve(false)); socket.once('timeout', () => { socket.destroy(); resolve(true); }); });
  if (busy) throw new Error('Önce demo uygulamasını ve sunucusunu durdurun.');
}
const backup = runtime + '-backup-' + new Date().toISOString().replace(/[:.]/gu, '-');
await fs.rename(runtime, backup);
console.log(`Eski demo silinmedi; geri alınabilir yedek: ${backup}. Yeniden başlatıldığında yeni 1.415 kayıt ve rastgele hesaplar oluşturulur.`);
