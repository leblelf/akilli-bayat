import fs from 'node:fs/promises';
import path from 'node:path';

export async function findWindowsDefender() {
  if (process.platform !== 'win32') return '';
  const root = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows Defender', 'Platform');
  try {
    if ((await fs.lstat(root)).isSymbolicLink()) return '';
    const versions = (await fs.readdir(root)).filter(name => /^\d+\.\d+\.\d+\.\d+-\d+$/.test(name)).sort((a,b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const version of versions) {
      const folder = path.join(root, version), file = path.join(folder, 'MpCmdRun.exe');
      if ((await fs.lstat(folder)).isSymbolicLink()) continue;
      const stat = await fs.lstat(file).catch(() => null);
      if (stat?.isFile() && !stat.isSymbolicLink()) return file;
    }
  } catch { /* No scanner is not a clean verdict. Uploads stay quarantined. */ }
  return '';
}
