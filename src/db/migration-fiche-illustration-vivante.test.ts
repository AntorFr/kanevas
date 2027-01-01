// Migration 0068 (kanevas-fiche-image-astre, AD-image-astre-1): `fiches.illustration_outil` / `illustration_ref`, their CHECKs and the
// history trigger that reads them. The 0067 database is built by the test itself.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';
import { ecrire } from '../services/historique.js';

const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}
const D = '2026-12-01T00:00:00.000Z';

function base67() {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(67));
  db.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', ?)").run(D);
  db.prepare("INSERT INTO univers (id, nom, cree_le, cle) VALUES (1, 'U', ?, 'univers-un')").run(D);
  db.prepare("INSERT INTO fichiers (id, univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (1, 1, 'x.png', 'image/png', 4, 'd1', 'joueurs', 1, ?)").run(D);
  db.prepare("INSERT INTO fiches (id, cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le, illustration_fichier_id) VALUES (1, 'port', 'ecran', 1, 'lieu', 'Port', '{}', 1, 1, 1)").run();
  db.prepare("INSERT INTO fiches (id, cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES (2, 'nue', 'ecran', 1, 'lieu', 'Nue', '{}', 1, 1)").run();
  return db;
}
const essai = (f: () => unknown) => { try { f(); } catch (e) { return e as Error; } return null; };

test('0068 : montée depuis 0067, l’illustration fichier est intacte, les colonnes neuves sont nulles, clés étrangères saines', () => {
  const db = base67();
  const avant = db.prepare('SELECT id, titre, illustration_fichier_id FROM fiches ORDER BY id').all();
  assert.deepEqual(migrate(db), [68, 69, 70, 71, 72, 73, 74]);
  assert.deepEqual(db.prepare('SELECT id, titre, illustration_fichier_id FROM fiches ORDER BY id').all(), avant);
  assert.deepEqual(db.prepare('SELECT illustration_outil o, illustration_ref r FROM fiches ORDER BY id').all(), [{ o: null, r: null }, { o: null, r: null }]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(migrate(db), [], 'rejeu vide');
});

test('0068 : le CHECK refuse une ligne qui a un fichier et une paire, une moitié de paire, une valeur vide ou trop longue', () => {
  const db = base67();
  migrate(db);
  const maj = (sql: string, ...a: unknown[]) => () => db.prepare(`UPDATE fiches SET ${sql} WHERE id = ?`).run(...a);
  assert.ok(essai(maj('illustration_outil = ?, illustration_ref = ?', 'swn/galaxie', '3', 1)), 'fichier et paire');
  assert.ok(essai(maj('illustration_outil = ?', 'swn/galaxie', 2)), 'outil seul');
  assert.ok(essai(maj('illustration_ref = ?', '3', 2)), 'référence seule');
  assert.ok(essai(maj('illustration_outil = ?, illustration_ref = ?', '', '3', 2)), 'outil vide');
  assert.ok(essai(maj('illustration_outil = ?, illustration_ref = ?', 'swn/galaxie', '', 2)), 'référence vide');
  assert.ok(essai(maj('illustration_outil = ?, illustration_ref = ?', 'x'.repeat(61), '3', 2)), 'outil de 61');
  assert.ok(essai(maj('illustration_outil = ?, illustration_ref = ?', 'swn/galaxie', '3'.repeat(201), 2)), 'référence de 201');
  assert.equal(essai(maj('illustration_outil = ?, illustration_ref = ?', 'swn/galaxie', '3', 2)), null, 'une paire sans fichier passe');
  assert.deepEqual(db.prepare('SELECT illustration_fichier_id i FROM fiches WHERE id = 1').get(), { i: 1 }, 'le fichier de la fiche 1 est intact');
});

test('0068 : poser une illustration vivante écrit une ligne historique entete / modifiee, qui garde la paire d’avant', () => {
  const db = base67();
  migrate(db);
  const lignes = () => db.prepare("SELECT objet, action, compte_id, valeur_avant FROM historique WHERE fiche_id = 2 ORDER BY id").all() as any[];
  const avant = lignes().length;
  ecrire(db, 1, () => db.prepare("UPDATE fiches SET illustration_outil = 'swn/galaxie', illustration_ref = '7' WHERE id = 2").run());
  assert.equal(lignes().length, avant + 1);
  const l = lignes().at(-1);
  assert.deepEqual([l.objet, l.action, l.compte_id], ['entete', 'modifiee', 1]);
  assert.equal(JSON.parse(l.valeur_avant).illustration_outil, null);
  ecrire(db, 1, () => db.prepare("UPDATE fiches SET illustration_ref = '8' WHERE id = 2").run());
  assert.equal(lignes().length, avant + 2, 'changer la seule référence est une modification');
  assert.equal(JSON.parse(lignes().at(-1).valeur_avant).illustration_ref, '7');
  ecrire(db, 1, () => db.prepare("UPDATE fiches SET illustration_ref = '8' WHERE id = 2").run());
  assert.equal(lignes().length, avant + 2, 'la même valeur n’écrit rien');
});
