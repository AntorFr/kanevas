// The app of the lot « vaisseaux », listening in this process on a free port (same HTTP, same seeded world as the stub server of
// `src/e2e/harnais.test.ts`, no child process, no browser). Used by the API files moved out of `src/e2e/` by the lot.
import type { PartiesApp } from '../app-socle.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApp } = await import('../app-socle.js');
const { semerMonde } = await import('./monde-semis.js');
const { registerBouchonRoutes } = await import('./bouchon.js');
const { registerUniversRoutes } = await import('./univers.js');
const { registerFichesRoutes } = await import('./fiches.js');
const { registerSystemesRoutes } = await import('./systemes.js');
const { registerCartesRoutes } = await import('./cartes.js');
const { registerPropositionsRoutes } = await import('./propositions.js');
const { registerOutilsRoutes } = await import('./outils.js');
const { registerJetonsRoutes } = await import('./jetons.js');
const { enregistrerImportContenu } = await import('./import-contenu.js');
const { enregistrerImportOutils } = await import('./import-outils.js');
const { enregistrerRoutesSystemes } = await import('./import-systemes.js');
const { essai } = await import('../outils/essai/index.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;
export type Server = {
  base: string;
  stop: () => void;
  /** A token of the account on one universe, with tools (K-6): the value. The session route no longer offers the tools (E-23 does). */
  jeton: (compte: string, universId: number, nom: string, outils?: string[]) => string;
};

export async function startServer(_env?: Record<string, string>, plus: PartiesApp & { semis?: Parameters<typeof semerMonde>[1] } = {}): Promise<Server> {
  // The doors of the lot: stub sign-in, universes, sheets, maps, proposals, the tools and the import of content (AD-sous-systeme-3).
  const app = await monterApp({
    modules: [essai, ...(plus.modules ?? [])],
    ouvertes: [registerBouchonRoutes],
    api: [(scope, app) => enregistrerRoutesSystemes(scope, app), enregistrerImportContenu, enregistrerImportOutils, ...(plus.api ?? [])],
    gardees: [registerUniversRoutes, registerFichesRoutes, registerSystemesRoutes, registerCartesRoutes, registerPropositionsRoutes, registerOutilsRoutes, registerJetonsRoutes, ...(plus.gardees ?? [])],
  });
  semerMonde(app.db, plus.semis);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const port = (app.server.address() as { port: number }).port;
  const jeton = (compte: string, universId: number, nom: string, outils?: string[]) =>
    creerJeton(app.db, trouverCompte(app.db, compte)!.id, universId, { nom, dureeJours: 30, ...(outils ? { outils } : {}) }).valeur;
  return { base: `http://127.0.0.1:${port}`, stop: () => void app.close(), jeton };
}
