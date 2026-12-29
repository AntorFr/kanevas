// AD-sans-systeme-1, amended criterion: detaching a system reopens nothing it had closed. By the doors.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// The stub image engine follows <CODEX_HOME>/auth.json (AD-codex-5): without it « Génération » leaves the registry.
const codex = mkdtempSync(join(tmpdir(), 'kanevas-detachement-'));
const AUTH = join(codex, 'auth.json');
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.KANEVAS_STUB_CODEX = 'connexion';
process.env.CODEX_HOME = codex;
delete process.env.DB_PATH;
writeFileSync(AUTH, '{}');

const { monterApi, semerMondeApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { battlemap } = await import('../outils/battlemap/index.js');
type Any = Record<string, any>;

const BIB = 'battlemap/assets';
const GEN = 'battlemap/generation';
const CARTES = 'battlemap/cartes';

async function monde() {
  writeFileSync(AUTH, '{}');
  const app = await monterApi(avecCarteSpatiale({ modules: [battlemap] }));
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const connecter = async (compte: string) => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await connecter('antor');
  const lea = await connecter('lea');
  const ok = async (method: 'GET' | 'POST' | 'PUT', url: string, statut: number, payload?: object, h = antor) => {
    const r = await app.inject({ method, url, headers: h, payload });
    assert.equal(r.statusCode, statut, `${method} ${url} → ${r.statusCode} ${r.body}`);
    return r;
  };
  const B = (await ok('POST', '/api/univers', 201, { nom: 'Brume' })).json().id as number;
  await ok('POST', `/api/univers/${B}/membres`, 201, { username: 'lea', role: 'joueur' });
  const systeme = async (nom: string) => (await ok('POST', '/api/systemes', 201, { nom })).json().id as number;
  const rattacher = (systemeId: number | null) => ok('PUT', `/api/univers/${B}/systeme`, 204, { systemeId });
  const u = `/api/univers/${B}/outils`;
  const activer = (cle: string, active: boolean) => ok('PUT', `${u}/${cle}/activation`, 204, { active });
  const voir = (cle: string, v: object) => ok('PUT', `${u}/${cle}/visibilite`, 204, v);
  const sysActiver = (s: number, cle: string) => ok('PUT', `/api/systemes/${s}/outils/${cle}/activation`, 204, { active: true });
  const sysVoir = (s: number, cle: string, v: object) => ok('PUT', `/api/systemes/${s}/outils/${cle}/visibilite`, 204, v);
  const outil = async (cle: string) => ((await ok('GET', u, 200)).json().outils as Any[]).find((o) => o.cle === cle)!;
  const entrees = async (h = antor) => ((await ok('GET', `${u}/entrees`, 200, undefined, h)).json() as Any[]).map((e) => e.cle).sort();
  const description = (cle: string, statut: number, h = antor) => ok('GET', `${u}/${cle}/description`, statut, undefined, h);
  return { app, antor, lea, ok, B, systeme, rattacher, activer, voir, sysActiver, sysVoir, outil, entrees, description };
}

test.after(() => rmSync(codex, { recursive: true, force: true }));

test('détacher : la Bibliothèque fermée aux joueurs par le système le reste, et le reste au rattachement suivant', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  await w.rattacher(s);
  await w.activer(BIB, true);
  await w.sysVoir(s, BIB, { joueur: false });
  assert.deepEqual(await w.entrees(w.lea), []);
  await w.rattacher(null);
  assert.deepEqual(await w.entrees(w.lea), []);
  await w.description(BIB, 404, w.lea);
  assert.deepEqual(await w.entrees(), [BIB]);
  assert.deepEqual((await w.outil(BIB)).univers.visibilite, { mj: null, joueur: false });
  // the copy is now a choice of the universe: a system that opens does not override it
  const ouvert = await w.systeme('Ouvert');
  await w.sysVoir(ouvert, BIB, { joueur: true });
  await w.rattacher(ouvert);
  assert.deepEqual(await w.entrees(w.lea), []);
});

test('détacher : les deux rôles sont gardés, une valeur posée par l’univers reste la sienne', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  await w.rattacher(s);
  await w.activer(CARTES, true);
  await w.voir(CARTES, { joueur: true });
  await w.sysVoir(s, CARTES, { mj: false, joueur: false });
  await w.rattacher(null);
  assert.deepEqual((await w.outil(CARTES)).univers.visibilite, { mj: false, joueur: true });
  assert.deepEqual(await w.entrees(), []);
  assert.deepEqual(await w.entrees(w.lea), [CARTES]);
});

test('détacher : rien n’est recopié pour un outil que l’univers n’active pas, ni pour une valeur égale au défaut', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  await w.rattacher(s);
  // enabled by the system only, then refused by the universe: neither row enables
  await w.sysActiver(s, BIB);
  await w.sysVoir(s, BIB, { joueur: false });
  await w.activer(CARTES, false);
  await w.sysVoir(s, CARTES, { joueur: false });
  // equal to the declared default
  await w.activer('essai/a', true);
  await w.sysVoir(s, 'essai/a', { mj: true, joueur: true });
  await w.rattacher(null);
  assert.deepEqual((await w.outil(CARTES)).univers.visibilite, { mj: null, joueur: null });
  assert.deepEqual((await w.outil('essai/a')).univers.visibilite, { mj: null, joueur: null });
  assert.equal((await w.outil(BIB)).effectif.active, false);
  await w.activer(BIB, true);
  assert.deepEqual((await w.outil(BIB)).univers.visibilite, { mj: null, joueur: null });
});

test('passer d’un système à un autre ne recopie rien', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  const autre = await w.systeme('Autre');
  await w.rattacher(s);
  await w.activer(BIB, true);
  await w.sysVoir(s, BIB, { joueur: false });
  await w.rattacher(autre);
  assert.deepEqual((await w.outil(BIB)).univers.visibilite, { mj: null, joueur: null });
  assert.deepEqual(await w.entrees(w.lea), [BIB]);
});

test('la recopie est dans la transaction du détachement : un détachement qui échoue ne recopie rien', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  await w.rattacher(s);
  await w.activer(BIB, true);
  await w.sysVoir(s, BIB, { joueur: false });
  w.app.db.exec("CREATE TRIGGER refus BEFORE UPDATE OF systeme_id ON univers BEGIN SELECT RAISE(ABORT, 'refus'); END");
  await w.ok('PUT', `/api/univers/${w.B}/systeme`, 500, { systemeId: null });
  assert.deepEqual((await w.outil(BIB)).univers.visibilite, { mj: null, joueur: null });
});

test('détacher pendant que le moteur d’images manque : Génération reste fermée au MJ à son retour', async () => {
  const w = await monde();
  const s = await w.systeme('Zorglub');
  await w.rattacher(s);
  await w.activer(BIB, true);
  await w.activer(GEN, true);
  await w.sysVoir(s, GEN, { mj: false });
  assert.deepEqual(await w.entrees(), [BIB]);
  rmSync(AUTH);
  await w.rattacher(null);
  writeFileSync(AUTH, '{}');
  assert.deepEqual((await w.outil(GEN)).univers.visibilite, { mj: false, joueur: null });
  assert.deepEqual(await w.entrees(), [BIB]);
});
