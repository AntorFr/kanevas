import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compterHasard } from '../../../../../../src/outils/table/seance/hasard';
import { hasardDuNavigateur, jetonDeGeste, type SourceOctets } from './hasard';

/** A generator that gives the same byte everywhere. */
const partout = (o: number): SourceOctets => ({ getRandomValues: (t) => t.fill(o) });

test('le hasard de la page tient les bornes du noyau, du plus petit tirage au plus grand', () => {
  assert.equal(hasardDuNavigateur(partout(0)).reel(), 0);
  assert.equal(hasardDuNavigateur(partout(255)).reel(), 1 - 2 ** -48);
  assert.equal(hasardDuNavigateur(partout(128)).reel(), 0x808080808080 / 2 ** 48);
  assert.deepEqual([0, 9, 10, 31, 32, 255].map((o) => hasardDuNavigateur(partout(o)).cle()), ['0', '9', 'a', 'v', '0', 'v'].map((c) => c.repeat(12)));
});

test('les noms tirés passent le contrôle du noyau et ne se répètent pas, avec le générateur du navigateur comme sans lui', () => {
  for (const source of [globalThis.crypto as SourceOctets, undefined]) {
    // The core throws on a name or a number out of its bounds.
    const compte = compterHasard(hasardDuNavigateur(source));
    const noms = new Set(Array.from({ length: 500 }, () => compte.hasard.cle()));
    assert.equal(noms.size, 500);
    const faces = new Set(Array.from({ length: 500 }, () => Math.floor(compte.hasard.reel() * 6) + 1));
    assert.deepEqual([...faces].sort(), [1, 2, 3, 4, 5, 6]);
  }
});

test('le jeton d’un geste tient dans les bornes de la route', () => {
  const jeton = jetonDeGeste(hasardDuNavigateur());
  assert.match(jeton, /^[0-9a-v]{24}$/);
});
