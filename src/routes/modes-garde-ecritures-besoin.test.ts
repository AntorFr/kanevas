import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble test of kanevas-carte-rendu-modes (B-121, AD-edition-1), written from the exit criterion:
// « par la route, la joueuse qui force une écriture reçoit le refus de sa garde comme aujourd'hui ».
// The server never reads the mode of the screen: a player's write is refused (403), a GM in Player mode (`?mode=joueur`)
// is refused as well, and nothing is written; the GM outside Player mode still writes.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterInstance } = await import('./monde-routes-instance.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type App = Awaited<ReturnType<typeof monterInstance>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterInstance(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  app.db.prepare('UPDATE swn_galaxies SET visible = 1 WHERE id = ?').run(g);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}`;
  const req = (who: string, method: 'POST' | 'PATCH' | 'DELETE', path: string, payload?: unknown) =>
    app.inject({ method, url: `${base}/${path}`, headers: h[who], ...(payload === undefined ? {} : { payload: payload as object }) });
  const compte = () => ({
    systemes: one(app, 'SELECT COUNT(*) n FROM swn_systemes WHERE galaxie_id = ?', g).n as number,
    routes: one(app, 'SELECT COUNT(*) n FROM swn_routes WHERE galaxie_id = ?', g).n as number,
    zones: one(app, 'SELECT COUNT(*) n FROM swn_zones WHERE galaxie_id = ?', g).n as number,
  });
  const route = one(app, 'SELECT id, version FROM swn_routes WHERE galaxie_id = ? LIMIT 1', g);
  return { req, compte, route };
}

const ECRITURES: Array<[string, 'POST' | 'DELETE', string, unknown]> = [
  ['placer un système', 'POST', 'systemes', { nom: 'Intrus', q: 90, r: 90 }],
  ['dessiner une zone', 'POST', 'zones', { nom: 'Intrue', couleur: 'danger', secret: false, contour: [[3, -4], [6, -4], [6, -2], [3, -2]] }],
];

for (const suffixe of ['']) {
  test(`la joueuse qui force « placer » ou « dessiner une zone » (${suffixe || 'sans ?mode'}) reçoit le refus 403 de la garde, rien n’est écrit`, async () => {
    const w = await monde();
    const avant = w.compte();
    for (const [nom, methode, chemin, corps] of ECRITURES) {
      const r = await w.req('lea', methode, `${chemin}${suffixe}`, corps);
      assert.equal(r.statusCode, 403, `${nom} : ${r.body}`);
    }
    assert.deepEqual(w.compte(), avant);
  });
}

test('la joueuse qui force le retrait d’une route reçoit le refus 403 de la garde et la route reste', async () => {
  const w = await monde();
  const avant = w.compte();
  assert.ok(avant.routes > 0, 'le semis porte des routes');
  const r = await w.req('lea', 'DELETE', `routes/${w.route.id}?version=${w.route.version}`);
  assert.equal(r.statusCode, 403, r.body);
  assert.deepEqual(w.compte(), avant);
});

test('le MJ en mode joueur (?mode=joueur) qui force une écriture est refusé de même, rien n’est écrit', async () => {
  const w = await monde();
  const avant = w.compte();
  const r = await w.req('antor', 'POST', 'systemes?mode=joueur', { nom: 'Intrus', q: 90, r: 90 });
  assert.equal(r.statusCode, 403, r.body);
  assert.deepEqual(w.compte(), avant);
});

test('le MJ hors mode joueur écrit : la garde ne refuse pas le MJ (le refus ci-dessus tient au rôle, pas à la route)', async () => {
  const w = await monde();
  const avant = w.compte();
  const r = await w.req('antor', 'POST', 'zones', ECRITURES[1][3]);
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(w.compte().zones, avant.zones + 1);
});
