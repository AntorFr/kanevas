// Door of the universe menu's tools (E-42, B-158, AD-navigation-univers-2): GET /api/univers/:id/outils/entrees.
// Written from the need (feature kanevas-navigation-univers-menu), not from the code.
//
// TEST PLAN
//   nominal    : every entry carries a non-empty `phrase` and a `groupe`; the ship designer says « Dessiner un vaisseau et chiffrer son coût », group `univers`
//   bords      : a tool enabled then disabled again is listed, then absent; a tool visible to the GM only: GM yes, player no
//   échec      : no session 401; a non-member of the universe 404 (not an empty list)
//   exclusions : a disabled tool is never listed (nor for the GM); a tool hidden from the role is never listed (player, GM in Player mode);
//                the battle map's image library, when enabled, is in the group `fonction`
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { battlemap } = await import('../outils/battlemap/index.js');

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
type Entree = { cle: string; libelle: string; phrase: string; groupe: string; chemin: string };

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}
const appel = (app: App, h: H | null, method: 'GET' | 'PUT', url: string, payload?: object) =>
  app.inject({ method, url, headers: h ?? {}, payload });
const id = (app: App, table: string, nom: string) => (app.db.prepare(`SELECT id FROM ${table} WHERE nom = ?`).get(nom) as { id: number }).id;

async function monde() {
  const app = await monterApi(avecCarteSpatiale({ modules: [battlemap] }));
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const [antor, lea, teo] = await Promise.all(['antor', 'lea', 'teo'].map((c) => connecter(app, c)));
  return { app, antor: antor!, lea: lea!, teo: teo!, U: id(app, 'univers', "Éneria d'essai"), S: id(app, 'systemes_jeu', "Système d'essai") };
}
const entrees = async (w: Awaited<ReturnType<typeof monde>>, h: H, q = ''): Promise<Entree[]> =>
  (await appel(w.app, h, 'GET', `/api/univers/${w.U}/outils/entrees${q}`)).json();
const cles = (l: Entree[]) => l.map((e) => e.cle);

test('chaque outil listé dit sa phrase et son groupe, le concepteur de vaisseaux aussi', async () => {
  const w = await monde();
  const l = await entrees(w, w.antor);
  assert.ok(l.length >= 1);
  for (const e of l) {
    assert.ok(typeof e.phrase === 'string' && e.phrase.length > 0, `phrase de ${e.cle}`);
    assert.ok(['univers', 'systeme', 'fonction'].includes(e.groupe), `groupe de ${e.cle}: ${e.groupe}`);
  }
  const v = l.find((e) => e.cle === 'swn/vaisseaux')!;
  assert.equal(v.libelle, 'Concepteur de vaisseaux');
  assert.equal(v.phrase, 'Dessiner un vaisseau et chiffrer son coût');
  assert.equal(v.groupe, 'univers');
  assert.equal(v.chemin, `/univers/${w.U}/outils/swn/vaisseaux`);
});

test('un outil désactivé n’est listé pour personne, activé il l’est, désactivé de nouveau il disparaît', async () => {
  const w = await monde();
  const act = (active: boolean) => appel(w.app, w.antor, 'PUT', `/api/systemes/${w.S}/outils/essai/a/activation`, { active });
  assert.ok(!cles(await entrees(w, w.antor)).includes('essai/a'));
  assert.ok(!cles(await entrees(w, w.lea)).includes('essai/a'));
  assert.equal((await act(true)).statusCode, 204);
  const e = (await entrees(w, w.lea)).find((x) => x.cle === 'essai/a')!;
  assert.deepEqual([e.libelle, e.phrase, e.groupe], ['Essai A', "Le module d'essai A", 'univers']);
  assert.ok(cles(await entrees(w, w.antor)).includes('essai/a'));
  assert.equal((await act(false)).statusCode, 204);
  assert.ok(!cles(await entrees(w, w.antor)).includes('essai/a'));
  assert.ok(!cles(await entrees(w, w.lea)).includes('essai/a'));
});

test('un outil caché au rôle joueur : le MJ le voit, la joueuse et le MJ en Mode Joueur non', async () => {
  const w = await monde();
  await appel(w.app, w.antor, 'PUT', `/api/systemes/${w.S}/outils/essai/a/activation`, { active: true });
  assert.equal((await appel(w.app, w.antor, 'PUT', `/api/systemes/${w.S}/outils/essai/a/visibilite`, { mj: true, joueur: false })).statusCode, 204);
  assert.ok(cles(await entrees(w, w.antor)).includes('essai/a'));
  assert.ok(!cles(await entrees(w, w.lea)).includes('essai/a'));
  assert.ok(!cles(await entrees(w, w.antor, '?mode=joueur')).includes('essai/a'));
  // the other tools stay for the player
  assert.ok(cles(await entrees(w, w.lea)).includes('swn/vaisseaux'));
});

test('la bibliothèque d’images activée est une fonction de l’univers, pas un outil du groupe univers', async () => {
  const w = await monde();
  assert.ok(!cles(await entrees(w, w.antor)).includes('battlemap/assets'));
  assert.equal((await appel(w.app, w.antor, 'PUT', `/api/systemes/${w.S}/outils/battlemap/assets/activation`, { active: true })).statusCode, 204);
  const e = (await entrees(w, w.antor)).find((x) => x.cle === 'battlemap/assets')!;
  assert.equal(e.libelle, "Bibliothèque d'images");
  assert.equal(e.groupe, 'fonction');
  assert.ok(e.phrase.length > 0);
});

test('sans session 401, non-membre 404 et non une liste vide', async () => {
  const w = await monde();
  assert.equal((await appel(w.app, null, 'GET', `/api/univers/${w.U}/outils/entrees`)).statusCode, 401);
  assert.equal((await appel(w.app, w.teo, 'GET', `/api/univers/${w.U}/outils/entrees`)).statusCode, 404);
});
