// Source test of kanevas-navigation-univers-annexe-battlemap: the battle map no longer carries its own sheet panel (AD-annexe-1);
// a click selects, « Fiche » opens E-43 through `useAnnexe`, and E-28 / E-29 register their view state.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? fichiers(p) : /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}
const racine = new URL('.', import.meta.url).pathname;
const sources = fichiers(racine).map((p) => [p, readFileSync(p, 'utf8')] as const);
const lire = (fin: string) => sources.find(([p]) => p.endsWith(fin))![1];

describe('la battle map et le panneau de fiche d’annexe (source)', () => {
  it('PanneauFiche n’existe plus, ni l’état « fiche » ni ses classes', () => {
    for (const [p, s] of sources) {
      assert.ok(!/PanneauFiche/.test(s), `${p} nomme PanneauFiche`);
      assert.ok(!/jeu-fiche|jeu-barre-fiche/.test(s), `${p} garde une classe du panneau`);
    }
    assert.ok(!/const \[fiche, setFiche\]/.test(lire('table/jeu.tsx')));
  });

  it('aucun fichier de outils/battlemap/ ne lit fiches/${…} ni ne contient « Ouvrir la fiche »', () => {
    for (const [p, s] of sources) {
      assert.ok(!/fiches\/\$\{/.test(s), `${p} lit fiches/\${…}`);
      assert.ok(!s.includes('Ouvrir la fiche'), `${p} contient « Ouvrir la fiche »`);
    }
  });

  it('E-29 : la barre est BarreElement, « Fiche » passe par useAnnexe, le menu des pions dit « Fiche »', () => {
    const jeu = lire('table/jeu.tsx');
    assert.match(jeu, /<BarreElement/);
    assert.match(jeu, /annexe\?\.ouvrir\(/);
    assert.match(jeu, /libelle: 'Fiche', icone: BookOpen/);
  });

  it('E-28 et E-29 enregistrent leur état de vue sous « la battle map »', () => {
    for (const f of ['table/jeu.tsx', 'cartes/index.tsx']) assert.match(lire(f), /useEtatDeVue\(\s*'la battle map'/, f);
  });

  it('E-28 : « Fiche liée » ouvre E-43 par un Bouton « Fiche », jamais un lien vers E-9', () => {
    const p = lire('cartes/proprietes.tsx');
    assert.match(p, /<Bouton icone=\{BookOpen\}.*>Fiche<\/Bouton>/);
    assert.ok(!/react-router/.test(p));
  });
});
