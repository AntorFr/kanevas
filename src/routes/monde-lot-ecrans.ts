// Shared world of the doors written by the « écrans » lot (docs/guides/tests-ecran/lot-ecrans.md): the app in stub mode driven by
// `inject` instead of a real server and a browser. Accounts: antor, lea, teo, mira, admin. Not a test file.
import assert from 'node:assert/strict';

import type { PartiesApp } from '../app-socle.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const { registerBouchonRoutes } = await import('./bouchon.js');
const { registerUniversRoutes } = await import('./univers.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerFichesRoutes } = await import('./fiches.js');
const { registerFichiersRoutes } = await import('./fichiers.js');
const { registerSystemesRoutes } = await import('./systemes.js');
const { registerSuiviRoutes } = await import('./suivi.js');
const { registerCartesRoutes } = await import('./cartes.js');
const { registerAssistantRoutes } = await import('./assistant.js');
const { registerPropositionsRoutes } = await import('./propositions.js');
const { registerOutilsRoutes } = await import('./outils.js');
const { enregistrerImportContenu } = await import('./import-contenu.js');
const { enregistrerElementsAgentiques } = await import('./instance-agentique.js');
const { essai } = await import('../outils/essai/index.js');
const { semerMonde } = await import('./monde-semis.js');

/** The doors of the lot: sign-in, universes, sheets, files, systems, tools and their import, with the trial tool (AD-sous-systeme-3). */
const monterEcrans = (plus: PartiesApp = {}) =>
  monterApp({
    modules: [essai, ...(plus.modules ?? [])],
    ouvertes: [registerAuthRoutes, registerBouchonRoutes],
    api: [enregistrerImportContenu, ...(plus.api ?? [])],
    instance: [(scope) => enregistrerElementsAgentiques(scope, '/api/v1/instance', { config: { portee: 'instance' } })],
    gardees: [
      registerUniversRoutes,
      registerInstanceRoutes,
      registerFichesRoutes,
      registerFichiersRoutes,
      registerSystemesRoutes,
      registerSuiviRoutes,
      registerCartesRoutes,
      registerAssistantRoutes,
      registerPropositionsRoutes,
      registerOutilsRoutes,
      ...(plus.gardees ?? []),
    ],
  });
export type App = Awaited<ReturnType<typeof monterEcrans>>;
export type Hote = { cookie: string };
export type Verbe = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

async function connecter(app: App, compte: string): Promise<Hote> {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

export async function monter(opts: { semis?: boolean; plus?: PartiesApp; semisPlus?: Parameters<typeof semerMonde>[1] } = {}) {
  const app = await monterEcrans(opts.plus);
  if (opts.semis) await semerMonde(app.db, opts.semisPlus);
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const teo = await connecter(app, 'teo');
  const mira = await connecter(app, 'mira');
  const admin = await connecter(app, 'admin');
  const appel = (h: Hote | undefined, method: Verbe, url: string, payload?: object) =>
    app.inject({ method, url, headers: h ?? {}, payload });
  /** Calls and returns `{status, corps}`; the body is parsed when it is JSON. */
  const dire = async (h: Hote | undefined, method: Verbe, url: string, payload?: object) => {
    const r = await appel(h, method, url, payload);
    let corps: Any = r.body;
    try {
      corps = r.body ? JSON.parse(r.body) : null;
    } catch {
      /* not JSON */
    }
    return { status: r.statusCode, corps };
  };
  /** A fresh universe made by Antor (GM), the given accounts joining as players. */
  const univers = async (nom: string, joueurs: string[] = []) => {
    const u = await dire(antor, 'POST', '/api/univers', { nom });
    assert.equal(u.status, 201, JSON.stringify(u.corps));
    const base = `/api/univers/${u.corps.id}`;
    for (const j of joueurs) assert.equal((await dire(antor, 'POST', `${base}/membres`, { username: j, role: 'joueur' })).status, 201);
    return { id: u.corps.id as number, base };
  };
  const creer = async (h: Hote, base: string, corps: object) => {
    const r = await dire(h, 'POST', `${base}/fiches`, corps);
    assert.equal(r.status, 201, JSON.stringify(r.corps));
    return r.corps as { id: number; titre: string };
  };
  const n = (t: string) => (app.db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
  return { app, antor, lea, teo, mira, admin, appel, dire, univers, creer, n };
}
