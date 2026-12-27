// Unit tests of kanevas-navigation-univers-cartes-rendu-retour (AD-cartes-rendu-6), written from its exit criterion: the key of a
// selection of both maps, both ways (an unknown key is dropped). `EtatVue.modeJoueur` is in `cadre/retour-barre.test.ts`
// (`retour.ts` needs a bundler: it is read in the browser).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { clesDeSelectionGalaxie, clesDeSelectionSysteme, selectionGalaxieDesCles, selectionSystemeDesCles } from './etat-vue-cartes.ts';

describe('E-21 : clé ↔ sélection', () => {
  const paires = [
    [{ k: 'systeme', cle: 'port-sel' }, 'systeme:port-sel'],
    [{ k: 'genere', q: -3, r: 12 }, 'genere:-3,12'],
    [{ k: 'genere', q: 0, r: 0 }, 'genere:0,0'],
    [{ k: 'route', id: 7 }, 'route:7'],
    [{ k: 'zone', cle: 'marches' }, 'zone:marches'],
  ] as const;
  for (const [selection, cle] of paires) {
    test(`${cle} dans les deux sens`, () => {
      assert.deepEqual(clesDeSelectionGalaxie(selection), [cle]);
      assert.deepEqual(selectionGalaxieDesCles([cle]), selection);
    });
  }
  test('rien de choisi : aucune clé, et aucune clé : rien', () => {
    assert.deepEqual(clesDeSelectionGalaxie(null), []);
    assert.equal(selectionGalaxieDesCles([]), null);
  });
  test('une clé inconnue ou mal formée est ignorée sans erreur', () => {
    for (const c of ['corps:p0', 'element:x', 'planete:p0', 'route:abc', 'route:-1', 'route:', 'genere:1', 'genere:a,b', 'genere:1,2,3', 'systeme:', 'systeme', ':x', '']) {
      assert.equal(selectionGalaxieDesCles([c]), null, c);
    }
    assert.deepEqual(selectionGalaxieDesCles(['planete:p0', 'zone:z']), { k: 'zone', cle: 'z' });
  });
});

describe('E-23 : clé ↔ sélection', () => {
  const connus = { corps: new Set(['p0', 'soleil']), element: new Set(['gare']), zone: new Set(['nuage']) };
  const rien = { corps: null, element: null, zone: null };
  const paires = [
    [{ ...rien, corps: 'p0' }, 'corps:p0'],
    [{ ...rien, element: 'gare' }, 'element:gare'],
    [{ ...rien, zone: 'nuage' }, 'zone:nuage'],
  ] as const;
  for (const [selection, cle] of paires) {
    test(`${cle} dans les deux sens`, () => {
      assert.deepEqual(clesDeSelectionSysteme(selection), [cle]);
      assert.deepEqual(selectionSystemeDesCles([cle], connus), selection);
    });
  }
  test('rien de choisi : aucune clé', () => {
    assert.deepEqual(clesDeSelectionSysteme(rien), []);
    assert.deepEqual(selectionSystemeDesCles([], connus), rien);
  });
  test('une clé absente de la lecture (supprimée ou cachée) ou d’un autre genre est ignorée', () => {
    for (const c of ['corps:disparu', 'element:p0', 'zone:gare', 'systeme:port-sel', 'route:1', 'corps:', 'constructor:x', '__proto__:x']) {
      assert.deepEqual(selectionSystemeDesCles([c], connus), rien, c);
    }
  });
});
