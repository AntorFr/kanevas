import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POINTS_MAX, schemaPose } from '../../../../../../src/outils/swn/seance/carte-montree';
import { pointageDe } from './memoire';
import { lireTrace, type Point } from './pointage';

const cercle = (n: number, rayon: number): Point[] => Array.from({ length: n }, (_, i) => ({ x: 300 + rayon * Math.cos((2 * Math.PI * i) / n), y: 200 + rayon * Math.sin((2 * Math.PI * i) / n) }));

test('le doigt : un toucher qui tremble pose un repère, un tour dessine une région, un aller-retour ne dit rien', () => {
  assert.equal(lireTrace([]), null);
  assert.deepEqual(lireTrace([{ x: 10, y: 20 }, { x: 14, y: 26 }]), { repere: { x: 10, y: 20 } });
  assert.equal(lireTrace([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }, { x: 100, y: 0 }]), null);
  const lu = lireTrace(cercle(60, 80));
  assert.ok(lu && 'region' in lu && lu.region.length > 20);
});

test('une région dessinée longtemps tient dans ce que le message accepte', () => {
  const lu = lireTrace(cercle(3000, 4000));
  assert.ok(lu && 'region' in lu && lu.region.length <= POINTS_MAX);
  const pose = { galaxie: 1, systeme: null, vue: null, choisi: null, calques: { noms: true, routes: true, etoiles: true, zones: {} }, pointage: { repere: null, region: lu.region.map((p) => [p.x, p.y]) } };
  assert.ok(schemaPose.safeParse(pose).success);
});

test('ce qui est montré du doigt reste sur son lieu', () => {
  const doigts = { regions: { galaxie: [[0, 0], [1, 0], [0, 1]] as [number, number][] }, repere: { lieu: '1/3,2', x: 5, y: 6 }, n: 4 };
  assert.deepEqual(pointageDe(doigts, 'galaxie'), { region: doigts.regions.galaxie, repere: null });
  assert.deepEqual(pointageDe(doigts, '1/3,2'), { region: null, repere: { n: 4, x: 5, y: 6 } });
  assert.equal(pointageDe(doigts, 'ailleurs'), null);
});
