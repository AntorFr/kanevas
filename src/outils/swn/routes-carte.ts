import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { OUTIL_SEANCE } from '../../services/swn/catalogue-seance.js';
import { ErreurService } from '../../services/erreurs.js';
import { paquetCarte } from '../../services/swn/paquet-carte.js';
import type { Porte } from '../table/routes.js';

/**
 * The star map of a session, for its tab on the site: `GET …/outils/swn/seance/carte`, the very document the app finds in its
 * package (`carte/paquet.ts`), so the tab has one way to read. Laid on the token door too: the package a token
 * takes away holds the same document. It is the GM's: a player, the GM in Player mode and a closed tool
 * get the 404 of an unregistered path.
 */
export function enregistrerCarteSeance(app: FastifyInstance, porte: Porte): void {
  app.get(`${porte.racine}/carte`, { preHandler: porte.garde(OUTIL_SEANCE), config: { portee: 'outil' as const, outil: OUTIL_SEANCE } }, async (request: FastifyRequest, reply: FastifyReply) => {
    try { return paquetCarte(app.db, porte.acteur(request), porte.universId(request)); } catch (e) {
      if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
      throw e;
    }
  });
}
