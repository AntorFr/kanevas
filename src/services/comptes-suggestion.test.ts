// Review tests of kanevas-suggestion-comptes-membres-route (B-121, AD-suggestion-comptes-1, -2, -5).
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../db/db.js');
const { assurerCompte, suggererComptes } = await import('./comptes.js');
const { ajouterMembre } = await import('./membres.js');
const { creerUnivers } = await import('./univers.js');

function err(fn: () => unknown): { code: string } {
  try { fn(); } catch (e: any) { return e; }
  assert.fail('aucune erreur levée');
}

function monde(noms: string[] = []) {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  assurerCompte(db, 'teo');
  for (const n of noms) assurerCompte(db, n);
  const u = creerUnivers(db, antor, { nom: 'U' }).id;
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  return { db, antor, lea, u };
}
const noms = (r: { username: string }[]) => r.map((x) => x.username);

test('préfixe : te → teo ; le → rien (lea est membre) ; antor MJ exclu', () => {
  const { db, antor, u } = monde();
  assert.deepEqual(suggererComptes(db, { compteId: antor }, { univers: u }, 'te'), [{ username: 'teo' }]);
  assert.deepEqual(suggererComptes(db, { compteId: antor }, { univers: u }, 'le'), []);
  assert.deepEqual(suggererComptes(db, { compteId: antor }, { univers: u }, 'an'), []);
});

test('un préfixe, pas une sous-chaîne ; casse ignorée ; alphabétique', () => {
  const { db, antor, u } = monde(['Tess', 'tara', 'ostéo']);
  const r = (p: string) => noms(suggererComptes(db, { compteId: antor }, { univers: u }, p));
  assert.deepEqual(r('t'), ['tara', 'teo', 'Tess']);
  assert.deepEqual(r('TE'), ['teo', 'Tess']);
  assert.deepEqual(r('eo'), []);
});

test('au plus 8, les 8 premiers par ordre alphabétique', () => {
  const { db, antor, u } = monde(Array.from({ length: 12 }, (_, i) => `pj${String(i).padStart(2, '0')}`));
  const r = noms(suggererComptes(db, { compteId: antor }, { univers: u }, 'pj'));
  assert.deepEqual(r, ['pj00', 'pj01', 'pj02', 'pj03', 'pj04', 'pj05', 'pj06', 'pj07']);
});

test('%, _ et \\ sont littéraux', () => {
  const { db, antor, u } = monde(['a_b', 'axb', 'a%c', 'abc', 'd\\e', 'dxe']);
  const r = (p: string) => noms(suggererComptes(db, { compteId: antor }, { univers: u }, p));
  assert.deepEqual(r('a_'), ['a_b']);
  assert.deepEqual(r('a%'), ['a%c']);
  assert.deepEqual(r('%'), []);
  assert.deepEqual(r('_'), []);
  assert.deepEqual(r('d\\'), ['d\\e']);
  assert.deepEqual(r('\\'), []);
});

test('préfixe vide ou blanc : [] ; seul l’identifiant sort', () => {
  const { db, antor, u } = monde();
  for (const p of ['', '   ', '\t']) assert.deepEqual(suggererComptes(db, { compteId: antor }, { univers: u }, p), []);
  const [premier] = suggererComptes(db, { compteId: antor }, { univers: u }, 't');
  assert.deepEqual(Object.keys(premier), ['username']);
});

test('gardes : joueur refuse, étranger et id inconnu introuvable, la cible système suit la garde de l’ajout d’un MJ de système', () => {
  const { db, antor, lea, u } = monde();
  const teo = assurerCompte(db, 'teo').id;
  assert.equal(err(() => suggererComptes(db, { compteId: lea }, { univers: u }, 'te')).code, 'refuse');
  assert.equal(err(() => suggererComptes(db, { compteId: teo }, { univers: u }, 'te')).code, 'introuvable');
  assert.equal(err(() => suggererComptes(db, { compteId: antor }, { univers: 9999 }, 'te')).code, 'introuvable');
  // cible système : non-admin et id inconnu introuvable, comme ajouterMJSysteme
  for (const a of [antor, lea, teo]) assert.equal(err(() => suggererComptes(db, { compteId: a }, { systeme: 1 }, 'te')).code, 'introuvable');
  assert.equal(err(() => suggererComptes(db, { compteId: antor, admin: true }, { systeme: 9999 }, 'te')).code, 'introuvable');
});

test('cible instance : admin lit hors membres, tout autre acteur ou id inconnu introuvable, préfixe vide []', () => {
  const { db, antor, lea, u } = monde(['tess']);
  const admin = assurerCompte(db, 'admin').id;
  const lit = (a: { compteId: number; admin?: boolean }, id: number, p: string) => suggererComptes(db, a, { instance: id }, p);
  assert.deepEqual(noms(lit({ compteId: admin, admin: true }, u, 'te')), ['teo', 'tess']);
  assert.deepEqual(lit({ compteId: admin, admin: true }, u, 'le'), []); // lea est membre
  assert.deepEqual(lit({ compteId: admin, admin: true }, u, '  '), []);
  assert.deepEqual(lit({ compteId: admin, admin: true }, u, '%'), []);
  for (const a of [{ compteId: antor }, { compteId: antor, admin: false }, { compteId: lea }, { compteId: admin }]) {
    assert.equal(err(() => lit(a, u, 'te')).code, 'introuvable');
  }
  assert.equal(err(() => lit({ compteId: admin, admin: true }, 9999, 'te')).code, 'introuvable');
  // le plafond de 8
  for (const n of ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9']) assurerCompte(db, n);
  assert.equal(lit({ compteId: admin, admin: true }, u, 'k').length, 8);
});
