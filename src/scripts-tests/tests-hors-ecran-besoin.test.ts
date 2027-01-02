// Besoin « kanevas-tests-hors-ecran » (R25 : l'effet par sa porte, l'affichage à l'écran), relu depuis la fiche :
//  - chaque test d'écran est classé (affichage / effet / les deux) dans l'inventaire du dépôt ;
//  - aucun attendu d'affichage n'est retiré : seul un test « effet » (dont la porte hors écran existe) disparaît.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
// @ts-expect-error plain .mjs module shared with the scripts (no declaration file)
import * as inventaire from '../../scripts/inventaire-ecrans.mjs';

type Ligne = { fichier: string; test: string; classe: string; porte: string; decision: string };
const { lignesInventaire, titresDeTests } = inventaire as {
  lignesInventaire: (m: string) => Ligne[];
  titresDeTests: (s: string) => string[];
};

const lire = (f: string): string => readFileSync(f, 'utf8');
const lots = readdirSync('docs/guides/tests-ecran').filter((f) => /^lot-.*\.md$/.test(f)).sort();
const lignes: Ligne[] = lots.flatMap((f) => lignesInventaire(lire(`docs/guides/tests-ecran/${f}`)));
const decision = (l: Ligne): string => l.decision.split(/[ —]/)[0];
// Un titre est « encore à l'écran » s'il est déclaré en littéral (describe/test/it ou le helper `cas`), ou, pour un test
// engendré par une boucle ou un helper, si son dernier segment figure entre guillemets dans le fichier.
const HELPERS = /(?<![.\w$])cas\(\s*(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const declare = (l: Ligne): boolean => {
  if (!existsSync(l.fichier)) return false;
  const src = lire(l.fichier);
  const titres = [...titresDeTests(src), ...[...src.matchAll(HELPERS)].map((m) => m[2].replace(/\\(['"`\\])/g, '$1'))];
  if (titres.some((t) => l.test === t || l.test.endsWith(` > ${t}`))) return true;
  const dernier = l.test.split(' > ').pop()!;
  return [`'${dernier}'`, `"${dernier}"`, `\`${dernier}\``].some((q) => src.includes(q));
};

describe('tests d’écran hors écran (R25) : inventaire des lots', () => {
  test('chaque ligne a une classe et une décision du vocabulaire de la règle', () => {
    assert.ok(lignes.length > 0);
    for (const l of lignes) {
      assert.ok(['affichage', 'effet', 'les deux'].includes(l.classe), `${l.fichier}: classe « ${l.classe} »`);
      assert.ok(['gardé', 'allégé', 'retiré', 'scindé'].includes(decision(l)), `${l.fichier}: « ${l.test} » décision « ${l.decision} »`);
    }
  });

  test('la décision dit vrai : « retiré » = plus déclaré à l’écran, les autres = encore déclaré ; aucun affichage n’est retiré', () => {
    const fautes = lignes
      .filter((l) => (decision(l) === 'retiré') === declare(l))
      .map((l) => `${l.fichier}: « ${l.test} » (${decision(l)}, déclaré: ${declare(l)})`);
    fautes.push(...lignes.filter((l) => l.classe !== 'effet' && decision(l) === 'retiré').map((l) => `${l.fichier}: « ${l.test} » (${l.classe}, retiré)`));
    assert.deepEqual(fautes, []);
  });
});
