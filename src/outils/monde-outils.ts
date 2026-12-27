// The app and the starting world of the tests of the tool modules (AD-sous-systeme-2, 3, 4): a test of a module lays that module
// only, mounts the routes its tools stand on through `monterApp`, and seeds the world by the seeds of its subsystem — never
// `buildApp` nor `semerBouchon`, which import every subsystem. Not a test file.
import { monterApp } from '../app-socle.js';
import { registerBouchonRoutes } from '../routes/bouchon.js';
import { registerCartesRoutes } from '../routes/cartes.js';
import { registerFichesRoutes } from '../routes/fiches.js';
import { registerFichiersRoutes } from '../routes/fichiers.js';
import { registerJetonsRoutes } from '../routes/jetons.js';
import { registerOutilsRoutes } from '../routes/outils.js';
import { registerSystemesRoutes } from '../routes/systemes.js';
import { registerUniversRoutes } from '../routes/univers.js';
import { enregistrerImportBattlemap } from '../routes/import-battlemap.js';
import { enregistrerImportContenu } from '../routes/import-contenu.js';
import { enregistrerImportOutils } from '../routes/import-outils.js';
import type { DeclarationModule } from './declaration.js';
import { enregistrerRoutesSystemes } from '../routes/import-systemes.js';
import type { PartiesApp } from '../app-socle.js';
import { battlemap } from './battlemap/index.js';
import { essai } from './essai/index.js';

export { semerBattlemap, semerMondeOutils, type ModuleOutil } from './semis-outils.js';

/** The application of a module's tests (`'battlemap'`, or the module a test passes itself, AD-sous-systeme-7; the star map's routes of import come in `plus.api`): the stub sign-in, the universes, sheets, files, maps and systems it reads, the tool routes, and the token routes of the import. */
export async function monterOutils(module: 'battlemap' | DeclarationModule, plus: PartiesApp = {}) {
  return monterApp({
    modules: [essai, module === 'battlemap' ? battlemap : module, ...(plus.modules ?? [])],
    ouvertes: [registerBouchonRoutes, ...(plus.ouvertes ?? [])],
    api: [(scope, app) => enregistrerRoutesSystemes(scope, app), enregistrerImportContenu, enregistrerImportOutils, enregistrerImportBattlemap, ...(plus.api ?? [])],
    ...(plus.instance ? { instance: plus.instance } : {}),
    gardees: [registerUniversRoutes, registerFichesRoutes, registerFichiersRoutes, registerSystemesRoutes, registerCartesRoutes,
      registerOutilsRoutes, registerJetonsRoutes, ...(plus.gardees ?? [])],
  });
}

