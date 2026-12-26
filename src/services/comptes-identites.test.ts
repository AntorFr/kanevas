// Comptes par login, mail, pseudo (kanevas-connexion-publique-identites, AD-connexion-3/4).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte, assurerCompteOidc, lireCompte, modifierCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';

const D = '2026-12-01T00:00:00.000Z';
const nouvelle = () => { const db = openDb(':memory:'); migrate(db); return db; };
const n = (db: ReturnType<typeof openDb>) => (db.prepare('SELECT COUNT(*) n FROM comptes').get() as { n: number }).n;
const refus = (f: () => unknown): ErreurService => {
  try { f(); } catch (e) { assert.ok(e instanceof ErreurService, String(e)); return e; }
  assert.fail('aucun refus');
};

test('login rogné retrouve le compte existant, rien n’est écrit', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  const avant = db.prepare('SELECT * FROM comptes').all();
  const h = (db.prepare('SELECT COUNT(*) n FROM historique').get() as { n: number }).n;
  assert.equal(assurerCompteOidc(db, { champ: 'login', valeur: ' lea ' }).id, lea.id);
  assert.deepEqual(db.prepare('SELECT * FROM comptes').all(), avant);
  assert.equal((db.prepare('SELECT COUNT(*) n FROM historique').get() as { n: number }).n, h);
});

test('mail inconnu crée un compte sans login, mail en minuscules, nom = mail ; le même appel rend le même id', () => {
  const db = nouvelle();
  const c = assurerCompteOidc(db, { champ: 'mail', valeur: ' G@X.org ' });
  assert.equal(c.username, null);
  assert.equal(c.email, 'g@x.org');
  assert.equal(c.nom, 'g@x.org');
  assert.equal(assurerCompteOidc(db, { champ: 'mail', valeur: 'g@x.ORG' }).id, c.id);
  assert.equal(n(db), 1);
});

test('chaque clé ne cherche que son champ', () => {
  const db = nouvelle();
  const seb = assurerCompte(db, 'seb');
  modifierCompte(db, seb.id, { mail: 's@x.org' });
  assert.equal(assurerCompteOidc(db, { champ: 'mail', valeur: 's@x.org' }).id, seb.id);
  const autre = assurerCompteOidc(db, { champ: 'login', valeur: 's@x.org' });
  assert.notEqual(autre.id, seb.id);
  assert.equal(autre.username, 's@x.org');
  assert.equal(autre.email, null);
  // et le login d'un compte ne le retrouve pas par la clé mail
  const seul = assurerCompteOidc(db, { champ: 'mail', valeur: 'seb@x.org' });
  assert.notEqual(seul.id, seb.id);
  assert.equal(lireCompte(db, seb.id)!.email, 's@x.org');
});

test('un compte trouvé n’est jamais complété par un autre champ', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  assurerCompteOidc(db, { champ: 'login', valeur: 'lea' });
  assert.equal(lireCompte(db, lea.id)!.email, null);
  assert.equal(lireCompte(db, lea.id)!.pseudo, null);
});

test('valeur vide ou blanche : invalide, aucun compte', () => {
  const db = nouvelle();
  for (const champ of ['login', 'mail'] as const)
    for (const valeur of ['', '   ']) {
      assert.equal(refus(() => assurerCompteOidc(db, { champ, valeur })).code, 'invalide');
    }
  assert.equal(refus(() => assurerCompte(db, ' ')).code, 'invalide');
  assert.equal(n(db), 0);
});

test('modifierCompte : le pseudo posé devient le nom, le login reste', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  const c = modifierCompte(db, lea.id, { pseudo: 'Léa la Brave' });
  assert.equal(c.nom, 'Léa la Brave');
  assert.equal(c.username, 'lea');
  assert.equal(modifierCompte(db, lea.id, { pseudo: null }).nom, 'lea');
  assert.equal(modifierCompte(db, lea.id, { pseudo: '  ' }).nom, 'lea');
});

test('modifierCompte : mail déjà pris → conflit champ mail, rien d’écrit', () => {
  const db = nouvelle();
  const a = assurerCompteOidc(db, { champ: 'mail', valeur: 'a@x.org' });
  const lea = assurerCompte(db, 'lea');
  const e = refus(() => modifierCompte(db, lea.id, { mail: 'A@x.org', pseudo: 'Zed' }));
  assert.equal(e.code, 'conflit');
  assert.equal(e.champ, 'mail');
  assert.equal(e.message, 'Cette adresse email est déjà prise.');
  assert.equal(lireCompte(db, lea.id)!.email, null);
  assert.equal(lireCompte(db, lea.id)!.pseudo, null);
  assert.equal(lireCompte(db, a.id)!.email, 'a@x.org');
});

test('modifierCompte : login déjà pris → conflit champ login', () => {
  const db = nouvelle();
  assurerCompte(db, 'seb');
  const lea = assurerCompte(db, 'lea');
  const e = refus(() => modifierCompte(db, lea.id, { login: 'seb' }));
  assert.equal(e.code, 'conflit');
  assert.equal(e.champ, 'login');
  assert.equal(lireCompte(db, lea.id)!.username, 'lea');
});

test('modifierCompte : vider login et mail ensemble → invalide ; vider le seul identifiant → invalide ; vider l’un en gardant l’autre passe', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  assert.equal(refus(() => modifierCompte(db, lea.id, { login: null })).code, 'invalide');
  modifierCompte(db, lea.id, { mail: 'l@x.org' });
  const e = refus(() => modifierCompte(db, lea.id, { login: '', mail: '' }));
  assert.equal(e.code, 'invalide');
  assert.equal(e.message, 'Gardez au moins un identifiant ou une adresse email.');
  const c = lireCompte(db, lea.id)!;
  assert.equal(c.username, 'lea');
  assert.equal(c.email, 'l@x.org');
  const sans = modifierCompte(db, lea.id, { login: null });
  assert.equal(sans.username, null);
  assert.equal(sans.nom, 'l@x.org');
});

test('modifierCompte : mail mal formé, pseudo de 41 caractères → invalide avec leur champ ; 40 passe', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  for (const mail of ['a b@x', 'sans-arobase', '@x.org', 'a@@x.org'])
    assert.equal(refus(() => modifierCompte(db, lea.id, { mail })).champ, 'mail', mail);
  const e = refus(() => modifierCompte(db, lea.id, { pseudo: 'x'.repeat(41) }));
  assert.equal(e.code, 'invalide');
  assert.equal(e.champ, 'pseudo');
  assert.equal(modifierCompte(db, lea.id, { pseudo: 'x'.repeat(40) }).nom.length, 40);
  assert.equal(lireCompte(db, lea.id)!.email, null);
});

test('modifierCompte : le mail est rogné et mis en minuscules, admin_vu_le jamais touché', () => {
  const db = nouvelle();
  const lea = assurerCompte(db, 'lea');
  db.prepare('UPDATE comptes SET admin_vu_le = ? WHERE id = ?').run(D, lea.id);
  assert.equal(modifierCompte(db, lea.id, { mail: ' L@X.Org ', pseudo: 'P', login: 'lea2' }).email, 'l@x.org');
  assert.equal((db.prepare('SELECT admin_vu_le a FROM comptes WHERE id = ?').get(lea.id) as { a: string }).a, D);
});

test('login égal au mail d’un autre compte, quelle que soit la casse : conflit champ login, rien d’écrit', () => {
  const db = nouvelle();
  // le mail de Bob vient de sa connexion, celui d'Élodie porte une majuscule accentuée
  assurerCompteOidc(db, { champ: 'mail', valeur: 'bob@exemple.org' });
  assurerCompteOidc(db, { champ: 'mail', valeur: 'élodie@exemple.org' });
  const lea = assurerCompte(db, 'lea');
  const avant = db.prepare('SELECT * FROM comptes ORDER BY id').all();
  for (const login of ['Bob@Exemple.org', 'bob@exemple.org', '  BOB@EXEMPLE.ORG  ', 'Élodie@Exemple.org']) {
    const e = refus(() => modifierCompte(db, lea.id, { login, pseudo: 'Zed' }));
    assert.equal(e.code, 'conflit', login);
    assert.equal(e.champ, 'login', login);
    assert.equal(e.message, 'Cet identifiant est déjà pris.', login);
  }
  assert.deepEqual(db.prepare('SELECT * FROM comptes ORDER BY id').all(), avant);
  // un texte seulement voisin du mail reste libre
  assert.equal(modifierCompte(db, lea.id, { login: 'bob@exemple.or' }).username, 'bob@exemple.or');
});

test('son propre mail est accepté comme login, posé avant ou dans le même geste', () => {
  const db = nouvelle();
  const bob = assurerCompteOidc(db, { champ: 'mail', valeur: 'bob@exemple.org' });
  assert.equal(modifierCompte(db, bob.id, { login: 'Bob@Exemple.org' }).username, 'Bob@Exemple.org');
  const lea = assurerCompte(db, 'lea');
  const c = modifierCompte(db, lea.id, { login: 'Lea@Exemple.org', mail: 'lea@exemple.org' });
  assert.equal(c.username, 'Lea@Exemple.org');
  assert.equal(c.email, 'lea@exemple.org');
});

test('un mail égal au login d’un autre compte est accepté, et ce compte garde son login en se réécrivant', () => {
  const db = nouvelle();
  const porteur = assurerCompte(db, 'lea@exemple.org');
  const autre = assurerCompte(db, 'seb');
  assert.equal(modifierCompte(db, autre.id, { mail: 'lea@exemple.org' }).email, 'lea@exemple.org');
  // le login inchangé n'est pas un « login nouveau » : l'écran qui renvoie tous les champs n'est pas refusé
  const c = modifierCompte(db, porteur.id, { login: 'lea@exemple.org', pseudo: 'Léa' });
  assert.equal(c.username, 'lea@exemple.org');
  assert.equal(c.nom, 'Léa');
});
