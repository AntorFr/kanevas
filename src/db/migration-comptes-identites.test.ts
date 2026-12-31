// Migration 0072 (kanevas-connexion-publique-identites, AD-connexion-3/4): a login, a mail, a pseudo and a displayed name per account.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { modifierCompte } from '../services/comptes.js';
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

function base71() {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(71));
  db.prepare("INSERT INTO comptes (id, username, cree_le, admin_vu_le) VALUES (1, 'antor', ?, ?)").run(D, A);
  db.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (2, 'seb', ?)").run(D);
  db.prepare("INSERT INTO univers (id, nom, cle, cree_le) VALUES (1, 'U', 'uu', ?)").run(D);
  db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (1, 1, 'mj'), (1, 2, 'joueur')").run();
  return db;
}

test('0072 : montée depuis 0071, ids et login gardés, mail et pseudo nuls, nom affiché = login, lignes citantes intactes', () => {
  const db = base71();
  const avant = db.prepare('SELECT * FROM membres ORDER BY compte_id').all();
  assert.deepEqual(migrate(db), [72]);
  assert.deepEqual(db.prepare('SELECT id, username, email, pseudo, cree_le, admin_vu_le, nom_affiche FROM comptes ORDER BY id').all(), [
    { id: 1, username: 'antor', email: null, pseudo: null, cree_le: D, admin_vu_le: A, nom_affiche: 'antor' },
    { id: 2, username: 'seb', email: null, pseudo: null, cree_le: D, admin_vu_le: null, nom_affiche: 'seb' },
  ]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(db.prepare('SELECT * FROM membres ORDER BY compte_id').all(), avant);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM historique').get().n >= 0, true);
  assert.deepEqual(migrate(db), []);
});

test('0072 : la base refuse un compte sans login ni mail, un doublon de login ou de mail, un mail en majuscules, un pseudo de 41 caractères', () => {
  const db = base71();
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

test('0072 : deux comptes sans mail coexistent, la base refuse deux pseudos « Max » et « max » (AD-connexion-9)', () => {
  const db = base71();
  migrate(db);
  db.prepare("UPDATE comptes SET pseudo = 'Max' WHERE id = 1").run();
  assert.equal(refus(() => db.prepare("UPDATE comptes SET pseudo = 'max' WHERE id = 2").run())?.code, 'SQLITE_CONSTRAINT_UNIQUE');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM comptes WHERE email IS NULL').get().n, 2);
});

test('0072 : « Marie » (1), « marie » (2), « seb » (3) : logins gardés, seul le deuxième « marie » reçoit un pseudo', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(71));
  const ins = db.prepare('INSERT INTO comptes (id, username, cree_le) VALUES (?, ?, ?)');
  ins.run(1, 'Marie', D);
  ins.run(2, 'marie', D);
  ins.run(3, 'seb', D);
  migrate(db);
  assert.deepEqual(db.prepare('SELECT username, pseudo, nom_affiche FROM comptes ORDER BY id').all(), [
    { username: 'Marie', pseudo: null, nom_affiche: 'Marie' },
    { username: 'marie', pseudo: 'marie (2)', nom_affiche: 'marie (2)' },
    { username: 'seb', pseudo: null, nom_affiche: 'seb' },
  ]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('0072 : casse accentuée et login de 80 caractères : pseudo des 30 premiers caractères et de l’id ; la base reste lisible sans nom_plie', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(71));
  const ins = db.prepare('INSERT INTO comptes (id, username, cree_le) VALUES (?, ?, ?)');
  const long = 'é'.repeat(80);
  ins.run(4, long, D);
  ins.run(9, long.toUpperCase(), D);
  migrate(db);
  assert.equal(db.prepare('SELECT pseudo p FROM comptes WHERE id = 9').get().p, `${'É'.repeat(30)} (9)`);
  assert.equal(db.prepare('SELECT pseudo p FROM comptes WHERE id = 4').get().p, null);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE sql LIKE '%nom_plie%'").get().n, 0);
});

test('0072 : nom affiché = pseudo, sinon login, sinon mail', () => {
  const db = base71();
  migrate(db);
  db.prepare("INSERT INTO comptes (username, email, pseudo, cree_le) VALUES (NULL, 'm@x.org', NULL, ?)").run(D);
  const nom = (id: number) => db.prepare('SELECT nom_affiche n FROM comptes WHERE id = ?').get(id).n;
  const m = db.prepare("SELECT id FROM comptes WHERE email = 'm@x.org'").get().id;
  assert.equal(nom(m), 'm@x.org');
  db.prepare("UPDATE comptes SET pseudo = 'Zed' WHERE id = ?").run(m);
  assert.equal(nom(m), 'Zed');
});

test('0072 : « Marie », « marie », « seb » : une clé login par compte à sa valeur exacte, sans date (AD-connexion-10)', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(71));
  const ins = db.prepare('INSERT INTO comptes (id, username, cree_le) VALUES (?, ?, ?)');
  ins.run(1, 'Marie', D);
  ins.run(2, 'marie', D);
  ins.run(3, 'seb', D);
  migrate(db);
  assert.deepEqual(db.prepare('SELECT champ, valeur, compte_id, vue_le, quittee_le FROM cles_connexion ORDER BY compte_id').all(), [
    { champ: 'login', valeur: 'Marie', compte_id: 1, vue_le: null, quittee_le: null },
    { champ: 'login', valeur: 'marie', compte_id: 2, vue_le: null, quittee_le: null },
    { champ: 'login', valeur: 'seb', compte_id: 3, vue_le: null, quittee_le: null },
  ]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  const cle = (champ: string, valeur: string) =>
    db.prepare('INSERT INTO cles_connexion (champ, valeur, compte_id) VALUES (?, ?, 1)').run(champ, valeur);
  assert.equal(refus(() => cle('login', 'seb'))?.code, 'SQLITE_CONSTRAINT_UNIQUE');
  assert.equal(refus(() => cle('pseudo', 'x'))?.code, 'SQLITE_CONSTRAINT_CHECK');
  assert.equal(refus(() => cle('mail', 'A@x.org'))?.code, 'SQLITE_CONSTRAINT_CHECK');

  // « seb » never signed in again since the upgrade: his former login is still kept 30 days.
  const le = (jours: number) => new Date(Date.parse(D) + jours * 86_400_000);
  modifierCompte(db, 3, { login: 'seb2' }, le(100));
  assert.throws(() => modifierCompte(db, 1, { login: 'seb' }, le(129)), { message: 'Cet identifiant est déjà pris.' });
  modifierCompte(db, 1, { login: 'seb' }, le(131));
});
