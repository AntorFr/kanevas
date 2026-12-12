// Rules of play by mode (B-137, B-139, AD-table-2): pure, so one test per rule. The mode is `entree.lecture ?? son.type`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decider, FONDU_S, gainEffectif, gainEffectifDb, type EnCours, type Mode } from './regles';

const m = (cle: string, mode: Mode): EnCours => ({ cle, mode });
const dem = (cle: string, mode: Mode, boucle = false, gainDb = 0) => ({ cle, mode, boucle, gainDb });

test('une musique remplace chaque musique qui joue, en fondu enchaîné, sans toucher aux fonds ni aux bruitages', () => {
  const a = decider([m('m1', 'musique'), m('m3', 'musique'), m('f1', 'fond'), m('b1', 'bruitage')], dem('m2', 'musique'));
  assert.deepEqual(a, [
    { action: 'arreter', cle: 'm1', fondu: FONDU_S },
    { action: 'arreter', cle: 'm3', fondu: FONDU_S },
    { action: 'demarrer', cle: 'm2', mode: 'musique', boucle: false, gainDb: 0, fondu: FONDU_S },
  ]);
  assert.equal(FONDU_S, 1.5);
});

test('une musique boucle seulement si l’entrée le demande', () => {
  assert.equal((decider([], dem('m', 'musique', true))[0] as { boucle: boolean }).boucle, true);
  assert.equal((decider([], dem('m', 'musique', false))[0] as { boucle: boolean }).boucle, false);
});

test('deux fonds se superposent, en boucle, même sans « boucle », et rien n’est arrêté', () => {
  const a = decider([m('f1', 'fond'), m('m1', 'musique')], dem('f2', 'fond', false));
  assert.deepEqual(a, [{ action: 'demarrer', cle: 'f2', mode: 'fond', boucle: true, gainDb: 0, fondu: FONDU_S }]);
});

test('un bruitage joue une fois par-dessus sans rien couper, « boucle » ignorée, même un second bruitage', () => {
  const a = decider([m('m1', 'musique'), m('f1', 'fond'), m('b1', 'bruitage')], dem('b2', 'bruitage', true));
  assert.deepEqual(a, [{ action: 'demarrer', cle: 'b2', mode: 'bruitage', boucle: false, gainDb: 0, fondu: FONDU_S }]);
});

test('le mode l’emporte : un bruitage réglé sur fond boucle, un fond réglé sur bruitage joue une fois', () => {
  // the caller passes the mode (`lecture ?? type`): a sound typed bruitage played as fond
  assert.equal((decider([], dem('x', 'fond', false))[0] as { boucle: boolean }).boucle, true);
  assert.equal((decider([], dem('y', 'bruitage', true))[0] as { boucle: boolean }).boucle, false);
  // and it follows the mode when stopping others: a music-mode sound replaces a music-mode one
  const a = decider([m('s', 'musique')], dem('t', 'musique'));
  assert.deepEqual(a.map((x) => x.action), ['arreter', 'demarrer']);
  // a sound that plays in fond mode is not stopped by a music
  assert.deepEqual(decider([m('s', 'fond')], dem('t', 'musique')).map((x) => x.action), ['demarrer']);
});

test('un second clic sur un son qui joue l’arrête (fondu 1,5 s), quel que soit son mode, et ne démarre rien', () => {
  for (const mode of ['musique', 'fond', 'bruitage'] as const) {
    assert.deepEqual(decider([m('s', mode), m('f2', 'fond')], dem('s', mode, true)), [{ action: 'arreter', cle: 's', fondu: FONDU_S }], mode);
  }
});

test('le gain de l’entrée est porté par le démarrage', () => {
  assert.equal((decider([], dem('a', 'fond', false, -4))[0] as { gainDb: number }).gainDb, -4);
});

test('ne modifie pas ses entrées', () => {
  const en = [m('m1', 'musique')];
  decider(en, dem('m2', 'musique'));
  assert.deepEqual(en, [m('m1', 'musique')]);
});

test('gain effectif : (mesure + gain d’entrée) en dB, fois le volume du type et le général', () => {
  assert.equal(gainEffectifDb(-3, 5), 2);
  assert.equal(gainEffectifDb(null, 5), 5);
  assert.equal(gainEffectifDb(-3, undefined), -3);
  const g = gainEffectif({ gainMesure: -6, gainDb: 6, volumeType: 0.5, volumeGeneral: 0.5 });
  assert.ok(Math.abs(g - 0.25) < 1e-12);
  const h = gainEffectif({ gainMesure: -10, gainDb: -10, volumeType: 1, volumeGeneral: 1 });
  assert.ok(Math.abs(h - 0.1) < 1e-12);
  assert.equal(gainEffectif({ volumeType: 0, volumeGeneral: 1 }), 0);
});
