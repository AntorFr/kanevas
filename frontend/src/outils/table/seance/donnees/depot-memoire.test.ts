// The store in memory refuses what the local base of the app refuses (`contrat.ts`, message `ecrire`).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { partieDuPaquet, type GesteARanger } from './depot';
import { depotMemoire } from './depot-memoire';

/** The last rank of the package: what is played here is filed after it. */
const DEPART = S.paquet.journal.dernier_rang;
const depot = () => depotMemoire({ univers: S.univers, paquet: S.paquet, bail: S.bail });
const geste = (i: number): GesteARanger => ({
  version: i, etats: { fil: JSON.stringify({ i }) },
  entrees: S.suite.gestes[i]!.lignes.map((l) => ({ rang: l.rang, n: l.n, id: l.id, entree: JSON.stringify(l.entree), public: l.public && JSON.stringify(l.public) })),
});

test('un geste se range d’un bloc, et le même message renvoyé est répondu sans rien ajouter', async () => {
  const d = depot();
  assert.deepEqual(await d.ecrire(geste(0)), { version: 1 });
  assert.deepEqual(await d.ecrire(geste(0)), { version: 1 });
  const { partie, journal, etats } = d.contenu();
  assert.deepEqual([partie.version, partie.dernier_n, partie.dernier_rang, partie.a_remonter, journal.length, etats.fil], [1, 1, DEPART + 1, 1, DEPART + 1, '{"i":0}']);
});

test('une partie créée part du dernier « n » que dit le bail : un appareil réinstallé ne renumérote pas à 1', async () => {
  assert.equal(partieDuPaquet(S.univers, S.paquet, S.bail).dernier_n, 0);
  const repris = { ...S.bail, dernier_n: 4 };
  assert.equal(partieDuPaquet(S.univers, S.paquet, repris).dernier_n, 4);
  const d = depotMemoire({ univers: S.univers, paquet: S.paquet, bail: repris });
  assert.equal(d.contenu().partie.dernier_n, 4);
  // The first entry written here is the fifth of the pen: the first four names are already given.
  await assert.rejects(d.ecrire(geste(0)), { message: 'echec' });
  const [ligne] = geste(0).entrees;
  assert.deepEqual(await d.ecrire({ ...geste(0), entrees: [{ ...ligne!, n: 5, id: `${S.bail.bail}.5` }] }), { version: 1 });
  assert.equal(d.contenu().partie.dernier_n, 5);
});

test('une version périmée, un trou dans les rangs, une autre plume et une partie verrouillée ne rangent rien', async () => {
  const d = depot();
  const avant = d.contenu();
  const refuse = async (g: GesteARanger, code: string) => { await assert.rejects(d.ecrire(g), { message: code }); assert.deepEqual(d.contenu(), avant); };
  await refuse({ ...geste(0), version: 3 }, 'perimee');
  await refuse({ ...geste(1), version: 0 }, 'echec');
  await refuse({ ...geste(0), entrees: geste(0).entrees.map((e) => ({ ...e, id: 'b9.1' })) }, 'echec');
  d.poserBail({ statut: 'fin_demandee' });
  await assert.rejects(d.ecrire(geste(0)), { message: 'partie_verrouillee' });
  assert.equal(d.contenu().journal.length, DEPART);
});

test('ce qui reste à remonter suit ce que le serveur a reçu ; la remontée porte les textes rangés', async () => {
  const d = depot();
  for (let i = 0; i < 4; i += 1) await d.ecrire(geste(i));
  assert.deepEqual(d.aRemonter(), S.suite.remontee.entrees);
  let signaux = 0;
  const arreter = d.suivre(() => { signaux += 1; });
  d.poserBail({ rangRemonte: DEPART + 2 });
  assert.deepEqual(d.aRemonter().map((e) => e.n), [3, 4]);
  assert.equal((await d.lirePartie()).a_remonter, 2);
  arreter();
  d.poserBail({ statut: 'rompu' });
  assert.equal(signaux, 1);
});
