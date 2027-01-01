import { monterApp, type PartiesApp } from './app-socle.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerBouchonRoutes } from './routes/bouchon.js';
import { registerAccesApiRoutes } from './routes/acces-api.js';
import { registerAssistantRoutes } from './routes/assistant.js';
import { registerCartesRoutes } from './routes/cartes.js';
import { registerFichesRoutes } from './routes/fiches.js';
import { registerFichiersRoutes } from './routes/fichiers.js';
import { registerHistoriqueRoutes } from './routes/historique.js';
import { enregistrerImportBattlemap } from './routes/import-battlemap.js';
import { enregistrerImportContenu } from './routes/import-contenu.js';
import { enregistrerImportOutils } from './routes/import-outils.js';
import { enregistrerImportCarteSpatiale } from './routes/import-carte-spatiale.js';
import { enregistrerImportPersonnages } from './routes/import-personnages.js';
import { enregistrerImportSeanceSwn } from './routes/import-seance-swn.js';
import { enregistrerImportSons } from './routes/import-sons-api.js';
import { enregistrerImportTable } from './routes/import-table.js';
import { enregistrerRoutesSystemes } from './routes/import-systemes.js';
import { enregistrerElementsAgentiques } from './routes/instance-agentique.js';
import { registerInstanceRoutes } from './routes/instance.js';
import { registerInstanceSonsRoutes, registerInstanceSonsJeton } from './routes/instance-sons.js';
import { registerJetonsRoutes } from './routes/jetons.js';
import { registerMcpRoutes } from './routes/mcp.js';
import { registerOutilsRoutes } from './routes/outils.js';
import { registerPropositionsRoutes } from './routes/propositions.js';
import { registerSonsRoutes } from './routes/sons.js';
import { registerSuiviRoutes } from './routes/suivi.js';
import { registerSystemesRoutes } from './routes/systemes.js';
import { registerUniversRoutes } from './routes/univers.js';
import { TOUS_LES_MODULES } from './outils/modules.js';
import { registerAffichagesRoutes } from './outils/table/routes-artefacts.js';

/** Every part of the whole application, in the order of the routes of production and of the stub. */
export const PARTIES = {
  modules: TOUS_LES_MODULES,
  ouvertes: [registerAuthRoutes, registerBouchonRoutes, registerInstanceSonsJeton, registerMcpRoutes, registerAffichagesRoutes],
  api: [
    (scope, app) => enregistrerRoutesSystemes(scope, app),
    enregistrerImportBattlemap,
    enregistrerImportSons,
    enregistrerImportContenu,
    enregistrerImportOutils,
    enregistrerImportCarteSpatiale,
    enregistrerImportPersonnages,
    enregistrerImportTable,
    enregistrerImportSeanceSwn,
  ],
  instance: [(scope) => enregistrerElementsAgentiques(scope, '/api/v1/instance', { config: { portee: 'instance' } })],
  gardees: [
    registerUniversRoutes,
    registerInstanceRoutes,
    registerInstanceSonsRoutes,
    registerFichesRoutes,
    registerFichiersRoutes,
    registerSystemesRoutes,
    registerSuiviRoutes,
    registerCartesRoutes,
    registerSonsRoutes,
    registerAssistantRoutes,
    registerPropositionsRoutes,
    registerAccesApiRoutes,
    registerJetonsRoutes,
    registerHistoriqueRoutes,
    registerOutilsRoutes,
  ],
} satisfies PartiesApp;

/**
 * The whole application: `monterApp` with `PARTIES` — the only mount of `server.ts` (AD-sous-systeme-3). A test mounts
 * `monterApp` with the registrars of its own subsystem instead.
 */
export async function buildApp() {
  return monterApp(PARTIES);
}
