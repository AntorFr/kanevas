// formationAuPoint (B-119), written from the exit criterion, amended by carte-allure (the reference's targets): a ring within 0.08 orbit
// of its two orbits, a cloud within 0.8 of a centre's radius, else null.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formationAuPoint, rayonOrbite, U, type ZonePlacee } from './carte-geometrie.ts';
import type { FormationSysteme } from './types.ts';

// 12 at the top, clockwise, as the core's plan.
const plan = (r: number, h: number): [number, number] => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };
const zone = (cle: string, forme: 'anneau' | 'nuage', parametres: Record<string, unknown>): ZonePlacee =>
  ({ cle, forme, nom: cle, formation: { cle, forme, nom: cle, parametres } as unknown as FormationSysteme, ancre: [0, 0] });

const ceinture = zone('c', 'anneau', { de: 2.6, a: 3.4 });
const nuage = zone('n', 'nuage', { orbite: 6, heure: 3 });
const zones = [ceinture, nuage];

describe('formationAuPoint', () => {
  it('rend l’anneau entre ses deux orbites, et jusqu’à 0,08 orbite au-delà de chaque bord', () => {
    const de = rayonOrbite(2.6), a = rayonOrbite(3.4);
    assert.equal(formationAuPoint(zones, [(de + a) / 2, 0], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [0, -(de + a) / 2], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [rayonOrbite(2.53), 0], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [rayonOrbite(3.47), 0], plan)?.cle, 'c');
  });
  it('rend null au-delà de 0,08 orbite des bords, et au centre', () => {
    assert.equal(formationAuPoint(zones, [rayonOrbite(2.5), 0], plan), null);
    assert.equal(formationAuPoint(zones, [rayonOrbite(3.5), 0], plan), null);
    assert.equal(formationAuPoint(zones, [0, 0], plan), null);
  });
  it('un anneau très étroit se touche à 0,08 orbite de part et d’autre', () => {
    const fin = [zone('f', 'anneau', { de: 3, a: 3 })];
    assert.equal(formationAuPoint(fin, [rayonOrbite(3.07), 0], plan)?.cle, 'f');
    assert.equal(formationAuPoint(fin, [rayonOrbite(3.09), 0], plan), null);
  });
  it('rend le nuage à moins de 0,8 × son rayon (taille × U) de son centre, null au-delà', () => {
    const [cx, cy] = plan(rayonOrbite(6), 3);
    assert.equal(formationAuPoint(zones, [cx, cy], plan)?.cle, 'n');
    assert.equal(formationAuPoint(zones, [cx + 0.8 * U - 1, cy], plan)?.cle, 'n');
    assert.equal(formationAuPoint(zones, [cx + 0.8 * U + 1, cy], plan), null);
  });
  it('un nuage à plusieurs centres répond à chacun, et pas entre eux', () => {
    const n = zone('m', 'nuage', { centres: [[5, 3, 1], [5, 9, 2]] });
    const [x1, y1] = plan(rayonOrbite(5), 3), [x2, y2] = plan(rayonOrbite(5), 9);
    assert.equal(formationAuPoint([n], [x1, y1], plan)?.cle, 'm');
    assert.equal(formationAuPoint([n], [x2 + 1.5 * U, y2], plan)?.cle, 'm');
    assert.equal(formationAuPoint([n], [x2 + 1.7 * U, y2], plan), null);
    assert.equal(formationAuPoint([n], [0, -rayonOrbite(5)], plan), null);
  });
  it('liste vide : null ; au recouvrement, la dernière dessinée l’emporte', () => {
    assert.equal(formationAuPoint([], [10, 10], plan), null);
    const b = zone('b', 'anneau', { de: 2.6, a: 3.4 });
    assert.equal(formationAuPoint([ceinture, b], [rayonOrbite(3), 0], plan)?.cle, 'b');
  });
});
