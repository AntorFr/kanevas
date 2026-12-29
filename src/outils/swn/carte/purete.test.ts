// This folder runs in the page too, on a tablet without the server: nothing of the server is reached from it, by any path.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';

test('la carte pure n’atteint ni services, ni base, ni node:, ni le chargeur du cœur, ni l’horloge, ni le hasard', () => {
  const fautes: string[] = [];
  // Names under `src/outils/swn/`: the files of this folder, then what they import, as it is met.
  const noms = readdirSync('src/outils/swn/carte').filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `carte/${f}`);
  for (const nom of noms) {
    const source = readFileSync(posix.join('src/outils/swn', nom), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/\bMath\.random\b|\bcrypto\b|\bDate\b|\bperformance\.now\b|\bprocess\b|\bdocument\b|\bwindow\b/.test(source)) fautes.push(`${nom} : horloge, hasard, processus ou page`);
    for (const [, spec] of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(/g)) {
      if (spec === undefined || !/^\.{1,2}\//.test(spec)) { fautes.push(`${nom} : ${spec ?? 'import()'}`); continue; }
      const cible = posix.join(posix.dirname(nom), spec.replace(/\.js$/, '.ts'));
      if (!/^(carte|regles)\//.test(cible)) fautes.push(`${nom} : ${spec}`); else if (!noms.includes(cible)) noms.push(cible);
    }
  }
  assert.ok(noms.length >= 12, 'the folder and the rules it calls are read');
  assert.deepEqual(fautes, []);
});
