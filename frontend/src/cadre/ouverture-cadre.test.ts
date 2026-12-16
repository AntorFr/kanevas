// Review tests of kanevas-navigation-univers-ouverture-rapide-cadre: the source rules of the exit criterion
// (the `/` key has one listener, E-44 is mounted by `cadre/` only, the three files name no `/api/` path but `…/fiches?` and never `fetch`).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const RACINE = new URL('..', import.meta.url).pathname;
const sources = (dir = RACINE): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const lire = (p: string) => sansCommentaires(readFileSync(p, 'utf8'));
const nom = (p: string) => relative(RACINE, p);

test('source : la touche « / » n’est écoutée que dans cadre/raccourci.ts', () => {
  const fichiers = sources().filter((p) => /key\s*[=!]==?\s*['"]\/['"]|\bcode\s*===?\s*['"]Slash['"]|\[\s*['"]\/['"]\s*\]/.test(lire(p)));
  assert.deepEqual(fichiers.map(nom), ['cadre/raccourci.ts']);
});

test('source : E-44 n’est montée que par cadre/ (jamais par un écran ni un composant)', () => {
  const montes = sources().filter((p) => /<\s*(PaletteOuverture|OuvertureRapide|MontageOuverture|FournisseurOuverture)\b/.test(lire(p)));
  assert.ok(montes.length >= 2, 'le cadre monte bien E-44');
  for (const p of montes) assert.match(nom(p), /^(cadre\/|Cadre\.tsx$)/, `${nom(p)} monte E-44 hors du cadre`);
  // The provider is mounted once, by the documents frame.
  const cadre = lire(join(RACINE, 'Cadre.tsx'));
  assert.equal((cadre.match(/<FournisseurOuverture>/g) ?? []).length, 1);
  assert.equal((lire(join(RACINE, 'cadre/BarreHaute.tsx')).match(/<MontageOuverture\b/g) ?? []).length, 1);
});

test('source : ouverture.ts, ui/ouverture-rapide.tsx et cadre/OuvertureRapide.tsx ne nomment que …/fiches? et n’appellent pas fetch', () => {
  for (const f of ['cadre/ouverture.ts', 'ui/ouverture-rapide.tsx', 'cadre/OuvertureRapide.tsx']) {
    const src = lire(join(RACINE, f));
    assert.doesNotMatch(src, /\bfetch\s*\(/, f);
    const chemins = src.match(/\/api\/[^'"`\s]*/g) ?? [];
    for (const c of chemins) assert.match(c, /^\/api\/univers\/\$\{universId\}\/fiches\?q=/, `${f} : ${c}`);
  }
});

test('source : la touche « / » ne laisse pas d’écoute hors du cadre documents (le raccourci est monté par Cadre.tsx sous le fournisseur)', () => {
  const cadre = lire(join(RACINE, 'Cadre.tsx'));
  assert.match(cadre, /<FournisseurOuverture>[\s\S]*<Raccourci\s*\/>[\s\S]*<\/FournisseurOuverture>/);
  assert.equal((cadre.match(/useRaccourciRecherche\(\)/g) ?? []).length, 1);
});
