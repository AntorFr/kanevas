// Source test of kanevas-navigation-univers-annexe-cartes (E-11, AD-annexe-6): the map carries no sheet link of its own,
// every role selects through a button, the fiche opens through `useAnnexe`, the exits to E-9 through `ouvrirFiche`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const ecrans = new URL('..', import.meta.url).pathname;
/** `ecrans/carte*` : the files `carte*.tsx`/`carte*.css` and every file of `ecrans/carte/`. */
function fichiersCarte(): [string, string][] {
  const dir = join(ecrans, 'carte');
  const propres = readdirSync(ecrans).filter((n) => /^carte[^/]*\.(tsx?|css)$/.test(n) && !/\.test\./.test(n)).map((n) => join(ecrans, n));
  const sous = readdirSync(dir).filter((n) => /\.(tsx?|css)$/.test(n) && !/\.test\./.test(n)).map((n) => join(dir, n));
  return [...propres, ...sous].map((p) => [p, readFileSync(p, 'utf8')]);
}
const sources = fichiersCarte();
const lire = (fin: string) => sources.find(([p]) => p.endsWith(fin))![1];

describe('E-11 et le panneau de fiche d’annexe (source)', () => {
  it('on lit les fichiers de la carte', () => {
    assert.ok(sources.length >= 8, sources.map(([p]) => p).join(', '));
    assert.ok(sources.some(([p]) => p.endsWith('carte.tsx')) && sources.some(([p]) => p.endsWith('cadre-graphe.tsx')));
  });

  it('aucun fichier ecrans/carte* ne contient « Ouvrir la fiche »', () => {
    for (const [p, s] of sources) assert.ok(!s.includes('Ouvrir la fiche'), `${p} contient « Ouvrir la fiche »`);
  });

  it('le cadre illustré et le graphe n’ont plus de lien : un bouton sélectionnable pour tout rôle', () => {
    for (const f of ['cadre-illustre.tsx', 'cadre-graphe.tsx']) {
      const s = lire(f);
      assert.ok(!/<Link\b|from 'react-router-dom'|adresseFiche/.test(s), `${f} garde un lien vers la fiche`);
      assert.ok(/aria-pressed=/.test(s), `${f} : pas d’aria-pressed`);
    }
  });

  it('la barre est BarreElement ; .carte-panneau et BarreSelection n’existent plus ; « Fiche » passe par useAnnexe', () => {
    const c = lire('/carte.tsx');
    assert.ok(/<BarreElement\b/.test(c) && /useAnnexe\(\)/.test(c) && /annexe\?\.ouvrir\(/.test(c));
    assert.ok(!/BarreSelection/.test(c));
    for (const [p, s] of sources) assert.ok(!/carte-panneau/.test(s), `${p} garde .carte-panneau`);
  });

  it('les sorties vers E-9 partent par ouvrirFiche (LienFiche), et la carte enregistre « la carte » par useEtatDeVue', () => {
    assert.ok(/ouvrirFiche\(/.test(lire('lien-fiche.tsx')));
    for (const f of ['/carte.tsx', 'rattache.tsx']) assert.ok(/LienFiche/.test(lire(f)), `${f} : un lien direct vers la fiche`);
    for (const [p, s] of sources) assert.ok(!/<Link\b[^>]*adresseFiche/.test(s), `${p} : <Link> vers la fiche`);
    assert.ok(/useEtatDeVue\(\s*'la carte'/.test(lire('/carte.tsx')));
  });
});
