// The two tools of the session of play, as they are registered (AD-seance-1, session model § 9.1): declared, and empty.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { verifierDeclaration } = await import('../declaration.js');
const { swn } = await import('../swn/index.js');
const { table } = await import('./index.js');
const { enregistrerTable, porteSession } = await import('./routes.js');

test('le module table porte un seul outil, table/seance : une aide pour tout système, sans dépendance, offerte à un jeton', () => {
  verifierDeclaration(table);
  assert.equal(table.nom, 'table');
  assert.deepEqual(table.outils.map((o) => o.cle), ['table/seance']);
  const socle = table.outils[0]!;
  assert.deepEqual([socle.type, socle.portee, socle.dependances, socle.parJeton], ['aide', 'tous', [], true]);
  assert.deepEqual(socle.visibiliteParDefaut, { mj: true, joueur: false });
  assert.equal(socle.seance, undefined, 'le socle ne contribue pas : il reçoit');
  assert.equal(socle.catalogue, undefined);
});

test('swn/seance dépend des personnages et des vaisseaux, et déclare une contribution vide', () => {
  verifierDeclaration(swn);
  const regles = swn.outils.find((o) => o.cle === 'swn/seance')!;
  assert.deepEqual([regles.type, regles.portee, regles.dependances], ['aide', 'tous', ['swn/personnages', 'swn/vaisseaux']]);
  assert.deepEqual(swn.outils.filter((o) => o.seance).map((o) => o.cle), ['swn/seance']);
  const s = regles.seance!;
  assert.deepEqual(s.modules(), []);
  assert.deepEqual([s.mesures, s.genresParticipant, s.genresElement, s.genresEffet, s.jets], [[], [], [], undefined, undefined]);
  assert.deepEqual(s.lies(undefined as never, 1, 1), []);
  assert.deepEqual(s.reserve(undefined as never, { compteId: 1 }, 1), []);
  assert.equal(swn.outils.at(-1)!.cle, 'swn/seance', 'inscrit après les outils dont il dépend');
});

test('les routes du module table sont chargées par import différé, et ne posent encore aucune adresse', () => {
  assert.equal(typeof table.routes, 'function');
  const adresses: string[] = [];
  const app = new Proxy({}, { get: (_cible, verbe) => (adresse: string) => { adresses.push(`${String(verbe)} ${adresse}`); } });
  const garde = () => async () => {};
  const porte = porteSession(garde as never);
  assert.equal(porte.racine, '/api/univers/:id/outils/table');
  enregistrerTable(app as never, porte);
  assert.deepEqual(adresses, []);
});
