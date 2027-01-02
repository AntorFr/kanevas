// B-connexion-9, -10 and -11, written from the need: what stays reserved when a sign-in value is changed or cleared, who
// releases it, and what a pseudo may not hold. Simulated providers, real routes, the application clock moved by the test.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
process.env.OIDC_ISSUER = 'https://idp.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
process.env.OIDC_SECOND_ISSUER = 'https://invite.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invite';
process.env.OIDC_SECOND_CLIENT_SECRET = 'secret2';
process.env.OIDC_SECOND_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/second/callback';
process.env.OIDC_SECOND_SCOPES = 'openid email';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerUniversRoutes } = await import('./univers.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes], gardees: [registerUniversRoutes, registerInstanceRoutes] });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
type Info = Record<string, unknown>;
const userinfo: Record<string, Info> = {};

const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  const json = (o: object) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  for (const host of ['idp.example', 'invite.example']) {
    const base = `https://${host}`;
    if (!url.startsWith(base)) continue;
    if (url.endsWith('/.well-known/openid-configuration')) {
      return json({
        issuer: `${base}/`,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        userinfo_endpoint: `${base}/userinfo`,
        jwks_uri: `${base}/jwks`,
      });
    }
    if (url === `${base}/token`) {
      // The id_token is checked against the real clock, not the application one.
      const now = Math.floor(Date.now() / 1000);
      const aud = host === 'idp.example' ? 'kanevas' : 'kanevas-invite';
      const idToken = `${b64({ alg: 'RS256' })}.${b64({ iss: `${base}/`, aud, sub: 'sub-1', iat: now, exp: now + 300 })}.c2ln`;
      return json({ access_token: 'at', token_type: 'Bearer', id_token: idToken, expires_in: 300 });
    }
    if (url === `${base}/userinfo`) return json({ sub: 'sub-1', ...userinfo[host] });
  }
  return vraiFetch(input);
}) as typeof fetch;

type App = Awaited<ReturnType<typeof monter>>;
const PREFIXE = { principal: '/api/auth/oidc', second: '/api/auth/oidc/second' } as const;
const HOTE = { principal: 'idp.example', second: 'invite.example' } as const;

async function connecter(app: App, f: 'principal' | 'second', info: Info): Promise<string> {
  userinfo[HOTE[f]] = info;
  const login = await app.inject({ url: `${PREFIXE[f]}/login` });
  const state = new URL(String(login.headers.location)).searchParams.get('state')!;
  const tx = login.cookies.find((c) => c.name === 'kanevas_oidc_tx')!;
  const cb = await app.inject({ url: `${PREFIXE[f]}/callback?code=c&state=${state}`, headers: { cookie: `kanevas_oidc_tx=${tx.value}` } });
  const s = cb.cookies.find((c) => c.name === 'kanevas_session');
  assert.ok(s, cb.body);
  return `kanevas_session=${s.value}`;
}

const T0 = Date.parse('2026-06-01T12:00:00.000Z');
const JOUR = 86_400_000;
const jour = (n: number) => new Date(T0 + n * JOUR).toISOString();

async function monde() {
  const app = await monter();
  const horloge = { jour: 0, ms: 0 };
  app.horloge = () => new Date(T0 + horloge.jour * JOUR + horloge.ms);
  const patch = async (cookie: string, payload: Info) => app.inject({ method: 'PATCH', url: '/api/moi', headers: { cookie }, payload });
  const ecrire = async (cookie: string, payload: Info) => {
    const r = await patch(cookie, payload);
    assert.equal(r.statusCode, 200, r.body);
  };
  const lire = (cookie: string) => app.inject({ url: '/api/instance/cles-connexion', headers: { cookie } });
  const liberer = (cookie: string, id: number | string) =>
    app.inject({ method: 'DELETE', url: `/api/instance/cles-connexion/${id}`, headers: { cookie } });
  const lignes = () => app.db.prepare('SELECT * FROM cles_connexion ORDER BY id').all() as Array<Record<string, unknown>>;
  const cle = (valeur: string) => lignes().find((l) => l.valeur === valeur)!.id as number;
  const compte = (username: string) =>
    (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(username) as { id: number }).id;
  const admin = () => connecter(app, 'principal', { preferred_username: 'maitre', groups: ['parents'] });
  return { app, horloge, patch, ecrire, lire, liberer, lignes, cle, compte, admin };
}

const LOGIN_PRIS = 'Cet identifiant est déjà pris.';
const PSEUDO_PRIS = 'Ce pseudo est déjà pris.';
const MAIL_PRIS = 'Cette adresse email est déjà prise.';
const UNE_LIGNE = 'Ce pseudo doit tenir sur une ligne, sans caractère de contrôle.';

type Monde = Awaited<ReturnType<typeof monde>>;
const moi = async (w: Monde, cookie: string) => (await w.app.inject({ url: '/api/moi', headers: { cookie } })).json();
const nombre = (w: Monde) => (w.app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n;
const principal = (w: Monde, login: string) => connecter(w.app, 'principal', { preferred_username: login });
const invite = (w: Monde, email: string) => connecter(w.app, 'second', { email });
/** The number of the account a session belongs to: the one whose login or mail `/api/moi` shows. */
async function numero(w: Monde, cookie: string): Promise<number> {
  const m = await moi(w, cookie);
  return (w.app.db.prepare('SELECT id FROM comptes WHERE username IS ? AND email IS ?').get(m.username, m.mail) as { id: number }).id;
}
async function refus(w: Monde, cookie: string, payload: Info, champ: string, message: string) {
  const r = await w.patch(cookie, payload);
  assert.equal(r.statusCode, 409, `${JSON.stringify(payload)} : ${r.statusCode} ${r.body}`);
  assert.equal(r.json().champ, champ, r.body);
  assert.ok(r.body.includes(message), r.body);
}

test('B-connexion-9 : un identifiant VIDÉ reste à son compte, qu’il rouvre sans y être remis ; personne ne le prend, ni en pseudo, ni en autre casse', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  const id = await numero(w, marie);
  await w.ecrire(marie, { mail: 'marie@exemple.org' });
  await w.ecrire(marie, { login: null });
  const zoe = await invite(w, 'zoe@exemple.org');
  await refus(w, zoe, { login: 'marie' }, 'login', LOGIN_PRIS);
  await refus(w, zoe, { login: 'MARIE' }, 'login', LOGIN_PRIS);
  await refus(w, zoe, { pseudo: 'Marie' }, 'pseudo', PSEUDO_PRIS);
  const retour = await principal(w, 'marie');
  assert.equal(await numero(w, retour), id);
  assert.equal((await moi(w, retour)).username, null);
  assert.equal(nombre(w), 2);
  await w.app.close();
});

test('B-connexion-9 : une adresse VIDÉE reste à son compte, qu’elle rouvre ; personne ne l’écrit, ni en autre casse, ni en pseudo', async () => {
  const w = await monde();
  const gil = await invite(w, 'gil@exemple.org');
  const id = await numero(w, gil);
  await w.ecrire(gil, { login: 'gil' });
  await w.ecrire(gil, { mail: '' });
  const zoe = await invite(w, 'zoe@exemple.org');
  await refus(w, zoe, { mail: 'GIL@Exemple.org' }, 'mail', MAIL_PRIS);
  await refus(w, zoe, { pseudo: 'gil@exemple.org' }, 'pseudo', PSEUDO_PRIS);
  const retour = await invite(w, 'Gil@exemple.org');
  assert.equal(await numero(w, retour), id);
  assert.equal((await moi(w, retour)).mail, null);
  assert.equal(nombre(w), 2);
  await w.app.close();
});

test('B-connexion-9 : un nom écrit dans « Mon compte » qui n’a jamais servi à se connecter n’est pas réservé', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  await w.ecrire(marie, { login: 'brouillon', mail: 'brouillon@exemple.org' });
  await w.ecrire(marie, { login: 'marie', mail: 'marie@exemple.org' });
  const zoe = await invite(w, 'zoe@exemple.org');
  await w.ecrire(zoe, { login: 'brouillon' });
  await w.ecrire(zoe, { mail: 'brouillon@exemple.org' });
  await w.app.close();
});

test('B-connexion-9 : l’adresse remplie puis utilisée par le second fournisseur est réservée à son tour quand on la change', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  const id = await numero(w, marie);
  await w.ecrire(marie, { mail: 'marie@exemple.org' });
  assert.equal(await numero(w, await invite(w, 'marie@exemple.org')), id);
  await w.ecrire(marie, { mail: 'neuve@exemple.org' });
  const zoe = await invite(w, 'zoe@exemple.org');
  await refus(w, zoe, { mail: 'marie@exemple.org' }, 'mail', MAIL_PRIS);
  assert.equal(await numero(w, await invite(w, 'marie@exemple.org')), id);
  await w.app.close();
});

test('B-connexion-9 : les 30 jours courent depuis la dernière connexion par l’ancien nom ; libre à l’échéance, il ne mène plus au compte', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  const id = await numero(w, marie);
  await w.ecrire(marie, { login: 'marie-lou' });
  const zoe = await invite(w, 'zoe@exemple.org');
  w.horloge.jour = 25;
  assert.equal(await numero(w, await principal(w, 'marie')), id);
  w.horloge.jour = 55;
  w.horloge.ms = -1000;
  await refus(w, zoe, { login: 'marie' }, 'login', LOGIN_PRIS);
  w.horloge.ms = 0;
  const neuf = await principal(w, 'marie');
  assert.notEqual(await numero(w, neuf), id);
  assert.equal((await moi(w, neuf)).username, 'marie');
  assert.equal(nombre(w), 3);
  await w.app.close();
});

test('B-connexion-9 : l’ancienne adresse d’un invité ne s’ouvre pas par la connexion principale, qui ne cherche que par l’identifiant', async () => {
  const w = await monde();
  const gil = await invite(w, 'gil@exemple.org');
  const id = await numero(w, gil);
  await w.ecrire(gil, { mail: 'autre@exemple.org' });
  const intrus = await principal(w, 'gil@exemple.org');
  assert.notEqual(await numero(w, intrus), id);
  assert.equal((await moi(w, intrus)).mail, null);
  assert.equal((await moi(w, intrus)).nom, 'gil@exemple.org (2)');
  assert.equal(await numero(w, await invite(w, 'gil@exemple.org')), id);
  await w.app.close();
});

test('B-connexion-9 : une ancienne valeur ne désigne plus personne à l’ajout ni à la suggestion, et la reprendre est permis à son compte', async () => {
  const w = await monde();
  const admin = await w.admin();
  const u = await w.app.inject({ method: 'POST', url: '/api/univers', headers: { cookie: admin }, payload: { nom: 'Brume', description: '' } });
  assert.equal(u.statusCode, 201, u.body);
  const uid = (w.app.db.prepare('SELECT id FROM univers').get() as { id: number }).id;
  const gil = await invite(w, 'gil@exemple.org');
  await w.ecrire(gil, { login: 'gil' });
  await principal(w, 'gil');
  await w.ecrire(gil, { login: 'roland', mail: 'neuve@exemple.org' });
  for (const texte of ['gil', 'gil@exemple.org']) {
    const r = await w.app.inject({ method: 'POST', url: `/api/univers/${uid}/membres`, headers: { cookie: admin }, payload: { username: texte, role: 'joueur' } });
    assert.equal(r.statusCode, 400, r.body);
    assert.ok(r.body.includes('jamais connecté'), r.body);
  }
  const s = await w.app.inject({ url: `/api/univers/${uid}/comptes?q=gi`, headers: { cookie: admin } });
  assert.equal(s.statusCode, 200, s.body);
  assert.deepEqual(s.json().comptes, []);
  await w.ecrire(gil, { login: 'gil', mail: 'gil@exemple.org' });
  assert.equal((await moi(w, gil)).username, 'gil');
  await w.app.close();
});

test('B-connexion-9 : l’identifiant repris avec une autre casse, puis quitté, reste réservé', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  const id = await numero(w, marie);
  await w.ecrire(marie, { login: 'Marie' });
  await w.ecrire(marie, { login: 'roland' });
  const zoe = await invite(w, 'zoe@exemple.org');
  await refus(w, zoe, { login: 'marie' }, 'login', LOGIN_PRIS);
  assert.equal(await numero(w, await principal(w, 'marie')), id);
  assert.equal(nombre(w), 2);
  await w.app.close();
});

test('B-connexion-10 : libérée, la valeur est prise aussitôt et mène à qui l’a prise ; le compte d’origine, sa session et ses rôles restent', async () => {
  const w = await monde();
  const admin = await w.admin();
  const u = await w.app.inject({ method: 'POST', url: '/api/univers', headers: { cookie: admin }, payload: { nom: 'Brume', description: '' } });
  assert.equal(u.statusCode, 201, u.body);
  const uid = (w.app.db.prepare('SELECT id FROM univers').get() as { id: number }).id;
  const marie = await principal(w, 'marie');
  const ajout = await w.app.inject({ method: 'POST', url: `/api/univers/${uid}/membres`, headers: { cookie: admin }, payload: { username: 'marie', role: 'joueur' } });
  assert.equal(ajout.statusCode, 201, ajout.body);
  await w.ecrire(marie, { login: 'marie-lou' });
  const photo = () => ({
    comptes: w.app.db.prepare('SELECT * FROM comptes ORDER BY id').all(),
    membres: w.app.db.prepare('SELECT * FROM membres ORDER BY compte_id').all(),
  });
  const avant = photo();
  const liste = (await w.lire(admin)).json() as { cles: Array<{ id: number; valeur: string }> };
  assert.deepEqual(liste.cles.map((c) => c.valeur), ['marie']);
  assert.equal((await w.liberer(admin, liste.cles[0].id)).statusCode, 204);
  assert.deepEqual(photo(), avant);
  assert.equal((await moi(w, marie)).username, 'marie-lou');
  const zoe = await invite(w, 'zoe@exemple.org');
  await w.ecrire(zoe, { login: 'marie' });
  assert.equal(await numero(w, await principal(w, 'marie')), await numero(w, zoe));
  await w.app.close();
});

test('B-connexion-10 : ni sans session, ni son propre titulaire ne lisent ni ne libèrent les anciennes valeurs', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  await w.ecrire(marie, { login: 'marie-lou' });
  const id = w.cle('marie');
  assert.equal((await w.app.inject({ url: '/api/instance/cles-connexion' })).statusCode, 401);
  assert.equal((await w.app.inject({ method: 'DELETE', url: `/api/instance/cles-connexion/${id}` })).statusCode, 401);
  assert.equal((await w.lire(marie)).statusCode, 404);
  assert.equal((await w.liberer(marie, id)).statusCode, 404);
  assert.ok(w.lignes().some((l) => l.id === id));
  await w.app.close();
});

test('B-connexion-11 : un pseudo avec saut de ligne ou caractère de contrôle est refusé sous son champ, rien d’autre n’est écrit', async () => {
  const w = await monde();
  const marie = await principal(w, 'marie');
  for (const code of [0x0a, 0x0d, 0x09, 0x00, 0x1b, 0x7f, 0x85, 0x2028, 0x2029]) {
    const nom = `U+${code.toString(16).padStart(4, '0')}`;
    const r = await w.patch(marie, { pseudo: `Ma${String.fromCharCode(code)}rie`, mail: 'marie@exemple.org' });
    assert.equal(r.statusCode, 400, `${nom} : ${r.statusCode} ${r.body}`);
    assert.equal(r.json().champ, 'pseudo', `${nom} : ${r.body}`);
    assert.ok(r.body.includes(UNE_LIGNE), `${nom} : ${r.body}`);
    const m = await moi(w, marie);
    assert.deepEqual([m.pseudo, m.mail], [null, null], nom);
  }
  // Accents, an apostrophe, an emoji and inner spaces are no control characters.
  await w.ecrire(marie, { pseudo: 'Élodie d’Ys 🐉' });
  assert.equal((await moi(w, marie)).pseudo, 'Élodie d’Ys 🐉');
  await w.app.close();
});
