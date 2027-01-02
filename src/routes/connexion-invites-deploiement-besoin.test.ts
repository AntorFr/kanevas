import assert from 'node:assert/strict';
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpsServer, type Server } from 'node:https';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { lancerServeur, portLibre, type ServeurVrai } from './serveur-vrai.js';

// Besoin « seconde connexion OIDC pour des invités », compléments : le fournisseur tel que Monsieur l'a relevé en test
// (découverte sans code_challenge_methods_supported, méthodes du client sous la clé non standard), la connexion après un
// identifiant changé sur « Mon compte », et les limites des champs du compte. Vrai serveur, faux fournisseurs TLS.

const IDP_KEY = readFileSync(new URL('../e2e/fixtures/fake-idp-key.pem', import.meta.url));
const IDP_CERT = readFileSync(new URL('../e2e/fixtures/fake-idp-cert.pem', import.meta.url));
const IDP_CERT_PATH = new URL('../e2e/fixtures/fake-idp-cert.pem', import.meta.url).pathname;

type Claims = Record<string, unknown>;
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Faux fournisseur : découverte « standard » ou « relevée » (sans PKCE annoncé) ; le jeton exige Basic et le bon vérificateur. */
async function fournisseur(clientId: string, secret: string, relevee: boolean) {
  // Known once it listens, on a port the system gives: no request arrives before.
  let issuer = '';
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const etat = { claims: {} as Claims, challenge: '', echanges: [] as string[] };
  const server: Server = createHttpsServer({ key: IDP_KEY, cert: IDP_CERT }, (req, res) => {
    const url = new URL(req.url ?? '/', issuer);
    const json = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/.well-known/openid-configuration') {
      const commun = {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        userinfo_endpoint: `${issuer}/userinfo`,
        jwks_uri: `${issuer}/jwks.json`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        scopes_supported: ['openid', 'email', 'profile', 'groups'],
      };
      return json(
        200,
        relevee
          ? { ...commun, token_endpoint_auth_methods: ['client_secret_basic', 'client_secret_post'] }
          : { ...commun, token_endpoint_auth_methods_supported: ['client_secret_basic'], code_challenge_methods_supported: ['S256'] },
      );
    }
    if (url.pathname === '/jwks.json') return json(200, { keys: [jwk] });
    if (url.pathname === '/token') {
      let brut = '';
      req.on('data', (d) => (brut += d));
      req.on('end', () => {
        const corps = new URLSearchParams(brut);
        const basic = /^Basic (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        const [id, mdp] = basic ? Buffer.from(basic, 'base64').toString().split(':').map(decodeURIComponent) : [];
        if (id !== clientId || mdp !== secret || corps.has('client_secret')) return json(401, { error: 'invalid_client' });
        const calcule = createHash('sha256').update(corps.get('code_verifier') ?? '').digest('base64url');
        if (!corps.get('code_verifier') || calcule !== etat.challenge) return json(400, { error: 'invalid_grant' });
        etat.echanges.push('ok');
        const now = Math.floor(Date.now() / 1000);
        const head = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
        const body = b64({ iss: issuer, sub: String(etat.claims.sub), aud: clientId, iat: now, exp: now + 300 });
        const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url');
        json(200, { access_token: 'at-1', token_type: 'Bearer', expires_in: 300, id_token: `${head}.${body}.${sig}` });
      });
      return;
    }
    if (url.pathname === '/userinfo') return json(200, etat.claims);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  issuer = `https://127.0.0.1:${(server.address() as { port: number }).port}`;
  return { issuer, etat, stop: () => server.close() };
}

type Fournisseur = Awaited<ReturnType<typeof fournisseur>>;
interface Monde {
  base: string;
  authelia: Fournisseur;
  second: Fournisseur;
}

const PRINCIPAL = '/api/auth/oidc';
const SECOND = '/api/auth/oidc/second';

async function avecMonde(fn: (m: Monde) => Promise<void>, port?: () => Promise<number>): Promise<void> {
  const authelia = await fournisseur('kanevas', 's3cret', false);
  const second = await fournisseur('kanevas-invites', 'autre-secret', true);
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-invites-depl-'));
  const envPour = (base: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production', NODE_EXTRA_CA_CERTS: IDP_CERT_PATH, DB_PATH: join(dir, 'k.db') };
    for (const k of Object.keys(env)) if (k.startsWith('OIDC_') || k === 'KANEVAS_STUB' || k === 'APP_VERSION') delete env[k];
    return Object.assign(env, {
      OIDC_ISSUER: authelia.issuer,
      OIDC_CLIENT_ID: 'kanevas',
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_REDIRECT_URI: `${base}${PRINCIPAL}/callback`,
      OIDC_SECOND_ISSUER: second.issuer,
      OIDC_SECOND_CLIENT_ID: 'kanevas-invites',
      OIDC_SECOND_CLIENT_SECRET: 'autre-secret',
      OIDC_SECOND_REDIRECT_URI: `${base}${SECOND}/callback`,
    });
  };
  let serveur: ServeurVrai | null = null;
  try {
    serveur = await lancerServeur(envPour, port);
    await fn({ base: serveur.base, authelia, second });
  } finally {
    serveur?.arreter();
    authelia.stop();
    second.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Login puis rappel ; `erreur` simule un retour d'erreur du fournisseur à la place du code. */
async function seConnecter(m: Monde, chemin: string, claims: Claims, erreur?: string) {
  const idp = chemin === SECOND ? m.second : m.authelia;
  idp.etat.claims = claims;
  const login = await fetch(`${m.base}${chemin}/login`, { redirect: 'manual' });
  const loc = new URL(login.headers.get('location') ?? '');
  idp.etat.challenge = loc.searchParams.get('code_challenge') ?? '';
  const tx = login.headers.getSetCookie().find((c) => c.startsWith('kanevas_oidc_tx='))!.split(';')[0];
  const retour = erreur ? `error=${erreur}` : 'code=abc';
  const rappel = await fetch(`${m.base}${chemin}/callback?${retour}&state=${loc.searchParams.get('state')}`, { headers: { cookie: tx, accept: 'text/html' }, redirect: 'manual' });
  const session = rappel.headers.getSetCookie().find((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c));
  return { rappel, cookie: session ? session.split(';')[0] : null, loc };
}

async function ouvrir(m: Monde, chemin: string, claims: Claims): Promise<string> {
  const r = await seConnecter(m, chemin, claims);
  assert.equal(r.rappel.status, 302, 'le rappel doit ouvrir une session');
  assert.ok(r.cookie);
  return r.cookie;
}

const api = (m: Monde, cookie: string, methode: string, chemin: string, corps?: unknown) =>
  fetch(`${m.base}${chemin}`, {
    method: methode,
    headers: { cookie, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
const moi = async (m: Monde, cookie: string) => (await api(m, cookie, 'GET', '/api/moi')).json() as Promise<Record<string, any>>;
const noms = async (m: Monde, cookie: string) => {
  const corps = (await (await api(m, cookie, 'GET', '/api/univers')).json()) as any;
  return ((corps.univers ?? corps) as { nom: string }[]).map((u) => u.nom);
};

test('lancement : le premier port donné est pris, le serveur repart sur un autre, avec les adresses de retour de ce port', async () => {
  const occupant = createNetServer();
  await new Promise<void>((r) => occupant.listen(0, '127.0.0.1', r));
  const pris = (occupant.address() as { port: number }).port;
  let essais = 0;
  try {
    await avecMonde(
      async (m) => {
        assert.notEqual(new URL(m.base).port, String(pris));
        const res = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
        assert.equal(new URL(res.headers.get('location')!).searchParams.get('redirect_uri'), `${m.base}${SECOND}/callback`);
      },
      async () => (essais++ === 0 ? pris : portLibre()),
    );
    assert.ok(essais >= 2);
  } finally {
    occupant.close();
  }
});

test('fournisseurs : la découverte relevée chez Monsieur (PKCE non annoncé, clé non standard) ouvre une session, en Basic et S256, avec le seul email', async () => {
  await avecMonde(async (m) => {
    const r = await seConnecter(m, SECOND, { sub: 'c-1', email: 'zoe@invites.example' });
    assert.equal(r.loc.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(r.rappel.status, 302);
    assert.deepEqual(m.second.etat.echanges, ['ok']);
    assert.ok(r.cookie);
    const z = await moi(m, r.cookie);
    assert.deepEqual([z.username, z.mail, z.nom, z.identifiant], [null, 'zoe@invites.example', 'zoe@invites.example', 'zoe@invites.example']);
    assert.deepEqual(z.groups, []);
  });
});

test('clé : par le second, sans email mais avec un preferred_username, personne n’entre', async () => {
  await avecMonde(async (m) => {
    const r = await seConnecter(m, SECOND, { sub: 'c-2', preferred_username: 'lea' });
    assert.equal(r.cookie, null);
  });
});

test('scopes : le second répond invalid_scope, la personne lit « La connexion a été refusée. », sans session', async () => {
  await avecMonde(async (m) => {
    const r = await seConnecter(m, SECOND, { sub: 'c-3', email: 'zoe@invites.example' }, 'invalid_scope');
    assert.equal(r.cookie, null);
    assert.match(await r.rappel.text(), /La connexion a été refusée\./);
  });
});

test('compte : après un identifiant changé, la session tient, Authelia retrouve le compte par le nouveau, l’ancien lui reste réservé (AD-connexion-10)', async () => {
  await avecMonde(async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, { sub: 'a-0', preferred_username: 'maitre', groups: ['parents'] });
    assert.equal((await api(m, admin, 'POST', '/api/univers', { nom: 'Brume', description: '' })).status, 201);
    const lea = await ouvrir(m, PRINCIPAL, { sub: 'a-1', preferred_username: 'lea' });
    const univers = ((await (await api(m, admin, 'GET', '/api/univers')).json()) as any);
    const uid = (univers.univers ?? univers)[0].id;
    assert.equal((await api(m, admin, 'POST', `/api/univers/${uid}/membres`, { username: 'lea', role: 'joueur' })).status, 201);

    assert.equal((await api(m, lea, 'PATCH', '/api/moi', { login: 'lea2' })).status, 200);
    assert.equal((await moi(m, lea)).username, 'lea2');
    assert.deepEqual(await noms(m, lea), ['Brume']);

    const retour = await ouvrir(m, PRINCIPAL, { sub: 'a-1', preferred_username: 'lea2' });
    assert.deepEqual(await noms(m, retour), ['Brume']);
    const ancien = await ouvrir(m, PRINCIPAL, { sub: 'a-9', preferred_username: 'lea' });
    assert.deepEqual(await noms(m, ancien), ['Brume']);
    assert.equal((await moi(m, ancien)).username, 'lea2');
  });
});

test('compte : limites — identifiant de 80 caractères sans espace, adresse de 254 avec un seul @ ; au-delà, refus sans écriture', async () => {
  await avecMonde(async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, { sub: 'a-1', preferred_username: 'lea' });
    const patch = async (corps: unknown) => (await api(m, lea, 'PATCH', '/api/moi', corps)).status;
    const login80 = 'a'.repeat(80);
    const mail254 = `${'b'.repeat(241)}@invites.test`; // 241 + 13
    assert.equal(mail254.length, 254);
    assert.equal(await patch({ login: login80, mail: mail254, pseudo: 'p'.repeat(40) }), 200);
    for (const corps of [{ login: 'a'.repeat(81) }, { login: 'lea martin' }, { mail: `b${mail254}` }, { mail: 'a@b@c.test' }, { mail: 'sans-arobase' }, { pseudo: 'p'.repeat(41) }]) {
      assert.equal(await patch(corps), 400, JSON.stringify(corps));
    }
    const apres = await moi(m, lea);
    assert.deepEqual([apres.username, apres.mail, apres.pseudo], [login80, mail254, 'p'.repeat(40)]);
  });
});
