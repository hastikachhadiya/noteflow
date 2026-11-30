import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../legacy');

async function htmlFiles(dir = root) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const isLocal = (url) =>
  url && !/^(https?:)?\/\//i.test(url) && !/^(#|mailto:|tel:|javascript:|data:)/i.test(url);

function localRefs(html) {
  const refs = new Set();
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/gi)) refs.add(m[1]);
  for (const m of html.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    if (m[1].startsWith('.')) refs.add(m[1]);
  }
  return [...refs].map((r) => r.split('?')[0].split('#')[0]).filter(isLocal);
}

test('every local asset referenced by the pages exists', async () => {
  const pages = await htmlFiles();
  assert.ok(pages.length >= 10, `expected the app pages, found ${pages.length}`);

  const missing = [];
  for (const page of pages) {
    const html = await readFile(page, 'utf8');
    for (const ref of localRefs(html)) {
      const target = ref.startsWith('/') ? join(root, ref) : resolve(dirname(page), ref);
      try {
        await access(target);
      } catch {
        missing.push(`${page.replace(root, 'legacy')} -> ${ref}`);
      }
    }
  }
  assert.deepEqual(missing, [], `missing files:\n${missing.join('\n')}`);
});

test('every html page is a complete document', async () => {
  const bad = [];
  for (const page of await htmlFiles()) {
    const html = await readFile(page, 'utf8');
    if (!/<html[\s>]/i.test(html) || !/<\/html>/i.test(html)) bad.push(page.replace(root, 'legacy'));
  }
  assert.deepEqual(bad, []);
});

test('all JS modules parse as valid ES modules', async () => {
  const { execFileSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { writeFile, rm } = await import('node:fs/promises');

  const files = (await readdir(join(root, 'js'))).filter((f) => extname(f) === '.js');
  assert.ok(files.length > 10);

  const failures = [];
  for (const file of files) {
    const src = await readFile(join(root, 'js', file), 'utf8');
    const tmp = join(tmpdir(), `noteflow-syntax-${Date.now()}-${file}.mjs`);
    await writeFile(tmp, src);
    try {
      execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
    } catch (err) {
      failures.push(`${file}: ${err.stderr?.toString?.() || err.message}`);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  assert.deepEqual(failures, [], `syntax errors:\n${failures.join('\n')}`);
});

test('inline module scripts parse as valid ES modules', async () => {
  const { execFileSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { writeFile, rm } = await import('node:fs/promises');

  const failures = [];
  for (const page of await htmlFiles()) {
    const html = await readFile(page, 'utf8');
    const scripts = [...html.matchAll(/<script\s+type="module"[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const [i, script] of scripts.entries()) {
      const tmp = join(tmpdir(), `noteflow-inline-${Date.now()}-${i}.mjs`);
      await writeFile(tmp, script[1]);
      try {
        execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
      } catch (err) {
        failures.push(`${page.replace(root, 'legacy')} <script #${i + 1}>: ${err.stderr?.toString?.() || err.message}`);
      } finally {
        await rm(tmp, { force: true });
      }
    }
  }
  assert.deepEqual(failures, [], `syntax errors:\n${failures.join('\n')}`);
});
