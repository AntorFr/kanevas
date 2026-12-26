import type { FastifyInstance } from 'fastify';

import { accessible } from '../services/outils.js';
import type { JetonRequete } from '../services/jetons.js';

/** The battle map's tools by token (AD-battlemap-api-1), `/api/v1` only. */
export async function enregistrerImportBattlemap(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  // The battle map's tools by token (AD-battlemap-api-1): the screen's routes, registered once under `/api/v1` only (no alias). The
  // token carries the tool (`config.outil`, `porteeOuverte`), then the tool must be usable by its account right now, else the 404 of an
  // unregistered path (AD-battlemap-api-2). The acteur is the account itself: no player mode (AD-27).
  const { enregistrerBattlemap } = await import('../outils/battlemap/routes.js');
  await scope.register(async (porte) => {
    porte.setErrorHandler((erreur: Error & { statusCode?: number }, request, reply) => {
      if (erreur.statusCode === 413) {
        return reply.code(413).send({ message: 'Ce fichier est trop volumineux (8 Mio au plus).', code: 'fichier_trop_gros' });
      }
      return scope.errorHandler(erreur as never, request, reply);
    });
    enregistrerBattlemap(porte, {
      racine: '/api/v1/univers/:id/outils/battlemap',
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
