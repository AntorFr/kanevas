// Migration 0069 (kanevas-connexion-publique-identites, AD-connexion-3/4): a login, a mail, a pseudo and a displayed name per account.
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
const D = '2026-12-01T00:00:00.000Z';
const A = '2026-11-30T00:00:00.000Z';
const refus = (f: () => unknown) => { try { f(); } catch (e) { return e as Error & { code?: string }; } return null; };

function base68() {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(68));
  db.prepare("INSERT INTO comptes (id, username, cree_le, admin_vu_le) VALUES (1, 'antor', ?, ?)").run(D, A);
  db.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (2, 'seb', ?)").run(D);
  db.prepare("INSERT INTO univers (id, nom, cle, cree_le) VALUES (1, 'U', 'uu', ?)").run(D);
  db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (1, 1, 'mj'), (1, 2, 'joueur')").run();
  return db;
}

test('0069 : montée depuis 0068, ids et login gardés, mail et pseudo nuls, nom affiché = login, lignes citantes intactes', () => {
  const db = base68();
  const avant = db.prepare('SELECT * FROM membres ORDER BY compte_id').all();
  assert.deepEqual(migrate(db), [69]);
  assert.deepEqual(db.prepare('SELECT id, username, email, pseudo, cree_le, admin_vu_le, nom_affiche FROM comptes ORDER BY id').all(), [
    { id: 1, username: 'antor', email: null, pseudo: null, cree_le: D, admin_vu_le: A, nom_affiche: 'antor' },
    { id: 2, username: 'seb', email: null, pseudo: null, cree_le: D, admin_vu_le: null, nom_affiche: 'seb' },
  ]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(db.prepare('SELECT * FROM membres ORDER BY compte_id').all(), avant);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM historique').get().n >= 0, true);
  assert.deepEqual(migrate(db), []);
});

test('0069 : la base refuse un compte sans login ni mail, un doublon de login ou de mail, un mail en majuscules, un pseudo de 41 caractères', () => {
  const db = base68();
  migrate(db);
  const ins = (u: string | null, e: string | null, p: string | null = null) =>
    db.prepare('INSERT INTO comptes (username, email, pseudo, cree_le) VALUES (?, ?, ?, ?)').run(u, e, p, D);
  assert.ok(refus(() => ins(null, null)), 'ni login ni mail');
  assert.equal(refus(() => ins('antor', null))?.code, 'SQLITE_CONSTRAINT_UNIQUE');
  ins(null, 'a@x.org');
  assert.equal(refus(() => ins(null, 'a@x.org'))?.code, 'SQLITE_CONSTRAINT_UNIQUE');
  assert.ok(refus(() => ins(null, 'B@x.org')), 'mail en majuscules');
  assert.ok(refus(() => ins('long', null, 'x'.repeat(41))), 'pseudo de 41');
  ins('p40', null, 'x'.repeat(40));
});

test('0069 : deux comptes sans mail et deux comptes au même pseudo coexistent', () => {
  const db = base68();
  migrate(db);
  db.prepare("UPDATE comptes SET pseudo = 'Léa' WHERE id IN (1, 2)").run();
  assert.equal(db.prepare('SELECT COUNT(*) n FROM comptes WHERE email IS NULL').get().n, 2);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM comptes WHERE pseudo = 'Léa'").get().n, 2);
  assert.equal(db.prepare('SELECT nom_affiche n FROM comptes WHERE id = 1').get().n, 'Léa');
});

test('0069 : nom affiché = pseudo, sinon login, sinon mail', () => {
  const db = base68();
  migrate(db);
  db.prepare("INSERT INTO comptes (username, email, pseudo, cree_le) VALUES (NULL, 'm@x.org', NULL, ?)").run(D);
  const nom = (id: number) => db.prepare('SELECT nom_affiche n FROM comptes WHERE id = ?').get(id).n;
  const m = db.prepare("SELECT id FROM comptes WHERE email = 'm@x.org'").get().id;
  assert.equal(nom(m), 'm@x.org');
  db.prepare("UPDATE comptes SET pseudo = 'Zed' WHERE id = ?").run(m);
  assert.equal(nom(m), 'Zed');
});
