// Source-scan guard (docs/donnees.md « Who reads and writes »): only `services/assistant/elements.ts` names `elements_agentiques*`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const racine = resolve('src'); // the folder it scans, named by a literal (AD-sous-systeme-5)

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fichiers(p);
    return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

test('un seul lecteur et écrivain de elements_agentiques*', () => {
  const hors = fichiers(racine)
    .filter((p) => !p.endsWith(join('services', 'assistant', 'elements.ts')))
    .filter((p) => readFileSync(p, 'utf8').includes('elements_agentiques'));
  assert.deepEqual(hors, []);
});
