import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Whole-feature tests of kanevas-carte-rendu-habillage-ciel at the door of E-23 (B-115, docs/ecrans.md « The sky of a system », Roles):
// GET …/galaxies/:gid/interieur/:q/:r, real routes and database, stub login. Written from the sheet and the docs, not from the code.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { plagesDe } = await import('./regles/forme.js');

const GALAXIE = JSON.parse(readFileSync(fileURLToPath(new URL('../../../rust/modules/coeur/tests/fixtures/generation-galaxie.json', import.meta.url)), 'utf8'));
type App = Awaited<ReturnType<typeof buildApp>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) app.db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  app.db.prepare('UPDATE swn_galaxies SET graine=?, densite_defaut=?, visible=1 WHERE id=?').run('kanevas-neutre-1', GALAXIE.densites.defaut, g);
  for (const z of GALAXIE.densites.zones) {
    app.db.prepare("INSERT INTO swn_zones (galaxie_id, univers_id, cle, nom, contour, couleur, densite, secret, plages) VALUES (?,?,?,?, '[]', 'rouge', ?, 0, ?)")
      .run(g, E, z.nom, z.nom, z.densite, JSON.stringify(plagesDe(z.hexagones)));
  }
  const lire = (who: string, q: number, r: number, suite = '') =>
    app.inject({ method: 'GET', url: `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}/interieur/${q}/${r}${suite}`, headers: h[who] });
  const definir = (cle: string, q: number, r: number, voile: string | null, secret = 0) =>
    app.db.prepare('INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, voile, secret, promu) VALUES (?,?,?,?,?,?,?,?,1)').run(g, E, cle, cle, q, r, voile, secret);
  return { app, lire, definir };
}

test('B-115 nominal : Léa (Joueuse) et Antor (MJ) lisent le même voile #5a6cff d’un système défini, même en mode joueur', async () => {
  const w = await monde();
  w.definir('ciel-p', -30, -30, '#5a6cff');
  for (const [who, suite] of [['lea', ''], ['antor', ''], ['antor', '?mode=joueur']] as const) {
    const res = await w.lire(who, -30, -30, suite);
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().voile, '#5a6cff', `${who}${suite}`);
  }
  await w.app.close();
});

test('B-115 bords : un système défini sans voile donne null, un système tiré donne null, la clé est présente', async () => {
  const w = await monde();
  w.definir('sans', -30, -30, null);
  const defini = (await w.lire('lea', -30, -30)).json();
  assert.equal(defini.etat, 'defini');
  assert.equal(defini.voile, null);
  assert.ok('voile' in defini);
  const tire = (await w.lire('lea', -49, -48)).json();
  assert.equal(tire.etat, 'tire');
  assert.equal(tire.voile, null);
  await w.app.close();
});

test('B-115 échec : une valeur stockée qui n’est pas #rrggbb ne sort jamais comme teinte', async () => {
  const w = await monde();
  w.app.db.pragma('ignore_check_constraints = ON');
  ['bleu', '#5a6cf', '#5a6cff00', 'url(x)'].forEach((v, i) => w.definir(`m${i}`, -30 + i, -30, v));
  w.app.db.pragma('ignore_check_constraints = OFF');
  for (let i = 0; i < 4; i++) assert.equal((await w.lire('lea', -30 + i, -30)).json().voile, null, `valeur ${i}`);
  await w.app.close();
});

test('B-115 exclusion : un système secret donne à Léa le même introuvable qu’un inconnu, sans voile ni teinte ; le MJ le lit', async () => {
  const w = await monde();
  w.definir('cache', -30, -30, '#ff2200', 1);
  const secret = await w.lire('lea', -30, -30);
  const inconnu = await w.lire('lea', 400, 400);
  assert.equal(secret.statusCode, 404);
  assert.equal(secret.statusCode, inconnu.statusCode);
  assert.equal(secret.body, inconnu.body);
  assert.doesNotMatch(secret.body, /ff2200|voile/i);
  assert.equal((await w.lire('antor', -30, -30)).json().voile, '#ff2200');
  assert.equal((await w.lire('antor', -30, -30, '?mode=joueur')).statusCode, 404);
  await w.app.close();
});
