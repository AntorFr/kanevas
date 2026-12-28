import assert from 'node:assert/strict';
import { test } from 'node:test';

// The map shown to the players, made by the server from its tables: read again several times a second, so its package is kept; and
// yet a place the GM hides is gone at the very next reading.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { carteTenue, vueCarteServeur } = await import('./vue-carte.js');
import type { CarteMontree, PoseCarte } from '../../outils/swn/seance/carte-montree.js';

test('le paquet est gardé tant que rien ne s’écrit ; un système caché par le MJ quitte le message à la lecture suivante', () => {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  const un = <T>(sql: string, ...a: unknown[]) => db.prepare(sql).get(...a) as T;
  const mj = { compteId: un<{ id: number }>('SELECT id FROM comptes WHERE username = ?', 'antor').id, modeJoueur: false };
  const univers = un<{ id: number }>('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id;
  const carte = carteTenue(db, mj, univers);
  assert.equal(carteTenue(db, mj, univers), carte);

  const g = carte.galaxies.find((x) => x.systemes.some((s) => s.secret === 0))!;
  const s = g.systemes.find((x) => x.secret === 0)!;
  const pose: PoseCarte = { galaxie: g.galaxie.id, systeme: null, vue: null, choisi: null, calques: { noms: true, routes: true, etoiles: false, zones: {} }, pointage: null };
  const message = (): CarteMontree => vueCarteServeur.rendre(vueCarteServeur.lire(db, mj, univers), pose)!.donnees as CarteMontree;
  assert.ok(message().repertoire.systemes.some((x) => x.id === s.id));
  db.prepare('UPDATE swn_systemes SET secret = 1 WHERE id = ?').run(s.id);
  assert.ok(!message().repertoire.systemes.some((x) => x.id === s.id));
  assert.ok(!JSON.stringify(message()).includes(s.cle));
});
