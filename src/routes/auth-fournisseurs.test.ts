import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
process.env.OIDC_ISSUER = 'https://idp.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
process.env.OIDC_LIBELLE = 'À la maison <b>';
process.env.OIDC_SECOND_ISSUER = 'https://invite.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invite';
process.env.OIDC_SECOND_CLIENT_SECRET = 'secret2';
process.env.OIDC_SECOND_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/second/callback';
process.env.OIDC_SECOND_SCOPES = 'openid email';
process.env.OIDC_SECOND_LIBELLE = 'Code par email';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerJetonsRoutes } = await import('./jetons.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes], gardees: [registerInstanceRoutes, registerJetonsRoutes] });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
type Info = Record<string, unknown>;
const etat: { userinfo: Record<string, Info>; idClaims: Record<string, Info>; appels: string[]; discoveryDown: Set<string> } = {
  userinfo: {},
  idClaims: {},
  appels: [],
  discoveryDown: new Set(),
};

// Two simulated issuers: discovery, token and userinfo (the id_token signature is not checked by the code flow).
const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  const json = (o: object) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  for (const host of ['idp.example', 'invite.example']) {
    const base = `https://${host}`;
    if (!url.startsWith(base)) continue;
    if (url.endsWith('/.well-known/openid-configuration')) {
      if (etat.discoveryDown.has(host)) return new Response('down', { status: 503 });
      return json({
        issuer: `${base}/`,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        userinfo_endpoint: `${base}/userinfo`,
        jwks_uri: `${base}/jwks`,
      });
    }
    if (url === `${base}/token`) {
      etat.appels.push(url);
      const now = Math.floor(Date.now() / 1000);
      const aud = host === 'idp.example' ? 'kanevas' : 'kanevas-invite';
      const idToken = `${b64({ alg: 'RS256' })}.${b64({
        iss: `${base}/`, aud, sub: 'sub-1', iat: now, exp: now + 300, ...(etat.idClaims[host] ?? {}),
      })}.c2ln`;
      return json({ access_token: 'at', token_type: 'Bearer', id_token: idToken, expires_in: 300 });
    }
    if (url === `${base}/userinfo`) return json({ sub: 'sub-1', ...(etat.userinfo[host] ?? {}) });
  }
  return vraiFetch(input);
}) as typeof fetch;

type App = Awaited<ReturnType<typeof monter>>;
const PREFIXE = { principal: '/api/auth/oidc', second: '/api/auth/oidc/second' } as const;
const HOTE = { principal: 'idp.example', second: 'invite.example' } as const;

async function ouvrir(app: App, f: 'principal' | 'second') {
  const login = await app.inject({ method: 'GET', url: `${PREFIXE[f]}/login` });
  assert.equal(login.statusCode, 302);
  const state = new URL(String(login.headers.location)).searchParams.get('state')!;
  const tx = login.cookies.find((c) => c.name === 'kanevas_oidc_tx')!;
  assert.ok(state && tx);
  return { login, state, tx: `kanevas_oidc_tx=${tx.value}` };
}

async function rappel(app: App, f: 'principal' | 'second', cookie: string, state: string) {
  return app.inject({ method: 'GET', url: `${PREFIXE[f]}/callback?code=c&state=${state}`, headers: { cookie } });
}

async function connecter(app: App, f: 'principal' | 'second', info: Info, idClaims: Info = {}) {
  etat.userinfo[HOTE[f]] = info;
  etat.idClaims[HOTE[f]] = idClaims;
  const { state, tx } = await ouvrir(app, f);
  const cb = await rappel(app, f, tx, state);
  return { cb, cookie: (() => { const s = cb.cookies.find((c) => c.name === 'kanevas_session'); return s ? `kanevas_session=${s.value}` : ''; })() };
}

const admins = (app: App, username: string) =>
  app.db.prepare('SELECT admin_vu_le FROM comptes WHERE username = ?').get(username) as { admin_vu_le: string | null };
const nbComptes = (app: App) => (app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n;

test('(j) découverte en échec : le second dit « Le service de connexion », le principal « Authelia »', async () => {
  const app = await monter();
  etat.discoveryDown.add('invite.example');
  const second = await app.inject({ url: '/api/auth/oidc/second/login' });
  assert.equal(second.statusCode, 503);
  assert.ok(second.body.includes('Le service de connexion ne répond pas pour l’instant.'));
  assert.ok(!second.body.includes('Authelia'));
  etat.discoveryDown.delete('invite.example');
  etat.discoveryDown.add('idp.example');
  const principal = await app.inject({ url: '/api/auth/oidc/login' });
  assert.equal(principal.statusCode, 503);
  assert.ok(principal.body.includes('Authelia ne répond pas'));
  etat.discoveryDown.clear();
  // Le cache est vidé en cas d'échec : le second retrouve sa découverte.
  assert.equal((await app.inject({ url: '/api/auth/oidc/second/login' })).statusCode, 302);
  await app.close();
});

test('(a) deux fournisseurs : GET / sans session → /connexion, deux liens dans l’ordre, libellés échappés', async () => {
  const app = await monter();
  const racine = await app.inject({ url: '/' });
  assert.equal(racine.statusCode, 302);
  assert.equal(racine.headers.location, '/connexion');
  const res = await app.inject({ url: '/connexion' });
  assert.equal(res.statusCode, 200);
  const i1 = res.body.indexOf('href="/api/auth/oidc/login"');
  const i2 = res.body.indexOf('href="/api/auth/oidc/second/login"');
  assert.ok(i1 > 0 && i2 > i1);
  assert.ok(res.body.includes('À la maison &#60;b&#62;'));
  assert.ok(!res.body.includes('<b>'));
  assert.ok(res.body.includes('Code par email'));
  assert.ok(res.body.indexOf('Code par email') > res.body.indexOf('À la maison'));
  // « Réessayer » mène aussi à la page de choix.
  const refus = await app.inject({ url: '/api/auth/oidc/callback?code=x&state=y', headers: { accept: 'text/html' } });
  assert.ok(refus.body.includes('href="/connexion">Réessayer</a>'));
  await app.close();
});

test('(b) login : chaque fournisseur ouvre sa transaction avec son client, son rappel, PKCE S256 et ses scopes', async () => {
  const app = await monter();
  const second = new URL(String((await ouvrir(app, 'second')).login.headers.location));
  assert.equal(second.origin, 'https://invite.example');
  assert.equal(second.searchParams.get('client_id'), 'kanevas-invite');
  assert.equal(second.searchParams.get('redirect_uri'), 'https://kanevas.example/api/auth/oidc/second/callback');
  assert.equal(second.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(second.searchParams.get('scope'), 'openid email');
  const principal = new URL(String((await ouvrir(app, 'principal')).login.headers.location));
  assert.equal(principal.origin, 'https://idp.example');
  assert.equal(principal.searchParams.get('scope'), 'openid profile email groups');
  assert.equal(principal.searchParams.get('client_id'), 'kanevas');
  await app.close();
});

test('(c) une transaction d’un fournisseur présentée au rappel de l’autre : 401, aucun appel au point token', async () => {
  const app = await monter();
  for (const [ouvert, rappele] of [['principal', 'second'], ['second', 'principal']] as const) {
    const avant = etat.appels.length;
    const { state, tx } = await ouvrir(app, ouvert);
    const cb = await rappel(app, rappele, tx, state);
    assert.equal(cb.statusCode, 401, `${ouvert} → ${rappele}`);
    assert.equal(cb.cookies.find((c) => c.name === 'kanevas_session'), undefined);
    assert.equal(etat.appels.length, avant);
  }
  await app.close();
});

test('(d) rappel second : email « G@X.org » + groups parents → compte au mail g@x.org, session second sans groupe, admin_vu_le intact', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, email, admin_vu_le, cree_le) VALUES ('gus', 'g@x.org', '2026-01-01T00:00:00.000Z', '2026-01-01')").run();
  const { cb, cookie } = await connecter(app, 'second', { email: 'G@X.org', groups: ['parents'] });
  assert.equal(cb.statusCode, 302);
  assert.equal(cb.headers.location, '/');
  const moi = (await app.inject({ url: '/api/moi', headers: { cookie } })).json();
  assert.equal(moi.fournisseur, 'second');
  assert.deepEqual(moi.groups, []);
  assert.equal(moi.connexion, 'Code par email');
  assert.equal(moi.identifiant, 'gus');
  assert.equal(admins(app, 'gus').admin_vu_le, '2026-01-01T00:00:00.000Z');
  assert.equal(nbComptes(app), 1);
  assert.equal((await app.inject({ url: '/api/instance/univers', headers: { cookie } })).statusCode, 404); // AD-87 : comme une adresse inconnue
  await app.close();
});

test('(d) sans compte existant, le rappel second crée un compte au seul mail', async () => {
  const app = await monter();
  const { cb, cookie } = await connecter(app, 'second', { email: 'G@X.org' });
  assert.equal(cb.statusCode, 302);
  const ligne = app.db.prepare("SELECT username, email FROM comptes WHERE email = 'g@x.org'").get() as { username: string | null; email: string };
  assert.equal(ligne.username, null);
  assert.equal(ligne.email, 'g@x.org');
  assert.equal((await app.inject({ url: '/api/moi', headers: { cookie } })).statusCode, 200);
  await app.close();
});

test('(e) « seb » (s@x.org) : le second par email et le principal par login ouvrent le même compte', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, email, cree_le) VALUES ('seb', 's@x.org', '2026-01-01')").run();
  const viaSecond = await connecter(app, 'second', { email: 's@x.org' });
  const m1 = (await app.inject({ url: '/api/moi', headers: { cookie: viaSecond.cookie } })).json();
  assert.equal(m1.identifiant, 'seb');
  assert.equal(admins(app, 'seb').admin_vu_le, null);
  const viaPrincipal = await connecter(app, 'principal', { preferred_username: 'seb', groups: ['parents'] });
  const m2 = (await app.inject({ url: '/api/moi', headers: { cookie: viaPrincipal.cookie } })).json();
  assert.equal(m2.identifiant, 'seb');
  assert.equal(m1.identifiant, 'seb');
  assert.deepEqual(m2.groups, ['parents']);
  assert.equal(m2.fournisseur, 'principal');
  assert.equal(m2.connexion, 'À la maison <b>');
  assert.notEqual(admins(app, 'seb').admin_vu_le, null);
  assert.equal((await app.inject({ url: '/api/instance/univers', headers: { cookie: viaPrincipal.cookie } })).statusCode, 200);
  assert.equal(nbComptes(app), 1);
  // Une session second ensuite ne retire pas l'estampille de l'admin.
  await connecter(app, 'second', { email: 's@x.org' });
  assert.notEqual(admins(app, 'seb').admin_vu_le, null);
  await app.close();
});

test('(f) email_verified false → 401 sans compte ; userinfo sans email mais jeton d’identité avec → session', async () => {
  const app = await monter();
  const refus = await connecter(app, 'second', { email: 'n@x.org', email_verified: false });
  assert.equal(refus.cb.statusCode, 401);
  assert.equal(nbComptes(app), 0);
  const refusJeton = await connecter(app, 'second', {}, { email: 'n@x.org', email_verified: false });
  assert.equal(refusJeton.cb.statusCode, 401);
  assert.equal(nbComptes(app), 0);
  const ok = await connecter(app, 'second', {}, { email: 'j@x.org' });
  assert.equal(ok.cb.statusCode, 302);
  assert.equal(nbComptes(app), 1);
  const verifie = await connecter(app, 'second', { email: 'v@x.org', email_verified: true });
  assert.equal(verifie.cb.statusCode, 302);
  await app.close();
});

test('claim absent : 401, jamais la valeur dans le corps ; principal sans preferred_username aussi', async () => {
  const app = await monter();
  const a = await connecter(app, 'second', { preferred_username: 'quelquun' });
  assert.equal(a.cb.statusCode, 401);
  const b = await connecter(app, 'principal', { email: 'x@x.org' });
  assert.equal(b.cb.statusCode, 401);
  assert.equal(nbComptes(app), 0);
  await app.close();
});

test('(k) un cookie de session ancien {id, groups} sans fournisseur reste admin', async () => {
  const app = await monter();
  const { cookie } = await connecter(app, 'principal', { preferred_username: 'vieux', groups: ['parents'] });
  const id = (app.db.prepare("SELECT id FROM comptes WHERE username = 'vieux'").get() as { id: number }).id;
  const ancien = app.signCookie(Buffer.from(JSON.stringify({ id, groups: ['parents'] })).toString('base64url'));
  const h = { cookie: `kanevas_session=${ancien}` };
  const moi = (await app.inject({ url: '/api/moi', headers: h })).json();
  assert.equal(moi.fournisseur, 'principal');
  assert.deepEqual(moi.groups, ['parents']);
  assert.equal((await app.inject({ url: '/api/instance/univers', headers: h })).statusCode, 200);
  // Un cookie second qui porterait des groupes n'est pas admin non plus.
  const forge = app.signCookie(Buffer.from(JSON.stringify({ id, groups: ['parents'], fournisseur: 'second' })).toString('base64url'));
  const f = { cookie: `kanevas_session=${forge}` };
  assert.deepEqual((await app.inject({ url: '/api/moi', headers: f })).json().groups, []);
  assert.equal((await app.inject({ url: '/api/instance/univers', headers: f })).statusCode, 404);
  await app.close();
});

test('une transaction ancienne sans fournisseur vaut le principal', async () => {
  const app = await monter();
  const { state, tx } = await ouvrir(app, 'principal');
  const brut = decodeURIComponent(tx.split('=')[1]);
  const valeur = app.unsignCookie(brut).value!;
  const t = JSON.parse(Buffer.from(valeur, 'base64url').toString('utf8'));
  delete t.fournisseur;
  const ancien = app.signCookie(Buffer.from(JSON.stringify(t)).toString('base64url'));
  etat.userinfo['idp.example'] = { preferred_username: 'anc' };
  const cb = await rappel(app, 'principal', `kanevas_oidc_tx=${ancien}`, state);
  assert.equal(cb.statusCode, 302);
  await app.close();
});

test('(m) adresse encodée : la garde d’instance juge la route retenue ; second et principal sans parents → 404, réglages inchangés', async () => {
  const app = await monter();
  const admin = await connecter(app, 'principal', { preferred_username: 'chef', groups: ['parents'] });
  const reglages = async () => (await app.inject({ url: '/api/instance/reglages', headers: { cookie: admin.cookie } }));
  const avant = await reglages();
  assert.equal(avant.statusCode, 200);
  const autre = (avant.json() as { fichiersMaxMo: number }).fichiersMaxMo + 1;
  const invite = await connecter(app, 'second', { email: 'i@x.org', groups: ['parents'] });
  const membre = await connecter(app, 'principal', { preferred_username: 'membre', groups: ['autres'] });
  for (const [qui, cookie] of [['second', invite.cookie], ['principal sans parents', membre.cookie]] as const) {
    assert.ok(cookie, qui);
    const headers = { cookie };
    for (const url of ['/api/%69nstance/reglages', '/api/i%6Estance/reglages', '/%61pi/instance/reglages']) {
      const lu = await app.inject({ method: 'GET', url, headers });
      assert.equal(lu.statusCode, 404, `${qui} GET ${url}`);
      assert.ok(!lu.body.includes('fichiersMaxMo'), `${qui} GET ${url}`);
      const ecrit = await app.inject({ method: 'PUT', url, headers, payload: { fichiersMaxMo: autre } });
      assert.equal(ecrit.statusCode, 404, `${qui} PUT ${url}`);
    }
    // Les jetons de l'instance passent par la même garde.
    assert.equal((await app.inject({ url: '/api/%69nstance/jetons', headers })).statusCode, 404, `${qui} jetons`);
    assert.equal((await app.inject({ method: 'HEAD', url: '/api/%69nstance/reglages', headers })).statusCode, 404, `${qui} HEAD`);
  }
  assert.deepEqual((await reglages()).json(), avant.json());
  // L'admin passe, sous l'adresse ordinaire comme encodée (c'est la même route).
  const encode = await app.inject({ url: '/api/%69nstance/reglages', headers: { cookie: admin.cookie } });
  assert.equal(encode.statusCode, 200);
  await app.close();
});

test('(n) email_verified en texte "false" vaut false : 401, aucune session, aucun compte créé (userinfo ou seul jeton d’identité)', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, email, cree_le) VALUES ('nina', 'n@x.org', '2026-01-01')").run();
  for (const texte of ['false', 'FALSE', ' False ']) {
    for (const [source, info, jeton] of [
      ['userinfo', { email: 'n@x.org', email_verified: texte }, {}],
      ['jeton d’identité', {}, { email: 'n@x.org', email_verified: texte }],
    ] as const) {
      const { cb, cookie } = await connecter(app, 'second', info, jeton);
      assert.equal(cb.statusCode, 401, `${source} ${texte}`);
      assert.equal(cookie, '', `${source} ${texte}`);
      // Une adresse non vérifiée n'en crée pas davantage quand aucun compte ne la porte.
      const neuf = await connecter(app, 'second', 'email' in info ? { ...info, email: 'z@x.org' } : {},
        'email' in jeton ? { ...jeton, email: 'z@x.org' } : {});
      assert.equal(neuf.cb.statusCode, 401, `${source} ${texte}, inconnu`);
      assert.equal(nbComptes(app), 1, `${source} ${texte}`);
    }
  }
  // Le texte "true" reste accepté.
  const ok = await connecter(app, 'second', { email: 'n@x.org', email_verified: 'true' });
  assert.equal(ok.cb.statusCode, 302);
  await app.close();
});

test('(o) un « non vérifiée » dans l’une des deux réponses suffit : 401, aucune session, aucun compte créé', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, email, cree_le) VALUES ('olga', 'o@x.org', '2026-01-01')").run();
  for (const faux of [false, 'false']) {
    const cas: Array<[string, Info, Info]> = [
      ['userinfo sans drapeau, jeton faux', { email: 'o@x.org' }, { email: 'o@x.org', email_verified: faux }],
      ['userinfo vrai, jeton faux', { email: 'o@x.org', email_verified: true }, { email: 'o@x.org', email_verified: faux }],
      ['userinfo faux, jeton vrai', { email: 'o@x.org', email_verified: faux }, { email: 'o@x.org', email_verified: true }],
      ['mail du seul jeton, userinfo faux sans mail', { email_verified: faux }, { email: 'o@x.org' }],
      ['même adresse à la casse près', { email: 'o@x.org' }, { email: 'O@X.ORG', email_verified: faux }],
      ['jeton faux sans nommer d’adresse', { email: 'o@x.org' }, { email_verified: faux }],
    ];
    for (const [nom, info, jeton] of cas) {
      const { cb, cookie } = await connecter(app, 'second', info, jeton);
      assert.equal(cb.statusCode, 401, `${nom} (${JSON.stringify(faux)})`);
      assert.equal(cookie, '', `${nom} (${JSON.stringify(faux)})`);
      assert.equal(nbComptes(app), 1, `${nom} (${JSON.stringify(faux)})`);
    }
  }
  await app.close();
});

test('(p) sans drapeau, ou avec un « false » qui porte sur une autre adresse ou sur la clé login : la session s’ouvre', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, email, cree_le) VALUES ('paul', 'p@x.org', '2026-01-01')").run();
  const sans = await connecter(app, 'second', { email: 'p@x.org' }, { email: 'p@x.org' });
  assert.equal(sans.cb.statusCode, 302);
  const autre = await connecter(app, 'second', { email: 'p@x.org' }, { email: 'autre@x.org', email_verified: false });
  assert.equal(autre.cb.statusCode, 302);
  assert.equal((await app.inject({ url: '/api/moi', headers: { cookie: autre.cookie } })).json().identifiant, 'paul');
  const login = await connecter(app, 'principal', { preferred_username: 'paul', email_verified: false }, { email_verified: 'false' });
  assert.equal(login.cb.statusCode, 302);
  assert.equal((await app.inject({ url: '/api/moi', headers: { cookie: login.cookie } })).json().identifiant, 'paul');
  assert.equal(nbComptes(app), 1);
  await app.close();
});
