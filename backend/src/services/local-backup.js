import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';

const digest = data => crypto.createHash('sha256').update(data).digest('hex');
function localUri(uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== 'mongodb:' || !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || parsed.username || parsed.password || parsed.search || !/^\/[a-zA-Z0-9_]+$/.test(parsed.pathname))
    throw new Error('Bu araç yalnız kimlik bilgisi içermeyen izole yerel demo/test bağlantılarını kabul eder. Üretim için kurumun yedekleme sürecini kullanın.');
  return parsed.pathname.slice(1);
}
function execute(file, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { shell: false, windowsHide: true, stdio: 'ignore' });
    const timer = setTimeout(() => { child.kill(); reject(new Error('Veritabanı aracı zaman aşımına uğradı.')); }, 120000);
    child.once('error', () => { clearTimeout(timer); reject(new Error('Veritabanı aracı başlatılamadı.')); });
    child.once('exit', code => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error('Veritabanı aracı tamamlanamadı; çıkış kodu: ' + code)); });
  });
}
async function freshPrivateDirectory(directory) {
  if (!path.isAbsolute(directory) || path.dirname(directory) === directory) throw new Error('Açık, yeni ve mutlak hedef dizin gerekli.');
  // Resolve every parent before creating anything; junctions/symlinks are refused.
  for (let current = path.dirname(directory); ; current = path.dirname(current)) {
    if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('Hedef yolu bağlantı içeremez.');
    if (path.dirname(current) === current) break;
  }
  await fs.mkdir(directory, { mode: 0o700 }); // Existing directories are NEVER overwritten.
  if (process.platform === 'win32') await execute('icacls.exe', [directory, '/inheritance:r', '/grant:r', `${process.env.USERDOMAIN}\\${process.env.USERNAME}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F']);
}
async function regularFile(file) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Yedek yalnız normal dosya içerebilir.');
  return fs.readFile(file);
}
export async function backupLocalDatabase({ uri, directory, toolsDirectory, storageRoot, quiesced = false }) {
  const database = localUri(uri);
  if (!quiesced) throw new Error('Önce API ve yazan işçileri durdurun; quiesced onayı gerekli.');
  const connection = await mongoose.createConnection(uri, { autoCreate: false, autoIndex: false }).asPromise();
  const collections = [];
  try {
    for (const { name } of await connection.db.listCollections().toArray()) {
      if (name === '_restore_guard') throw new Error('Geri yükleme hedefi yeniden kaynak olarak kullanılamaz.');
      collections.push({ name, count: await connection.db.collection(name).countDocuments() });
    }
    if (!storageRoot && await connection.db.collection('files').countDocuments({ deletedAt: null }))
      throw new Error('Kayıtlı dosyalar var; özel dosya dizini olmadan eksik yedek alınamaz.');
  } finally { await connection.close(); }
  await freshPrivateDirectory(directory);
  const archive = path.join(directory, 'database.archive.gz');
  await execute(path.join(toolsDirectory, process.platform === 'win32' ? 'mongodump.exe' : 'mongodump'), ['--uri=' + uri, '--archive=' + archive, '--gzip']);
  const files = [];
  if (storageRoot) {
    if (!path.isAbsolute(storageRoot) || (await fs.lstat(storageRoot)).isSymbolicLink()) throw new Error('Özel dosya dizini geçersiz.');
    await fs.mkdir(path.join(directory, 'files'), { mode: 0o700 });
    for (const name of await fs.readdir(storageRoot)) {
      if (!/^[a-f0-9-]{36}\.bin$/u.test(name)) throw new Error('Dosya alanında beklenmeyen giriş; yedek tamamlanmadı.');
      const data = await regularFile(path.join(storageRoot, name));
      await fs.writeFile(path.join(directory, 'files', name), data, { flag: 'wx', mode: 0o600 });
      files.push({ name, sha256: digest(data), bytes: data.length });
    }
  }
  const manifest = { format: 1, sourceDatabase: database, createdAt: new Date().toISOString(), quiesced: true,
    archiveSha256: digest(await regularFile(archive)), files, collections };
  await fs.writeFile(path.join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
  return { database, files: files.length, archiveSha256: manifest.archiveSha256 };
}
export async function restoreLocalDatabase({ uri, directory, toolsDirectory, storageRoot }) {
  const database = localUri(uri);
  if (!/^akilli_bayat_restore_[a-z0-9_]+$/.test(database)) throw new Error('Geri yükleme yalnız yeni akilli_bayat_restore_* veritabanına yapılır.');
  if ((await fs.lstat(directory)).isSymbolicLink()) throw new Error('Yedek dizini bağlantı olamaz.');
  const manifest = JSON.parse(await regularFile(path.join(directory, 'manifest.json')));
  if (manifest.format !== 1 || !/^[a-zA-Z0-9_]+$/.test(manifest.sourceDatabase) || manifest.sourceDatabase === database || !Array.isArray(manifest.files) || !Array.isArray(manifest.collections)) throw new Error('Yedek manifesti geçersiz.');
  const archive = path.join(directory, 'database.archive.gz');
  if (digest(await regularFile(archive)) !== manifest.archiveSha256) throw new Error('Yedek bütünlük kontrolü başarısız.');
  if (manifest.files.length && !storageRoot) throw new Error('Dosyalar için yeni özel geri yükleme dizini gerekli.');
  if (new Set(manifest.files.map(item => item.name)).size !== manifest.files.length) throw new Error('Yinelenen yedek dosyası.');
  if (manifest.files.length && (await fs.lstat(path.join(directory, 'files'))).isSymbolicLink()) throw new Error('Yedek dosya dizini bağlantı olamaz.');
  for (const file of manifest.files) {
    if (!/^[a-f0-9-]{36}\.bin$/u.test(file.name)) throw new Error('Yedek dosya yolu geçersiz.');
    const data = await regularFile(path.join(directory, 'files', file.name));
    if (digest(data) !== file.sha256 || data.length !== file.bytes) throw new Error('Dosya bütünlük kontrolü başarısız.');
  }
  const connection = await mongoose.createConnection(uri, { autoCreate: false, autoIndex: false }).asPromise();
  try {
    if ((await connection.db.listCollections().toArray()).length) throw new Error('Hedef veritabanı boş değil; üzerine yazma engellendi.');
    // Claim the empty namespace atomically. Concurrent restores fail on this marker.
    await connection.db.collection('_restore_guard').insertOne({ _id: 'exclusive', startedAt: new Date() });
    if (storageRoot) await freshPrivateDirectory(storageRoot);
    // A database in --uri implicitly filters namespaces BEFORE --nsFrom renaming.
    const serverUri = new URL(uri); serverUri.pathname = '/';
    await execute(path.join(toolsDirectory, process.platform === 'win32' ? 'mongorestore.exe' : 'mongorestore'),
      ['--uri=' + serverUri.href, '--archive=' + archive, '--gzip', '--stopOnError', '--nsInclude=' + manifest.sourceDatabase + '.*', '--nsFrom=' + manifest.sourceDatabase + '.*', '--nsTo=' + database + '.*']);
    for (const item of manifest.collections) {
      if (await connection.db.collection(item.name).countDocuments() !== item.count)
        throw new Error('Geri yüklenen kayıt sayısı doğrulanamadı; hedef kabul edilmedi.');
    }
    for (const file of manifest.files) await fs.copyFile(path.join(directory, 'files', file.name), path.join(storageRoot, file.name), 1);
    await connection.db.collection('_restore_guard').updateOne({ _id: 'exclusive' }, { $set: { completedAt: new Date() } });
    return { database, files: manifest.files.length, restored: true };
  } finally { await connection.close(); }
}
