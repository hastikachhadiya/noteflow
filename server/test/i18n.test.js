import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../legacy');

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else out.push(full);
  }
  return out;
}

test('every translation key used by the UI exists in the dictionary', async () => {
  const i18n = await readFile(join(root, 'js', 'i18n.js'), 'utf8');
  const defined = new Set([...i18n.matchAll(/^\s{4}'([a-zA-Z0-9_.]+)':/gm)].map((m) => m[1]));
  assert.ok(defined.size > 100, `parsed only ${defined.size} keys`);

  const files = (await walk(root)).filter((f) => f.endsWith('.html') || f.endsWith('.js'));
  const missing = new Set();
  for (const file of files) {
    const src = await readFile(file, 'utf8');
    const refs = [
      ...[...src.matchAll(/data-i18n(?:-placeholder|-aria)?="([^"]+)"/g)].map((m) => m[1]),
      ...[...src.matchAll(/\bt\(\s*'([^']+)'/g)].map((m) => m[1]),
    ];
    for (const key of refs) {
      if (!defined.has(key) && !key.includes('${')) missing.add(`${key} (${file.replace(root, 'legacy')})`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('dictionary has no duplicate keys', async () => {
  const i18n = await readFile(join(root, 'js', 'i18n.js'), 'utf8');
  const keys = [...i18n.matchAll(/^\s{4}'([a-zA-Z0-9_.]+)':/gm)].map((m) => m[1]);
  const seen = new Set();
  const dupes = new Set();
  for (const key of keys) {
    if (seen.has(key)) dupes.add(key);
    seen.add(key);
  }
  assert.deepEqual([...dupes], []);
});
