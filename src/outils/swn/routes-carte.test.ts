import assert from 'node:assert/strict';
import { test } from 'node:test';

// The address of the star map of a session: the GM's document, and the 404 of an unknown path for anyone else.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
const { monterApi, semerMondeApi } = await import('../../routes/monde-routes-api.js');
const { changerRole } = await import('../../services/membres.js');
const { poserActivation, poserVisibilite } = await import('../../services/outils.js');
const { table } = await import('../table/index.js');
const { lirePaquetCarte } = await import('./carte/paquet.js');
const { SEMIS_CARTE_SPATIALE, swn } = await import('./monde-carte-spatiale.js');
const { enregistrerCarteSeance } = await import('./routes-carte.js');
const { porteSession } = await import('./seance/routes.js');

/** The module with this route on it, whether its declaration lays it yet or not. */
const avecRoute: typeof swn = {
  ...swn,
  routes: async (app, garde) => {
    await swn.routes?.(app, garde);
    if (!app.hasRoute({ method: 'GET', url: `${porteSession(garde).racine}/carte` })) enregistrerCarteSeance(app, porteSession(garde));
  },
};

test('la carte d’une séance se lit entière par le MJ ; joueur, mode Joueur, outil fermé : introuvable', async () => {
  const app = await monterApi({ modules: [avecRoute, table], api: [] });
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  const un = <T>(sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as T;
  const id = (compte: string) => un<{ id: number }>('SELECT id FROM comptes WHERE username = ?', compte).id;
  const u = un<{ id: number }>('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id;
  const mj = { compteId: id('antor') };
  const univers = { niveau: 'univers' as const, id: u };
  if (!un('SELECT 1 FROM membres WHERE compte_id = ? AND univers_id = ?', id('lea'), u)) app.db.prepare("INSERT INTO membres (compte_id, univers_id, role) VALUES (?, ?, 'joueur')").run(id('lea'), u);
  else changerRole(app.db, mj.compteId, u, id('lea'), 'joueur');
  const cookies: Record<string, string> = {};
  for (const compte of ['antor', 'lea']) {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    cookies[compte] = `kanevas_session=${r.cookies.find((c) => c.name === 'kanevas_session')!.value}`;
  }
  const lire = (compte: string | null, suite = '') => app.inject({ method: 'GET', url: `/api/univers/${u}/outils/swn/seance/carte${suite}`, headers: compte ? { cookie: cookies[compte]! } : {} });

  assert.equal((await lire('antor')).statusCode, 404, 'the tool of the session is off');
  poserActivation(app.db, mj, univers, 'table/seance', true);
  poserActivation(app.db, mj, univers, 'swn/personnages', true);
  poserActivation(app.db, mj, univers, 'swn/vaisseaux', true);
  poserActivation(app.db, mj, univers, 'swn/seance', true);
  const r = await lire('antor');
  assert.equal(r.statusCode, 200, r.body);
  assert.ok(lirePaquetCarte(r.json())!.galaxies[0]!.systemes.length > 0);

  // Open to the players, the tool still keeps the document for the GM.
  poserVisibilite(app.db, mj, univers, 'swn/seance', { mj: true, joueur: true });
  assert.equal((await lire('lea')).statusCode, 404);
  assert.equal((await lire('antor', '?mode=joueur')).statusCode, 404);
  assert.ok([401, 404].includes((await lire(null)).statusCode));
  poserActivation(app.db, mj, univers, 'swn/galaxie', false);
  assert.deepEqual((await lire('antor')).json().galaxies, []);
  await app.close();
});
