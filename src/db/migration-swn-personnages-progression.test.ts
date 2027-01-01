// Upgrade through migration 0071 (AD-personnages-progression-5): the ninth nature of the character catalogue. A base at the
// schema of 0070 is upgraded by `migrate` with the full folder, populated then without any character. Expectations are literals.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { migrate, openDb } from './db.js';

const COMPLET = fileURLToPath(new URL('./migrations/', import.meta.url));
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const tout = (db: Any, sql: string) => db.prepare(sql).all();

function monter(peupler: string, jouer: (db: Any) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-montee-progression-'));
  const precedent = join(dir, 'precedent');
  cpSync(COMPLET, precedent, { recursive: true });
  for (const f of readdirSync(precedent)) if (Number(/^(\d+)/.exec(f)?.[1] ?? 0) >= 71) rmSync(join(precedent, f));
  const db = openDb(join(dir, 'k.db'));
  try {
    migrate(db, precedent + '/');
    db.exec(`
      INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', '2026-01-01T00:00:00Z');
      INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'Règles d’essai', '2026-01-01T00:00:00Z');
      INSERT INTO univers (id, nom, cree_le, cle) VALUES (1, 'Essai', '2026-01-01T00:00:00Z', 'essai');
      ${peupler}`);
    jouer(db);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
}
const TABLES = ['swn_catalogue_competences', 'swn_catalogue_talents', 'swn_personnages', 'swn_personnages_retraits', 'historique'];

test('montée 0071 d’une base peuplée : personnages, catalogue, retraits et leurs versions intacts ; aucune progression inventée', () => {
  monter(`
    INSERT INTO swn_catalogue_competences (proprietaire, systeme_id, cle, nom, version, version_catalogue) VALUES ('systeme', 1, 'visee', 'Visée', 3, 'a');
    INSERT INTO swn_catalogue_talents (proprietaire, univers_id, cle, nom, masque, version, version_catalogue) VALUES ('univers', 1, 'coriace', 'Coriace', 1, 2, 'a');
    INSERT INTO swn_personnages_retraits (univers_id, nature, cle, version) VALUES (1, 'talents', 'vif', 1), (1, 'especes', 'humain', 4);
    INSERT INTO swn_personnages (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, resultat) VALUES (1, 'mara', 1, '{"identite":{"nom":"Mara"}}', '{"pv_actuels":3}', 5, 100, '{"fiche":{"niveau":2}}');
  `, (db) => {
    const avant = TABLES.map((t) => tout(db, `SELECT * FROM ${t}`));
    assert.equal(avant[2]!.length, 1); assert.equal(avant[3]!.length, 2);
    assert.deepEqual(migrate(db), [71, 72, 73, 74]);
    // 0073 adds two empty columns to the characters; every value of before stays.
    const attendu = (t: string, i: number) => (t === 'swn_personnages' ? avant[i]!.map((l: Any) => ({ ...l, portrait_import: null, fiche_import: null })) : avant[i]);
    TABLES.forEach((t, i) => assert.deepEqual(tout(db, `SELECT * FROM ${t}`), attendu(t, i), t));
    assert.deepEqual(tout(db, 'SELECT * FROM swn_catalogue_progression'), []);
    db.exec("INSERT INTO swn_personnages_retraits (univers_id, nature, cle) VALUES (1, 'progression', 'progression')");
    assert.throws(() => db.exec("INSERT INTO swn_personnages_retraits (univers_id, nature, cle) VALUES (1, 'inconnue', 'x')"), /CHECK/);
    assert.throws(() => db.exec("INSERT INTO swn_personnages_retraits (univers_id, nature, cle) VALUES (1, 'talents', 'vif')"), /UNIQUE/);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(migrate(db), [], 'la montée ne se rejoue pas');
    db.exec('DELETE FROM univers WHERE id = 1');
    assert.deepEqual(tout(db, 'SELECT * FROM swn_personnages_retraits'), [], 'les retraits partent encore avec leur univers');
  });
});

test('montée 0071 d’une base sans aucun personnage ni catalogue : elle passe, et la nature nouvelle s’écrit', () => {
  monter('', (db) => {
    assert.deepEqual(migrate(db), [71, 72, 73, 74]);
    for (const t of [...TABLES, 'swn_catalogue_progression']) assert.deepEqual(tout(db, `SELECT * FROM ${t}`), [], t);
    const ajouter = () => db.exec("INSERT INTO swn_catalogue_progression (proprietaire, systeme_id, cle, nom, version_catalogue) VALUES ('systeme', 1, 'progression', 'Progression', 'a')");
    ajouter();
    assert.throws(ajouter, /UNIQUE/);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  });
});
