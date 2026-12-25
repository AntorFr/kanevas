// /api/moi et les noms affichés (kanevas-connexion-publique-identites, AD-connexion-3/4), par les routes de session en mode bouchon.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');

type App = Awaited<ReturnType<typeof buildApp>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}
const un = (app: App, sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const E = un(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const appel = (h: { cookie: string }, method: 'GET' | 'PATCH' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url, headers: h, payload });
  return { app, antor, lea, E, appel };
}

test('GET /api/moi : un compte au login seul rend username, nom, identifiant, mail nul, pseudo nul', async () => {
  const w = await monde();
  const r = await w.appel(w.lea, 'GET', '/api/moi');
  assert.equal(r.statusCode, 200);
  const m = r.json();
  assert.equal(m.username, 'lea');
  assert.equal(m.nom, 'lea');
  assert.equal(m.identifiant, 'lea');
  assert.equal(m.mail, null);
  assert.equal(m.pseudo, null);
  await w.app.close();
});

test('PATCH /api/moi {pseudo} : 200, même forme que GET, et la liste des membres dit le pseudo, le login restant', async () => {
  const w = await monde();
  const p = await w.appel(w.lea, 'PATCH', '/api/moi', { pseudo: 'Léa la Brave' });
  assert.equal(p.statusCode, 200, p.body);
  assert.deepEqual(p.json(), (await w.appel(w.lea, 'GET', '/api/moi')).json());
  assert.equal(p.json().nom, 'Léa la Brave');
  assert.equal(p.json().username, 'lea');
  assert.equal(p.json().identifiant, 'lea');
  const mem = await w.appel(w.antor, 'GET', `/api/univers/${w.E}/membres`);
  assert.equal(mem.statusCode, 200, mem.body);
  const ligne = mem.json().find((x: { username: string }) => x.username === 'lea');
  assert.ok(ligne, mem.body);
  assert.equal(ligne.nom, 'Léa la Brave');
  await w.app.close();
});

test('PATCH /api/moi : un mail pris → 409 champ mail ; mail mal formé → 400 champ mail ; pseudo trop long → 400 champ pseudo', async () => {
  const w = await monde();
  assert.equal((await w.appel(w.antor, 'PATCH', '/api/moi', { mail: 'Pris@x.org' })).statusCode, 200);
  const pris = await w.appel(w.lea, 'PATCH', '/api/moi', { mail: 'pris@x.org' });
  assert.equal(pris.statusCode, 409);
  assert.equal(pris.json().champ, 'mail');
  assert.equal(pris.json().message, 'Cette adresse email est déjà prise.');
  const mal = await w.appel(w.lea, 'PATCH', '/api/moi', { mail: 'a b@x' });
  assert.equal(mal.statusCode, 400);
  assert.equal(mal.json().champ, 'mail');
  const long = await w.appel(w.lea, 'PATCH', '/api/moi', { pseudo: 'x'.repeat(41) });
  assert.equal(long.statusCode, 400);
  assert.equal(long.json().champ, 'pseudo');
  assert.equal((await w.appel(w.lea, 'GET', '/api/moi')).json().mail, null);
  await w.app.close();
});

test('PATCH /api/moi : sans session 401 ; login et mail vidés ensemble → 400 sans rien écrire ; mail posé, identifiant = login', async () => {
  const w = await monde();
  assert.equal((await w.app.inject({ method: 'PATCH', url: '/api/moi', payload: { pseudo: 'x' } })).statusCode, 401);
  const ok = await w.appel(w.lea, 'PATCH', '/api/moi', { mail: 'lea@x.org' });
  assert.equal(ok.json().mail, 'lea@x.org');
  assert.equal(ok.json().identifiant, 'lea');
  const vide = await w.appel(w.lea, 'PATCH', '/api/moi', { login: '', mail: '' });
  assert.equal(vide.statusCode, 400);
  assert.equal(vide.json().message, 'Gardez au moins un identifiant ou une adresse email.');
  const apres = (await w.appel(w.lea, 'GET', '/api/moi')).json();
  assert.equal(apres.username, 'lea');
  assert.equal(apres.mail, 'lea@x.org');
  // login retiré, le mail porte le compte : username nul, identifiant = mail
  const sans = await w.appel(w.lea, 'PATCH', '/api/moi', { login: null });
  assert.equal(sans.statusCode, 200, sans.body);
  assert.equal(sans.json().username, null);
  assert.equal(sans.json().identifiant, 'lea@x.org');
  assert.equal(sans.json().nom, 'lea@x.org');
  await w.app.close();
});

test('l’historique d’un univers nomme l’auteur par son pseudo une fois posé', async () => {
  const w = await monde();
  await w.appel(w.antor, 'PATCH', '/api/moi', { pseudo: 'Maître Antor' });
  const f = await w.appel(w.antor, 'POST', `/api/univers/${w.E}/fiches`, { type: 'personnage', titre: 'Aldric', charge: { pj: false } });
  assert.equal(f.statusCode, 201, f.body);
  const h = await w.appel(w.antor, 'GET', `/api/univers/${w.E}/historique`);
  assert.equal(h.statusCode, 200, h.body);
  const l = h.json().lignes[0];
  assert.equal(l.compte.username, 'Maître Antor');
  const c = await w.appel(w.antor, 'GET', `/api/univers/${w.E}/historique/contributeurs`);
  assert.ok(JSON.stringify(c.json()).includes('Maître Antor'));
  await w.app.close();
});

test('PATCH /api/moi : un login égal au mail d’un autre compte → 409 champ login, rien d’écrit ; le sien est accepté', async () => {
  const w = await monde();
  assert.equal((await w.appel(w.antor, 'PATCH', '/api/moi', { mail: 'bob@exemple.org' })).statusCode, 200);
  const pris = await w.appel(w.lea, 'PATCH', '/api/moi', { login: 'Bob@Exemple.org' });
  assert.equal(pris.statusCode, 409, pris.body);
  assert.equal(pris.json().champ, 'login');
  assert.equal(pris.json().message, 'Cet identifiant est déjà pris.');
  assert.equal((await w.appel(w.lea, 'GET', '/api/moi')).json().username, 'lea');
  const sien = await w.appel(w.antor, 'PATCH', '/api/moi', { login: 'Bob@Exemple.org' });
  assert.equal(sien.statusCode, 200, sien.body);
  assert.equal(sien.json().username, 'Bob@Exemple.org');
  await w.app.close();
});
