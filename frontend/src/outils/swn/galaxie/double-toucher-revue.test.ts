// Written from the exit criterion of kanevas-carte-rendu-apercus-galaxie-panneau (CG-14), on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { estDoubleToucher } from './double-toucher.ts';

const a = { t: 1000, x: 100, y: 100 };

describe('double toucher : deux appuis en 350 ms et 10 px', () => {
  it('accepte deux appuis à 300 ms et 8 px', () => assert.equal(estDoubleToucher(a, { t: 1300, x: 108, y: 100 }), true));
  it('refuse 400 ms', () => assert.equal(estDoubleToucher(a, { t: 1400, x: 100, y: 100 }), false));
  it('refuse 12 px', () => assert.equal(estDoubleToucher(a, { t: 1100, x: 112, y: 100 }), false));
  it('la distance est euclidienne : (6,6) = 8,5 px passe, (9,9) = 12,7 px non', () => {
    assert.equal(estDoubleToucher(a, { t: 1100, x: 106, y: 106 }), true);
    assert.equal(estDoubleToucher(a, { t: 1100, x: 109, y: 109 }), false);
  });
  it('sans appui précédent, refuse', () => assert.equal(estDoubleToucher(null, a), false));
  it('refuse un second appui antérieur au premier', () => assert.equal(estDoubleToucher(a, { t: 900, x: 100, y: 100 }), false));
  it('les bornes 350 ms et 10 px comptent, 351 ms et 11 px non', () => {
    assert.equal(estDoubleToucher(a, { t: 1350, x: 110, y: 100 }), true);
    assert.equal(estDoubleToucher(a, { t: 1351, x: 100, y: 100 }), false);
    assert.equal(estDoubleToucher(a, { t: 1100, x: 111, y: 100 }), false);
  });
});
