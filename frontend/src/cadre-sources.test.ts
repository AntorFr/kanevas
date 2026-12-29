// kanevas-navigation-univers-menu-cadre — critère de sortie : le cadre ne nomme aucune adresse, l'ancienne barre latérale d'univers n'existe plus.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SRC = import.meta.dirname;
const lire = (f: string) => readFileSync(join(SRC, f), 'utf8');
const fichiers = (d: string): string[] =>
  readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? fichiers(join(d, n)) : [join(d, n)]));

// Un littéral de chaîne (', " ou `) dont le premier caractère est « / », hors lignes d'import / export-from.
function litterauxAdresse(source: string): string[] {
  return source
    .split('\n')
    .filter((l) => !/^\s*(import\b|export\b.*\bfrom\b)/.test(l))
    .flatMap((l) => [...l.matchAll(/(['"`])\/[^'"`]*\1?/g)].map((m) => m[0]))
    .filter((m) => !/^['"`]\/\/?$/.test(m) || true);
}

for (const f of ['Cadre.tsx', 'Barre.tsx', 'App.tsx']) {
  test(`${f} ne nomme aucune adresse (aucun littéral commençant par « / »)`, () => {
    const sans = lire(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    assert.deepEqual(litterauxAdresse(sans), []);
  });
}

test('l’ancienne barre d’univers a disparu : ni items.ts, ni ITEMS_UNIVERS, ni itemsLore sous frontend/src', () => {
  const tous = fichiers(SRC).filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith('cadre-sources.test.ts'));
  assert.ok(tous.length > 50, 'le balayage doit voir le frontend');
  assert.deepEqual(tous.filter((f) => /(^|\/)items\.ts$/.test(f)), []);
  const fautifs = tous.filter((f) => /ITEMS_UNIVERS|itemsLore/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(fautifs, []);
});

test('le détecteur voit un littéral d’adresse (garde-fou du test)', () => {
  assert.deepEqual(litterauxAdresse("const a = '/univers/1';\nimport x from '/x';"), ["'/univers/1'"]);
});
