import assert from 'node:assert/strict';
import { test } from 'node:test';

// What the reader adds to the readings of the server: everything it knows by name, at each level. The readings themselves are
// compared with the server's in `src/services/swn/paquet-carte.test.ts`.
import { chargerModule } from '../../../wasm/charger.js';
import type { CoeurCarte } from './coeur.js';
import { CARTE_EXEMPLE, MOTS_CACHES } from './exemples/carte-exemple.js';
import { lecteurCarte } from './lecteur.js';
import { FORMAT_CARTE, lirePaquetCarte } from './paquet.js';

const coeur = await chargerModule<CoeurCarte>('coeur');
const galaxie = CARTE_EXEMPLE.galaxies[0]!;

test('le répertoire est ce que les blocs de toute la galaxie nomment, à chaque niveau', () => {
  for (const niveau of ['mj', 'joueur'] as const) {
    const l = lecteurCarte(coeur, galaxie, niveau)!;
    const { systemes, routes, zones } = l.repertoire();
    const vus = { systemes: new Map<number, unknown>(), routes: new Map<number, unknown>(), zones: new Map<number, unknown>() };
    for (let by = -4; by <= 4; by++) for (let bx = -4; bx <= 4; bx++) {
      const b = l.blocs({ bx, by }, { bx, by })!;
      for (const s of b.systemes) vus.systemes.set(s.id, s);
      for (const r of b.routes) vus.routes.set(r.id, r);
      for (const z of b.zones) vus.zones.set(z.id, z);
    }
    const parId = (m: Map<number, unknown>) => [...m].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    assert.deepEqual([systemes, routes, zones], [parId(vus.systemes), parId(vus.routes), parId(vus.zones)], niveau);
    if (niveau === 'joueur') for (const mot of MOTS_CACHES) assert.ok(!JSON.stringify({ systemes, routes, zones }).includes(mot), mot);
    else assert.equal(systemes.length, galaxie.systemes.length);
  }
});

test('ce niveau n’ouvre pas la galaxie, ou le paquet est d’une autre forme : rien', () => {
  assert.equal(lecteurCarte(coeur, { ...galaxie, outil: { ...galaxie.outil, ouvert_joueurs: false } }, 'joueur'), null);
  assert.equal(lecteurCarte(coeur, { ...galaxie, galaxie: { ...galaxie.galaxie, visible: 0 } }, 'joueur'), null);
  assert.ok(lecteurCarte(coeur, { ...galaxie, galaxie: { ...galaxie.galaxie, visible: 0 } }, 'mj'));
  for (const brut of [null, undefined, 'x', {}, { format: FORMAT_CARTE + 1, galaxies: [] }, { format: FORMAT_CARTE }]) assert.equal(lirePaquetCarte(brut), null);
  assert.equal(lirePaquetCarte(CARTE_EXEMPLE), CARTE_EXEMPLE);
});
