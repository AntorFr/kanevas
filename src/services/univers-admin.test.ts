import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { creerUnivers } from './univers.js';
import { ErreurService } from './erreurs.js';

test('creerUnivers avec admin: false refuse, sans rien créer ; admin: true et omis créent', () => {
  const db = openDb(':memory:');
  migrate(db);
  const compte = Number(db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('x', '2026-01-01')").run().lastInsertRowid);
  assert.throws(
    () => creerUnivers(db, compte, { nom: 'Orée', admin: false }),
    (e) => e instanceof ErreurService && e.code === 'refuse' && e.message === 'Seul l’administrateur peut créer un univers.',
  );
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n, 0);
  creerUnivers(db, compte, { nom: 'Un', admin: true });
  creerUnivers(db, compte, { nom: 'Deux' });
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n, 2);
});
