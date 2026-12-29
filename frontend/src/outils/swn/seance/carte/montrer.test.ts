import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PoseCarte } from '../../../../../../src/outils/swn/seance/carte-montree';
import { ErreurAcces } from '../../../table/seance/donnees/port';
import { suivreEnDirect, tenirCadrage } from './montrer';

const pose = (x: number): PoseCarte => ({
  galaxie: 1, systeme: null, vue: { x, y: 0, largeur: 10, hauteur: 6 }, choisi: null, calques: { noms: true, routes: true, etoiles: true, zones: {} }, pointage: null,
});
/** The answers are given by hand, and the clock turns by hand. */
function canal(t: { mock: { timers: { enable(o: object): void; tick(ms: number): void } } }) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const partis: number[] = [];
  const reponses: { rendre(): void; echouer(e: unknown): void }[] = [];
  const suite = suivreEnDirect((p) => { partis.push(p.vue!.x); return new Promise<void>((rendre, echouer) => { reponses.push({ rendre, echouer }); }); }, 90);
  const souffler = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };
  return {
    partis, suite,
    rendre: async () => { reponses.at(-1)!.rendre(); await souffler(); },
    echouer: async (e: unknown) => { reponses.at(-1)!.echouer(e); await souffler(); },
    passer: async (ms: number) => { t.mock.timers.tick(ms); await souffler(); },
  };
}

test('pendant un envoi, seule la dernière position attend ; la même ne part pas deux fois', async (t) => {
  const c = canal(t);
  for (const x of [1, 2, 3]) c.suite.poser(pose(x));
  assert.deepEqual(c.partis, [1]);
  await c.rendre();
  assert.deepEqual(c.partis, [1], 'not before the pace');
  await c.passer(90);
  assert.deepEqual(c.partis, [1, 3]);
  await c.rendre();
  await c.passer(90);
  c.suite.poser(pose(3));
  assert.deepEqual(c.partis, [1, 3]);
});

test('sans réponse, la dernière position repart ; refusée, elle est oubliée', async (t) => {
  const c = canal(t);
  c.suite.poser(pose(1));
  await c.echouer(new ErreurAcces('indisponible', 'Connexion perdue.'));
  await c.passer(1500);
  assert.deepEqual(c.partis, [1, 1]);
  await c.echouer(new ErreurAcces('introuvable', 'Séance introuvable.'));
  await c.passer(1500);
  assert.deepEqual(c.partis, [1, 1]);
  c.suite.poser(pose(2));
  assert.deepEqual(c.partis, [1, 1, 2]);
});

test('l’écran quitté, le dernier mouvement part quand même, et plus rien ensuite', async (t) => {
  const c = canal(t);
  c.suite.poser(pose(1));
  c.suite.poser(pose(2));
  c.suite.finir();
  assert.deepEqual(c.partis, [1, 2]);
  await c.passer(5000);
  assert.deepEqual(c.partis, [1, 2]);
});

test('le cadrage dit de quel lieu il est, à qui le suit', () => {
  const cadrage = tenirCadrage();
  let vus = 0;
  const lacher = cadrage.abonner(() => { vus += 1; });
  assert.equal(cadrage.lire(), null);
  cadrage.poser('galaxie', pose(1).vue!);
  lacher();
  cadrage.poser('1/3,2', pose(2).vue!);
  assert.deepEqual([vus, cadrage.lire()!.lieu], [1, '1/3,2']);
});
