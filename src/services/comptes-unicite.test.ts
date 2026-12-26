// AD-connexion-9, B-connexion-8: a login or a pseudo designates one account, whatever its case.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompteOidc, lireCompte, modifierCompte } from './comptes.js';
import { plierNom } from './nom-plie.js';

const PSEUDO_PRIS = 'Ce pseudo est déjà pris.';
const LOGIN_PRIS = 'Cet identifiant est déjà pris.';
const AFFICHE = 'Sans pseudo, votre nom affiché serait celui d’un autre compte : choisissez un pseudo.';

function base() {
  const db = openDb(':memory:');
  migrate(db);
  return db;
}
const login = (db: ReturnType<typeof base>, v: string) => assurerCompteOidc(db, { champ: 'login', valeur: v });
const mail = (db: ReturnType<typeof base>, v: string) => assurerCompteOidc(db, { champ: 'mail', valeur: v });
const tout = (db: ReturnType<typeof base>) => db.prepare('SELECT * FROM comptes ORDER BY id').all();

function refuse(db: ReturnType<typeof base>, f: () => unknown, champ: string, message: string, nature = 'conflit') {
  const avant = tout(db);
  assert.throws(f, (e: { nature?: string; code?: string; champ?: string; message: string }) => {
    assert.deepEqual([e.champ, e.message], [champ, message]);
    assert.equal(e.nature ?? e.code, nature);
    return true;
  });
  assert.deepEqual(tout(db), avant, 'nothing written');
}

test('plierNom : formes de compatibilité, invisibles, espaces, casse ; les accents comptent', () => {
  assert.equal(plierNom('  Jean \t  PAUL '), 'jean paul');
  assert.equal(plierNom('M\u200Ba\u00ADx\uFEFF'), 'max');
  assert.equal(plierNom('Ｍａｘ'), 'max');
  assert.equal(plierNom('E\u200B\u0301lodie'), 'élodie');
  assert.equal(plierNom('\u200B'), '');
  assert.notEqual(plierNom('Léa'), plierNom('Lea'));
});

test('(a) login ou pseudo d’un autre compte, casse ignorée : refusé avec le champ et le message de sa règle', () => {
  const db = base();
  login(db, 'marie');
  const autre = login(db, 'paul');
  refuse(db, () => modifierCompte(db, autre.id, { login: 'Marie' }), 'login', LOGIN_PRIS);
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'MARIE' }), 'pseudo', PSEUDO_PRIS);
  const max = login(db, 'm1');
  modifierCompte(db, max.id, { pseudo: 'Max' });
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'max' }), 'pseudo', PSEUDO_PRIS);
  refuse(db, () => modifierCompte(db, autre.id, { login: 'MAX' }), 'login', LOGIN_PRIS);
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'M\u200Bax' }), 'pseudo', PSEUDO_PRIS);
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'Ｍａｘ' }), 'pseudo', PSEUDO_PRIS);
  mail(db, 'bob@exemple.org');
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'Bob@Exemple.org' }), 'pseudo', PSEUDO_PRIS);
  modifierCompte(db, login(db, 'jp').id, { pseudo: 'Jean Paul' });
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'Jean  Paul' }), 'pseudo', PSEUDO_PRIS);
  modifierCompte(db, login(db, 'el').id, { pseudo: 'Élodie' });
  refuse(db, () => modifierCompte(db, autre.id, { pseudo: 'Élodie'.normalize('NFD') }), 'pseudo', PSEUDO_PRIS);
});

test('(a) vide une fois plié : invalide ; « Lea » face à « Léa », son propre login et un champ inchangé : acceptés', () => {
  const db = base();
  modifierCompte(db, login(db, 'x1').id, { pseudo: 'Léa' });
  const c = login(db, 'paul');
  refuse(db, () => modifierCompte(db, c.id, { pseudo: '\u200B' }), 'pseudo', 'Ce pseudo doit faire de 1 à 40 caractères.', 'invalide');
  refuse(db, () => modifierCompte(db, c.id, { login: '\u200B' }), 'login', 'Cet identifiant n’est pas valide.', 'invalide');
  assert.equal(modifierCompte(db, c.id, { pseudo: 'Lea' }).pseudo, 'Lea');
  assert.equal(modifierCompte(db, c.id, { pseudo: 'PAUL' }).pseudo, 'PAUL');
  assert.equal(modifierCompte(db, c.id, { pseudo: 'PAUL', login: 'paul' }).pseudo, 'PAUL');
});

test('un pseudo se compte en caractères, comme à l’écran et dans la base : 40 émojis passent, 41 non', () => {
  const db = base();
  const c = login(db, 'paul');
  assert.equal(modifierCompte(db, c.id, { pseudo: '🎲'.repeat(40) }).pseudo, '🎲'.repeat(40));
  refuse(db, () => modifierCompte(db, c.id, { pseudo: '🎲'.repeat(41) }), 'pseudo', 'Ce pseudo doit faire de 1 à 40 caractères.', 'invalide');
});

test('(a) un champ inchangé n’est jamais refusé, même partagé par deux comptes d’avant la règle', () => {
  const db = base();
  db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('Marie', 'd'), ('marie', 'd')").run();
  const c = modifierCompte(db, 1, { login: 'Marie', mail: 'm@exemple.org' });
  assert.deepEqual([c.username, c.email], ['Marie', 'm@exemple.org']);
  refuse(db, () => modifierCompte(db, 1, { login: 'MARIE' }), 'login', LOGIN_PRIS);
});

test('(b) connexion par login : « Marie » rend « marie » sans rien écrire ; deux jumeaux rendent chacun le sien, sinon le plus petit id', () => {
  const db = base();
  const marie = login(db, 'marie');
  const avant = tout(db);
  assert.equal(login(db, 'Marie').id, marie.id);
  assert.deepEqual(tout(db), avant);
  const jumeaux = base();
  jumeaux.prepare("INSERT INTO comptes (id, username, cree_le) VALUES (7, 'Marie', 'd'), (3, 'marie', 'd')").run();
  assert.equal(login(jumeaux, 'Marie').id, 7);
  assert.equal(login(jumeaux, 'marie').id, 3);
  assert.equal(login(jumeaux, 'MARIE').id, 3);
  assert.equal(tout(jumeaux).length, 2);
});

test('(c) arrivant au nom déjà pris : créé sous « marie (2) », puis « (3) » ; l’autre compte intact', () => {
  const db = base();
  const titulaire = login(db, 'x1');
  modifierCompte(db, titulaire.id, { pseudo: 'Marie' });
  const avant = lireCompte(db, titulaire.id);
  const arrivant = login(db, 'marie');
  assert.deepEqual([arrivant.username, arrivant.nom], ['marie', 'marie (2)']);
  assert.deepEqual(lireCompte(db, titulaire.id), avant);
  const apres = tout(db);
  assert.equal(login(db, 'marie').id, arrivant.id);
  assert.deepEqual(tout(db), apres);

  const pris = base();
  modifierCompte(pris, login(pris, 'x1').id, { pseudo: 'Marie' });
  modifierCompte(pris, login(pris, 'x2').id, { pseudo: 'MARIE (2)' });
  assert.equal(login(pris, 'marie').nom, 'marie (3)');
});

test('(c) arrivant par mail au nom pris : pseudo coupé à 40 caractères, numéro libre ; une connexion n’est jamais refusée', () => {
  const db = base();
  const long = `${'a'.repeat(48)}@exemple.org`;
  assert.equal(long.length, 60);
  login(db, long);
  const arrivant = mail(db, long);
  assert.equal(arrivant.username, null);
  assert.equal(arrivant.nom, `${'a'.repeat(36)} (2)`);
  const autre = `${'a'.repeat(48)}@exemple.net`;
  login(db, autre);
  assert.equal(mail(db, autre).nom, `${'a'.repeat(36)} (3)`);
  modifierCompte(db, login(db, 'x9').id, { pseudo: 'z@exemple.org' });
  assert.equal(mail(db, 'z@exemple.org').nom, 'z@exemple.org (2)');
});

test('(d) sans pseudo, le nom affiché ne passe pas pour un autre compte', () => {
  const db = base();
  modifierCompte(db, login(db, 'x1').id, { pseudo: 'Marie' });
  const c = login(db, 'marie');
  assert.equal(c.nom, 'marie (2)');
  refuse(db, () => modifierCompte(db, c.id, { pseudo: '' }), 'pseudo', AFFICHE);
  assert.equal(modifierCompte(db, c.id, { pseudo: 'Marie-Lou' }).nom, 'Marie-Lou');

  login(db, 'seb@exemple.org');
  const invite = mail(db, 'g@exemple.org');
  refuse(db, () => modifierCompte(db, invite.id, { mail: 'seb@exemple.org' }), 'pseudo', AFFICHE);
  assert.equal(modifierCompte(db, invite.id, { pseudo: 'Gil', mail: 'seb@exemple.org' }).email, 'seb@exemple.org');
});

test('(d) retirer son login quand le mail restant est le login d’un autre : même refus', () => {
  const db = base();
  login(db, 'seb@exemple.org');
  const c = login(db, 'gil');
  modifierCompte(db, c.id, { mail: 'seb@exemple.org' });
  refuse(db, () => modifierCompte(db, c.id, { login: null }), 'pseudo', AFFICHE);
});
