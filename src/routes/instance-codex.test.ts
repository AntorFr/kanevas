// Routes of the Codex engine's connection (AD-codex-3, AD-codex-5), written from the need.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { existeTmp, lireTmp } from './fichiers-temporaires.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = mkdtempSync(join(tmpdir(), 'kanevas-codexroute-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.KANEVAS_STUB_CODEX = 'connexion';
process.env.CODEX_HOME = home;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { modulesActifs } = await import('../outils/registre.js');
type App = Awaited<ReturnType<typeof monterInstance>>;

async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}
const BASE = '/api/instance/image/codex';
const generation = () => modulesActifs().some((m) => m.outils.some((o) => o.cle === 'battlemap/generation'));
const attendre = async (cond: () => Promise<boolean>, ms = 15_000) => {
  const fin = Date.now() + ms;
  while (!(await cond()) && Date.now() < fin) await new Promise((r) => setTimeout(r, 100));
};
const prog = (js: string) => ({ commande: process.execPath, args: ['-e', js] });
const regler = (app: App, o: object) => Object.assign(app.connexionCodex.options, o);

test('bouchon : moteur aucun → connexion du faux programme → bouchon et génération présente → déconnexion → retour', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  const get = (url: string, h = admin) => app.inject({ method: 'GET', url, headers: h });
  const del = (url: string, h = admin) => app.inject({ method: 'DELETE', url, headers: h });

  let r = await get(BASE);
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), { connecte: false, connecteLe: null, moteur: 'aucun' });
  assert.equal(generation(), false);

  const c = await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin });
  assert.equal(c.statusCode, 201);
  const corps = c.json();
  assert.deepEqual(Object.keys(corps).sort(), ['adresse', 'code', 'connexionId', 'expireLe']);
  assert.equal(corps.adresse, 'https://auth.openai.com/codex/device');
  assert.equal(corps.code, 'BOUC-HON01');
  r = await get(`${BASE}/connexion/${corps.connexionId}`);
  assert.deepEqual(r.json(), { etat: 'attente' });

  await attendre(async () => (await get(`${BASE}/connexion/${corps.connexionId}`)).json().etat !== 'attente');
  r = await get(`${BASE}/connexion/${corps.connexionId}`);
  assert.deepEqual(r.json(), { etat: 'connectee' });
  r = await get(BASE);
  assert.equal(r.json().connecte, true);
  assert.equal(r.json().moteur, 'bouchon');
  assert.match(r.json().connecteLe, /^\d{4}-\d\d-\d\dT/);
  assert.equal(generation(), true);
  assert.ok(!r.body.includes('stub'), 'le contenu d’auth.json ne sort pas');

  r = await del(BASE);
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), { connecte: false, connecteLe: null, moteur: 'aucun' });
  assert.equal(existeTmp(join(home, 'auth.json')), false);
  assert.equal(generation(), false);
  assert.equal((await del(BASE)).statusCode, 200, 'idempotente');
  await app.close();
});

test('410 connexion_expiree : identifiant inconnu, remplacé, annulé ; DELETE connexion idempotent 204', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  const get = (id: string) => app.inject({ method: 'GET', url: `${BASE}/connexion/${id}`, headers: admin });
  let r = await get('inconnu');
  assert.equal(r.statusCode, 410);
  assert.equal(r.json().code, 'connexion_expiree');
  const a = (await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin })).json();
  const b = (await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin })).json();
  assert.equal((await get(a.connexionId)).statusCode, 410);
  assert.equal((await get(b.connexionId)).statusCode, 200);
  assert.equal((await app.inject({ method: 'DELETE', url: `${BASE}/connexion`, headers: admin })).statusCode, 204);
  assert.equal((await get(b.connexionId)).statusCode, 410);
  assert.equal((await app.inject({ method: 'DELETE', url: `${BASE}/connexion`, headers: admin })).statusCode, 204);
  await app.close();
});

test('410 après expiration sur l’horloge de l’application', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  const h = { t: Date.now() };
  regler(app, { maintenant: () => h.t });
  const a = (await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin })).json();
  h.t += 15 * 60_000 + 1000;
  const r = await app.inject({ method: 'GET', url: `${BASE}/connexion/${a.connexionId}`, headers: admin });
  assert.equal(r.statusCode, 410);
  assert.equal(r.json().code, 'connexion_expiree');
  await app.close();
});

test('502 connexion_impossible après silence : message fixe, sans sortie du programme ; journal sans sortie', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  const lignes: string[] = [];
  const log = app.log as any;
  for (const n of ['warn', 'error', 'info', 'debug']) { const o = log[n].bind(log); log[n] = (...a: unknown[]) => { lignes.push(JSON.stringify(a)); return o(...a); }; }
  regler(app, { delaiAdresse: 400, programme: prog(`console.log('SECRETSORTIE-XYZ'); console.error('SECRETERR'); setInterval(()=>{},1000)`) });
  const r = await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin });
  assert.equal(r.statusCode, 502);
  assert.equal(r.json().code, 'connexion_impossible');
  assert.ok(!r.body.includes('SECRET'));
  assert.ok(!JSON.stringify(r.headers).includes('SECRET'));
  assert.ok(!lignes.join('\n').includes('SECRET'));
  await app.close();
});

test('aucun corps, en-tête ni journal ne porte le contenu d’auth.json ni la sortie du programme (succès d’un programme injecté)', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  const lignes: string[] = [];
  const log = app.log as any;
  for (const n of ['warn', 'error', 'info', 'debug']) { const o = log[n].bind(log); log[n] = (...a: unknown[]) => { lignes.push(JSON.stringify(a)); return o(...a); }; }
  regler(app, { programme: prog(`console.log('https://auth.openai.com/d'); console.log('ABCD-EFGH1'); console.log('TOKEN-LEAK'); require('fs').writeFileSync(process.env.CODEX_HOME+'/auth.json','{"access_token":"TOPSECRET"}'); setTimeout(()=>process.exit(0),200)`) });
  const c = await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin });
  const id = c.json().connexionId;
  await attendre(async () => (await app.inject({ method: 'GET', url: `${BASE}/connexion/${id}`, headers: admin })).json().etat !== 'attente');
  const rs = [c, await app.inject({ method: 'GET', url: `${BASE}/connexion/${id}`, headers: admin }), await app.inject({ method: 'GET', url: BASE, headers: admin })];
  for (const r of rs) {
    assert.ok(!r.body.includes('TOPSECRET') && !r.body.includes('LEAK'));
    assert.ok(!JSON.stringify(r.headers).includes('TOPSECRET'));
  }
  assert.ok(!lignes.join('\n').includes('TOPSECRET') && !lignes.join('\n').includes('LEAK'));
  await app.inject({ method: 'DELETE', url: BASE, headers: admin });
  await app.close();
});

test('seul l’administrateur d’instance : tout autre (membre, anonyme) a un 404 identique à une route inconnue', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  const lea = await connecter(app, 'lea');
  const routes: Array<['GET' | 'POST' | 'DELETE', string]> = [
    ['GET', BASE], ['POST', `${BASE}/connexion`], ['GET', `${BASE}/connexion/x`], ['DELETE', `${BASE}/connexion`], ['DELETE', BASE],
  ];
  for (const [method, url] of routes) {
    const inconnue = await app.inject({ method, url: '/api/instance/image/inconnu-codex', headers: lea });
    const r = await app.inject({ method, url, headers: lea });
    assert.equal(r.statusCode, 404, `${method} ${url}`);
    assert.equal(r.body, inconnue.body, `${method} ${url} identique à une route inconnue`);
    assert.notEqual((await app.inject({ method, url, headers: admin })).statusCode, 404, `admin ${method} ${url}`);
  }
  // Le non-administrateur n’a rien déclenché.
  assert.equal(existeTmp(join(home, 'auth.json')), false);
  const anon = await app.inject({ method: 'GET', url: BASE });
  assert.notEqual(anon.statusCode, 200);
  await app.close();
});

test('un non-administrateur ne peut pas déconnecter (auth.json intact)', async () => {
  const app = await monterInstance();
  const lea = await connecter(app, 'lea');
  writeFileSync(join(home, 'auth.json'), '{}');
  assert.equal((await app.inject({ method: 'DELETE', url: BASE, headers: lea })).statusCode, 404);
  assert.equal(existeTmp(join(home, 'auth.json')), true);
  await app.inject({ method: 'DELETE', url: BASE, headers: await connecter(app, 'admin') });
  await app.close();
});

test('fermeture de l’application tue le programme de connexion', async () => {
  const app = await monterInstance();
  const admin = await connecter(app, 'admin');
  app.assistantDeps.config = { KANEVAS_STUB: '1' } as any;
  regler(app, { programme: prog(`console.log('https://auth.openai.com/d'); console.log('ABCD-EFGH1'); require('fs').writeFileSync(process.env.CODEX_HOME+'/pid', String(process.pid)); setInterval(()=>{},1000)`) });
  await app.inject({ method: 'POST', url: `${BASE}/connexion`, headers: admin });
  const pid = Number(lireTmp(join(home, 'pid')));
  await app.close();
  const fin = Date.now() + 5000;
  const vivant = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  while (vivant() && Date.now() < fin) await new Promise((r) => setTimeout(r, 50));
  assert.equal(vivant(), false);
});

test('KANEVAS_STUB_CODEX sans KANEVAS_STUB : refusé au chargement de la configuration ; valeur inconnue aussi', () => {
  const lancer = (e: Record<string, string>) =>
    spawnSync(process.execPath, ['--import', 'tsx', '-e', "await import('./src/config/env.ts')"], { env: { PATH: process.env.PATH!, NODE_ENV: 'test', ...e }, encoding: 'utf8' });
  assert.notEqual(lancer({ KANEVAS_STUB_CODEX: 'connexion' }).status, 0);
  assert.notEqual(lancer({ KANEVAS_STUB: '1', KANEVAS_STUB_CODEX: 'autre' }).status, 0);
  assert.equal(lancer({ KANEVAS_STUB: '1', KANEVAS_STUB_CODEX: 'connexion' }).status, 0);
});
