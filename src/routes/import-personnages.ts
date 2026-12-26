import { ErreurService } from '../services/erreurs.js';
import { importerPersonnagesParJeton } from '../services/swn/import-personnages-lot.js';
import { OUTIL_PERSONNAGES } from '../services/swn/personnages.js';
import { exigerOutil } from '../services/outils.js';
import { lotDeRequete } from '../services/import-fiches.js';
import type { FastifyInstance } from 'fastify';
import { cleOutilDe, erreurFichierDe } from './import-outils.js';
import { jetonDe, PREFIXES } from './import.js';

/** The character tool's import by token (AD-personnages-import-2): the token carries `swn/personnages`; a disabled tool answers like an unknown path. */
export async function enregistrerImportPersonnages(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  for (const prefixe of PREFIXES) {
    const base = `${prefixe}/univers/:id`;

    scope.put(`${base}/outils/:module/:outil/personnages`, {
      config: { portee: 'outil' }, errorHandler: erreurFichierDe(scope),
    }, async (request, reply) => {
      if (cleOutilDe(request) !== OUTIL_PERSONNAGES) return reply.callNotFound();
      const j = jetonDe(request);
      try { exigerOutil(app.db, { compteId: j.compteId }, j.universId, OUTIL_PERSONNAGES); } catch (e) {
        if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
        throw e;
      }
      const { lot } = request.query as { lot?: unknown };
      return importerPersonnagesParJeton(app.db, j, lotDeRequete(lot), request.body, app.horloge());
    });
  }
}
