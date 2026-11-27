import path from 'node:path';
import { mkdir, lstat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';

export function validateUpload(file) {
  const buffer = file?.buffer;
  if (!buffer?.length || buffer.length > env.maxUploadBytes) throw new ApiError(400, 'Dosya boş veya çok büyük.', 'INVALID_FILE');
  let mimeType;
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) && buffer.subarray(-2).equals(Buffer.from([0xff, 0xd9]))) mimeType = 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && buffer.subarray(-8, -4).toString() === 'IEND') mimeType = 'image/png';
  if (/^%PDF-1\.[0-9]/u.test(buffer.subarray(0, 8).toString()) && buffer.subarray(-1024).includes(Buffer.from('%%EOF'))) mimeType = 'application/pdf';
  if (!mimeType || file.mimetype !== mimeType) throw new ApiError(415, 'Yalnızca geçerli JPG, PNG veya PDF dosyaları kabul edilir.', 'UNSUPPORTED_FILE');
  const originalName = path.basename(file.originalname.replace(/\\/gu, '/')).normalize('NFKC').replace(/[\x00-\x1f\x7f]/gu, '').slice(0, 180);
  if (!originalName) throw new ApiError(400, 'Dosya adı geçersiz.', 'INVALID_FILE_NAME');
  return { mimeType, originalName };
}

export async function storagePath(key) {
  if (!/^[a-f0-9-]{36}\.bin$/u.test(key)) throw new ApiError(400, 'Dosya kaydı geçersiz.', 'INVALID_FILE');
  await mkdir(env.storageRoot, { recursive: true, mode: 0o700 });
  if ((await lstat(env.storageRoot)).isSymbolicLink()) throw new Error('Storage root cannot be a symbolic link.');
  const resolved = path.resolve(env.storageRoot, key);
  if (path.dirname(resolved) !== env.storageRoot) throw new Error('Storage confinement violation.');
  return resolved;
}

export async function scanFile(filePath) {
  if (!env.malwareScanner || !path.isAbsolute(env.malwareScanner)) return 'pending';
  const scanner = await lstat(env.malwareScanner).catch(() => null);
  if (!scanner?.isFile() || scanner.isSymbolicLink()) return 'pending';
  return new Promise((resolve) => {
    const defender = env.malwareScannerKind === 'defender';
    const args = defender ? ['-Scan', '-ScanType', '3', '-File', filePath, '-DisableRemediation'] : ['--no-summary', filePath];
    const child = spawn(env.malwareScanner, args, { shell: false, windowsHide: true, stdio: 'ignore' });
    let completed = false;
    const finish = (status) => { if (!completed) { completed = true; clearTimeout(timer); resolve(status); } };
    const timer = setTimeout(() => { child.kill(); finish('pending'); }, 20000);
    child.once('error', () => finish('pending'));
    // Defender code 2 is ambiguous (malware OR scan error): never certify it clean.
    child.once('exit', (code) => finish(code === 0 ? 'clean' : !defender && code === 1 ? 'rejected' : 'pending'));
  });
}
