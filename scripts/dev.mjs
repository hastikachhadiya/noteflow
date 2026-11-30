/**
 * Runs the whole app locally with one command: `npm run dev`
 *
 * - Vite React client  -> http://localhost:5173 (proxies /api to the server)
 * - Express API        -> http://localhost:5000
 *
 * The API uses server/.env (MongoDB Atlas, or USE_MEMORY_DB=true for a
 * throwaway in-memory database).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = join(root, 'server');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function install(dir) {
  console.log(`[dev] installing dependencies in ${dir === root ? 'root' : 'server'}...`);
  return new Promise((ok, fail) => {
    const child = spawn(npm, ['install'], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
    child.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`npm install failed (${code})`))));
  });
}

if (!existsSync(join(root, 'node_modules'))) await install(root);
if (!existsSync(join(serverDir, 'node_modules'))) await install(serverDir);

const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const children = [
  { name: 'api', proc: spawn(process.execPath, ['index.js'], { cwd: serverDir, env: process.env, stdio: 'inherit' }) },
  { name: 'client', proc: spawn(process.execPath, [viteBin], { cwd: root, env: process.env, stdio: 'inherit' }) },
];

console.log('[dev] client -> http://localhost:5173');
console.log('[dev] API    -> http://localhost:5000/api/health');

let closing = false;
function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  for (const { proc } of children) proc.kill();
  process.exit(code);
}

for (const { name, proc } of children) {
  proc.on('exit', (code) => {
    if (!closing) {
      console.error(`[dev] ${name} exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
