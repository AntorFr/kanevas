import type { FastifyInstance } from 'fastify';

import { accessible } from '../services/outils.js';
import type { JetonRequete } from '../services/jetons.js';

/** The session's tool by token (AD-seance-1, on the pattern of AD-battlemap-api-1), `/api/v1` only. */
export async function enregistrerImportTable(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  // The screen's routes, registered once under `/api/v1` only (no alias). The token carries the tool (`config.outil`), then the
  // tool must be usable by its account right now, else the 404 of an unregistered path. The acteur is the account itself: no
  // player mode (AD-27).
  const { enregistrerTable } = await import('../outils/table/routes.js');
  await scope.register(async (porte) => {
    porte.setErrorHandler((erreur: Error & { statusCode?: number }, request, reply) => {
      if (erreur.statusCode === 413) {
        return reply.code(413).send({ message: 'Cet envoi est trop volumineux (8 Mio au plus).', code: 'envoi_trop_gros' });
      }
      return scope.errorHandler(erreur as never, request, reply);
    });
    enregistrerTable(porte, {
      racine: '/api/v1/univers/:id/outils/table',
      garde: (cle) => async (request, reply) => {
        const j = request.jeton as JetonRequete;
        if (!accessible(app.db, { compteId: j.compteId }, j.universId, cle)) return reply.callNotFound();
      },
      acteur: (request) => ({ compteId: (request.jeton as JetonRequete).compteId }),
      universId: (request) => (request.jeton as JetonRequete).universId,
      jeton: true,
    });
  });
}
