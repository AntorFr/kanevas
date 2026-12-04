// Rules of play by type (B-137): pure, so one test per rule.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decider, FONDU_S, type TypeSon } from './regles';

const types: Record<string, TypeSon> = { m1: 'musique', m2: 'musique', f1: 'fond', f2: 'fond', b1: 'bruitage', b2: 'bruitage' };

test('une musique remplace la musique qui joue, en fondu enchaîné, sans toucher aux fonds', () => {
  const a = decider(types, ['m1', 'f1', 'b1'], { id: 'm2' });
  assert.deepEqual(a, [
    { action: 'arreter', id: 'm1', fondu: FONDU_S },
    { action: 'demarrer', id: 'm2', type: 'musique', boucle: false, fondu: FONDU_S },
  ]);
  assert.equal(FONDU_S, 1.5);
});

test('une musique avec « boucle » boucle ; sans demande elle ne boucle pas', () => {
  const a = decider(types, [], { id: 'm1', boucle: true });
  assert.deepEqual(a, [{ action: 'demarrer', id: 'm1', type: 'musique', boucle: true, fondu: FONDU_S }]);
});

test('deux fonds se superposent, en boucle, et rien n’est arrêté', () => {
  const a = decider(types, ['f1', 'm1'], { id: 'f2', boucle: false });
  assert.deepEqual(a, [{ action: 'demarrer', id: 'f2', type: 'fond', boucle: true, fondu: FONDU_S }]);
});

test('un bruitage joue une fois, tout de suite, par-dessus sans rien couper — même un second bruitage', () => {
  const a = decider(types, ['m1', 'f1', 'b1'], { id: 'b2', boucle: true });
  assert.deepEqual(a, [{ action: 'demarrer', id: 'b2', type: 'bruitage', boucle: false, fondu: 0 }]);
});

test('un second clic sur un son qui joue l’arrête (fondu 1,5 s), quel que soit son type', () => {
  for (const id of ['m1', 'f1', 'b1']) {
    assert.deepEqual(decider(types, [id, 'f2'], { id }), [{ action: 'arreter', id, fondu: FONDU_S }], id);
  }
});

test('un son inconnu ne fait rien', () => {
  assert.deepEqual(decider(types, ['m1'], { id: 'nope' }), []);
  assert.deepEqual(decider({}, [], { id: 'm1' }), []);
});

test('ne modifie pas ses entrées', () => {
  const en = ['m1'];
  decider(types, en, { id: 'm2' });
  assert.deepEqual(en, ['m1']);
});
