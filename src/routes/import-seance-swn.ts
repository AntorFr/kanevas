import type { FastifyInstance } from 'fastify';

import type { Porte } from '../outils/table/routes.js';
import type { JetonRequete } from '../services/jetons.js';
import { accessible } from '../services/outils.js';

/**
 * The catalogues of the session rules by token (on the pattern of AD-battlemap-api-1), `/api/v1` only: the reads of the screens,
 * the star map of a session among them, and the tidying of the catalogue. Their import is the one of every catalogue (`import-outils.ts`).
 */
export async function enregistrerImportSeanceSwn(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  // The token carries the tool (`config.outil`), then the tool must be usable by its account right now, else the 404 of an
  // unregistered path. The acteur is the account itself: no player mode (AD-27).
  const { enregistrerSeanceSwn } = await import('../outils/swn/seance/routes.js');
  const { enregistrerCarteSeance } = await import('../outils/swn/routes-carte.js');
  const porte: Porte = {
    racine: '/api/v1/univers/:id/outils/swn/seance',
    garde: (cle) => async (request, reply) => {
      const j = request.jeton as JetonRequete;
      if (!accessible(app.db, { compteId: j.compteId }, j.universId, cle)) return reply.callNotFound();
    },
    acteur: (request) => ({ compteId: (request.jeton as JetonRequete).compteId }),
    universId: (request) => (request.jeton as JetonRequete).universId,
    jeton: true,
  };
  enregistrerSeanceSwn(scope, porte);
  enregistrerCarteSeance(scope, porte);
}
