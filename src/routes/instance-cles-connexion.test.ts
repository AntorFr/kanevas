// B-connexion-10, AD-connexion-10 through the doors: the instance admin reads the former logins and mails still
// reserved and releases one. Simulated providers, real routes, the application clock moved by the test.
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

test('(a) la valeur quittée, avec le nom affiché, vueLe et libreLe ; ni courante ni échue ; la première à se libérer d’abord', async () => {
  const w = await monde();
  // Day 0: three sign-ins. « vieux » leaves at once, « marie » and « lea » later.
  const vieux = await connecter(w.app, 'principal', { preferred_username: 'vieux' });
  const marie = await connecter(w.app, 'principal', { preferred_username: 'marie' });
  const zoe = await connecter(w.app, 'second', { email: 'zoe@exemple.org' });
  await w.ecrire(vieux, { login: 'vieux2' });
  w.horloge.jour = 5;
  // Zoé leaves her mail at day 5 and still signs in by it at day 15: the 30 days run from day 15.
  await w.ecrire(zoe, { mail: 'zoe2@exemple.org' });
  w.horloge.jour = 10;
  // Marie signed in at day 0 and leaves at day 10: the 30 days run from day 10. Her account is older than Zoé's.
  await w.ecrire(marie, { login: 'marie-lou', pseudo: 'Marie-Lou' });
  w.horloge.jour = 15;
  const retour = await connecter(w.app, 'second', { email: 'zoe@exemple.org' });
  await w.ecrire(retour, { pseudo: 'Zoé' });

  // The admin signs in before the clock moves: a sign-in at day 31 would delete the rows out of time.
  const admin = await w.admin();
  w.horloge.jour = 31;
  const r = await w.lire(admin);
  assert.equal(r.statusCode, 200, r.body);
  // « vieux » left at day 0 is out of time at day 31, although its row is still there.
  assert.ok(w.lignes().some((l) => l.valeur === 'vieux'));
  assert.deepEqual(r.json(), {
    cles: [
      {
        id: w.cle('marie'), champ: 'login', valeur: 'marie',
        compte: { id: w.compte('marie-lou'), nom: 'Marie-Lou' }, vueLe: jour(0), libreLe: jour(40),
      },
      {
        id: w.cle('zoe@exemple.org'), champ: 'mail', valeur: 'zoe@exemple.org',
        compte: { id: (w.app.db.prepare("SELECT id FROM comptes WHERE email = 'zoe2@exemple.org'").get() as { id: number }).id, nom: 'Zoé' },
        vueLe: jour(15), libreLe: jour(45),
      },
    ],
  });
  await w.app.close();
});

test('(a) bords : 30 jours pile ne réserve plus ; une valeur jamais datée se lit sans vueLe ; sans pseudo le nom est l’identifiant', async () => {
  const w = await monde();
  const lea = await connecter(w.app, 'principal', { preferred_username: 'lea' });
  // A row of the upgrade: the account never signed in by it since.
  w.app.db.prepare("UPDATE cles_connexion SET vue_le = NULL WHERE valeur = 'lea'").run();
  await w.ecrire(lea, { login: 'lea.b' });
  const admin = await w.admin();
  w.horloge.jour = 30;
  w.horloge.ms = -1;
  assert.deepEqual((await w.lire(admin)).json(), {
    cles: [{ id: w.cle('lea'), champ: 'login', valeur: 'lea', compte: { id: w.compte('lea.b'), nom: 'lea.b' }, vueLe: null, libreLe: jour(30) }],
  });
  w.horloge.ms = 0;
  assert.deepEqual((await w.lire(admin)).json(), { cles: [] });
  await w.app.close();
});

test('(b) la libérer : 204, hors de la liste, un autre compte peut l’écrire, rien du compte d’origine ne change', async () => {
  const w = await monde();
  const admin = await w.admin();
  const marie = await connecter(w.app, 'principal', { preferred_username: 'marie' });
  const uni = await w.app.inject({ method: 'POST', url: '/api/univers', headers: { cookie: admin }, payload: { nom: 'Brume', description: '' } });
  assert.equal(uni.statusCode, 201, uni.body);
  const ajout = await w.app.inject({ method: 'POST', url: `/api/univers/${uni.json().id}/membres`, headers: { cookie: admin }, payload: { username: 'marie', role: 'joueur' } });
  assert.equal(ajout.statusCode, 201, ajout.body);
  await w.ecrire(marie, { login: 'marie-lou', mail: 'marie@exemple.org' });
  const autre = await connecter(w.app, 'second', { email: 'autre@exemple.org' });
  assert.equal((await w.patch(autre, { login: 'marie' })).statusCode, 409);

  const etat = () => ({
    comptes: w.app.db.prepare("SELECT * FROM comptes WHERE username = 'marie-lou'").all(),
    membres: w.app.db.prepare('SELECT * FROM membres ORDER BY univers_id, compte_id').all(),
    univers: w.app.db.prepare('SELECT * FROM univers ORDER BY id').all(),
  });
  const avant = etat();
  assert.equal(avant.comptes.length, 1);
  assert.equal(avant.membres.length, 2);
  const id = w.cle('marie');
  const autresLignes = w.lignes().filter((l) => l.id !== id);

  const r = await w.liberer(admin, id);
  assert.equal(r.statusCode, 204, r.body);
  assert.deepEqual((await w.lire(admin)).json(), { cles: [] });
  assert.deepEqual(w.lignes(), autresLignes);
  assert.deepEqual(etat(), avant);
  assert.equal((await w.patch(autre, { login: 'marie' })).statusCode, 200);
  await w.app.close();
});

test('(c) valeur courante, déjà libérée, échue, id inconnu ou illisible : le même 404, rien d’effacé', async () => {
  const w = await monde();
  const vieux = await connecter(w.app, 'principal', { preferred_username: 'vieux' });
  const marie = await connecter(w.app, 'principal', { preferred_username: 'marie' });
  await w.ecrire(vieux, { login: 'vieux2' });
  w.horloge.jour = 20;
  await w.ecrire(marie, { login: 'marie-lou' });
  const admin = await w.admin();
  const liberee = w.cle('marie');
  assert.equal((await w.liberer(admin, liberee)).statusCode, 204);
  w.horloge.jour = 31;
  const echue = w.cle('vieux'); // still there: nothing has written since it ran out
  const courante = w.cle('maitre');
  const avant = w.lignes();

  const reponses = [];
  for (const id of [courante, liberee, echue, 999999, 'abc', '-1']) {
    const r = await w.liberer(admin, id);
    assert.equal(r.statusCode, 404, `${id}: ${r.body}`);
    reponses.push(r.body);
    assert.deepEqual(w.lignes(), avant, `rien d'effacé après ${id}`);
  }
  assert.equal(new Set(reponses).size, 1, reponses.join('\n'));
  await w.app.close();
});

test('(d) session principale sans « parents », session du second fournisseur avec « parents » : 404 comme une adresse inconnue', async () => {
  const w = await monde();
  const marie = await connecter(w.app, 'principal', { preferred_username: 'marie' });
  await w.ecrire(marie, { login: 'marie-lou' });
  const id = w.cle('marie');
  const sans = await connecter(w.app, 'principal', { preferred_username: 'simple', groups: ['autres'] });
  const second = await connecter(w.app, 'second', { email: 'invite@exemple.org', groups: ['parents'] });
  const avant = w.lignes();

  for (const cookie of [sans, second]) {
    for (const method of ['GET', 'DELETE'] as const) {
      const url = method === 'GET' ? '/api/instance/cles-connexion' : `/api/instance/cles-connexion/${id}`;
      const r = await w.app.inject({ method, url, headers: { cookie } });
      const inconnue = await w.app.inject({ method, url: '/api/adresse-inconnue', headers: { cookie } });
      assert.equal(r.statusCode, 404, `${method}: ${r.body}`);
      assert.equal(inconnue.statusCode, 404);
      assert.equal(r.body, inconnue.body);
      assert.equal(r.headers['content-type'], inconnue.headers['content-type']);
    }
    assert.deepEqual(w.lignes(), avant);
  }
  await w.app.close();
});
