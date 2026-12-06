import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Review tests of kanevas-carte-rendu-habillage-ciel-voile (AD-ciel-4, B-115): the `voile` of GET …/interieur/:q/:r, by the route.
// World: the neutral seed emptied; (-49, -48) is a drawn system, the rows below are defined.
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
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}`;
  const lire = (who: string, q: number, r: number, joueur = false) =>
    app.inject({ method: 'GET', url: `${base}/interieur/${q}/${r}${joueur ? '?mode=joueur' : ''}`, headers: h[who] });
  const definir = (cle: string, q: number, r: number, voile: string | null, secret = 0) =>
    app.db.prepare('INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, voile, secret, promu) VALUES (?,?,?,?,?,?,?,?,1)').run(g, E, cle, cle, q, r, voile, secret);
  return { app, lire, definir };
}

test('un système défini avec un voile le donne à la joueuse et au MJ', async () => {
  const w = await monde();
  w.definir('port', -48, -48, '#1a2b3c');
  for (const who of ['lea', 'antor']) {
    const res = await w.lire(who, -48, -48);
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().voile, '#1a2b3c');
  }
  assert.equal((await w.lire('antor', -48, -48, true)).json().voile, '#1a2b3c');
  await w.app.close();
});

test('un système sans voile donne null, un système tiré donne null', async () => {
  const w = await monde();
  w.definir('nu', -48, -48, null);
  const nu = (await w.lire('lea', -48, -48)).json();
  assert.equal(nu.etat, 'defini');
  assert.equal(nu.voile, null);
  const tire = await w.lire('lea', -49, -48);
  assert.equal(tire.statusCode, 200, tire.body);
  assert.equal(tire.json().etat, 'tire');
  assert.equal(tire.json().voile, null);
  assert.ok('voile' in tire.json(), 'la clé est présente, valant null');
  await w.app.close();
});

test('un système secret : introuvable pour la joueuse, comme un inconnu, sans voile ; le MJ le lit avec son voile', async () => {
  const w = await monde();
  w.definir('cache', -48, -48, '#ff0000', 1);
  const secret = await w.lire('lea', -48, -48);
  const inconnu = await w.lire('lea', 500, 500);
  assert.equal(secret.statusCode, inconnu.statusCode);
  assert.equal(secret.statusCode, 404);
  assert.equal(secret.body, inconnu.body);
  assert.ok(!/ff0000|voile/i.test(secret.body));
  assert.equal((await w.lire('antor', -48, -48)).json().voile, '#ff0000');
  // GM in Player mode: the same silence as the player.
  assert.equal((await w.lire('antor', -48, -48, true)).statusCode, 404);
  await w.app.close();
});

test('une valeur stockée qui n\'est pas #rrggbb donne null (contrainte levée pour la poser)', async () => {
  const w = await monde();
  w.app.db.pragma('ignore_check_constraints = ON');
  const valeurs = ['rouge', '#12345', '#1234567', '#ABCDEF', 'javascript:1', '', '#12345g', ' #123456'];
  valeurs.forEach((v, i) => w.definir(`s${i}`, -48 + i, -48, v));
  w.definir('ok', -48, -40, '#abcdef');
  w.app.db.pragma('ignore_check_constraints = OFF');
  for (const [i, v] of valeurs.entries()) {
    const res = await w.lire('lea', -48 + i, -48);
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(res.json().voile, null, JSON.stringify(v));
  }
  assert.equal((await w.lire('lea', -48, -40)).json().voile, '#abcdef');
  await w.app.close();
});
