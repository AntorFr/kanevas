import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, request as httpRequest } from 'node:http';
import { createServer as createHttpsServer, type Server } from 'node:https';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { lancerServeur, portLibre, type ServeurVrai } from './serveur-vrai.js';

// Besoin « seconde connexion OIDC pour des invités » (Précision de Monsieur, 20/12), vu de l'extérieur :
// le vrai serveur en production, deux faux fournisseurs OIDC en TLS (Authelia et un second), HTTP réel.
// Les attendus viennent du brief, pas du code : chaque test nomme le point du brief qu'il protège.

const IDP_KEY = readFileSync(new URL('../e2e/fixtures/fake-idp-key.pem', import.meta.url));
const IDP_CERT = readFileSync(new URL('../e2e/fixtures/fake-idp-cert.pem', import.meta.url));
const IDP_CERT_PATH = new URL('../e2e/fixtures/fake-idp-cert.pem', import.meta.url).pathname;

type Claims = Record<string, unknown>;
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Faux fournisseur OIDC standard : découverte, jwks, token (id_token signé), userinfo. `claims` se change entre deux connexions. */
async function faussairePourFournisseur(clientId: string) {
  // Known once it listens, on a port the system gives: no request arrives before.
  let issuer = '';
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const etat: { claims: Claims; idTokenClaims: Claims; refuserCode: boolean } = { claims: {}, idTokenClaims: {}, refuserCode: false };
  const server: Server = createHttpsServer({ key: IDP_KEY, cert: IDP_CERT }, (req, res) => {
    const url = new URL(req.url ?? '/', issuer);
    const json = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/.well-known/openid-configuration') {
      return json(200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        userinfo_endpoint: `${issuer}/userinfo`,
        jwks_uri: `${issuer}/jwks.json`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        token_endpoint_auth_methods_supported: ['client_secret_basic'],
        code_challenge_methods_supported: ['S256'],
      });
    }
    if (url.pathname === '/jwks.json') return json(200, { keys: [jwk] });
    if (url.pathname === '/token') {
      if (etat.refuserCode) return json(400, { error: 'invalid_grant' });
      const now = Math.floor(Date.now() / 1000);
      const head = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
      const body = b64({ iss: issuer, sub: String(etat.claims.sub), aud: clientId, iat: now, exp: now + 300, ...etat.idTokenClaims });
      const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url');
      return json(200, { access_token: 'at-1', token_type: 'Bearer', expires_in: 300, id_token: `${head}.${body}.${sig}` });
    }
    if (url.pathname === '/userinfo') return json(200, etat.claims);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  issuer = `https://127.0.0.1:${(server.address() as { port: number }).port}`;
  return { issuer, etat, stop: () => server.close() };
}

interface Monde {
  base: string;
  authelia: Awaited<ReturnType<typeof faussairePourFournisseur>>;
  second: Awaited<ReturnType<typeof faussairePourFournisseur>> | null;
}

async function avecMonde(
  opts: { second?: boolean; extraEnv?: Record<string, string>; port?: () => Promise<number> },
  fn: (m: Monde) => Promise<void>,
): Promise<void> {
  const authelia = await faussairePourFournisseur('kanevas');
  const second = opts.second === false ? null : await faussairePourFournisseur('kanevas-invites');
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-invites-'));
  const envPour = (base: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production', NODE_EXTRA_CA_CERTS: IDP_CERT_PATH, DB_PATH: join(dir, 'k.db') };
    for (const k of Object.keys(env)) if (k.startsWith('OIDC_') || k === 'KANEVAS_STUB' || k === 'APP_VERSION') delete env[k];
    Object.assign(env, {
      OIDC_ISSUER: authelia.issuer,
      OIDC_CLIENT_ID: 'kanevas',
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_REDIRECT_URI: `${base}/api/auth/oidc/callback`,
    });
    if (second) {
      Object.assign(env, {
        OIDC_SECOND_ISSUER: second.issuer,
        OIDC_SECOND_CLIENT_ID: 'kanevas-invites',
        OIDC_SECOND_CLIENT_SECRET: 'autre-secret',
        OIDC_SECOND_REDIRECT_URI: `${base}/api/auth/oidc/second/callback`,
      });
    }
    return Object.assign(env, opts.extraEnv ?? {});
  };
  let serveur: ServeurVrai | null = null;
  try {
    serveur = await lancerServeur(envPour, opts.port);
    await fn({ base: serveur.base, authelia, second });
  } finally {
    serveur?.arreter();
    authelia.stop();
    second?.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}

const PRINCIPAL = '/api/auth/oidc';
const SECOND = '/api/auth/oidc/second';

function cookieTx(res: Response): string {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('kanevas_oidc_tx='));
  assert.ok(raw, 'le login doit poser le cookie de transaction');
  return raw.split(';')[0];
}

/** Login puis rappel auprès de `chemin` ; rend la réponse du rappel et le cookie de session s'il y en a un. */
async function seConnecter(m: Monde, chemin: string, claims: Claims, hote?: string) {
  const idp = chemin === SECOND ? m.second! : m.authelia;
  idp.etat.claims = claims;
  const login = await fetch(`${m.base}${chemin}/login`, { redirect: 'manual' });
  const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
  const rappel = await fetch(`${m.base}${chemin}/callback?code=abc&state=${state}`, { headers: { cookie: cookieTx(login) }, redirect: 'manual' });
  void hote;
  const session = rappel.headers.getSetCookie().find((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c));
  return { rappel, cookie: session ? session.split(';')[0] : null };
}

async function ouvrir(m: Monde, chemin: string, claims: Claims): Promise<string> {
  const r = await seConnecter(m, chemin, claims);
  assert.equal(r.rappel.status, 302, 'le rappel doit ouvrir une session');
  assert.ok(r.cookie, 'cookie de session attendu');
  return r.cookie;
}

const api = (m: Monde, cookie: string, methode: string, chemin: string, corps?: unknown) =>
  fetch(`${m.base}${chemin}`, {
    method: methode,
    headers: { cookie, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
const moi = async (m: Monde, cookie: string) => (await api(m, cookie, 'GET', '/api/moi')).json() as Promise<Record<string, any>>;

const AUTHELIA_LEA = { sub: 'a-lea', preferred_username: 'lea', groups: ['joueurs'] };
const AUTHELIA_ADMIN = { sub: 'a-admin', preferred_username: 'maitre', groups: ['parents'] };
const INVITE = { sub: 'c-1', email: 'zoe@invites.example' };

// ---- 0. Lancement du serveur

test('lancement : le premier port donné est pris, le serveur repart sur un autre, avec les adresses de retour de ce port', async () => {
  const occupant = createNetServer();
  await new Promise<void>((r) => occupant.listen(0, '127.0.0.1', r));
  const pris = (occupant.address() as { port: number }).port;
  let essais = 0;
  try {
    await avecMonde({ port: async () => (essais++ === 0 ? pris : portLibre()) }, async (m) => {
      assert.notEqual(new URL(m.base).port, String(pris));
      const res = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
      assert.equal(new URL(res.headers.get('location')!).searchParams.get('redirect_uri'), `${m.base}${SECOND}/callback`);
    });
    assert.ok(essais >= 2);
  } finally {
    occupant.close();
  }
});

test('lancement : un serveur qui sort pour une autre raison échoue sans relance, la cause dans le message', async () => {
  let essais = 0;
  const port = () => {
    essais++;
    return portLibre();
  };
  await assert.rejects(
    avecMonde({ port, extraEnv: { OIDC_SECOND_REDIRECT_URI: 'http://127.0.0.1/mauvais' } }, async () => assert.fail('le serveur ne doit pas démarrer')),
    /OIDC_SECOND_REDIRECT_URI must end with/,
  );
  assert.equal(essais, 1);
});

test('lancement : un port toujours pris fait cinq essais, puis échoue avec la cause, sans valeur d’environnement', async () => {
  const occupant = createNetServer();
  await new Promise<void>((r) => occupant.listen(0, '127.0.0.1', r));
  const pris = (occupant.address() as { port: number }).port;
  let essais = 0;
  const port = async () => {
    essais++;
    return pris;
  };
  try {
    await assert.rejects(
      avecMonde({ port }, async () => assert.fail('le serveur ne doit pas démarrer')),
      (e: Error) => {
        assert.match(e.message, /EADDRINUSE/);
        assert.doesNotMatch(e.message, /s3cret|autre-secret/);
        return true;
      },
    );
    assert.equal(essais, 5);
  } finally {
    occupant.close();
  }
});

test('lancement : un autre serveur qui tient le port et répond à /healthz n’est pas pris pour le nôtre', async () => {
  const occupant = createHttpServer((_req, res) => res.writeHead(200).end('ok'));
  await new Promise<void>((r) => occupant.listen(0, '127.0.0.1', r));
  const pris = (occupant.address() as { port: number }).port;
  let essais = 0;
  try {
    await avecMonde({ port: async () => (essais++ === 0 ? pris : portLibre()) }, async (m) => {
      assert.notEqual(new URL(m.base).port, String(pris));
    });
  } finally {
    occupant.closeAllConnections();
    occupant.close();
  }
});

// ---- 1. Fournisseurs

test('fournisseurs : sans second jeu de variables, le second n\'existe pas et Authelia sert comme avant', async () => {
  await avecMonde({ second: false }, async (m) => {
    assert.equal((await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' })).status, 404);
    assert.equal((await fetch(`${m.base}${SECOND}/callback?code=a&state=b`, { redirect: 'manual' })).status, 404);
    const login = await fetch(`${m.base}${PRINCIPAL}/login`, { redirect: 'manual' });
    assert.equal(login.status, 302);
    assert.equal(new URL(login.headers.get('location')!).origin, m.authelia.issuer);
    const cookie = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await moi(m, cookie)).username, 'lea');
  });
});

test('fournisseurs : le login du second mène à son émetteur, avec son client et son adresse de retour, en PKCE S256', async () => {
  await avecMonde({}, async (m) => {
    const res = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    assert.equal(res.status, 302);
    const loc = new URL(res.headers.get('location')!);
    assert.equal(loc.origin, m.second!.issuer);
    assert.equal(loc.searchParams.get('client_id'), 'kanevas-invites');
    assert.equal(loc.searchParams.get('redirect_uri'), `${m.base}${SECOND}/callback`);
    assert.equal(loc.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(loc.searchParams.get('response_type'), 'code');
    assert.ok(loc.searchParams.get('state'));
  });
});

test('fournisseurs : le choix du fournisseur ne dépend pas de l\'adresse (hôte de la requête)', async () => {
  await avecMonde({}, async (m) => {
    const loginAvecHote = (chemin: string, hote: string) =>
      new Promise<{ status: number; location: string }>((resolve, reject) => {
        const u = new URL(m.base);
        const req = httpRequest({ host: u.hostname, port: u.port, path: `${chemin}/login`, headers: { host: hote } }, (res) => {
          res.resume();
          resolve({ status: res.statusCode ?? 0, location: String(res.headers.location ?? '') });
        });
        req.on('error', reject);
        req.end();
      });
    for (const hote of ['kanevas.maison.example', 'invites.exemple.test']) {
      const p = await loginAvecHote(PRINCIPAL, hote);
      assert.equal(p.status, 302);
      assert.equal(new URL(p.location).origin, m.authelia.issuer, `chemin principal, hôte ${hote}`);
      const s = await loginAvecHote(SECOND, hote);
      assert.equal(new URL(s.location).origin, m.second!.issuer, `chemin second, hôte ${hote}`);
    }
  });
});

// ---- 2. Connexion

test('connexion : avec deux fournisseurs, /connexion propose un bouton par fournisseur, au libellé configuré, qui mène à son login', async () => {
  await avecMonde(
    { extraEnv: { OIDC_LIBELLE: 'À la maison ou en VPN', OIDC_SECOND_LIBELLE: 'Code par email' } },
    async (m) => {
      const res = await fetch(`${m.base}/connexion`, { redirect: 'manual' });
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.match(html, />\s*À la maison ou en VPN\s*</);
      assert.match(html, />\s*Code par email\s*</);
      assert.ok(html.indexOf('À la maison ou en VPN') < html.indexOf('Code par email'), 'le principal d\'abord');
      assert.match(html, /href="\/api\/auth\/oidc\/login[^"]*"[^>]*>\s*À la maison ou en VPN/);
      assert.match(html, /href="\/api\/auth\/oidc\/second\/login[^"]*"[^>]*>\s*Code par email/);
    },
  );
});

test('connexion : avec un seul fournisseur, aucune page à boutons, la personne est redirigée', async () => {
  await avecMonde({ second: false }, async (m) => {
    const res = await fetch(`${m.base}/connexion`, { redirect: 'manual' });
    assert.equal(res.status, 302);
    assert.notEqual(res.headers.get('location'), null);
  });
});

test('connexion : la transaction retient son fournisseur, le rappel de l\'autre fournisseur la refuse', async () => {
  await avecMonde({}, async (m) => {
    m.authelia.etat.claims = AUTHELIA_LEA;
    m.second!.etat.claims = INVITE;
    // transaction ouverte chez Authelia, rappel présenté au second
    const l1 = await fetch(`${m.base}${PRINCIPAL}/login`, { redirect: 'manual' });
    const s1 = new URL(l1.headers.get('location')!).searchParams.get('state');
    const r1 = await fetch(`${m.base}${SECOND}/callback?code=abc&state=${s1}`, { headers: { cookie: cookieTx(l1) }, redirect: 'manual' });
    assert.equal(r1.status, 401);
    assert.equal(r1.headers.getSetCookie().some((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c)), false);
    // et l'inverse
    const l2 = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    const s2 = new URL(l2.headers.get('location')!).searchParams.get('state');
    const r2 = await fetch(`${m.base}${PRINCIPAL}/callback?code=abc&state=${s2}`, { headers: { cookie: cookieTx(l2) }, redirect: 'manual' });
    assert.equal(r2.status, 401);
    assert.equal(r2.headers.getSetCookie().some((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c)), false);
  });
});

test('connexion : un state forgé, ou un rappel sans login, est refusé chez le second comme chez Authelia', async () => {
  await avecMonde({}, async (m) => {
    const login = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    const forge = await fetch(`${m.base}${SECOND}/callback?code=abc&state=forge`, { headers: { cookie: cookieTx(login) } });
    assert.equal(forge.status, 401);
    const sans = await fetch(`${m.base}${SECOND}/callback?code=abc&state=x`);
    assert.equal(sans.status, 401);
  });
});

test('connexion : la page de choix dit « Connexion à Kanevas » et invite à choisir', async () => {
  await avecMonde({}, async (m) => {
    const html = await (await fetch(`${m.base}/connexion`)).text();
    assert.match(html, /Connexion à Kanevas/);
    assert.match(html, /Choisissez comment vous connecter\./);
  });
});

test('connexion : le second refuse (error=access_denied), la personne ne voit que « La connexion a été refusée. » avec « Réessayer », sans session', async () => {
  await avecMonde({}, async (m) => {
    const login = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    const state = new URL(login.headers.get('location')!).searchParams.get('state');
    const res = await fetch(`${m.base}${SECOND}/callback?error=access_denied&state=${state}`, { headers: { cookie: cookieTx(login), accept: 'text/html' }, redirect: 'manual' });
    assert.equal(res.headers.getSetCookie().some((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c)), false);
    const texte = await res.text();
    assert.match(texte, /La connexion a été refusée\./);
    assert.match(texte, /Réessayer/);
    assert.equal(texte.includes('zoe@invites.example'), false);
  });
});

test('connexion : le second est injoignable, la page dit « Connexion indisponible » et nomme « Le service de connexion »', async () => {
  await avecMonde({}, async (m) => {
    m.second!.stop();
    const res = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    assert.notEqual(res.status, 302, 'le second est injoignable : pas de redirection vers lui');
    const texte = await res.text();
    assert.match(texte, /Connexion indisponible/);
    assert.match(texte, /Le service de connexion/);
    assert.match(texte, /Réessayer/);
  });
});

// ---- 3. Scopes

test('scopes : Authelia garde « openid profile email groups », le second prend ceux qu\'on lui donne (sans groups)', async () => {
  await avecMonde({ extraEnv: { OIDC_SECOND_SCOPES: 'openid email' } }, async (m) => {
    const p = await fetch(`${m.base}${PRINCIPAL}/login`, { redirect: 'manual' });
    assert.deepEqual(new URL(p.headers.get('location')!).searchParams.get('scope')!.split(' ').sort(), ['email', 'groups', 'openid', 'profile']);
    const s = await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    assert.deepEqual(new URL(s.headers.get('location')!).searchParams.get('scope')!.split(' ').sort(), ['email', 'openid']);
  });
});

// ---- 4. Clé de rapprochement

test('clé : une connexion par le second avec le seul email passe, crée un compte dont seul le mail est rempli', async () => {
  await avecMonde({}, async (m) => {
    const cookie = await ouvrir(m, SECOND, INVITE);
    const c = await moi(m, cookie);
    assert.equal(c.mail, 'zoe@invites.example');
    assert.equal(c.username, null);
    assert.equal(c.pseudo, null);
    assert.equal(c.nom, 'zoe@invites.example');
  });
});

test('clé : se reconnecter par le second retrouve le même compte (pseudo gardé), sans en créer un second', async () => {
  await avecMonde({}, async (m) => {
    const c1 = await ouvrir(m, SECOND, INVITE);
    const r = await api(m, c1, 'PATCH', '/api/moi', { pseudo: 'Zoé la Brave' });
    assert.equal(r.status, 200);
    const c2 = await ouvrir(m, SECOND, INVITE);
    const apres = await moi(m, c2);
    assert.equal(apres.pseudo, 'Zoé la Brave');
    assert.equal(apres.nom, 'Zoé la Brave');
  });
});

test('clé : Authelia sans preferred_username est refusé, rien n\'ouvre de session', async () => {
  await avecMonde({}, async (m) => {
    const r = await seConnecter(m, PRINCIPAL, { sub: 'a-x', email: 'x@exemple.test', groups: [] });
    assert.notEqual(r.rappel.status, 302);
    assert.equal(r.cookie, null);
  });
});

test('clé : le second ne cherche que par email, son preferred_username n\'atteint pas le compte Authelia du même nom', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    await api(m, lea, 'PATCH', '/api/moi', { pseudo: 'Léa Authelia' });
    const intrus = await ouvrir(m, SECOND, { sub: 'c-2', email: 'autre@invites.example', preferred_username: 'lea' });
    const c = await moi(m, intrus);
    assert.equal(c.mail, 'autre@invites.example');
    assert.equal(c.username, null);
    assert.notEqual(c.pseudo, 'Léa Authelia');
  });
});

test('clé : Authelia ne cherche que par le login, l\'email qu\'il envoie ne rejoint pas le compte d\'un invité et n\'est pas écrit', async () => {
  await avecMonde({}, async (m) => {
    const invite = await ouvrir(m, SECOND, INVITE);
    await api(m, invite, 'PATCH', '/api/moi', { pseudo: 'Zoé' });
    const lea = await ouvrir(m, PRINCIPAL, { ...AUTHELIA_LEA, email: 'zoe@invites.example' });
    const c = await moi(m, lea);
    assert.equal(c.username, 'lea');
    assert.equal(c.mail, null, 'l\'email d\'Authelia n\'est pas renseigné à la connexion');
    assert.notEqual(c.pseudo, 'Zoé');
  });
});

// ---- 5. Compte : login, mail, pseudo

test('compte : le nom affiché est le pseudo, sinon le login, sinon le mail', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await moi(m, lea)).nom, 'lea');
    const r = await api(m, lea, 'PATCH', '/api/moi', { pseudo: 'Léa la Brave' });
    assert.equal(r.status, 200);
    assert.equal(((await r.json()) as Record<string, any>).nom, 'Léa la Brave');
    const r2 = await api(m, lea, 'PATCH', '/api/moi', { pseudo: null });
    assert.equal(((await r2.json()) as Record<string, any>).nom, 'lea');
    const invite = await ouvrir(m, SECOND, INVITE);
    assert.equal((await moi(m, invite)).nom, 'zoe@invites.example');
  });
});

test('compte : un login ou un mail déjà pris est refusé en nommant le champ, le compte reste inchangé', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    const invite = await ouvrir(m, SECOND, INVITE);
    const r1 = await api(m, invite, 'PATCH', '/api/moi', { mail: 'zoe@invites.example', login: 'lea' });
    assert.equal(r1.status, 409);
    assert.equal(((await r1.json()) as Record<string, any>).champ, 'login');
    assert.equal((await moi(m, invite)).username, null);
    await api(m, lea, 'PATCH', '/api/moi', { mail: 'lea@maison.example' });
    const r2 = await api(m, invite, 'PATCH', '/api/moi', { mail: 'lea@maison.example' });
    assert.equal(r2.status, 409);
    assert.equal(((await r2.json()) as Record<string, any>).champ, 'mail');
    assert.equal((await moi(m, invite)).mail, 'zoe@invites.example');
  });
});

test('compte : login et mail ne peuvent pas être vidés tous les deux ; vider l\'un des deux quand l\'autre reste est permis', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    await api(m, lea, 'PATCH', '/api/moi', { mail: 'lea@maison.example' });
    const refus = await api(m, lea, 'PATCH', '/api/moi', { login: null, mail: null });
    assert.ok([400, 409].includes(refus.status), `statut ${refus.status}`);
    const apresRefus = await moi(m, lea);
    assert.equal(apresRefus.username, 'lea');
    assert.equal(apresRefus.mail, 'lea@maison.example');
    const ok = await api(m, lea, 'PATCH', '/api/moi', { mail: '   ' });
    assert.equal(ok.status, 200);
    const apres = await moi(m, lea);
    assert.equal(apres.mail, null);
    assert.equal(apres.username, 'lea');
  });
});

test('compte : un champ absent du PATCH n\'est pas touché', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    await api(m, lea, 'PATCH', '/api/moi', { mail: 'lea@maison.example', pseudo: 'Léa' });
    await api(m, lea, 'PATCH', '/api/moi', { pseudo: 'Léa 2' });
    const c = await moi(m, lea);
    assert.equal(c.mail, 'lea@maison.example');
    assert.equal(c.username, 'lea');
    assert.equal(c.pseudo, 'Léa 2');
  });
});

test('compte : changer son mail vers celui du compte d\'un invité pour le rejoindre est refusé (valeur prise)', async () => {
  await avecMonde({}, async (m) => {
    await ouvrir(m, SECOND, INVITE);
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    const r = await api(m, lea, 'PATCH', '/api/moi', { mail: 'zoe@invites.example' });
    assert.equal(r.status, 409);
  });
});

// ---- 6. Droits de session

test('droits : une session Authelia du groupe parents est admin d\'instance, d\'où que viennent ses requêtes', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    assert.equal((await api(m, admin, 'GET', '/api/instance/univers')).status, 200);
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await api(m, lea, 'GET', '/api/instance/univers')).status, 404);
    // même requête portée par un autre hôte : la session garde ses groupes
    const status = await new Promise<number>((resolve, reject) => {
      const u = new URL(m.base);
      const req = httpRequest(
        { host: u.hostname, port: u.port, path: '/api/instance/univers', headers: { host: 'invites.exemple.test', cookie: admin, 'x-forwarded-host': 'invites.exemple.test' } },
        (res) => { res.resume(); resolve(res.statusCode ?? 0); },
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(status, 200);
  });
});

test('droits : une session du second n\'a jamais l\'admin, même si le fournisseur envoie groups: parents et même pour le compte d\'un admin', async () => {
  await avecMonde({}, async (m) => {
    // le compte de l'admin porte un mail ; le second s'y rattache par ce mail
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    const parLeSecond = await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example', groups: ['parents'] });
    const c = await moi(m, parLeSecond);
    assert.equal(c.username, 'maitre', 'même compte');
    assert.deepEqual(c.groups, []);
    assert.equal(c.peutCreerUnivers, false);
    assert.equal((await api(m, parLeSecond, 'GET', '/api/instance/univers')).status, 404);
    assert.equal((await api(m, parLeSecond, 'POST', '/api/univers', { nom: 'Pirate' })).status, 403);
    // et dans l'id_token comme dans userinfo
    m.second!.etat.idTokenClaims = { groups: ['parents'] };
    const encore = await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example' });
    assert.equal((await api(m, encore, 'GET', '/api/instance/univers')).status, 404);
  });
});

test('droits : la session Authelia de ce même compte garde l\'admin après une connexion par le second', async () => {
  await avecMonde({}, async (m) => {
    const admin1 = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin1, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example' });
    const admin2 = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    assert.equal((await api(m, admin2, 'GET', '/api/instance/univers')).status, 200);
    assert.equal((await moi(m, admin2)).peutCreerUnivers, true);
  });
});

test('droits : /api/moi dit le fournisseur de la session, et chaque session garde le sien', async () => {
  await avecMonde(
    { extraEnv: { OIDC_LIBELLE: 'À la maison ou en VPN', OIDC_SECOND_LIBELLE: 'Code par email' } },
    async (m) => {
      const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
      await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
      const second = await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example' });
      assert.equal((await moi(m, admin)).connexion, 'À la maison ou en VPN');
      assert.equal((await moi(m, second)).connexion, 'Code par email');
    },
  );
});

test('droits : une connexion par le second ne retire pas leurs droits aux jetons de niveau Administrateur du compte', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    const cree = await api(m, admin, 'POST', '/api/compte/jetons', { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: 'administrateur' } });
    assert.equal(cree.status, 201);
    const jeton = ((await cree.json()) as Record<string, any>).jeton as string;
    assert.ok(jeton, 'le jeton est rendu à la création');
    const niveau = async () => {
      const r = await api(m, admin, 'GET', '/api/compte/jetons');
      const liste = ((await r.json()) as { jetons: Array<Record<string, any>> }).jetons;
      return JSON.stringify(liste);
    };
    const avant = await niveau();
    await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example' });
    assert.equal(await niveau(), avant, 'le jeton, son niveau effectif compris, ne bouge pas');
    assert.match(avant, /administrateur/);
  });
});

// ---- 7. Univers

test('univers : un compte connecté qui n\'est pas admin ne crée pas d\'univers (403), l\'admin le crée et en devient MJ', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await api(m, lea, 'POST', '/api/univers', { nom: 'Refusé' })).status, 403);
    assert.deepEqual(await (await api(m, lea, 'GET', '/api/univers')).json(), []);
    assert.equal((await moi(m, lea)).peutCreerUnivers, false);
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    assert.equal((await moi(m, admin)).peutCreerUnivers, true);
    const r = await api(m, admin, 'POST', '/api/univers', { nom: 'Lame d\'Ébène' });
    assert.equal(r.status, 201);
    assert.equal(((await r.json()) as Record<string, any>).role, 'mj');
  });
});

test('univers : un nouveau venu, par l\'un ou l\'autre fournisseur, n\'a accès à rien et ne voit pas un univers existant', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const univers = (await (await api(m, admin, 'POST', '/api/univers', { nom: 'Secret' })).json()) as Record<string, any>;
    const invite = await ouvrir(m, SECOND, INVITE);
    assert.deepEqual(await (await api(m, invite, 'GET', '/api/univers')).json(), []);
    assert.equal((await api(m, invite, 'GET', `/api/univers/${univers.id}`)).status, 404);
    assert.equal((await api(m, invite, 'GET', `/api/univers/${univers.id}/membres`)).status, 404);
  });
});

test('univers : le MJ ajoute un invité sans login par son mail, puis un autre par son pseudo ; ils voient l\'univers en Joueur', async () => {
  await avecMonde({}, async (m) => {
    const mj = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const univers = (await (await api(m, mj, 'POST', '/api/univers', { nom: 'Lame d\'Ébène' })).json()) as Record<string, any>;
    const zoe = await ouvrir(m, SECOND, INVITE);
    const yan = await ouvrir(m, SECOND, { sub: 'c-3', email: 'yan@invites.example' });
    await api(m, yan, 'PATCH', '/api/moi', { pseudo: 'Yan le Tisseur' });
    const parMail = await api(m, mj, 'POST', `/api/univers/${univers.id}/membres`, { username: 'zoe@invites.example', role: 'joueur' });
    assert.equal(parMail.status, 201);
    const parPseudo = await api(m, mj, 'POST', `/api/univers/${univers.id}/membres`, { username: 'Yan le Tisseur', role: 'joueur' });
    assert.equal(parPseudo.status, 201);
    for (const cookie of [zoe, yan]) {
      const liste = (await (await api(m, cookie, 'GET', '/api/univers')).json()) as Array<Record<string, any>>;
      assert.equal(liste.length, 1);
      assert.equal(liste[0].nom, 'Lame d\'Ébène');
      assert.equal(liste[0].role, 'joueur');
    }
  });
});

test('univers : l\'admin ajoute lui aussi un invité sans login par son mail depuis l\'administration', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const univers = (await (await api(m, admin, 'POST', '/api/univers', { nom: 'Lame' })).json()) as Record<string, any>;
    const zoe = await ouvrir(m, SECOND, INVITE);
    const r = await api(m, admin, 'POST', `/api/instance/univers/${univers.id}/membres`, { username: 'zoe@invites.example', role: 'joueur' });
    assert.equal(r.status, 201);
    assert.equal(((await (await api(m, zoe, 'GET', '/api/univers')).json()) as unknown[]).length, 1);
  });
});

test('univers : la suggestion de comptes trouve un compte sans login par son nom affiché, et ne montre aucun mail', async () => {
  await avecMonde({}, async (m) => {
    const mj = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const univers = (await (await api(m, mj, 'POST', '/api/univers', { nom: 'Lame' })).json()) as Record<string, any>;
    const yan = await ouvrir(m, SECOND, { sub: 'c-3', email: 'yan@invites.example' });
    await api(m, yan, 'PATCH', '/api/moi', { pseudo: 'Yan le Tisseur' });
    const res = await api(m, mj, 'GET', `/api/univers/${univers.id}/comptes?q=Yan`);
    assert.equal(res.status, 200);
    const texte = await res.text();
    const corps = JSON.parse(texte) as { comptes: Array<Record<string, any>> };
    assert.equal(corps.comptes.length, 1);
    assert.equal(corps.comptes[0].nom, 'Yan le Tisseur');
    assert.equal(texte.includes('yan@invites.example'), false, 'aucun mail dans la suggestion');
  });
});

test('univers : un Joueur ne peut ni ajouter un membre ni lister les suggestions', async () => {
  await avecMonde({}, async (m) => {
    const mj = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const univers = (await (await api(m, mj, 'POST', '/api/univers', { nom: 'Lame' })).json()) as Record<string, any>;
    const zoe = await ouvrir(m, SECOND, INVITE);
    await ouvrir(m, SECOND, { sub: 'c-3', email: 'yan@invites.example' });
    await api(m, mj, 'POST', `/api/univers/${univers.id}/membres`, { username: 'zoe@invites.example', role: 'joueur' });
    const ajout = await api(m, zoe, 'POST', `/api/univers/${univers.id}/membres`, { username: 'yan@invites.example', role: 'joueur' });
    assert.ok([403, 404].includes(ajout.status), `statut ${ajout.status}`);
    const sugg = await api(m, zoe, 'GET', `/api/univers/${univers.id}/comptes?q=yan`);
    assert.ok([403, 404].includes(sugg.status), `statut ${sugg.status}`);
  });
});

// ---- Cas complémentaires : scopes et clé réglables, jeu second incomplet, indépendance des deux fournisseurs

const scopesDe = async (m: Monde, chemin: string) => {
  const login = await fetch(`${m.base}${chemin}/login`, { redirect: 'manual' });
  return new URL(login.headers.get('location')!).searchParams.get('scope')!.split(' ').sort();
};

test('scopes : sans réglage les deux demandent « openid profile email groups » ; OIDC_SCOPES règle ceux d\'Authelia sans toucher au second', async () => {
  await avecMonde({}, async (m) => {
    assert.deepEqual(await scopesDe(m, SECOND), ['email', 'groups', 'openid', 'profile']);
  });
  await avecMonde({ extraEnv: { OIDC_SCOPES: 'openid profile groups' } }, async (m) => {
    assert.deepEqual(await scopesDe(m, PRINCIPAL), ['groups', 'openid', 'profile']);
    assert.deepEqual(await scopesDe(m, SECOND), ['email', 'groups', 'openid', 'profile']);
  });
});

test('clé : le claim et le champ se règlent par fournisseur (Authelia par email → mail, le second par preferred_username → login)', async () => {
  await avecMonde({ extraEnv: { OIDC_CLE: 'email:mail', OIDC_SECOND_CLE: 'preferred_username:login' } }, async (m) => {
    const parAuthelia = await ouvrir(m, PRINCIPAL, { sub: 'a-5', email: 'noa@maison.example', groups: [] });
    const a = await moi(m, parAuthelia);
    assert.equal(a.mail, 'noa@maison.example');
    assert.equal(a.username, null);
    const parLeSecond = await ouvrir(m, SECOND, { sub: 'c-5', preferred_username: 'ravi' });
    const b = await moi(m, parLeSecond);
    assert.equal(b.username, 'ravi');
    assert.equal(b.mail, null);
  });
});

test('fournisseurs : un jeu second incomplet (secret manquant) vaut « absent » — aucune page à boutons, aucune route seconde, Authelia sert', async () => {
  await avecMonde({ second: false, extraEnv: { OIDC_SECOND_ISSUER: 'https://invite.example', OIDC_SECOND_CLIENT_ID: 'x', OIDC_SECOND_REDIRECT_URI: 'https://kanevas.example/api/auth/oidc/second/callback' } }, async (m) => {
    assert.equal((await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' })).status, 404);
    const connexion = await fetch(`${m.base}/connexion`, { redirect: 'manual' });
    assert.equal(connexion.status, 302);
    const racine = await fetch(`${m.base}/`, { redirect: 'manual' });
    assert.equal(racine.headers.get('location'), `${PRINCIPAL}/login`);
    const cookie = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await moi(m, cookie)).username, 'lea');
  });
});

test('fournisseurs : le second injoignable n\'empêche pas la connexion par Authelia', async () => {
  await avecMonde({}, async (m) => {
    m.second!.stop();
    await fetch(`${m.base}${SECOND}/login`, { redirect: 'manual' });
    const cookie = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    assert.equal((await moi(m, cookie)).username, 'lea');
  });
});

test('clé : un email que le second déclare non vérifié n\'ouvre pas le compte qui le porte', async () => {
  await avecMonde({}, async (m) => {
    await ouvrir(m, SECOND, INVITE);
    const r = await seConnecter(m, SECOND, { sub: 'c-intrus', email: 'zoe@invites.example', email_verified: false });
    assert.equal(r.rappel.status, 401);
    assert.equal(r.cookie, null);
  });
});

test('clé : la casse de l\'email ne crée pas un second compte, et ne permet pas de prendre l\'adresse d\'un autre', async () => {
  await avecMonde({}, async (m) => {
    const c1 = await ouvrir(m, SECOND, INVITE);
    await api(m, c1, 'PATCH', '/api/moi', { pseudo: 'Zoé' });
    const c2 = await ouvrir(m, SECOND, { sub: 'c-1', email: 'Zoe@Invites.Example' });
    assert.equal((await moi(m, c2)).pseudo, 'Zoé');
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    const r = await api(m, lea, 'PATCH', '/api/moi', { mail: 'ZOE@invites.example' });
    assert.equal(r.status, 409);
    assert.equal((await moi(m, lea)).mail, null);
  });
});

// ---- B-connexion-8 : aucun compte ne prend le login ou le pseudo d'un autre, quelle que soit la casse

const ID_PRIS = 'Cet identifiant est déjà pris.';
const PSEUDO_PRIS = 'Ce pseudo est déjà pris.';

const comptes = async (m: Monde) => {
  const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
  assert.equal((await api(m, lea, 'PATCH', '/api/moi', { pseudo: 'Élodie la Brave', mail: 'lea@maison.example' })).status, 200);
  const zoe = await ouvrir(m, SECOND, INVITE);
  return { lea, zoe };
};

async function refusNom(m: Monde, cookie: string, corps: unknown, champ: string, message: string) {
  const avant = await moi(m, cookie);
  const r = await api(m, cookie, 'PATCH', '/api/moi', corps);
  const lu = (await r.json()) as Record<string, any>;
  assert.equal(r.status, 409, `${JSON.stringify(corps)} : ${JSON.stringify(lu)}`);
  assert.equal(lu.champ, champ, JSON.stringify(corps));
  assert.equal(lu.message, message, JSON.stringify(corps));
  const apres = await moi(m, cookie);
  assert.deepEqual([apres.username, apres.mail, apres.pseudo], [avant.username, avant.mail, avant.pseudo], 'rien n\'est écrit');
}

test('noms : écrire comme login ou pseudo le login, le pseudo ou le mail d\'un autre est refusé, casse, accents majuscules et espaces ignorés', async () => {
  await avecMonde({}, async (m) => {
    const { zoe } = await comptes(m);
    for (const pseudo of ['LEA', 'éLODIE LA BRAVE', '  Élodie   la  Brave ', 'le\u200Ba', 'Lea@Maison.Example']) {
      await refusNom(m, zoe, { pseudo }, 'pseudo', PSEUDO_PRIS);
    }
    for (const login of ['Lea', 'LEA@maison.example']) {
      await refusNom(m, zoe, { login }, 'login', ID_PRIS);
    }
    // un login ne contient pas d'espace : le pseudo pris en un mot
    const autre = await ouvrir(m, SECOND, { sub: 'c-9', email: 'yan@invites.example' });
    assert.equal((await api(m, autre, 'PATCH', '/api/moi', { pseudo: 'Ysé' })).status, 200);
    await refusNom(m, zoe, { login: 'YSÉ' }, 'login', ID_PRIS);
  });
});

test('noms : un champ refusé n\'écrit aucun des autres champs du même enregistrement', async () => {
  await avecMonde({}, async (m) => {
    const { zoe } = await comptes(m);
    await refusNom(m, zoe, { mail: 'zoe2@invites.example', pseudo: 'lea' }, 'pseudo', PSEUDO_PRIS);
  });
});

test('noms : son propre texte en login, mail et pseudo est accepté, les accents distinguent, et un mail égal au login d\'un autre passe', async () => {
  await avecMonde({}, async (m) => {
    const { zoe } = await comptes(m);
    const memes = await api(m, zoe, 'PATCH', '/api/moi', { login: 'zoe@invites.example', pseudo: 'zoe@invites.example' });
    assert.equal(memes.status, 200);
    assert.equal((await api(m, zoe, 'PATCH', '/api/moi', { pseudo: 'Léa' })).status, 200, '« Léa » n\'est pas « lea »');
    const sam = await ouvrir(m, PRINCIPAL, { sub: 'a-s', preferred_username: 'sam@ailleurs.example', groups: [] });
    assert.equal((await moi(m, sam)).username, 'sam@ailleurs.example');
    const mail = await api(m, zoe, 'PATCH', '/api/moi', { mail: 'sam@ailleurs.example' });
    assert.equal(mail.status, 200);
  });
});

test('noms : deux comptes qui écrivent le même pseudo au même instant, un seul l\'obtient', async () => {
  await avecMonde({}, async (m) => {
    const { lea, zoe } = await comptes(m);
    const [a, b] = await Promise.all([
      api(m, lea, 'PATCH', '/api/moi', { pseudo: 'Éole' }),
      api(m, zoe, 'PATCH', '/api/moi', { pseudo: 'éOLE' }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    const pseudos = [(await moi(m, lea)).pseudo, (await moi(m, zoe)).pseudo].filter((p) => String(p).toLowerCase() === 'éole');
    assert.equal(pseudos.length, 1);
  });
});

test('noms : une première connexion au nom déjà pris entre sous « marie (2) », puis « marie (3) » ; le compte en place est intact', async () => {
  await avecMonde({}, async (m) => {
    const zoe = await ouvrir(m, SECOND, INVITE);
    assert.equal((await api(m, zoe, 'PATCH', '/api/moi', { pseudo: 'Marie' })).status, 200);
    const marie = await ouvrir(m, PRINCIPAL, { sub: 'a-m', preferred_username: 'marie', groups: [] });
    const c = await moi(m, marie);
    assert.deepEqual([c.username, c.pseudo, c.nom], ['marie', 'marie (2)', 'marie (2)']);
    assert.equal((await moi(m, zoe)).pseudo, 'Marie');

    // « marie (2) » ne se libère pas : sans pseudo, son nom affiché serait celui d'un autre
    await refusNom(m, marie, { pseudo: null }, 'pseudo',
      'Sans pseudo, votre nom affiché serait celui d’un autre compte : choisissez un pseudo.');

    // une reconnexion, casse changée, retrouve le même compte sans le renommer
    const encore = await moi(m, await ouvrir(m, PRINCIPAL, { sub: 'a-m', preferred_username: 'Marie', groups: [] }));
    assert.deepEqual([encore.username, encore.pseudo], ['marie', 'marie (2)']);

    const tom = await ouvrir(m, SECOND, { sub: 'c-4', email: 'tom@invites.example' });
    assert.equal((await api(m, tom, 'PATCH', '/api/moi', { pseudo: 'paul' })).status, 200);
    const ida = await ouvrir(m, SECOND, { sub: 'c-5', email: 'ida@invites.example' });
    assert.equal((await api(m, ida, 'PATCH', '/api/moi', { pseudo: 'Paul (2)' })).status, 200);
    const paul = await moi(m, await ouvrir(m, PRINCIPAL, { sub: 'a-p', preferred_username: 'paul', groups: [] }));
    assert.equal(paul.pseudo, 'paul (3)');
  });
});

test('noms : un arrivant dont le mail est déjà le login d\'un autre entre sous un pseudo numéroté de 40 caractères au plus', async () => {
  await avecMonde({}, async (m) => {
    const adresse = 'maximilien.de-la-tour-d-auvergne@invites.example';
    assert.ok(adresse.length > 40);
    const { lea } = await comptes(m);
    assert.equal((await api(m, lea, 'PATCH', '/api/moi', { login: adresse })).status, 200);
    const max = await moi(m, await ouvrir(m, SECOND, { sub: 'c-6', email: adresse }));
    assert.equal(max.mail, adresse);
    assert.equal(max.username, null);
    assert.equal(max.pseudo, `${adresse.slice(0, 36)} (2)`);
  });
});

test('noms : le MJ qui saisit un nom porté par un compte en place et par l\'arrivant « (2) » n\'ajoute personne', async () => {
  await avecMonde({}, async (m) => {
    const zoe = await ouvrir(m, SECOND, INVITE);
    await api(m, zoe, 'PATCH', '/api/moi', { pseudo: 'marie' });
    await ouvrir(m, PRINCIPAL, { sub: 'a-m', preferred_username: 'marie', groups: [] });
    const mj = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const u = (await (await api(m, mj, 'POST', '/api/univers', { nom: 'Lame' })).json()) as Record<string, any>;
    const r = await api(m, mj, 'POST', `/api/univers/${u.id}/membres`, { username: 'MARIE', role: 'joueur' });
    assert.equal(r.status, 400);
    const membres = (await (await api(m, mj, 'GET', `/api/univers/${u.id}/membres`)).json()) as unknown;
    assert.ok(!JSON.stringify(membres).toLowerCase().includes('marie'), JSON.stringify(membres));
  });
});

// ---- Le second n'a jamais l'admin : ni par les routes d'instance, ni par un jeton qu'il se donnerait

test('droits : la session du second sur le compte de l’admin ne crée ni n’obtient un jeton de niveau Administrateur, même l’estampille admin fraîche', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    const second = await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example', groups: ['parents'] });
    assert.equal((await moi(m, second)).username, 'maitre', 'même compte');

    const demande = { nom: 'Pirate', dureeJours: 30, acces: { tous: true, niveauTous: 'administrateur' } };
    const refus = await api(m, second, 'POST', '/api/compte/jetons', demande);
    assert.equal(refus.status, 403);
    assert.equal(((await refus.json()) as Record<string, any>).code, 'niveau_insuffisant');

    const cree = await api(m, second, 'POST', '/api/compte/jetons', { nom: 'Lecteur', dureeJours: 30, acces: { tous: true, niveauTous: 'lecture' } });
    assert.equal(cree.status, 201);
    const id = ((await cree.json()) as { jeton: { id: number } }).jeton.id;
    const hausse = await api(m, second, 'PATCH', `/api/compte/jetons/${id}`, { acces: { tous: true, niveauTous: 'administrateur' } });
    assert.ok([400, 403].includes(hausse.status), `statut ${hausse.status}`);

    const liste = (await (await api(m, admin, 'GET', '/api/compte/jetons')).json()) as { jetons: Array<Record<string, any>> };
    assert.deepEqual(liste.jetons.map((j) => [j.nom, j.niveauTous]), [['Lecteur', 'lecture']], 'aucun jeton « Pirate » n’est né, « Lecteur » reste en lecture');
  });
});

test('droits : chaque famille de routes d’instance répond « introuvable » à la session du second de l’admin, et répond à sa session Authelia', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    const second = await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example', groups: ['parents'] });
    for (const route of ['/api/instance/univers', '/api/instance/reglages', '/api/instance/jetons', '/api/instance/systemes', '/api/instance/assistant/jeton', '/api/instance/image/codex']) {
      assert.equal((await api(m, admin, 'GET', route)).status, 200, `Authelia ${route}`);
      assert.equal((await api(m, second, 'GET', route)).status, 404, `second ${route}`);
    }
    assert.equal((await api(m, second, 'PUT', '/api/instance/reglages', { fichiersMaxMo: 1 })).status, 404);
    assert.deepEqual(await (await api(m, admin, 'GET', '/api/instance/reglages')).json(), { fichiersMaxMo: 75 }, 'rien n’est écrit');
  });
});

// ---- La source du claim : userinfo, sinon le jeton d'identité ; email_verified se lit dans la même source

test('clé : le mail de userinfo l’emporte sur celui du jeton d’identité, et seul le « email_verified » de sa source compte', async () => {
  await avecMonde({}, async (m) => {
    m.second!.etat.idTokenClaims = { email: 'autre@invites.example', email_verified: false };
    const c = await moi(m, await ouvrir(m, SECOND, { sub: 'c-7', email: 'ines@invites.example' }));
    assert.equal(c.mail, 'ines@invites.example');

    m.second!.etat.idTokenClaims = { email: 'ines@invites.example', email_verified: true };
    const r = await seConnecter(m, SECOND, { sub: 'c-8', email: 'ines@invites.example', email_verified: false });
    assert.equal(r.rappel.status, 401);
    assert.equal(r.cookie, null);
  });
});

test('connexion : la page de choix s’affiche aussi avec une session ouverte', async () => {
  await avecMonde({}, async (m) => {
    const lea = await ouvrir(m, PRINCIPAL, AUTHELIA_LEA);
    const res = await fetch(`${m.base}/connexion`, { headers: { cookie: lea }, redirect: 'manual' });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /href="\/api\/auth\/oidc\/login"/);
    assert.match(html, /href="\/api\/auth\/oidc\/second\/login"/);
  });
});

// ---- Critère amendé (28/12) : une adresse encodée ne rend pas l'admin, un « false » en texte vaut « non vérifié »

test('droits : ni la session du second ni un compte sans « parents » ne passent la garde d’instance en encodant une lettre de l’adresse', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    await api(m, admin, 'PATCH', '/api/moi', { mail: 'maitre@maison.example' });
    const u = (await (await api(m, admin, 'POST', '/api/univers', { nom: 'Lame' })).json()) as { id: number };
    const qui = {
      'second, compte de l’admin': await ouvrir(m, SECOND, { sub: 'c-9', email: 'maitre@maison.example', groups: ['parents'] }),
      'second, invité': await ouvrir(m, SECOND, INVITE),
      'Authelia sans parents': await ouvrir(m, PRINCIPAL, AUTHELIA_LEA),
    };
    const lectures = [
      '/api/%69nstance/reglages', '/api/i%6Estance/reglages', '/api/instanc%65/reglages', '/api/%69nstance/univers',
      `/api/%69nstance/univers/${u.id}/membres`, '/api/%69nstance/jetons', '/api/%69nstance/systemes',
      '/api/%69nstance/assistant/jeton', '/api/%69nstance/image/codex', '/api/%69nstance/sons/tags',
      '/api/%69nstance/agentique/elements',
    ];
    for (const [nom, cookie] of Object.entries(qui)) {
      for (const url of lectures) assert.equal((await api(m, cookie, 'GET', url)).status, 404, `${nom} GET ${url}`);
      assert.equal((await api(m, cookie, 'PUT', '/api/%69nstance/reglages', { fichiersMaxMo: 1 })).status, 404, `${nom} PUT`);
      assert.equal((await api(m, cookie, 'DELETE', '/api/%69nstance/assistant/jeton/connexion')).status, 404, `${nom} DELETE`);
      const ajout = await api(m, cookie, 'POST', `/api/%69nstance/univers/${u.id}/membres`, { username: 'lea', role: 'mj' });
      assert.equal(ajout.status, 404, `${nom} POST membres`);
    }
    // ce que la session Authelia de l'admin lit : rien n'a été écrit, et l'adresse encodée lui répond
    assert.deepEqual(await (await api(m, admin, 'GET', '/api/%69nstance/reglages')).json(), { fichiersMaxMo: 75 });
    const membres = (await (await api(m, admin, 'GET', `/api/univers/${u.id}/membres`)).json()) as unknown;
    assert.ok(!JSON.stringify(membres).includes('lea'), JSON.stringify(membres));
  });
});

test('droits : avec « api » encodé, la session du second ne lit aucun réglage d’instance et n’en écrit aucun', async () => {
  await avecMonde({}, async (m) => {
    const admin = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
    const invite = await ouvrir(m, SECOND, INVITE);
    for (const url of ['/%61pi/instance/reglages', '/%61pi/%69nstance/reglages', '/a%70i/instance/reglages']) {
      const lu = await api(m, invite, 'GET', url);
      assert.ok(!(await lu.text()).includes('fichiersMaxMo'), `GET ${url} (${lu.status})`);
      assert.equal((await api(m, invite, 'PUT', url, { fichiersMaxMo: 1 })).status, 404, `PUT ${url}`);
    }
    assert.deepEqual(await (await api(m, admin, 'GET', '/api/instance/reglages')).json(), { fichiersMaxMo: 75 });
  });
});

/** Ce que le MJ obtient en ajoutant ce mail : 400 « jamais connecté » tant qu'aucun compte ne le porte. */
async function ajoutParMail(m: Monde, mail: string): Promise<{ status: number; texte: string }> {
  const mj = await ouvrir(m, PRINCIPAL, AUTHELIA_ADMIN);
  const u = (await (await api(m, mj, 'POST', '/api/univers', { nom: 'Témoin' })).json()) as { id: number };
  const r = await api(m, mj, 'POST', `/api/univers/${u.id}/membres`, { username: mail, role: 'joueur' });
  return { status: r.status, texte: await r.text() };
}

test('clé : un « email_verified » en texte « false » n’ouvre ni le compte qui porte le mail ni un compte neuf', async () => {
  await avecMonde({}, async (m) => {
    const zoe = await moi(m, await ouvrir(m, SECOND, INVITE));
    const refuse = async (claims: Claims, cas: string) => {
      const r = await seConnecter(m, SECOND, claims);
      assert.equal(r.rappel.status, 401, cas);
      assert.equal(r.cookie, null, cas);
    };
    // dans userinfo, sur un compte existant puis sur une adresse que personne ne porte
    await refuse({ sub: 'c-intrus', email: INVITE.email, email_verified: 'false' }, 'userinfo, compte existant');
    await refuse({ sub: 'c-neuf', email: 'neuf@invites.example', email_verified: 'false' }, 'userinfo, adresse inconnue');
    // dans le seul jeton d'identité
    m.second!.etat.idTokenClaims = { email: INVITE.email, email_verified: 'false' };
    await refuse({ sub: 'c-intrus' }, 'jeton d’identité, compte existant');
    m.second!.etat.idTokenClaims = { email: 'neuf@invites.example', email_verified: 'false' };
    await refuse({ sub: 'c-neuf' }, 'jeton d’identité, adresse inconnue');
    m.second!.etat.idTokenClaims = {};

    const neuf = await ajoutParMail(m, 'neuf@invites.example');
    assert.equal(neuf.status, 400, neuf.texte);
    assert.match(neuf.texte, /Ce compte ne s'est jamais connecté\./);

    // « true » en texte ne déclare pas l'adresse non vérifiée : le même compte s'ouvre
    const vrai = await moi(m, await ouvrir(m, SECOND, { sub: 'c-1', email: INVITE.email, email_verified: 'true' }));
    assert.equal(vrai.mail, zoe.mail);
    assert.equal(vrai.pseudo, zoe.pseudo);
  });
});

test('clé : le « false » en texte vaut pour la clé mail d’Authelia aussi, et ne gêne pas une connexion par le login', async () => {
  const claims = { sub: 'a-x', preferred_username: 'xavier', email: 'xavier@maison.example', email_verified: 'false', groups: [] };
  await avecMonde({}, async (m) => {
    assert.equal((await moi(m, await ouvrir(m, PRINCIPAL, claims))).username, 'xavier');
  });
  await avecMonde({ extraEnv: { OIDC_CLE: 'email:mail' } }, async (m) => {
    const r = await seConnecter(m, PRINCIPAL, claims);
    assert.equal(r.rappel.status, 401);
    assert.equal(r.cookie, null);
  });
});

// ---- Critère amendé (29/12) : pour la clé mail, un « non vérifié » dans l'une OU l'autre réponse suffit à ignorer l'adresse

async function refuseSansSession(m: Monde, chemin: string, claims: Claims, cas: string) {
  const r = await seConnecter(m, chemin, claims);
  assert.equal(r.rappel.status, 401, cas);
  assert.equal(r.cookie, null, cas);
}

test('clé : un « non vérifié » dit par la seule réponse qui ne donne pas l’adresse retenue suffit à la refuser', async () => {
  await avecMonde({}, async (m) => {
    await ouvrir(m, SECOND, INVITE);
    const NEUF = 'neuf@invites.example';
    for (const faux of [false, 'false']) {
      for (const [adresse, sorte] of [[INVITE.email, 'compte existant'], [NEUF, 'adresse inconnue']] as const) {
        const cas = `${sorte}, « ${typeof faux} »`;
        // userinfo donne l'adresse sans drapeau, le jeton d'identité la dit non vérifiée
        m.second!.etat.idTokenClaims = { email: adresse, email_verified: faux };
        await refuseSansSession(m, SECOND, { sub: 'c-i', email: adresse }, `jeton false, ${cas}`);
        // userinfo la dit vérifiée, le jeton non
        await refuseSansSession(m, SECOND, { sub: 'c-i', email: adresse, email_verified: true }, `userinfo true, jeton false, ${cas}`);
        // le jeton écrit la même adresse dans une autre casse : c'est la même adresse
        m.second!.etat.idTokenClaims = { email: adresse.toUpperCase(), email_verified: faux };
        await refuseSansSession(m, SECOND, { sub: 'c-i', email: adresse }, `jeton en majuscules, ${cas}`);
        // l'adresse n'est que dans le jeton, sans drapeau ; userinfo, sans adresse, la dit non vérifiée
        m.second!.etat.idTokenClaims = { email: adresse };
        await refuseSansSession(m, SECOND, { sub: 'c-i', email_verified: faux }, `adresse du jeton, userinfo false, ${cas}`);
      }
    }
    m.second!.etat.idTokenClaims = {};
    // aucun compte n'est né pour l'adresse inconnue
    const neuf = await ajoutParMail(m, NEUF);
    assert.equal(neuf.status, 400, neuf.texte);
    assert.match(neuf.texte, /Ce compte ne s'est jamais connecté\./);
  });
});

test('clé : la règle des deux réponses vaut pour la clé mail d’Authelia, et aucun drapeau nulle part reste accepté', async () => {
  await avecMonde({ extraEnv: { OIDC_CLE: 'email:mail' } }, async (m) => {
    m.authelia.etat.idTokenClaims = { email: 'xavier@maison.example', email_verified: false };
    await refuseSansSession(m, PRINCIPAL, { sub: 'a-x', email: 'xavier@maison.example', groups: [] }, 'principal, jeton false');
    // la même adresse, sans drapeau dans aucune des deux réponses : admise
    m.authelia.etat.idTokenClaims = { email: 'xavier@maison.example' };
    const c = await moi(m, await ouvrir(m, PRINCIPAL, { sub: 'a-x', email: 'xavier@maison.example', groups: [] }));
    assert.equal(c.mail, 'xavier@maison.example');
  });
});
