// Review: the name is unique per sort without case, accents included (B-141), on add and on edit.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

const code = (f: () => unknown) => {
  try { f(); } catch (e) { const x = e as { code?: string; detail?: string }; return `${x.code}/${x.detail}`; }
  return 'aucune erreur';
};

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { assurerCompte } = await import('../comptes.js');
  const el = await import('./elements.js');
  const db = openDb(':memory:');
  migrate(db);
  return { db, el, admin: assurerCompte(db, 'admin').id };
}

test('un nom accentué en majuscules est pris à l’ajout, et à la modification', async () => {
  const w = await monde();
  const a = w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Préparation de séance', contenu: 'x' });
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'PRÉPARATION DE SÉANCE', contenu: 'y' })), 'conflit/nom_pris');
  const b = w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Autre', contenu: 'y' });
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, b.id, { version: 1, nom: 'ÉCOLE' + '' })), 'aucune erreur');
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, b.id, { version: 2, nom: 'PRÉPARATION de séance' })), 'conflit/nom_pris');
  // an element may change the case of its own name
  const m = w.el.modifierElement(w.db, w.admin, a.id, { version: 1, nom: 'PRÉPARATION DE SÉANCE' });
  assert.equal(m.nom, 'PRÉPARATION DE SÉANCE');
  assert.equal(m.version, 2);
});

test('le même nom dans une autre sorte reste permis', async () => {
  const w = await monde();
  w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Éclair', contenu: 'x' });
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'agent', nom: 'ÉCLAIR', description: 'd', contenu: 'x' })), 'aucune erreur');
});
