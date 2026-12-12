// formationAuPoint (B-119), written from the exit criterion: a ring between its two orbits, a cloud within the radius of a centre, else null.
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
  it('rend l’anneau entre ses deux orbites, sur les deux bords compris', () => {
    const de = rayonOrbite(2.6), a = rayonOrbite(3.4);
    assert.equal(formationAuPoint(zones, [(de + a) / 2, 0], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [0, -(de + a) / 2], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [de, 0], plan)?.cle, 'c');
    assert.equal(formationAuPoint(zones, [a, 0], plan)?.cle, 'c');
  });
  it('rend null en deçà et au-delà de l’anneau, et au centre', () => {
    assert.equal(formationAuPoint(zones, [rayonOrbite(2.6) - 1, 0], plan), null);
    assert.equal(formationAuPoint(zones, [rayonOrbite(3.4) + 1, 0], plan), null);
    assert.equal(formationAuPoint(zones, [0, 0], plan), null);
  });
  it('un anneau très étroit garde au moins 3 px de largeur', () => {
    const fin = [zone('f', 'anneau', { de: 3, a: 3 })];
    const de = rayonOrbite(3);
    assert.equal(formationAuPoint(fin, [de + 2.5, 0], plan)?.cle, 'f');
    assert.equal(formationAuPoint(fin, [de + 3.5, 0], plan), null);
  });
  it('rend le nuage à moins du rayon (taille × U) de son centre, null au-delà', () => {
    const [cx, cy] = plan(rayonOrbite(6), 3);
    assert.equal(formationAuPoint(zones, [cx, cy], plan)?.cle, 'n');
    assert.equal(formationAuPoint(zones, [cx + U - 1, cy], plan)?.cle, 'n');
    assert.equal(formationAuPoint(zones, [cx + U + 1, cy], plan), null);
  });
  it('un nuage à plusieurs centres répond à chacun, et pas entre eux', () => {
    const n = zone('m', 'nuage', { centres: [[5, 3, 1], [5, 9, 2]] });
    const [x1, y1] = plan(rayonOrbite(5), 3), [x2, y2] = plan(rayonOrbite(5), 9);
    assert.equal(formationAuPoint([n], [x1, y1], plan)?.cle, 'm');
    assert.equal(formationAuPoint([n], [x2 + 1.5 * U, y2], plan)?.cle, 'm');
    assert.equal(formationAuPoint([n], [0, -rayonOrbite(5)], plan), null);
  });
  it('liste vide : null ; au recouvrement, la dernière dessinée l’emporte', () => {
    assert.equal(formationAuPoint([], [10, 10], plan), null);
    const b = zone('b', 'anneau', { de: 2.6, a: 3.4 });
    assert.equal(formationAuPoint([ceinture, b], [rayonOrbite(3), 0], plan)?.cle, 'b');
  });
});
