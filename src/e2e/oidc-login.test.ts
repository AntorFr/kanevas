// ecrans: accueil, compte
import assert from 'node:assert/strict';
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpsServer, type Server } from 'node:https';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { test } from 'node:test';
import { attendre, attendreServeurPret, launch, skipBrowser, withStartupLock } from './harnais.test.js';

// Black-box tests of B-28 (kanevas-socle): login leads to the identity
// provider (Authelia), and its return answers the identifier of the connected
// account. Authelia is an external service: a fake provider stands in for it;
// the Kanevas server is the real process, reached over real HTTP.

// Self-signed test certificate: Authelia is served over TLS and the OIDC client
// refuses plain http issuers, so the fake provider speaks TLS too.
const IDP_KEY = readFileSync(new URL('./fixtures/fake-idp-key.pem', import.meta.url));
const IDP_CERT = readFileSync(new URL('./fixtures/fake-idp-cert.pem', import.meta.url));
const IDP_CERT_PATH = new URL('./fixtures/fake-idp-cert.pem', import.meta.url).pathname;

const SUBJECT = 'acct-7f3a-lea';
const USERNAME = 'lea';
const CLIENT_ID = 'kanevas';

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createNetServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

async function startFakeAuthelia(opts: { rejectToken?: boolean } = {}) {
  const port = await freePort();
  const issuer = `https://127.0.0.1:${port}`;
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const server: Server = createHttpsServer({ key: IDP_KEY, cert: IDP_CERT }, (req, res) => {
    const url = new URL(req.url ?? '/', issuer);
    const json = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/.well-known/openid-configuration') {
      return json(200, {
        issuer,
        authorization_endpoint: `${issuer}/api/oidc/authorization`,
        token_endpoint: `${issuer}/api/oidc/token`,
        userinfo_endpoint: `${issuer}/api/oidc/userinfo`,
        jwks_uri: `${issuer}/jwks.json`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        token_endpoint_auth_methods_supported: ['client_secret_basic'],
        code_challenge_methods_supported: ['S256'],
      });
    }
    if (url.pathname === '/jwks.json') return json(200, { keys: [jwk] });
    if (url.pathname === '/api/oidc/token') {
      if (opts.rejectToken) return json(400, { error: 'invalid_grant' });
      const now = Math.floor(Date.now() / 1000);
      const head = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
      const body = b64({ iss: issuer, sub: SUBJECT, aud: CLIENT_ID, iat: now, exp: now + 300 });
      const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url');
      return json(200, {
        access_token: 'at-1',
        token_type: 'Bearer',
        expires_in: 300,
        id_token: `${head}.${body}.${sig}`,
      });
    }
    if (url.pathname === '/api/oidc/userinfo') {
      return json(200, { sub: SUBJECT, preferred_username: USERNAME, groups: ['joueurs'] });
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
  return { issuer, stop: () => server.close() };
}

// Startups share the harness lock: one server or browser launching at a time on the pod.
function startKanevas(...args: Parameters<typeof startKanevasSansVerrou>): ReturnType<typeof startKanevasSansVerrou> {
  return withStartupLock(() => startKanevasSansVerrou(...args));
}

async function startKanevasSansVerrou(extraEnv: Record<string, string>, fixedPort?: number) {
  const port = fixedPort ?? (await freePort());
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port), NODE_ENV: 'production', NODE_EXTRA_CA_CERTS: IDP_CERT_PATH };
  for (const k of ['APP_VERSION', 'OIDC_ISSUER', 'OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET', 'OIDC_REDIRECT_URI']) {
    delete env[k];
  }
  Object.assign(env, extraEnv);
  const child: ChildProcess = spawn('node', ['--import', 'tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  try {
    await attendreServeurPret(child, base, () => '');
  } catch (e) {
    child.kill('SIGKILL');
    throw e;
  }
  return { base, redirectUri: `${base}/api/auth/oidc/callback`, stop: () => child.kill('SIGKILL') };
}

async function withLogin<T>(
  fakeOpts: { rejectToken?: boolean },
  fn: (ctx: { base: string; issuer: string; redirectUri: string }) => Promise<T>,
  hooks: { kanevasPort?: number; onIssuer?: (issuer: string) => void } = {},
) {
  const idp = await startFakeAuthelia(fakeOpts);
  try {
    hooks.onIssuer?.(idp.issuer);
    const port = hooks.kanevasPort ?? (await freePort());
    const redirectUri = `http://127.0.0.1:${port}/api/auth/oidc/callback`;
    const k = await startKanevas({
      OIDC_ISSUER: idp.issuer,
      OIDC_CLIENT_ID: CLIENT_ID,
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_REDIRECT_URI: redirectUri,
    }, port);
    try {
      return await fn({ base: k.base, issuer: idp.issuer, redirectUri });
    } finally {
      k.stop();
    }
  } finally {
    idp.stop();
  }
}

function txCookie(res: Response): string {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('kanevas_oidc_tx='));
  assert.ok(raw, 'login must set the transaction cookie');
  return raw.split(';')[0];
}

test('B-28 login sends the visitor to Authelia with the kanevas client and the callback address', async () => {
  await withLogin({}, async ({ base, issuer, redirectUri }) => {
    const res = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    assert.equal(res.status, 302);
    const loc = new URL(res.headers.get('location') ?? '');
    assert.equal(`${loc.origin}${loc.pathname}`, `${issuer}/api/oidc/authorization`);
    assert.equal(loc.searchParams.get('client_id'), 'kanevas');
    assert.equal(loc.searchParams.get('response_type'), 'code');
    assert.equal(loc.searchParams.get('redirect_uri'), redirectUri);
    assert.equal(loc.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(loc.searchParams.get('state'));
    assert.ok(loc.searchParams.get('scope')?.split(' ').includes('openid'));
  });
});

test('B-28 the return from Authelia opens the session of the connected account, whose identifier the session route answers', async () => {
  await withLogin({}, async ({ base }) => {
    const login = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
    const res = await fetch(`${base}/api/auth/oidc/callback?code=abc&state=${state}`, {
      headers: { cookie: txCookie(login) },
      redirect: 'manual',
    });
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/');
    const session = res.headers.getSetCookie().find((c) => c.startsWith('kanevas_session='));
    assert.ok(session, 'the return must open the session cookie');
    const moi = await fetch(`${base}/api/moi`, { headers: { cookie: session.split(';')[0] } });
    assert.equal(moi.status, 200);
    const body = (await moi.json()) as Record<string, unknown>;
    assert.equal(body.username, 'lea');
  });
});

test('B-28 a successful return opens the session and clears the transaction cookie, touching no other cookie', async () => {
  await withLogin({}, async ({ base }) => {
    const login = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
    const res = await fetch(`${base}/api/auth/oidc/callback?code=abc&state=${state}`, {
      headers: { cookie: txCookie(login) },
      redirect: 'manual',
    });
    const cookies = res.headers.getSetCookie();
    for (const c of cookies) {
      assert.ok(
        c.startsWith('kanevas_oidc_tx=') || c.startsWith('kanevas_session='),
        `unexpected cookie set: ${c}`,
      );
    }
    assert.ok(cookies.some((c) => c.startsWith('kanevas_session=') && !/Max-Age=0/i.test(c)), 'session cookie set');
    const tx = cookies.find((c) => c.startsWith('kanevas_oidc_tx='));
    assert.ok(tx && /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(tx), 'transaction cookie cleared');
  });
});

test('B-28 a return with a state that is not the one issued is refused and names no account', async () => {
  await withLogin({}, async ({ base }) => {
    const login = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    const res = await fetch(`${base}/api/auth/oidc/callback?code=abc&state=forged`, {
      headers: { cookie: txCookie(login) },
    });
    assert.equal(res.status, 401);
    const text = await res.text();
    assert.equal(JSON.parse(text).authenticated, false);
    assert.equal(text.includes('acct-7f3a-lea'), false);
  });
});

test('B-28 a return without ever having logged in is refused', async () => {
  await withLogin({}, async ({ base }) => {
    const res = await fetch(`${base}/api/auth/oidc/callback?code=abc&state=x`);
    assert.equal(res.status, 401);
    assert.equal(((await res.json()) as { authenticated: boolean }).authenticated, false);
  });
});

test('B-28 when Authelia refuses the code, the answer is a refusal, not an account', async () => {
  await withLogin({ rejectToken: true }, async ({ base }) => {
    const login = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
    const res = await fetch(`${base}/api/auth/oidc/callback?code=bad&state=${state}`, {
      headers: { cookie: txCookie(login) },
    });
    assert.equal(res.status, 401);
    assert.equal(((await res.json()) as { authenticated: boolean }).authenticated, false);
  });
});

test('B-28 with only part of the OIDC settings, login and callback answer 404', async () => {
  const k = await startKanevas({ OIDC_ISSUER: 'http://127.0.0.1:9', OIDC_CLIENT_ID: 'kanevas' });
  try {
    assert.equal((await fetch(`${k.base}/api/auth/oidc/login`, { redirect: 'manual' })).status, 404);
    assert.equal((await fetch(`${k.base}/api/auth/oidc/callback?code=a&state=b`)).status, 404);
  } finally {
    k.stop();
  }
});

test('B-28 when Kanevas fails to start, the fake provider is stopped and its port opens again', async () => {
  // Panne visée : startKanevas échoue (port déjà pris) et le faux fournisseur reste ouvert.
  const occupant = createHttpServer((_req, res) => res.writeHead(404).end());
  await new Promise<void>((r) => occupant.listen(0, '127.0.0.1', r));
  const taken = (occupant.address() as { port: number }).port;
  let issuer = '';
  try {
    await assert.rejects(
      withLogin({}, async () => assert.fail('the server must not start'), { kanevasPort: taken, onIssuer: (i) => (issuer = i) }),
      /server did not start/,
    );
  } finally {
    occupant.closeAllConnections();
    await new Promise((r) => occupant.close(r));
  }
  assert.ok(issuer, 'the fake provider was started');
  const port = Number(new URL(issuer).port);
  const again = createNetServer();
  await new Promise<void>((resolve, reject) => {
    again.once('error', reject);
    again.listen(port, '127.0.0.1', resolve);
  });
  await new Promise((r) => again.close(r));
});

// AD-connexion-6: a signed-in account without the `parents` group sees no way to create a universe.
// The effect (403, nothing created) is proved through the route in src/routes/creation-univers-admin.test.ts.
test('AD-connexion-6 · un compte sans parents sans univers voit son identifiant et aucune création, et E-2 lui dit « Seul l’administrateur peut créer un univers. »', { skip: skipBrowser }, async () => {
  await withLogin({}, async ({ base }) => {
    const login = await fetch(`${base}/api/auth/oidc/login`, { redirect: 'manual' });
    const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
    const res = await fetch(`${base}/api/auth/oidc/callback?code=abc&state=${state}`, {
      headers: { cookie: txCookie(login) },
      redirect: 'manual',
    });
    const session = res.headers.getSetCookie().find((c) => c.startsWith('kanevas_session='))!.split(';')[0];
    const browser = await launch();
    try {
      const ctx = await browser.newContext({ baseURL: base });
      await ctx.addCookies([{ name: 'kanevas_session', value: session.split('=')[1], url: base }]);
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto('/');
      await attendre(page);
      await page.getByRole('heading', { name: 'Aucun univers pour l’instant.' }).waitFor();
      const corps = await page.locator('body').innerText();
      assert.ok(corps.includes('Connecté en tant que lea'), corps);
      assert.ok(corps.includes('Donnez votre identifiant à votre MJ'), corps);
      assert.equal(await page.getByRole('button', { name: /Créer un univers/ }).count(), 0);
      assert.ok(!corps.includes('Vous menez une partie'), corps);
      await page.goto('/univers/nouveau');
      await attendre(page);
      await page.getByText('Seul l’administrateur peut créer un univers.').waitFor();
      assert.equal(await page.getByRole('button', { name: /Créer l.univers/ }).count(), 0);
      await page.getByRole('button', { name: 'Retour à mes univers' }).click();
      await page.getByRole('heading', { name: 'Aucun univers pour l’instant.' }).waitFor();
    } finally {
      await browser.close();
    }
  });
});

// E-connexion-1 then E-connexion-2, both providers configured, every gesture made in the browser: the button of the
// sign-in page, the guest's home, « Mon compte » and its warning, signing out and back in through the other button.
// The fake provider below answers `/authorize` by sending the browser back to Kanevas, as a real one does.
async function startFauxFournisseur(clientId: string, claims: Record<string, unknown>) {
  const port = await freePort();
  const issuer = `https://127.0.0.1:${port}`;
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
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
    if (url.pathname === '/authorize') {
      const retour = new URL(url.searchParams.get('redirect_uri')!);
      retour.searchParams.set('code', 'abc');
      retour.searchParams.set('state', url.searchParams.get('state')!);
      res.writeHead(302, { location: retour.href }).end();
      return;
    }
    if (url.pathname === '/jwks.json') return json(200, { keys: [jwk] });
    if (url.pathname === '/token') {
      const now = Math.floor(Date.now() / 1000);
      const head = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
      const body = b64({ iss: issuer, sub: String(claims.sub), aud: clientId, iat: now, exp: now + 300 });
      const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKey).toString('base64url');
      return json(200, { access_token: 'at-1', token_type: 'Bearer', expires_in: 300, id_token: `${head}.${body}.${sig}` });
    }
    if (url.pathname === '/userinfo') return json(200, claims);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
  return { issuer, stop: () => server.close() };
}

test('E-connexion-1 · un invité choisit « Code par email », lit son accueil et « Mon compte », se déconnecte et revient par l’autre bouton', { skip: skipBrowser, timeout: 180000 }, async () => {
  const maison = await startFauxFournisseur(CLIENT_ID, { sub: 'a-lea', preferred_username: 'lea', groups: ['joueurs'] });
  const invite = await startFauxFournisseur('kanevas-invites', { sub: 'c-1', email: 'zoe@invites.example' });
  const dossier = mkdtempSync(join(tmpdir(), 'kanevas-choix-'));
  const port = await freePort();
  const local = `http://127.0.0.1:${port}`;
  let k: Awaited<ReturnType<typeof startKanevas>> | undefined;
  let browser: Awaited<ReturnType<typeof launch>> | undefined;
  try {
    k = await startKanevas({
      DB_PATH: join(dossier, 'k.db'),
      OIDC_ISSUER: maison.issuer,
      OIDC_CLIENT_ID: CLIENT_ID,
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_REDIRECT_URI: `${local}/api/auth/oidc/callback`,
      OIDC_LIBELLE: 'À la maison ou en VPN',
      OIDC_SECOND_ISSUER: invite.issuer,
      OIDC_SECOND_CLIENT_ID: 'kanevas-invites',
      OIDC_SECOND_CLIENT_SECRET: 'autre-secret',
      OIDC_SECOND_REDIRECT_URI: `${local}/api/auth/oidc/second/callback`,
      OIDC_SECOND_LIBELLE: 'Code par email',
    }, port);
    browser = await launch();
    const ctx = await browser.newContext({ baseURL: local, ignoreHTTPSErrors: true, viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);

    // E-connexion-1 at 360 px: one button per provider, the main one first, touch-sized, nothing overflowing.
    await page.goto('/');
    await page.getByRole('heading', { name: 'Connexion à Kanevas' }).waitFor();
    assert.deepEqual(await page.getByRole('link').allInnerTexts(), ['À la maison ou en VPN', 'Code par email']);
    for (const nom of ['À la maison ou en VPN', 'Code par email']) {
      const boite = await page.getByRole('link', { name: nom }).boundingBox();
      assert.ok(boite && boite.height >= 44, `${nom} : ${boite?.height}`);
    }
    assert.equal(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole('link', { name: 'Code par email' }).click();
    await page.getByRole('heading', { name: 'Aucun univers pour l’instant.' }).waitFor();
    let corps = await page.locator('body').innerText();
    assert.ok(corps.includes('Connecté en tant que zoe@invites.example'), corps);
    assert.ok(corps.includes('Donnez votre identifiant à votre MJ'), corps);
    assert.equal(await page.getByRole('button', { name: /Créer un univers/ }).count(), 0);

    const compte = () => page.locator('header.haute .compte-haut .menu-declencheur');
    await compte().click();
    await page.getByRole('menuitem', { name: 'Mon compte' }).click();
    await page.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
    await page.getByText('Connecté par : Code par email').waitFor();
    const mail = page.getByLabel('Adresse email');
    const identifiant = page.getByLabel('Identifiant de connexion');
    const avertissement = page.getByText(
      'Votre ancienne adresse, si elle vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par elle. Ensuite elle redevient libre, et vous risquez de ne plus retrouver ce compte.',
    );
    assert.equal(await mail.inputValue(), 'zoe@invites.example');
    assert.equal(await identifiant.inputValue(), '');

    await identifiant.fill('zoe');
    assert.equal(await avertissement.count(), 0, 'filling an empty field warns nothing');
    await identifiant.fill('');
    await mail.fill('autre@invites.example');
    await avertissement.waitFor();
    await mail.fill('zoe@invites.example');
    await avertissement.waitFor({ state: 'detached' });
    // Emptying a filled field is a change of it too: the brief warns for every change but the filling of an empty one.
    await mail.fill('');
    await avertissement.waitFor();
    await page.getByRole('button', { name: 'Annuler', exact: true }).click();
    await avertissement.waitFor({ state: 'detached' });
    assert.equal(await mail.inputValue(), 'zoe@invites.example');

    await page.getByLabel('Pseudo').fill('Zoé');
    const reponse = page.waitForResponse((r) => r.url().endsWith('/api/moi') && r.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    assert.equal((await reponse).status(), 200);
    await page.getByText('Compte enregistré').waitFor();

    await compte().click();
    await page.getByRole('menu').getByText('Zoé', { exact: true }).waitFor();
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
    await page.getByRole('heading', { name: 'Connexion à Kanevas' }).waitFor();

    await page.getByRole('link', { name: 'À la maison ou en VPN' }).click();
    await page.getByRole('heading', { name: 'Aucun univers pour l’instant.' }).waitFor();
    corps = await page.locator('body').innerText();
    assert.ok(corps.includes('Connecté en tant que lea'), corps);
    assert.ok(!corps.includes('Zoé'), corps);
  } finally {
    await browser?.close();
    k?.stop();
    maison.stop();
    invite.stop();
    rmSync(dossier, { recursive: true, force: true });
  }
});

// AD-connexion-6, E-1: the identifier to give to the GM is cut with « … » at the width of its card, its copy button
// stays in sight and copies the whole value. Rectangles measured: a guest has one path, the admin two columns.
const ADRESSE_LONGUE = 'emmanuelle.mmmmmwwwww-wawrzyniak@communaute-du-mammo.example';

/** Rectangles of the identifier, its value and its button against the card that holds them. */
const MESURE = `(() => {
  const ident = document.querySelector('.accueil-vide .identifiant');
  const valeur = ident.querySelector('.valeur') ?? ident.querySelector('span[title]');
  const bouton = ident.querySelector('button');
  const carte = ident.closest('.chemin');
  const r = (e) => e.getBoundingClientRect();
  const texte = document.createRange();
  texte.selectNodeContents(valeur);
  const dedans = (e) => r(e).left >= r(carte).left - 0.5 && r(e).right <= r(carte).right + 0.5
    && r(e).top >= r(carte).top - 0.5 && r(e).bottom <= r(carte).bottom + 0.5 && r(e).right <= window.innerWidth;
  const b = r(bouton);
  return {
    identifiantDedans: dedans(ident), valeurDedans: dedans(valeur), boutonDedans: dedans(bouton),
    boutonEntier: b.width >= 28 && b.height >= 28 && ident.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)),
    valeurAvantBouton: r(valeur).right <= b.left + 0.5,
    coupe: r(texte).width > r(valeur).width + 0.5,
    points: getComputedStyle(valeur).textOverflow,
    infobulle: valeur.getAttribute('title'),
    sansDefilement: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  };
})()`;

test('E-connexion-1 · à 360 px, un long libellé passe à la ligne dans son bouton, sans dépasser de la page', { skip: skipBrowser, timeout: 180000 }, async () => {
  const maison = await startFauxFournisseur(CLIENT_ID, { sub: 'a-lea', preferred_username: 'lea' });
  const invite = await startFauxFournisseur('kanevas-invites', { sub: 'c-1', email: 'zoe@invites.example' });
  const dossier = mkdtempSync(join(tmpdir(), 'kanevas-libelle-'));
  const port = await freePort();
  const local = `http://127.0.0.1:${port}`;
  const long = 'Depuis la maison, ou depuis l’extérieur avec le réseau privé de la famille et des amis';
  let k: Awaited<ReturnType<typeof startKanevas>> | undefined;
  let browser: Awaited<ReturnType<typeof launch>> | undefined;
  try {
    k = await startKanevas({
      DB_PATH: join(dossier, 'k.db'),
      OIDC_ISSUER: maison.issuer,
      OIDC_CLIENT_ID: CLIENT_ID,
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_REDIRECT_URI: `${local}/api/auth/oidc/callback`,
      OIDC_LIBELLE: long,
      OIDC_SECOND_ISSUER: invite.issuer,
      OIDC_SECOND_CLIENT_ID: 'kanevas-invites',
      OIDC_SECOND_CLIENT_SECRET: 'autre-secret',
      OIDC_SECOND_REDIRECT_URI: `${local}/api/auth/oidc/second/callback`,
      OIDC_SECOND_LIBELLE: 'Code par email',
    }, port);
    browser = await launch();
    const ctx = await browser.newContext({ baseURL: local, ignoreHTTPSErrors: true, viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    await page.goto('/connexion');
    await page.getByRole('heading', { name: 'Connexion à Kanevas' }).waitFor();
    const grand = await page.getByRole('link', { name: long }).boundingBox();
    const court = await page.getByRole('link', { name: 'Code par email' }).boundingBox();
    assert.ok(grand && court);
    assert.ok(grand.height > court.height, `le long libellé tient sur plusieurs lignes : ${grand.height} / ${court.height}`);
    assert.ok(grand.x >= 0 && grand.x + grand.width <= 360, `dans la page : ${grand.x} + ${grand.width}`);
    assert.equal(await page.getByRole('link', { name: long }).evaluate((a: any) => a.scrollWidth <= a.clientWidth), true, 'rien ne dépasse du bouton');
    assert.equal(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  } finally {
    await browser?.close();
    k?.stop();
    maison.stop();
    invite.stop();
    rmSync(dossier, { recursive: true, force: true });
  }
});

test('AD-connexion-6 · dès 360 px, l’identifiant de 60 caractères est coupé dans sa carte, son bouton de copie reste visible et copie tout, et un identifiant court reste entier', { skip: skipBrowser, timeout: 180000 }, async () => {
  assert.equal(ADRESSE_LONGUE.length, 60);
  const comptes = [
    { nom: 'invité', bouton: 'Code par email', ident: ADRESSE_LONGUE, long: true },
    { nom: 'admin, deux chemins', bouton: 'À la maison ou en VPN', ident: ADRESSE_LONGUE, long: true },
    { nom: 'identifiant court', bouton: 'À la maison ou en VPN', ident: 'teo', long: false },
  ];
  for (const c of comptes) {
    const maison = await startFauxFournisseur(CLIENT_ID, { sub: 'a-1', preferred_username: c.ident, groups: ['parents'] });
    const invite = await startFauxFournisseur('kanevas-invites', { sub: 'c-1', email: c.ident });
    const dossier = mkdtempSync(join(tmpdir(), 'kanevas-ident-'));
    const port = await freePort();
    const local = `http://127.0.0.1:${port}`;
    let k: Awaited<ReturnType<typeof startKanevas>> | undefined;
    let browser: Awaited<ReturnType<typeof launch>> | undefined;
    try {
      k = await startKanevas({
        DB_PATH: join(dossier, 'k.db'),
        OIDC_ISSUER: maison.issuer,
        OIDC_CLIENT_ID: CLIENT_ID,
        OIDC_CLIENT_SECRET: 's3cret',
        OIDC_REDIRECT_URI: `${local}/api/auth/oidc/callback`,
        OIDC_LIBELLE: 'À la maison ou en VPN',
        OIDC_SECOND_ISSUER: invite.issuer,
        OIDC_SECOND_CLIENT_ID: 'kanevas-invites',
        OIDC_SECOND_CLIENT_SECRET: 'autre-secret',
        OIDC_SECOND_REDIRECT_URI: `${local}/api/auth/oidc/second/callback`,
        OIDC_SECOND_LIBELLE: 'Code par email',
      }, port);
      browser = await launch();
      const ctx = await browser.newContext({ baseURL: local, ignoreHTTPSErrors: true, viewport: { width: 360, height: 800 } });
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: local });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto('/');
      await page.getByRole('link', { name: c.bouton }).click();
      await page.getByRole('heading', { name: 'Aucun univers pour l’instant.' }).waitFor();
      await attendre(page);
      for (const width of [360, 390, 760, 761, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const m = (await page.evaluate(MESURE)) as Record<string, unknown>;
        const ou = `${c.nom} à ${width} px : ${JSON.stringify(m)}`;
        assert.equal(m.identifiantDedans, true, ou);
        assert.equal(m.valeurDedans, true, ou);
        assert.equal(m.boutonDedans, true, ou);
        assert.equal(m.boutonEntier, true, ou);
        assert.equal(m.valeurAvantBouton, true, ou);
        assert.equal(m.sansDefilement, true, ou);
        assert.equal(m.infobulle, c.ident, ou);
        assert.equal(m.points, 'ellipsis', ou);
        // A 60-character address does not fit a phone; « teo » is never cut.
        if (!c.long) assert.equal(m.coupe, false, ou);
        else if (width <= 390) assert.equal(m.coupe, true, ou);
        if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${c.nom}-${width}.png`, fullPage: true });
      }
      // The value's room is computed from its own width: no short identifier may lose a letter to rounding.
      if (!c.long) {
        for (const width of [360, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          assert.deepEqual(await page.evaluate(`(() => {
            const v = document.querySelector('.accueil-vide .identifiant .valeur');
            const avant = v.textContent;
            const coupes = ['a', 'lea', 'teo', 'antor', 'mira', 'william', 'jean-paul', 'iiiiiiii', 'MMMMMM', 'zoe.martin', 'élodie_42'].filter((nom) => {
              v.textContent = nom;
              const t = document.createRange();
              t.selectNodeContents(v);
              return t.getBoundingClientRect().width > v.getBoundingClientRect().width + 0.01;
            });
            v.textContent = avant;
            return coupes;
          })()`), [], `identifiants courts coupés à ${width} px`);
        }
      }
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole('button', { name: 'Copier l’identifiant' }).click();
      await page.getByText('Identifiant copié').waitFor();
      assert.equal(await page.evaluate('navigator.clipboard.readText()'), c.ident, c.nom);
    } finally {
      await browser?.close();
      k?.stop();
      maison.stop();
      invite.stop();
      rmSync(dossier, { recursive: true, force: true });
    }
  }
});
