// AD-sons-admin-1: `comptes.admin_vu_le` is read only by `estAdministrateurJeton` and written only at a sign-in (`poserEstampilleAdmin`).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const RACINE = resolve('src'); // the folder it scans, named by a literal (AD-sous-systeme-5)
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name))
      : /\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [join(dir, e.name)] : []);
}

test('admin_vu_le : nommée par le seul services/comptes.ts (et sa migration), jamais ailleurs', () => {
  const fautifs = sources(RACINE).filter((f) => !f.endsWith('/services/comptes.ts') && readFileSync(f, 'utf8').includes('admin_vu_le'));
  assert.deepEqual(fautifs, []);
});

test('estAdministrateurJeton et poserEstampilleAdmin : estampille nulle, fraîche, à la limite exacte, illisible', async () => {
  const { openDb, migrate } = await import('../db/db.js');
  const { estAdministrateurJeton, poserEstampilleAdmin, assurerCompte } = await import('./comptes.js');
  const { SESSION_MAX_AGE_S } = await import('./session.js');
  const db = openDb(':memory:');
  migrate(db);
  const c = assurerCompte(db, 'ana').id;
  const t = new Date('2026-06-01T00:00:00.000Z');
  assert.equal(estAdministrateurJeton(db, c, t), false);
  assert.equal(estAdministrateurJeton(db, 9999, t), false);
  poserEstampilleAdmin(db, c, true, t);
  assert.equal(estAdministrateurJeton(db, c, t), true);
  assert.equal(estAdministrateurJeton(db, c, new Date(t.getTime() + SESSION_MAX_AGE_S * 1000 - 1)), true);
  assert.equal(estAdministrateurJeton(db, c, new Date(t.getTime() + SESSION_MAX_AGE_S * 1000)), false);
  db.prepare('UPDATE comptes SET admin_vu_le = ? WHERE id = ?').run('pas une date', c);
  assert.equal(estAdministrateurJeton(db, c, t), false);
  poserEstampilleAdmin(db, c, true, t);
  poserEstampilleAdmin(db, c, false, t);
  assert.equal(estAdministrateurJeton(db, c, t), false);
});
