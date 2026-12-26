import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Each harness is read by its own literal path (AD-sous-systeme-5).
const OUTILLAGES: Record<string, () => string> = {
  'src/routes/monde-lot-ecrans.ts': () => readFileSync('src/routes/monde-lot-ecrans.ts', 'utf8'),
  'src/routes/monde-lot-aventures.ts': () => readFileSync('src/routes/monde-lot-aventures.ts', 'utf8'),
  'src/routes/monde-lot-cartes.ts': () => readFileSync('src/routes/monde-lot-cartes.ts', 'utf8'),
  'src/routes/monde-lot-mediatheque.ts': () => readFileSync('src/routes/monde-lot-mediatheque.ts', 'utf8'),
  'src/routes/serveur-lot-vaisseaux.ts': () => readFileSync('src/routes/serveur-lot-vaisseaux.ts', 'utf8'),
};
const INTERDITS = [/app\.js['"]/, /bouchon\/depart\.js['"]/, /outils\/modules\.js['"]/];

/** Every module specifier of a file, static `from '…'` and dynamic `import('…')` alike. */
function specifieurs(source: string): string[] {
  const noms: string[] = [];
  for (const m of source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)(['"][^'"]+['"])/g)) noms.push(m[1]);
  return noms;
}

describe('shared lot harnesses mount their own subsystem (AD-sous-systeme-3)', () => {
  for (const [chemin, lire] of Object.entries(OUTILLAGES)) {
    test(`${chemin} imports neither app.ts, bouchon/depart.ts nor outils/modules.ts`, () => {
      const noms = specifieurs(lire());
      assert.ok(noms.length > 3, 'the scan must see the imports');
      assert.ok(noms.some((n) => /app-socle\.js/.test(n)), 'mounts through monterApp');
      for (const n of noms) for (const re of INTERDITS) assert.ok(!re.test(n), `${chemin} imports ${n}`);
    });
  }
  test('the scan sees a forbidden dynamic import', () => {
    const noms = specifieurs("const x = (await import('../bouchon/depart.js')).y; import a from '../app.js';");
    assert.equal(noms.filter((n) => INTERDITS.some((re) => re.test(n))).length, 2);
  });
});
