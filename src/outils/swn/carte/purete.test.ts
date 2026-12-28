// This folder runs in the page too, on a tablet without the server: nothing of the server is reached from it, by any path.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const SWN = resolve(ICI, '..');

test('la carte pure n’atteint ni services, ni base, ni node:, ni le chargeur du cœur, ni l’horloge, ni le hasard', () => {
  const fautes: string[] = [];
  const vus = new Set<string>();
  const suivre = (fichier: string): void => {
    if (vus.has(fichier)) return;
    vus.add(fichier);
    const nom = relative(SWN, fichier);
    const source = readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/\bMath\.random\b|\bcrypto\b|\bDate\b|\bperformance\.now\b|\bprocess\b|\bdocument\b|\bwindow\b/.test(source)) fautes.push(`${nom} : horloge, hasard, processus ou page`);
    for (const [, spec] of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(/g)) {
      if (spec === undefined || !/^\.{1,2}\//.test(spec)) { fautes.push(`${nom} : ${spec ?? 'import()'}`); continue; }
      const cible = resolve(dirname(fichier), spec.replace(/\.js$/, '.ts'));
      if (!/^(carte|regles)\//.test(relative(SWN, cible))) fautes.push(`${nom} : ${spec}`); else suivre(cible);
    }
  };
  for (const f of readdirSync(ICI)) if (f.endsWith('.ts') && !f.endsWith('.test.ts')) suivre(join(ICI, f));
  assert.ok(vus.size >= 12, 'the folder and the rules it calls are read');
  assert.deepEqual(fautes, []);
});
