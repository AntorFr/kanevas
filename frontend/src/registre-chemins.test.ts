import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
test.after(() => vite.close());

test('fixture : les chemins enregistrés sont exactement ceux de registre-chemins.json (triés)', () => {
  const fixture = JSON.parse(readFileSync(new URL('./registre-chemins.json', import.meta.url), 'utf8')) as string[];
  assert.deepEqual([...fixture], [...fixture].sort());
  assert.deepEqual([...new Set(reg.ecrans.map((e) => e.chemin))].sort(), fixture);
});

test('chaque adresse de la fixture reste servie par un écran (aucune adresse ne change)', () => {
  for (const c of JSON.parse(readFileSync(new URL('./registre-chemins.json', import.meta.url), 'utf8')) as string[]) {
    const adresse = c.replace(/:[a-z]+/g, '1').replace('*', 'x');
    assert.ok(reg.declarationDe(adresse), c);
  }
});
