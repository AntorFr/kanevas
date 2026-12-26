import { ErreurService } from '../services/erreurs.js';
import { appliquerCatalogueParJeton, apercuCatalogueParJeton, niveauDeRequete } from '../services/import-catalogue.js';
import { lotDeRequete } from '../services/import-fiches.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { jetonDe, PREFIXES } from './import.js';

/** The error handler of a route that reads a file: the 413 has a code of its own (K-3), a refusal carries its code (K-6), the rest goes to the scope's handler. */
export function erreurFichierDe(scope: FastifyInstance) {
  return (erreur: Error & { statusCode?: number }, request: FastifyRequest, reply: FastifyReply) => {
    if (erreur.statusCode === 413) {
      return reply.code(413).send({ message: 'Ce fichier est trop volumineux (8 Mio au plus).', code: 'fichier_trop_gros' });
    }
    // A refusal carries its code, like the session route (K-6): 403 `refuse`.
    if (erreur instanceof ErreurService && erreur.code === 'refuse' && !erreur.detail) {
      return reply.code(403).send({ message: erreur.message, code: 'refuse' });
    }
    return scope.errorHandler(erreur as never, request, reply);
  };
}

/** The `module/outil` key of the address of a tool route. */
export function cleOutilDe(request: FastifyRequest): string {
  const p = request.params as { module: string; outil: string };
  return `${p.module}/${p.outil}`;
}

/** The catalogues' import by token (K-6): the token carries the tool of the address. The star map's imports are `import-carte-spatiale.ts` (AD-sous-systeme-7). */
export async function enregistrerImportOutils(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  for (const prefixe of PREFIXES) {
    const base = `${prefixe}/univers/:id`;

    const erreurFichier = erreurFichierDe(scope);
    const cleOutil = cleOutilDe;

    scope.put(`${base}/outils/:module/:outil/catalogue`, {
      config: { portee: 'outil' }, errorHandler: erreurFichier,
    }, async (request) => {
      const q = request.query as { niveau?: unknown; lot?: unknown };
      return appliquerCatalogueParJeton(app.db, jetonDe(request), lotDeRequete(q.lot), niveauDeRequete(q.niveau),
        cleOutil(request), request.body, app.horloge());
    });

    scope.post(`${base}/outils/:module/:outil/catalogue/apercu`, {
      config: { portee: 'outil' }, errorHandler: erreurFichier,
    }, async (request) => {
      const q = request.query as { niveau?: unknown };
      return apercuCatalogueParJeton(app.db, jetonDe(request), niveauDeRequete(q.niveau), cleOutil(request), request.body);
    });
  }
}
