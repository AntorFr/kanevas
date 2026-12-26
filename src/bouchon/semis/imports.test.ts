import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SEMIS = 'src/bouchon/semis'; // the one folder this test reads (AD-sous-systeme-5)
const ICI = dirname(fileURLToPath(import.meta.url));
// Import prefixes, written as patterns: they are not folders the test reads.
const AUTORISES = [/^\.\.\/\.\.\/services\//, /^\.\.\/\.\.\/db\//, /^\.\.\/\.\.\/config\//, /^\.\.\/\.\.\/core\//, /^\.\//, /^node:/];

/** Each seed imports only what AD-sous-systeme-4 allows, and never the list of every module. */
test('semis : chaque fichier n\'importe que des services, db, config, core, ses frères et le module de son outil', () => {
  assert.ok(ICI.endsWith(SEMIS), 'the test sits in the folder it reads');
  const fichiers = readdirSync(ICI).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  assert.ok(fichiers.length >= 10);
  for (const f of fichiers) {
    const source = readFileSync(join(ICI, f), 'utf8');
    for (const m of source.matchAll(/(?:from|import\()\s*'([^']+)'/g)) {
      const cible = m[1]!;
      assert.ok(!/outils\/modules(\.js)?$/.test(cible), `${f} importe modules.ts : ${cible}`);
      const outil = /^\.\.\/\.\.\/outils\/(registre|[a-z-]+\/index)\.js$/.test(cible);
      assert.ok(outil || AUTORISES.some((p) => p.test(cible)), `${f} importe hors périmètre : ${cible}`);
    }
  }
});
