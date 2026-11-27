// Isolated launcher test: no API, database or user accounts are accessed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const folder = path.dirname(fileURLToPath(import.meta.url));
fs.writeFileSync(path.join(folder, 'observed.json'), JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2), outputRedirected: !process.stdout.isTTY, pid: process.pid, execPath: process.execPath }));
console.log('LAUNCHER_FIXTURE_READY');
setTimeout(() => process.exit(0), 5000);
