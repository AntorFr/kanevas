// `assurerCompteOidc` (kanevas-connexion-publique-comptes, AD-connexion-3/4): finds an account by email then by name, never merges two.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openDb, migrate } from '../db/db.js';
import { ErreurService } from './erreurs.js';
import { assurerCompteOidc, type ErreurCompteEnConflit } from './comptes.js';

const D = '2026-12-01T00:00:00.000Z';
function base() {
  const db = openDb(':memory:');
  migrate(db);
  return db;
}
const ajout = (db: ReturnType<typeof base>, username: string, email: string | null, admin: string | null = null) =>
  Number(db.prepare('INSERT INTO comptes (username, email, cree_le, admin_vu_le) VALUES (?, ?, ?, ?)').run(username, email, D, admin).lastInsertRowid);
const toutes = (db: ReturnType<typeof base>) => db.prepare('SELECT * FROM comptes ORDER BY id').all();
const echec = (f: () => unknown) => { try { f(); } catch (e) { return e as ErreurService; } assert.fail('aucune erreur'); };

test('(a) principal sans compte : créé, nom rogné, email en minuscules', () => {
  const db = base();
  const c = assurerCompteOidc(db, { fournisseur: 'principal', nom: ' Ana ', email: ' Ana@Exemple.org ' });
  assert.equal(c.username, 'Ana');
  assert.deepEqual(db.prepare('SELECT username, email FROM comptes').all(), [{ username: 'Ana', email: 'ana@exemple.org' }]);
});

test('(b) compte à email nul : email posé, puis retrouvé par l’email du public', () => {
  const db = base();
  const id = ajout(db, 'Seb', null);
  assert.equal(assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Seb', email: 's@x.org' }).id, id);
  assert.equal((db.prepare('SELECT email FROM comptes WHERE id = ?').get(id) as { email: string }).email, 's@x.org');
  assert.equal(assurerCompteOidc(db, { fournisseur: 'public', nom: 'autre', email: 'S@X.org' }).id, id);
  assert.equal((db.prepare('SELECT COUNT(*) n FROM comptes').get() as { n: number }).n, 1);
});

test('(c) public sans compte : le nom est l’email', () => {
  const db = base();
  assurerCompteOidc(db, { fournisseur: 'public', nom: 'ignoré', email: 'g@x.org' });
  assert.deepEqual(db.prepare('SELECT username, email FROM comptes').all(), [{ username: 'g@x.org', email: 'g@x.org' }]);
});

test('(d) principal sans nom : le nom est l’email', () => {
  const db = base();
  assurerCompteOidc(db, { fournisseur: 'principal', nom: null, email: 'h@x.org' });
  assert.deepEqual(db.prepare('SELECT username, email FROM comptes').all(), [{ username: 'h@x.org', email: 'h@x.org' }]);
  assurerCompteOidc(db, { fournisseur: 'principal', nom: '  ', email: 'i@x.org' });
  assert.equal((db.prepare('SELECT COUNT(*) n FROM comptes').get() as { n: number }).n, 2);
});

test('(e) ni nom ni email, ou public sans email : invalide, rien créé', () => {
  const db = base();
  for (const p of [
    { fournisseur: 'principal', nom: null, email: null },
    { fournisseur: 'principal', nom: ' ', email: '  ' },
    { fournisseur: 'public', nom: 'Bob', email: null },
    { fournisseur: 'public', nom: 'Bob', email: ' ' },
  ] as const) {
    const e = echec(() => assurerCompteOidc(db, p));
    assert.equal(e.code, 'invalide');
  }
  assert.deepEqual(toutes(db), []);
});

test('(f) deux comptes revendiqués : conflit deux_comptes, ids, rien changé, ni email ni nom dans l’erreur', () => {
  const db = base();
  const a = ajout(db, 'A', 'a@x.org');
  const b = ajout(db, 'Bob', null);
  const avant = toutes(db);
  const e = echec(() => assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Bob', email: 'a@x.org' })) as ErreurCompteEnConflit;
  assert.equal(e.code, 'conflit');
  assert.equal(e.detail, 'compte_en_conflit');
  assert.equal(e.regle, 'deux_comptes');
  assert.deepEqual([...e.comptes].sort(), [a, b].sort());
  assert.doesNotMatch(JSON.stringify({ m: e.message, ...e }), /a@x\.org|Bob/);
  assert.deepEqual(toutes(db), avant);
});

test('(f bis) public : A par l’email, B par un nom qui est l’email d’un autre : deux comptes', () => {
  const db = base();
  const a = ajout(db, 'Ana', 'c@x.org');
  const b = ajout(db, 'c@x.org', null);
  void a; void b;
  // l'email « c@x.org » est porté par Ana et le nom « c@x.org » par un autre compte
  const avant = toutes(db);
  const e = echec(() => assurerCompteOidc(db, { fournisseur: 'public', nom: null, email: 'c@x.org' })) as ErreurCompteEnConflit;
  assert.equal(e.detail, 'compte_en_conflit');
  assert.equal(e.regle, 'deux_comptes');
  assert.deepEqual(toutes(db), avant);
});

test('(g) principal remplace l’email ; public refuse (email_different)', () => {
  const db = base();
  const id = ajout(db, 'Bob', 'b@x.org');
  assert.equal(assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Bob', email: 'b2@x.org' }).id, id);
  assert.equal((db.prepare('SELECT email FROM comptes WHERE id = ?').get(id) as { email: string }).email, 'b2@x.org');

  const d2 = base();
  const c = ajout(d2, 'c@x.org', 'd@x.org');
  const avant = toutes(d2);
  const e = echec(() => assurerCompteOidc(d2, { fournisseur: 'public', nom: null, email: 'c@x.org' })) as ErreurCompteEnConflit;
  assert.equal(e.detail, 'compte_en_conflit');
  assert.equal(e.regle, 'email_different');
  assert.deepEqual(e.comptes, [c]);
  assert.doesNotMatch(JSON.stringify({ m: e.message, ...e }), /@x\.org/);
  assert.deepEqual(toutes(d2), avant);
});

test('(h) admin_vu_le et username d’un compte retrouvé ne changent pas', () => {
  const db = base();
  const id = ajout(db, 'Seb', null, '2026-11-01T00:00:00.000Z');
  assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Seb', email: 's@x.org' });
  assurerCompteOidc(db, { fournisseur: 'public', nom: null, email: 's@x.org' });
  assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Seb', email: 's2@x.org' });
  assert.deepEqual(db.prepare('SELECT username, admin_vu_le, cree_le FROM comptes WHERE id = ?').get(id), { username: 'Seb', admin_vu_le: '2026-11-01T00:00:00.000Z', cree_le: D });
});

test('principal : l’email d’un autre compte pris par nom retrouvé, nom connu sans email, email inchangé', () => {
  const db = base();
  const id = ajout(db, 'Seb', 'seb@x.org');
  assert.equal(assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Seb', email: null }).id, id);
  assert.equal(assurerCompteOidc(db, { fournisseur: 'principal', nom: 'Autre', email: 'SEB@x.org' }).id, id);
  assert.equal((db.prepare('SELECT email FROM comptes WHERE id = ?').get(id) as { email: string }).email, 'seb@x.org');
});
