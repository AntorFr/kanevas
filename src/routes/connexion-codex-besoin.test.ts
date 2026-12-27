// Ensemble tests of « kanevas-connexion-codex » (P-15 bis, E-5), written from the need: the instance admin connects the image
// engine from administration, « Génération » follows, nothing but the address and the code leaves the program, the others get 404.
// Expected values are literals taken from docs/ecrans.md (« Screen details for kanevas-connexion-codex »).
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const HOME = mkdtempSync(join(tmpdir(), 'codex-besoin-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.KANEVAS_STUB_CODEX = 'connexion';
process.env.KANEVAS_SANS_SEMIS_BATTLEMAP = '1';
process.env.CODEX_HOME = HOME;
delete process.env.DB_PATH;
delete process.env.KANEVAS_SANS_SEMIS;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
type App = Awaited<ReturnType<typeof monterInstance>>;
type H = { cookie: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const R = '/api/instance/image/codex';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}

async function monter() {
  rmSync(join(HOME, 'auth.json'), { force: true });
  const app = await monterInstance();
  semerMondeApi(app.db);
  const admin = await connecter(app, 'admin');
  const lea = await connecter(app, 'lea');
  const antor = await connecter(app, 'antor');
  const corps: string[] = [];
  const appel = async (h: H, methode: 'GET' | 'POST' | 'DELETE' | 'PUT', url: string, payload?: object) => {
    const r = await app.inject({ method: methode, url, headers: h, payload });
    corps.push(r.body);
    return r;
  };
  const univers = ((await appel(antor, 'GET', '/api/univers')).json() as Any[]).find((u) => u.nom === "Éneria d'essai");
  const sid = univers.systemeId ?? univers.systeme_id ?? univers.systeme?.id;
  for (const o of ['assets', 'cartes']) {
    assert.ok((await appel(antor, 'PUT', `/api/systemes/${sid}/outils/battlemap/${o}/activation`, { active: true })).statusCode < 300);
  }
  const generationListee = async () => {
    const r = await appel(antor, 'GET', `/api/univers/${univers.id}/outils`);
    assert.equal(r.statusCode, 200);
    return JSON.stringify(r.json()).includes('"battlemap/generation"');
  };
  return { app, admin, lea, antor, appel, corps, generationListee };
}

async function attendreEtat(m: Awaited<ReturnType<typeof monter>>, id: string, etat: string, ms = 15000) {
  const fin = Date.now() + ms;
  let dernier = '';
  while (Date.now() < fin) {
    const r = await m.appel(m.admin, 'GET', `${R}/connexion/${id}`);
    dernier = r.body;
    if (r.statusCode === 200 && r.json().etat === etat) return r;
    await pause(500);
  }
  assert.fail(`état « ${etat} » jamais atteint, dernier : ${dernier}`);
}

function programme(script: string) {
  return { commande: process.execPath, args: ['-e', script] };
}

// Fails if the start answer changes its address/code, if the session is not found by itself, or if « Génération » does not follow auth.json.
test('B-nominal P-15 bis > admin connecte le moteur sans rien coller, Génération apparait, puis disparait à la déconnexion', async () => {
  const m = await monter();
  const etat0 = (await m.appel(m.admin, 'GET', R)).json();
  assert.equal(etat0.connecte, false);
  assert.equal(etat0.moteur, 'aucun');
  assert.equal(await m.generationListee(), false);

  const debut = await m.appel(m.admin, 'POST', `${R}/connexion`);
  assert.equal(debut.statusCode, 201);
  const d = debut.json();
  assert.equal(d.adresse, 'https://auth.openai.com/codex/device');
  assert.equal(d.code, 'BOUC-HON01');
  assert.deepEqual(Object.keys(d).sort(), ['adresse', 'code', 'connexionId', 'expireLe']);
  assert.equal((await m.appel(m.admin, 'GET', `${R}/connexion/${d.connexionId}`)).json().etat, 'attente');

  await attendreEtat(m, d.connexionId, 'connectee');
  const etat1 = (await m.appel(m.admin, 'GET', R)).json();
  assert.equal(etat1.connecte, true);
  assert.equal(etat1.moteur, 'bouchon');
  assert.match(String(etat1.connecteLe), /^\d{4}-\d{2}-\d{2}/);
  assert.equal(await m.generationListee(), true);

  const dec = await m.appel(m.admin, 'DELETE', R);
  assert.equal(dec.statusCode, 200);
  assert.equal(dec.json().connecte, false);
  assert.equal(existsSync(join(HOME, 'auth.json')), false);
  assert.equal(await m.generationListee(), false);
  // idempotent
  assert.equal((await m.appel(m.admin, 'DELETE', R)).statusCode, 200);

  // exclusion: nothing of the program's output nor of auth.json beyond address and code of the start answer
  for (const c of m.corps) {
    assert.ok(!c.includes('Follow these steps'), c);
    assert.ok(!c.includes('"stub":true'), c);
    assert.ok(!c.includes(HOME), c);
  }
  await m.app.close();
}, { timeout: 60000 });

// Fails if the routes stop being admin-only or answer differently from an unknown route.
test('exclusion > un joueur et un MJ non administrateur reçoivent le 404 d une route inconnue sur chaque route du panneau', async () => {
  const m = await monter();
  const inconnue = await m.appel(m.lea, 'GET', '/api/instance/image/inconnue');
  assert.equal(inconnue.statusCode, 404);
  const routes: Array<['GET' | 'POST' | 'DELETE', string]> = [
    ['GET', R], ['POST', `${R}/connexion`], ['GET', `${R}/connexion/abc`], ['DELETE', `${R}/connexion`], ['DELETE', R],
  ];
  for (const h of [m.lea, m.antor]) {
    for (const [methode, url] of routes) {
      const r = await m.appel(h, methode, url);
      assert.equal(r.statusCode, 404, `${methode} ${url}`);
    }
  }
  // Léa must not have started a session nor removed anything: still not connected
  assert.equal((await m.appel(m.admin, 'GET', R)).json().connecte, false);
  await m.app.close();
});

// Fails if a failing program leaves a connected state, or if its words reach a response.
test('échec > programme qui sort en 1 : echouee, ancien état conservé, rien du programme dans les réponses', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');console.error('SECRETDIAG');setTimeout(()=>process.exit(1),500)");
  const d = (await m.appel(m.admin, 'POST', `${R}/connexion`)).json();
  assert.equal(d.code, 'ABCD-EFGH');
  const r = await attendreEtat(m, d.connexionId, 'echouee');
  assert.equal(r.statusCode, 200);
  assert.equal((await m.appel(m.admin, 'GET', R)).json().connecte, false);
  for (const c of m.corps) assert.ok(!c.includes('SECRETDIAG'), c);
  await m.app.close();
}, { timeout: 30000 });

test('échec > sortie 0 sans auth.json : echouee, jamais connectee', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');setTimeout(()=>process.exit(0),500)");
  const d = (await m.appel(m.admin, 'POST', `${R}/connexion`)).json();
  await attendreEtat(m, d.connexionId, 'echouee');
  assert.equal((await m.appel(m.admin, 'GET', R)).json().connecte, false);
  await m.app.close();
}, { timeout: 30000 });

test('échec > programme sans sortie : 502 connexion_impossible et rien de connecté', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme('setTimeout(()=>{},60000)');
  m.app.connexionCodex.options.delaiAdresse = 1500;
  const r = await m.appel(m.admin, 'POST', `${R}/connexion`);
  assert.equal(r.statusCode, 502);
  assert.equal(r.json().code ?? r.json().erreur, 'connexion_impossible');
  assert.equal((await m.appel(m.admin, 'GET', R)).json().connecte, false);
  await m.app.close();
}, { timeout: 30000 });

test('échec > programme absent : 502 connexion_impossible', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = { commande: '/nonexistent/codex-introuvable', args: [] };
  const r = await m.appel(m.admin, 'POST', `${R}/connexion`);
  assert.equal(r.statusCode, 502);
  await m.app.close();
}, { timeout: 30000 });

test('exclusion > adresse hors openai.com et chatgpt.com : refusée, jamais rendue', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://evil.example.com/device');console.log('ABCD-EFGH');setTimeout(()=>{},60000)");
  m.app.connexionCodex.options.delaiAdresse = 1500;
  const r = await m.appel(m.admin, 'POST', `${R}/connexion`);
  assert.equal(r.statusCode, 502);
  for (const c of m.corps) assert.ok(!c.includes('evil.example.com'), c);
  await m.app.close();
}, { timeout: 30000 });

test('exclusion > adresse chatgpt.com ou sous-domaine d openai.com acceptée, mais pas openai.com.evil.test', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://openai.com.evil.test/x');console.log('ABCD-EFGH');setTimeout(()=>{},60000)");
  m.app.connexionCodex.options.delaiAdresse = 1500;
  assert.equal((await m.appel(m.admin, 'POST', `${R}/connexion`)).statusCode, 502);
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://chatgpt.com/auth/device');console.log('ABCD-EFGH');setTimeout(()=>{},60000)");
  const ok = await m.appel(m.admin, 'POST', `${R}/connexion`);
  assert.equal(ok.statusCode, 201);
  assert.equal(ok.json().adresse, 'https://chatgpt.com/auth/device');
  await m.appel(m.admin, 'DELETE', `${R}/connexion`);
  await m.app.close();
}, { timeout: 30000 });

// Fails if a session never expires after 15 minutes.
test('bord > horloge au-delà de 15 minutes : 410 connexion_expiree, et 14 minutes encore en attente', async () => {
  const m = await monter();
  let t = Date.now();
  m.app.connexionCodex.options.maintenant = () => t;
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');setTimeout(()=>{},60000)");
  const d = (await m.appel(m.admin, 'POST', `${R}/connexion`)).json();
  t += 14 * 60_000;
  const avant = await m.appel(m.admin, 'GET', `${R}/connexion/${d.connexionId}`);
  assert.equal(avant.statusCode, 200);
  assert.equal(avant.json().etat, 'attente');
  t += 2 * 60_000;
  const apres = await m.appel(m.admin, 'GET', `${R}/connexion/${d.connexionId}`);
  assert.equal(apres.statusCode, 410);
  assert.ok(apres.body.includes('connexion_expiree'), apres.body);
  assert.ok(!apres.body.includes('ABCD-EFGH'));
  await m.app.close();
}, { timeout: 30000 });

test('bord > une seconde connexion remplace la première : l ancien identifiant répond 410, l annulation est idempotente', async () => {
  const m = await monter();
  m.app.connexionCodex.options.programme = programme(
    "console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');setTimeout(()=>{},60000)");
  const a = (await m.appel(m.admin, 'POST', `${R}/connexion`)).json();
  const b = (await m.appel(m.admin, 'POST', `${R}/connexion`)).json();
  assert.notEqual(a.connexionId, b.connexionId);
  assert.equal((await m.appel(m.admin, 'GET', `${R}/connexion/${a.connexionId}`)).statusCode, 410);
  assert.equal((await m.appel(m.admin, 'GET', `${R}/connexion/${b.connexionId}`)).statusCode, 200);
  assert.equal((await m.appel(m.admin, 'DELETE', `${R}/connexion`)).statusCode, 204);
  assert.equal((await m.appel(m.admin, 'DELETE', `${R}/connexion`)).statusCode, 204);
  assert.equal((await m.appel(m.admin, 'GET', `${R}/connexion/${b.connexionId}`)).statusCode, 410);
  assert.equal((await m.appel(m.admin, 'GET', `${R}/connexion/inconnu`)).statusCode, 410);
  await m.app.close();
}, { timeout: 30000 });

test('bord > un auth.json posé à la main est lu comme connecté, sans que le contenu sorte', async () => {
  const m = await monter();
  mkdirSync(HOME, { recursive: true });
  writeFileSync(join(HOME, 'auth.json'), '{"tokens":"CONTENU-SECRET-XYZ"}');
  const r = await m.appel(m.admin, 'GET', R);
  assert.equal(r.json().connecte, true);
  assert.ok(!r.body.includes('CONTENU-SECRET-XYZ'));
  assert.equal(await m.generationListee(), true);
  assert.equal((await m.appel(m.admin, 'DELETE', R)).json().connecte, false);
  assert.equal(await m.generationListee(), false);
  await m.app.close();
});
