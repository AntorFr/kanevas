// Migration 0063 (AD-sons-admin-1): `jetons_api` accepts the level `administrateur`, `comptes.admin_vu_le` appears.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { empreinteDe, verifierJeton } from '../services/jetons.js';
import { migrate, openDb } from './db.js';

const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}
const D = '2026-01-01T00:00:00.000Z';
const FUTUR = '2999-01-01T00:00:00.000Z';

test('0063 : les jetons ecriture et lecture sont rejoués inchangés, un jeton administrateur s’insère, clés étrangères saines', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(62));
  db.prepare('INSERT INTO comptes (id, username, cree_le) VALUES (1, ?, ?)').run('ana', D);
  db.prepare("INSERT INTO univers (id, nom, description, cree_le, cle) VALUES (1, 'U1', '', ?, 'u-un')").run(D);
  const ins = db.prepare('INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous) VALUES (1, ?, ?, ?, ?, ?, ?)');
  ins.run('ecr', empreinteDe('kvs_ecr'), D, FUTUR, 1, 'ecriture');
  ins.run('lec', empreinteDe('kvs_lec'), D, FUTUR, 1, 'lecture');
  const jid = Number(ins.run('choisi', empreinteDe('kvs_cho'), D, FUTUR, 0, null).lastInsertRowid);
  db.prepare("INSERT INTO jetons_univers (jeton_id, univers_id, niveau) VALUES (?, 1, 'ecriture')").run(jid);
  assert.throws(() => ins.run('adm', empreinteDe('kvs_adm'), D, FUTUR, 1, 'administrateur'), /CHECK/);
  const avant = db.prepare('SELECT * FROM jetons_api ORDER BY id').all();

  assert.deepEqual(migrate(db), [63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);
  assert.deepEqual(db.prepare('SELECT * FROM jetons_api ORDER BY id').all(), avant);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal((db.prepare('SELECT count(*) n FROM jetons_univers').get() as { n: number }).n, 1);
  const now = new Date('2026-06-01T00:00:00.000Z');
  assert.equal(verifierJeton(db, 'kvs_ecr', now)?.niveauTous, 'ecriture');
  assert.equal(verifierJeton(db, 'kvs_lec', now)?.niveauTous, 'lecture');
  assert.ok(verifierJeton(db, 'kvs_cho', now));

  ins.run('adm', empreinteDe('kvs_adm'), D, FUTUR, 1, 'administrateur');
  assert.equal(verifierJeton(db, 'kvs_adm', now)?.niveauTous, 'administrateur');
  assert.throws(() => ins.run('x', empreinteDe('kvs_x'), D, FUTUR, 1, 'root'), /CHECK/);
  assert.throws(() => ins.run('y', empreinteDe('kvs_y'), D, FUTUR, 0, 'administrateur'), /CHECK/);
  assert.throws(() => ins.run('z', empreinteDe('kvs_z'), D, FUTUR, 1, null), /CHECK/);
  assert.throws(() => ins.run('dup', empreinteDe('kvs_adm'), D, FUTUR, 1, 'lecture'), /UNIQUE/);
  // The id sequence goes on after the rebuilt table's last id.
  const id = Number(ins.run('suite', empreinteDe('kvs_s'), D, FUTUR, 1, 'lecture').lastInsertRowid);
  assert.ok(id > jid + 1);
  assert.equal((db.prepare('SELECT admin_vu_le FROM comptes WHERE id = 1').get() as { admin_vu_le: string | null }).admin_vu_le, null);
  assert.deepEqual(migrate(db), []);
});
