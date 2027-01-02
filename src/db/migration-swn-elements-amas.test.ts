// Migration 0067 (carte-allure): `swn_elements` rebuilt to take a field of asteroids (`amas`) and a rank and bearing round a
// body. The 0066 database is built by the test itself (migrations up to 0066, then SQL rows).
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';

const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}
type Db = ReturnType<typeof openDb>;
const D = '2026-12-01T00:00:00.000Z';

/** A database at 0066: one system, a planet, a sheet, an element on the planet and one on an orbit. */
function base66(): Db {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(66));
  db.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', ?)").run(D);
  db.prepare("INSERT INTO univers (id, nom, cree_le, cle) VALUES (1, 'U', ?, 'univers-un')").run(D);
  db.prepare("INSERT INTO swn_galaxies (id, univers_id, titre, visible, graine, densite_defaut, version) VALUES (1, 1, 'G', 1, 'abc', 0.2, 1)").run();
  db.prepare("INSERT INTO swn_systemes (id, galaxie_id, univers_id, cle, nom, q, r) VALUES (1, 1, 1, 's', 'S', 0, 0)").run();
  db.prepare("INSERT INTO swn_astres (id, systeme_id, cle, genre, type, heure, orbite, taille) VALUES (1, 1, 'p1', 'planete', 'terre', 3, 2, 0.3)").run();
  db.prepare(`INSERT INTO swn_elements (id, systeme_id, cle, genre, nom, description, astre_id, aspect, secret, version, version_importee)
    VALUES (1, 1, 'port', 'station', 'Port', 'Un port.', 1, '{"icone":"station"}', 1, 3, 2)`).run();
  db.prepare(`INSERT INTO swn_elements (id, systeme_id, cle, genre, nom, orbite, heure) VALUES (2, 1, 'nef', 'vaisseau', 'Nef', 1, 11.5)`).run();
  return db;
}
const lignes = (db: Db) => db.prepare('SELECT * FROM swn_elements ORDER BY id').all();

test('0067 : les éléments et leurs ids sont copiés tels quels, les trois index recréés, foreign_key_check vide', () => {
  const db = base66();
  const avant = lignes(db);
  assert.deepEqual(migrate(db), [67, 68, 69, 70, 71, 72, 73, 74]);
  assert.deepEqual(lignes(db), avant);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  const index = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'swn_elements' AND sql IS NOT NULL ORDER BY name").all() as { name: string }[])
    .map((x) => x.name);
  assert.deepEqual(index, ['idx_swn_elements_astre', 'idx_swn_elements_fiche', 'idx_swn_elements_systeme']);
  assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'swn_elements_nouveau'").get(), undefined);
});

test('0067 : un champ d’astéroïdes, un rang et une heure autour d’un corps passent ; sans lieu, rang nul ou rang sans heure, non', () => {
  const db = base66();
  migrate(db);
  const ins = (cle: string, genre: string, astre: number | null, orbite: number | null, heure: number | null) => () =>
    db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure) VALUES (1, ?, ?, ?, ?, ?, ?)').run(cle, genre, 'N', astre, orbite, heure);
  assert.doesNotThrow(ins('a', 'amas', 1, 2, 4.5));
  assert.doesNotThrow(ins('b', 'amas', null, 3, 0));
  assert.doesNotThrow(ins('c', 'station', 1, null, null));
  assert.throws(ins('d', 'vaisseau', null, null, null), /CHECK/, 'ni corps ni orbite');
  assert.throws(ins('e', 'vaisseau', 1, 0, 1), /CHECK/, 'rang 0 autour d’un corps');
  assert.throws(ins('f', 'vaisseau', 1, 1, null), /CHECK/, 'rang sans heure');
  assert.throws(ins('g', 'vaisseau', 1, 1, 12), /CHECK/, 'heure 12');
  assert.throws(ins('h', 'planete', 1, null, null), /CHECK/, 'genre inconnu');
});

test('0067 : retirer le corps retire ses éléments, retirer la fiche délie l’élément', () => {
  const db = base66();
  migrate(db);
  db.prepare("INSERT INTO fiches (id, univers_id, type, titre, cle, creee_via, charge, cree_le, modifie_le) VALUES (9, 1, 'lieu', 'F', 'f', 'ecran', '{}', ?, ?)").run(D, D);
  db.prepare('UPDATE swn_elements SET fiche_id = 9 WHERE id = 2').run();
  db.pragma('foreign_keys = ON');
  db.prepare('DELETE FROM swn_astres WHERE id = 1').run();
  db.prepare('DELETE FROM fiches WHERE id = 9').run();
  assert.deepEqual(db.prepare('SELECT id, fiche_id FROM swn_elements').all(), [{ id: 2, fiche_id: null }]);
});
