// Migration test of kanevas-sons-administration, written from the card (« Livre », exit criterion) and
// docs/donnees.md « Migration kanevas-sons-administration » — not from the diff. It starts from a base of the
// PREVIOUS schema (migrations up to 0062, the last of kanevas-sons-sections) and replays what was there.
//
// PLAN
//   nominal   : an `ecriture` token (tous) and a chosen-universes token with its universe row, a revoked one, come out
//               of the migration field for field, ids kept, the universe row still there
//   bords     : the level `administrateur` is now accepted for a « tous » token only; an unknown level is still refused;
//               `comptes.admin_vu_le` exists and starts null for every existing account
//   exclusions: seeded categories, their values and the tags sounds carry are untouched; names stay unique without case
//               (a second « genre » is refused) in the category scope for values
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';

const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-admin-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}
const T = '2026-12-01T00:00:00.000Z';
const FIN = '2027-01-01T00:00:00.000Z';

function baseAvant() {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(62));
  db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('antor', ?)").run(T);
  db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('admin', ?)").run(T);
  db.prepare("INSERT INTO univers (nom, cle, cree_le) VALUES ('Éneria', 'eneria', ?)").run(T);
  db.prepare(`INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous) VALUES (1, 'Agent', 'emp-1', ?, ?, 1, 'ecriture')`).run(T, FIN);
  db.prepare(`INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous, revoque_le, revoque_par, dernier_usage_le)
              VALUES (1, 'Lecteur', 'emp-2', ?, ?, 1, 'lecture', ?, 1, ?)`).run(T, FIN, '2026-12-05T00:00:00.000Z', '2026-12-04T00:00:00.000Z');
  db.prepare(`INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous) VALUES (2, 'Choisi', 'emp-3', ?, ?, 0, NULL)`).run(T, FIN);
  db.prepare("INSERT INTO jetons_univers (jeton_id, univers_id, niveau) VALUES (3, 1, 'ecriture')").run();
  return db;
}
type Db = ReturnType<typeof baseAvant>;
const jetons = (db: Db) => db.prepare('SELECT id, compte_id, nom, empreinte, cree_le, expire_le, revoque_le, revoque_par, dernier_usage_le, tous, niveau_tous FROM jetons_api ORDER BY id').all();

test('migration : un jeton « écriture » (et les autres) d’une base du schéma précédent ressortent champ pour champ, mêmes identifiants, ligne d’univers gardée', () => {
  const db = baseAvant();
  const avant = jetons(db);
  assert.equal(avant.length, 3);
  const appliquees = migrate(db);
  assert.ok(appliquees.length >= 1, 'au moins une migration reste à jouer');
  assert.deepEqual(jetons(db), avant);
  assert.deepEqual(db.prepare('SELECT jeton_id, univers_id, niveau FROM jetons_univers').all(), [{ jeton_id: 3, univers_id: 1, niveau: 'ecriture' }]);
  assert.deepEqual(db.prepare('SELECT id, nom, niveau_tous FROM jetons_api WHERE id = 1').get(), { id: 1, nom: 'Agent', niveau_tous: 'ecriture' });
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});

test('migration : « administrateur » est admis pour un jeton « tous les univers » seul ; un niveau inconnu est toujours refusé', () => {
  const db = baseAvant();
  migrate(db);
  const ajout = (nom: string, tous: number, niveau: string | null) =>
    db.prepare(`INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous) VALUES (2, ?, ?, ?, ?, ?, ?)`).run(nom, 'e-' + nom, T, FIN, tous, niveau);
  ajout('admin-tous', 1, 'administrateur');
  assert.throws(() => ajout('inconnu', 1, 'superadmin'), /CHECK/);
  assert.throws(() => ajout('admin-choisis', 0, 'administrateur'), /CHECK/);
  assert.equal((db.prepare("SELECT COUNT(*) AS n FROM jetons_api WHERE niveau_tous = 'administrateur'").get() as { n: number }).n, 1);
});

test('migration : l’estampille de connexion de l’administrateur existe et vaut null pour les comptes déjà là', () => {
  const db = baseAvant();
  migrate(db);
  assert.deepEqual(db.prepare('SELECT username, admin_vu_le FROM comptes ORDER BY id').all(), [
    { username: 'antor', admin_vu_le: null },
    { username: 'admin', admin_vu_le: null },
  ]);
});

test('migration : catégories et valeurs de départ, tags posés sur des sons, intacts ; « genre » ne double pas « Genre », la même valeur reste possible dans une autre catégorie', () => {
  const db = baseAvant();
  db.prepare("INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (1, 'Épique', 1)").run();
  db.prepare("INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (2, 'Joyeux', 1)").run();
  db.prepare("INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES ('h', 'h', 1, 'mp3')").run();
  db.prepare("INSERT INTO sons (cle, nom, type, octets_id, depose_le, modifie_le) VALUES ('orage', 'Orage', 'bruitage', 1, ?, ?)").run(T, T);
  db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (1, 1)').run();
  migrate(db);
  assert.deepEqual(db.prepare('SELECT nom FROM sons_categories ORDER BY position').all(), [{ nom: 'Genre' }, { nom: 'Émotion' }]);
  assert.deepEqual(db.prepare('SELECT categorie_id, nom FROM sons_valeurs ORDER BY id').all(), [{ categorie_id: 1, nom: 'Épique' }, { categorie_id: 2, nom: 'Joyeux' }]);
  assert.deepEqual(db.prepare('SELECT son_id, valeur_id FROM sons_tags').all(), [{ son_id: 1, valeur_id: 1 }]);
  assert.throws(() => db.prepare("INSERT INTO sons_categories (nom, position) VALUES ('genre', 3)").run(), /UNIQUE/);
  assert.throws(() => db.prepare("INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (1, 'ÉPIQUE', 2)").run(), /UNIQUE|CHECK/);
  db.prepare("INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (2, 'Épique', 2)").run();
});
