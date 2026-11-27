import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
async function files(directory) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', 'bin', 'obj', '.git', 'publish', 'private-storage'].includes(item.name)) continue;
    const full = path.join(directory, item.name);
    if (item.isDirectory()) result.push(...await files(full)); else result.push(full);
  }
  return result;
}
let checked = 0;
for (const directory of ['backend/src', 'mobile_app']) for (const file of await files(path.join(root, directory))) {
  if (file.endsWith('.js')) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(path.relative(root, file) + '\n' + result.stderr); checked++;
  }
  if (file.endsWith('.html')) {
    const source = await readFile(file, 'utf8'); let index = 0;
    for (const match of source.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/giu))
      new vm.Script(match[1], { filename: path.relative(root, file) + '#inline-' + ++index });
    checked += index;
  }
}
console.log(`PASS source: ${checked} JavaScript / inline scripts parsed`);
