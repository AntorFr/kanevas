// The app and the starting world of the tests of the token, key, sync, type, nature, secret, brand, access, activity, export,
// suggestion and tool routes (AD-sous-systeme-3, 4): every door of the session scope and of the token scope that these tests
// call, the trial module, and the seeds of `bouchon/semis/` — never `buildApp` nor `semerBouchon`, which import
// every subsystem (sounds, battle maps). Not a test file; a test sets its environment before it imports this.
import { monterApp, type PartiesApp } from '../app-socle.js';
import { semerMonde } from './monde-semis.js';
import { registerAuthRoutes } from './auth.js';
import { registerBouchonRoutes } from './bouchon.js';
import { registerAccesApiRoutes } from './acces-api.js';
import { registerAssistantRoutes } from './assistant.js';
import { registerCartesRoutes } from './cartes.js';
import { registerFichesRoutes } from './fiches.js';
import { registerFichiersRoutes } from './fichiers.js';
import { registerHistoriqueRoutes } from './historique.js';
import { enregistrerImportBattlemap } from './import-battlemap.js';
import { enregistrerImportContenu } from './import-contenu.js';
import { enregistrerImportOutils } from './import-outils.js';
import { enregistrerRoutesSystemes } from './import-systemes.js';
import { enregistrerElementsAgentiques } from './instance-agentique.js';
import { registerInstanceRoutes } from './instance.js';
import { registerJetonsRoutes } from './jetons.js';
import { registerMcpRoutes } from './mcp.js';
import { registerOutilsRoutes } from './outils.js';
import { registerPropositionsRoutes } from './propositions.js';
import { registerSuiviRoutes } from './suivi.js';
import { registerSystemesRoutes } from './systemes.js';
import { registerUniversRoutes } from './univers.js';
import { essai } from '../outils/essai/index.js';
import type { Db } from '../db/db.js';

export { JETON_BOUCHON } from '../bouchon/semis/comptes.js';
export { JETON_BOUCHON_ADMIN } from '../bouchon/semis/jeton-administrateur.js';

/** The application of these tests: sign-in, universes, sheets, files, systems, maps, tools, tokens, history, the assistant and the token scope, with the trial module (a test that exercises the star map passes its module and import registrar in `plus`, AD-sous-systeme-7). */
export async function monterApi(plus: PartiesApp = {}) {
  return monterApp({
    modules: [essai, ...(plus.modules ?? [])],
    ouvertes: [registerAuthRoutes, registerBouchonRoutes, registerMcpRoutes, ...(plus.ouvertes ?? [])],
    api: [(scope, app) => enregistrerRoutesSystemes(scope, app), enregistrerImportBattlemap, enregistrerImportContenu, enregistrerImportOutils, ...(plus.api ?? [])],
    instance: [(scope) => enregistrerElementsAgentiques(scope, '/api/v1/instance', { config: { portee: 'instance' } }), ...(plus.instance ?? [])],
    gardees: [
      registerUniversRoutes, registerInstanceRoutes, registerFichesRoutes, registerFichiersRoutes, registerSystemesRoutes,
      registerSuiviRoutes, registerCartesRoutes, registerAssistantRoutes, registerPropositionsRoutes, registerAccesApiRoutes,
      registerJetonsRoutes, registerHistoriqueRoutes, registerOutilsRoutes, ...(plus.gardees ?? []),
    ],
  });
}

/** The world of these tests on an empty base (the seeds of `monde-semis.ts`); returns `true`, as `semerBouchon` did. */
export function semerMondeApi(db: Db, options?: Parameters<typeof semerMonde>[1]): true {
  semerMonde(db, options);
  return true;
}
