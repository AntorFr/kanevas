import type { FastifyInstance } from 'fastify';

import type { JetonRequete, JetonSysteme } from '../services/jetons.js';
import { lireCategoriesSons } from '../services/sons.js';
import { PREFIXES } from './import.js';
import { enregistrerRoutesSons } from './import-sons.js';
import { enregistrerRoutesSonsGlobale } from './import-sons-globale.js';

/** The sound routes by token: a universe, a system, the global library and the generic tags (AD-sons-api-1, AD-sons-8). */
export async function enregistrerImportSons(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  // The sound routes of a universe (AD-sons-api-1): one shared registration, the system door reuses it.
  await enregistrerRoutesSons(scope, app, {
    racines: PREFIXES.map((p) => `${p}/univers/:id`),
    espace: (request) => ({ univers: (request.jeton as JetonRequete).universId }),
    lots: true,
  });
  // The system's library (AD-sons-8, AD-155): by id only, `/api/v1` only; the level is the token's row for the system, read by the hook above.
  await enregistrerRoutesSons(scope, app, {
    racines: ['/api/v1/systemes/:sid'],
    espace: (request) => ({ systeme: (request.jeton as unknown as JetonSysteme).systemeId }),
    lots: false,
  });
  // The global library (no space in the address).
  await enregistrerRoutesSonsGlobale(scope, app);
  // The generic tags of the sounds, to any token of the content (no universe in the address).
  for (const prefixe of PREFIXES) {
    scope.get(`${prefixe}/sons/tags`, { config: { portee: 'contenu' } }, async () => ({ categories: lireCategoriesSons(app.db) }));
  }
}
