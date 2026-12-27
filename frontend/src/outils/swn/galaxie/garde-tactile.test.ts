// Written from the exit criterion of rouge-kanevas-navigation-univers-7: the 600 ms guard only follows a real touch.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GARDE_TACTILE, suitUnToucher } from './double-toucher.ts';

describe('garde tactile : un clic ne suit un toucher que s’il y a eu un toucher', () => {
  it('la garde est de 600 ms', () => assert.equal(GARDE_TACTILE, 600));
  it('aucun toucher, maintenant = 100 ms : pas rejeté', () => assert.equal(suitUnToucher(null, 100), false));
  it('aucun toucher, maintenant = 0 : pas rejeté', () => assert.equal(suitUnToucher(null, 0), false));
  it('toucher à 1 000 ms, clic à 1 400 ms : rejeté', () => assert.equal(suitUnToucher(1000, 1400), true));
  it('toucher à 1 000 ms, clic à 1 600 ms : pas rejeté (limite exclue)', () => assert.equal(suitUnToucher(1000, 1600), false));
  it('toucher à 1 000 ms, clic à 1 599 ms : rejeté', () => assert.equal(suitUnToucher(1000, 1599), true));
  it('toucher à 0 ms (réel), clic à 100 ms : rejeté', () => assert.equal(suitUnToucher(0, 100), true));
});
