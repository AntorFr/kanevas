// Migration 0069 (kanevas-connexion-publique-comptes, AD-connexion-4): `comptes.email`, nullable, unique when set.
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
const essai = (f: () => unknown) => { try { f(); } catch (e) { return e as Error; } return null; };

function base68() {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(68));
  db.prepare("INSERT INTO comptes (id, username, cree_le, admin_vu_le) VALUES (1, 'antor', ?, ?)").run(D, '2026-11-30T00:00:00.000Z');
  db.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (2, 'seb', ?)").run(D);
  return db;
}

test('0069 : montée depuis 0068, email nul partout, le reste intact, clés étrangères saines, rejeu vide', () => {
  const db = base68();
  assert.equal(db.prepare("SELECT COUNT(*) n FROM pragma_table_info('comptes') WHERE name = 'email'").get().n, 0);
  assert.deepEqual(migrate(db), [69]);
  assert.deepEqual(db.prepare('SELECT id, username, cree_le, admin_vu_le, email FROM comptes ORDER BY id').all(), [
    { id: 1, username: 'antor', cree_le: D, admin_vu_le: '2026-11-30T00:00:00.000Z', email: null },
    { id: 2, username: 'seb', cree_le: D, admin_vu_le: null, email: null },
  ]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(migrate(db), []);
});

test('0069 : le même email sur deux comptes échoue sur l’index, deux emails nuls coexistent', () => {
  const db = base68();
  migrate(db);
  db.prepare("UPDATE comptes SET email = 'a@x.org' WHERE id = 1").run();
  const e = essai(() => db.prepare("UPDATE comptes SET email = 'a@x.org' WHERE id = 2").run());
  assert.ok(e);
  assert.equal((e as { code?: string }).code, 'SQLITE_CONSTRAINT_UNIQUE');
  db.prepare('UPDATE comptes SET email = NULL WHERE id = 1').run();
  db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('tiers', ?)").run(D);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM comptes WHERE email IS NULL').get().n, 3);
});
