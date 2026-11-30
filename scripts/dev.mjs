/**
 * Runs the whole app locally with one command: `npm run dev`
 *
 * - legacy/serve.mjs  → static frontend on http://localhost:3210
 * - server/index.js   → REST API on http://localhost:5000
 *
 * The API uses an in-memory MongoDB unless server/.env sets MONGODB_URI,
 * so there is nothing to install or configure to try the app.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = join(root, 'server');
const appDir = join(root, 'legacy');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

if (!existsSync(join(serverDir, 'node_modules'))) {
  console.log('[dev] installing server dependencies...');
  const install = spawn(npm, ['install'], { cwd: serverDir, stdio: 'inherit', shell: process.platform === 'win32' });
  await new Promise((ok, fail) => install.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`npm install failed (${code})`)))));
}

const children = [
  { name: 'app', proc: spawn(process.execPath, ['serve.mjs'], { cwd: appDir, env: { ...process.env, PORT: '3210' }, stdio: 'inherit' }) },
  { name: 'api', proc: spawn(process.execPath, ['index.js'], { cwd: serverDir, env: process.env, stdio: 'inherit' }) },
];

console.log('[dev] frontend -> http://localhost:3210');
console.log('[dev] API      -> http://localhost:5000/api/health');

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
