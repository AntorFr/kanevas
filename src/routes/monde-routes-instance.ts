// The app of the tests of the instance routes that need what `monde-routes-api.ts` leaves out (AD-sous-systeme-3): the sounds
// (session routes, instance routes and token routes of the sounds) and the battle-map module. Never `buildApp`, which imports
// every subsystem. Not a test file; a test sets its environment before it imports this.
import { type PartiesApp } from '../app-socle.js';
import { monterApi } from './monde-routes-api.js';
import { enregistrerImportSons } from './import-sons-api.js';
import { registerInstanceSonsJeton, registerInstanceSonsRoutes } from './instance-sons.js';
import { registerSonsRoutes } from './sons.js';
import { battlemap } from '../outils/battlemap/index.js';

export { JETON_BOUCHON, JETON_BOUCHON_ADMIN, semerMondeApi } from './monde-routes-api.js';

/** `monterApi` with the sounds routes and the battle-map module. */
export async function monterInstance(plus: PartiesApp = {}) {
  return monterApi({
    modules: [battlemap, ...(plus.modules ?? [])],
    ouvertes: [registerInstanceSonsJeton, ...(plus.ouvertes ?? [])],
    api: [enregistrerImportSons, ...(plus.api ?? [])],
    instance: plus.instance,
    gardees: [registerInstanceSonsRoutes, registerSonsRoutes, ...(plus.gardees ?? [])],
  });
}
