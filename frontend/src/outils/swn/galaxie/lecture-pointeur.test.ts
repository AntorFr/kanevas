// The reading under the pointer of the system map, as the reference writes it (carte-allure, systeme.html): literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lecturePointeur } from './systeme-libelles.ts';

describe('lecturePointeur', () => {
  it('orbite au dixième, heure au quart', () => {
    assert.equal(lecturePointeur(2.43, 3.2), 'orbite 2,4 · 3 h 15');
    assert.equal(lecturePointeur(2, 3.6), 'orbite 2 · 3 h 30');
    assert.equal(lecturePointeur(5.06, 9.9), 'orbite 5,1 · 10 h');
  });
  it('0 h et 11 h 55 se lisent 12 h', () => {
    assert.equal(lecturePointeur(1, 0), 'orbite 1 · 12 h');
    assert.equal(lecturePointeur(1, 11.92), 'orbite 1 · 12 h');
  });
  it('suivie de ce qui est sous le pointeur', () => {
    assert.equal(lecturePointeur(3, 6, 'Astre'), 'orbite 3 · 6 h · Astre');
    assert.equal(lecturePointeur(3, 6, null), 'orbite 3 · 6 h');
  });
});
