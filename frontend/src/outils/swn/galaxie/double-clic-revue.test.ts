// Written from the exit criterion of rouge-kanevas-carte-rendu-14-double-clic-premier-clic (E-21, B-119), on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hexDuDoubleClic, retenueApresClic } from './double-toucher.ts';

const hex = { q: 3, r: -2 };
const premier = retenueApresClic({ x: 100, y: 100, surCarte: true, hex });

describe('double clic de la souris : le premier clic retient l’hexagone', () => {
  it('un premier clic sur la carte retient l’hexagone et la position', () => assert.deepEqual(premier, { x: 100, y: 100, hex }));
  it('même position : entre dans l’hexagone retenu', () => assert.equal(hexDuDoubleClic(premier, { x: 100, y: 100 }), hex));
  it('10 px : entre (la borne compte)', () => assert.equal(hexDuDoubleClic(premier, { x: 110, y: 100 }), hex));
  it('12 px : n’entre pas', () => assert.equal(hexDuDoubleClic(premier, { x: 112, y: 100 }), null));
  it('la distance est euclidienne : (6,6) passe, (9,9) non', () => {
    assert.equal(hexDuDoubleClic(premier, { x: 106, y: 106 }), hex);
    assert.equal(hexDuDoubleClic(premier, { x: 109, y: 109 }), null);
  });
  it('pas de premier clic : n’entre pas', () => assert.equal(hexDuDoubleClic(null, { x: 100, y: 100 }), null));
  it('un premier clic sur un hexagone vide ne retient rien', () => assert.equal(retenueApresClic({ x: 100, y: 100, surCarte: true, hex: null }), null));
  it('un clic simple hors de la carte remplace la retenue par rien', () => {
    const apres = retenueApresClic({ x: 100, y: 100, surCarte: false, hex });
    assert.equal(apres, null);
    assert.equal(hexDuDoubleClic(apres, { x: 100, y: 100 }), null);
  });
  it('un clic simple sur un autre hexagone remplace la retenue', () => {
    const autre = { q: 7, r: 1 };
    const apres = retenueApresClic({ x: 100, y: 100, surCarte: true, hex: autre });
    assert.equal(hexDuDoubleClic(apres, { x: 100, y: 100 }), autre);
  });
  it('un clic simple sur un hexagone vide remplace une retenue par rien', () => {
    const apres = retenueApresClic({ x: 100, y: 100, surCarte: true, hex: null });
    assert.equal(hexDuDoubleClic(apres, { x: 100, y: 100 }), null);
  });
  it('la retenue ne se modifie pas : la décision est pure, la consommation est celle de l’appelant', () => {
    hexDuDoubleClic(premier, { x: 100, y: 100 });
    assert.deepEqual(premier, { x: 100, y: 100, hex });
  });
});
