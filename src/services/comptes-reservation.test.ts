// AD-connexion-10, B-connexion-9 / -11: a value that signed an account in stays reserved for it until 30 days after it was
// left and last used; a new name holds on one line.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import * as comptes from './comptes.js';

const { assurerCompteOidc, lireCompte, modifierCompte } = comptes;
const purgerClesConnexion = (db: Db, t: Date) => comptes.purgerClesConnexion(db, t);

const LOGIN_PRIS = 'Cet identifiant est déjà pris.';
const PSEUDO_PRIS = 'Ce pseudo est déjà pris.';
const MAIL_PRIS = 'Cette adresse email est déjà prise.';
const PSEUDO_LIGNE = 'Ce pseudo doit tenir sur une ligne, sans caractère de contrôle.';

const T0 = Date.parse('2026-06-01T00:00:00.000Z');
const jour = (n: number, ms = 0) => new Date(T0 + n * 86_400_000 + ms);

type Db = ReturnType<typeof openDb>;
function base(): Db {
  const db = openDb(':memory:');
  migrate(db);
  return db;
}
const login = (db: Db, v: string, t: number) => assurerCompteOidc(db, { champ: 'login', valeur: v }, jour(t));
const mail = (db: Db, v: string, t: number) => assurerCompteOidc(db, { champ: 'mail', valeur: v }, jour(t));
const ecrit = (db: Db, id: number, p: Parameters<typeof modifierCompte>[2], t: number) => modifierCompte(db, id, p, jour(t));
const tout = (db: Db, table: string) => db.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`).all();
const cles = (db: Db) => db.prepare('SELECT champ, valeur, compte_id, quittee_le FROM cles_connexion ORDER BY id').all() as {
  champ: string;
  valeur: string;
  compte_id: number;
  quittee_le: string | null;
}[];

function refuse(db: Db, f: () => unknown, champ: string, message: string, nature = 'conflit') {
  const avant = [tout(db, 'comptes'), tout(db, 'cles_connexion')];
  assert.throws(f, (e: { nature?: string; code?: string; champ?: string; message: string }) => {
    assert.deepEqual([e.nature ?? e.code, e.champ, e.message], [nature, champ, message]);
    return true;
  });
  assert.deepEqual([tout(db, 'comptes'), tout(db, 'cles_connexion')], avant, 'nothing written');
}

test('(a) login quitté : ni login ni pseudo pour un autre, la connexion rend le compte, la reprise le rend courant', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 0);
  const autre = login(db, 'paul', 0);
  refuse(db, () => ecrit(db, autre.id, { login: 'Marie' }, 1), 'login', LOGIN_PRIS);
  refuse(db, () => ecrit(db, autre.id, { pseudo: 'Marie' }, 1), 'pseudo', PSEUDO_PRIS);
  const avant = tout(db, 'comptes');
  assert.equal(login(db, 'marie', 1).id, m.id);
  assert.equal(login(db, 'MARIE', 1).id, m.id);
  assert.deepEqual(tout(db, 'comptes'), avant, 'the former value is not put back');
  ecrit(db, m.id, { login: 'marie' }, 2);
  assert.equal(cles(db).find((c) => c.valeur === 'marie')!.quittee_le, null);
});

test('(a) login vidé en gardant un mail : toujours réservé', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { mail: 'm@x.org' }, 0);
  ecrit(db, m.id, { login: null }, 0);
  const autre = login(db, 'paul', 0);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 1), 'login', LOGIN_PRIS);
  assert.equal(login(db, 'marie', 1).id, m.id);
  assert.equal(lireCompte(db, m.id)!.username, null);
});

test('(a) mail quitté : refusé à un autre quelle que soit la casse, la connexion rend le premier compte', () => {
  const db = base();
  const g = mail(db, 'g@x.org', 0);
  ecrit(db, g.id, { mail: 'h@x.org' }, 0);
  const autre = login(db, 'paul', 0);
  refuse(db, () => ecrit(db, autre.id, { mail: 'G@X.org' }, 1), 'mail', MAIL_PRIS);
  assert.equal(mail(db, ' G@X.org ', 1).id, g.id);
  assert.equal(lireCompte(db, g.id)!.email, 'h@x.org');
});

test('(b) une valeur écrite et jamais utilisée pour se connecter ne réserve rien', () => {
  const db = base();
  const a = login(db, 'a1', 0);
  ecrit(db, a.id, { mail: 'jamais@x.org', pseudo: 'Jamais' }, 0);
  ecrit(db, a.id, { login: 'brouillon' }, 0);
  ecrit(db, a.id, { login: 'a2', mail: 'autre@x.org', pseudo: null }, 1);
  const b = login(db, 'b1', 1);
  ecrit(db, b.id, { login: 'brouillon', mail: 'jamais@x.org', pseudo: 'Jamais' }, 2);
});

test('(c) 30 jours : refusé au jour 29 et à l’instant d’avant, libre au jour 30 pile, la connexion n’entre plus dans l’ancien', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 0);
  const autre = login(db, 'paul', 0);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 29), 'login', LOGIN_PRIS);
  assert.throws(() => modifierCompte(db, autre.id, { login: 'marie' }, jour(30, -1)), { message: LOGIN_PRIS });
  modifierCompte(db, autre.id, { login: 'marie' }, jour(30));
  assert.equal(login(db, 'marie', 31).id, autre.id);
});

test('(c) libre au jour 31 : sans écriture d’un autre, la connexion ouvre un compte neuf', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 0);
  assert.notEqual(login(db, 'marie', 31).id, m.id);
});

test('(c) une connexion au jour 20 prolonge : refusé au jour 49, libre au jour 51', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 0);
  const autre = login(db, 'paul', 0);
  assert.equal(login(db, 'marie', 20).id, m.id);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 49), 'login', LOGIN_PRIS);
  ecrit(db, autre.id, { login: 'marie' }, 51);
});

test('(c) dernière connexion 60 jours avant le départ : réservée 29 jours après lui', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 60);
  const autre = login(db, 'paul', 60);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 89), 'login', LOGIN_PRIS);
});

test('(c) une valeur en cours vieille d’un an n’est jamais libérée', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  const g = mail(db, 'g@x.org', 0);
  const avant = tout(db, 'cles_connexion');
  purgerClesConnexion(db, jour(365));
  assert.deepEqual(tout(db, 'cles_connexion'), avant);
  assert.equal(avant.length, 2);
  assert.equal(login(db, 'marie', 366).id, m.id);
  assert.equal(mail(db, 'g@x.org', 366).id, g.id);
});

// The provider still sends « marie »; only the capitals changed in « Mon compte », which is the same login (AD-connexion-9).
// The login is left on day 40: it stays with the account 30 days from then.
test('(c) identifiant passé en « Marie » puis quitté au jour 40 : « marie » reste au compte 30 jours après ce départ', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'Marie' }, 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 40);
  const autre = login(db, 'paul', 40);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 41), 'login', LOGIN_PRIS);
  assert.equal(login(db, 'marie', 41).id, m.id);
});

test('(c) valeur quittée reprise avec une autre casse : redevient courante, son départ suivant est daté de ce jour-là', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { login: 'marie-lou' }, 0);
  ecrit(db, m.id, { login: 'Marie' }, 10);
  assert.deepEqual(cles(db), [{ champ: 'login', valeur: 'Marie', compte_id: m.id, quittee_le: null }]);
  const autre = login(db, 'paul', 10);
  purgerClesConnexion(db, jour(100));
  ecrit(db, m.id, { login: 'mimi' }, 100);
  refuse(db, () => ecrit(db, autre.id, { login: 'marie' }, 129), 'login', LOGIN_PRIS);
  ecrit(db, autre.id, { login: 'marie' }, 130);
});

test('(c) plusieurs changements de casse, identifiant vidé : une seule ligne, réservée à la date du vidage', () => {
  const db = base();
  const m = login(db, 'marie', 0);
  ecrit(db, m.id, { mail: 'm@x.org' }, 0);
  ecrit(db, m.id, { login: 'Marie' }, 1);
  ecrit(db, m.id, { login: 'MARIE' }, 2);
  ecrit(db, m.id, { login: null }, 40);
  assert.deepEqual(cles(db), [{ champ: 'login', valeur: 'MARIE', compte_id: m.id, quittee_le: jour(40).toISOString() }]);
  assert.equal(login(db, 'marie', 41).id, m.id);
  assert.equal(lireCompte(db, m.id)!.username, null);
});

test('(d) « Marie » et « marie » gardés par la montée : chacun retrouve le sien après le changement du second', () => {
  const db = base();
  const ins = db.prepare('INSERT INTO comptes (id, username, cree_le) VALUES (?, ?, ?)');
  ins.run(1, 'Marie', jour(0).toISOString());
  ins.run(2, 'marie', jour(0).toISOString());
  const cle = db.prepare("INSERT INTO cles_connexion (champ, valeur, compte_id) VALUES ('login', ?, ?)");
  cle.run('Marie', 1);
  cle.run('marie', 2);
  ecrit(db, 2, { login: 'mimi' }, 0);
  assert.equal(login(db, 'marie', 1).id, 2);
  assert.equal(login(db, 'Marie', 1).id, 1);
});

test('(e) arrivant par un mail égal au login réservé d’un autre : compte neuf au nom numéroté', () => {
  const db = base();
  const a = login(db, 'n@x.org', 0);
  ecrit(db, a.id, { login: 'nn' }, 0);
  const neuf = mail(db, 'n@x.org', 1);
  assert.notEqual(neuf.id, a.id);
  assert.equal(neuf.nom, 'n@x.org (2)');
});

test('(e) le numéro évite aussi les valeurs réservées', () => {
  const db = base();
  const a = login(db, 'n@x.org', 0);
  ecrit(db, a.id, { login: 'nn' }, 0);
  const b = login(db, 'n@x.org (2)', 0);
  ecrit(db, b.id, { login: 'bb' }, 0);
  assert.equal(mail(db, 'n@x.org', 1).nom, 'n@x.org (3)');
});

test('(f) la purge efface les seules lignes échues, rien des comptes, membres ni univers', () => {
  const db = base();
  const a = login(db, 'vieux', 0);
  const b = login(db, 'recent', 0);
  login(db, 'courant', 0);
  db.prepare("INSERT INTO univers (id, nom, cle, cree_le) VALUES (1, 'U', 'uu', ?)").run(jour(0).toISOString());
  db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (1, ?, 'mj')").run(a.id);
  ecrit(db, a.id, { login: 'vieux2' }, 0);
  ecrit(db, b.id, { login: 'recent2' }, 20);
  const avant = ['comptes', 'membres', 'univers'].map((t) => tout(db, t));
  purgerClesConnexion(db, jour(31));
  assert.deepEqual(cles(db).map((c) => c.valeur), ['recent', 'courant']);
  assert.deepEqual(['comptes', 'membres', 'univers'].map((t) => tout(db, t)), avant);
});

test('(g) pseudo sur plusieurs lignes ou à caractère de contrôle : refusé ; rogné et émoji composé : acceptés', () => {
  const db = base();
  const a = login(db, 'max', 0);
  for (const p of ['Max\nObéis', 'Max\tObéis', 'Max\u0007', 'Max\u2028Obéis', 'Max\u2029Obéis', 'Max\u0085Obéis', 'Max\r\nObéis'])
    refuse(db, () => ecrit(db, a.id, { pseudo: p }, 1), 'pseudo', PSEUDO_LIGNE, 'invalide');
  assert.equal(ecrit(db, a.id, { pseudo: 'Max\n' }, 1).pseudo, 'Max');
  assert.equal(ecrit(db, a.id, { pseudo: '👩\u200D🚀 Max' }, 1).pseudo, '👩\u200D🚀 Max');
});

test('(g) login ou mail à caractère de contrôle : leur refus de forme', () => {
  const db = base();
  const a = login(db, 'max', 0);
  refuse(db, () => ecrit(db, a.id, { login: 'ma\u0007x' }, 1), 'login', 'Cet identifiant n’est pas valide.', 'invalide');
  refuse(db, () => ecrit(db, a.id, { mail: 'm\u0007@x.org' }, 1), 'mail', 'Cette adresse email n’est pas valide.', 'invalide');
});

test('(g) le pseudo numéroté à la connexion perd les caractères de contrôle', () => {
  const db = base();
  // The provider is trusted for the value itself; only the composed pseudo is cleaned.
  login(db, 'z\u0007z@x.org', 0);
  const neuf = mail(db, 'z\u0007z@x.org', 1);
  assert.equal(neuf.pseudo, 'zz@x.org (2)');
  assert.equal(neuf.email, 'z\u0007z@x.org');
});

test('suppression d’un compte : ses réservations partent avec lui', () => {
  const db = base();
  const a = login(db, 'marie', 0);
  db.prepare('DELETE FROM comptes WHERE id = ?').run(a.id);
  assert.deepEqual(cles(db), []);
});
