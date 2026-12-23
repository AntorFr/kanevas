// Written from the exit criterion of kanevas-carte-rendu-apercus-galaxie-voisins (E-21, B-119, AD-apercus-1), on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { voisinsDefinis } from './panneau-logique.ts';

const sys = (cle: string, nom: string, q: number, r: number) => ({ cle, nom, q, r });

describe('voisinsDefinis : les systèmes définis les plus proches d’un hexagone', () => {
  it('trie par distance en cases (hexagones) : (0,0) → (3,0)=3, (0,1)=1, (2,-2)=2', () => {
    const v = voisinsDefinis({ q: 0, r: 0 }, [sys('c', 'Cé', 3, 0), sys('a', 'Alpha', 0, 1), sys('b', 'Bêta', 2, -2)]);
    assert.deepEqual(v, [
      { cle: 'a', nom: 'Alpha', distance: 1 },
      { cle: 'b', nom: 'Bêta', distance: 2 },
      { cle: 'c', nom: 'Cé', distance: 3 },
    ]);
  });

  it('la distance est celle de la grille hexagonale, pas euclidienne : (2,-2) est à 2 cases, (2,2) à 4', () => {
    const v = voisinsDefinis({ q: 0, r: 0 }, [sys('x', 'X', 2, 2), sys('y', 'Y', 2, -2)]);
    assert.deepEqual(v.map((s) => [s.nom, s.distance]), [['Y', 2], ['X', 4]]);
  });

  it('à distance égale, par nom', () => {
    const v = voisinsDefinis({ q: 0, r: 0 }, [sys('z', 'Zeta', 2, 0), sys('a', 'Alpha', 0, 2), sys('m', 'Mu', -2, 0)]);
    assert.deepEqual(v.map((s) => s.nom), ['Alpha', 'Mu', 'Zeta']);
  });

  it('4 au plus, comme la référence : sur 7 systèmes, les 4 plus proches, les autres écartés', () => {
    const tous = [1, 2, 3, 4, 5, 6, 7].map((d) => sys(`s${d}`, `S${d}`, d, 0));
    const v = voisinsDefinis({ q: 0, r: 0 }, [...tous].reverse());
    assert.deepEqual(v.map((s) => s.cle), ['s1', 's2', 's3', 's4']);
  });

  it('exactement 4 systèmes : tous rendus ; 6 à égalité de distance : coupe par nom', () => {
    const quatre = [1, 2, 3, 4].map((d) => sys(`s${d}`, `S${d}`, d, 0));
    assert.equal(voisinsDefinis({ q: 0, r: 0 }, quatre).length, 4);
    const six = ['F', 'E', 'D', 'C', 'B', 'A'].map((n, i) => sys(`k${i}`, n, 3, 0));
    assert.deepEqual(voisinsDefinis({ q: 0, r: 0 }, six).map((s) => s.nom), ['A', 'B', 'C', 'D']);
  });

  it('aucun système chargé : liste vide', () => {
    assert.deepEqual(voisinsDefinis({ q: 4, r: -2 }, []), []);
  });

  it('accepte tout itérable (les valeurs d’une Map) et ne lit que ce qu’on lui donne', () => {
    const m = new Map([['a', sys('a', 'Alpha', 1, 0)]]);
    assert.deepEqual(voisinsDefinis({ q: 0, r: 0 }, m.values()), [{ cle: 'a', nom: 'Alpha', distance: 1 }]);
  });

  it('un système sur l’hexagone même est à 0 case et passe en premier', () => {
    const v = voisinsDefinis({ q: 2, r: 2 }, [sys('b', 'B', 3, 2), sys('a', 'A', 2, 2)]);
    assert.deepEqual(v.map((s) => [s.cle, s.distance]), [['a', 0], ['b', 1]]);
  });
});
