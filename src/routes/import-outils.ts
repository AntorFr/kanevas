import { ErreurService, introuvable } from '../services/erreurs.js';
import { appliquerCatalogueParJeton, apercuCatalogueParJeton, niveauDeRequete } from '../services/import-catalogue.js';
import { importerAtlasParJeton, importerGalaxieParJeton } from '../services/swn/import-galaxie-lot.js';
import { importerConceptionsParJeton } from '../services/swn/import-conceptions-lot.js';
import { OUTIL_VAISSEAUX } from '../services/swn/calcul-vaisseau.js';
import { exigerOutil } from '../services/outils.js';
import { listerGalaxiesImport } from '../services/swn/import-galaxie.js';
import { OUTIL_GALAXIE } from '../services/swn/galaxies.js';
import { lotDeRequete } from '../services/import-fiches.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { entier, jetonDe, PREFIXES } from './import.js';

/** The catalogues and the tools' imports by token (K-6, T-9, I-1): the token carries the tool of the address. */
export async function enregistrerImportOutils(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  for (const prefixe of PREFIXES) {
    const base = `${prefixe}/univers/:id`;

    // The file is read by the catalogue core; its 413 has a code of its own (K-3).
    const erreurFichier = (erreur: Error & { statusCode?: number }, request: FastifyRequest, reply: FastifyReply) => {
      if (erreur.statusCode === 413) {
        return reply.code(413).send({ message: 'Ce fichier est trop volumineux (8 Mio au plus).', code: 'fichier_trop_gros' });
      }
      // A refusal carries its code, like the session route (K-6): 403 `refuse`.
      if (erreur instanceof ErreurService && erreur.code === 'refuse' && !erreur.detail) {
        return reply.code(403).send({ message: erreur.message, code: 'refuse' });
      }
      return scope.errorHandler(erreur as never, request, reply);
    };
    const cleOutil = (request: FastifyRequest) => {
      const p = request.params as { module: string; outil: string };
      return `${p.module}/${p.outil}`;
    };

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

    // The galaxy of the map tool (T-9): the token carries `swn/galaxie`, the address names a galaxy of its universe.
    scope.get(`${base}/outils/:module/:outil/galaxies`, { config: { portee: 'outil' } }, async (request) => {
      if (cleOutil(request) !== OUTIL_GALAXIE) throw introuvable();
      const j = jetonDe(request);
      return listerGalaxiesImport(app.db, j.compteId, j.universId);
    });

    scope.put(`${base}/outils/:module/:outil/galaxies/:gid`, {
      config: { portee: 'outil' }, errorHandler: erreurFichier,
    }, async (request) => {
      if (cleOutil(request) !== OUTIL_GALAXIE) throw introuvable();
      const { gid } = request.params as { gid: string };
      const { lot } = request.query as { lot?: unknown };
      return importerGalaxieParJeton(app.db, jetonDe(request), lotDeRequete(lot), entier(gid), request.body, app.horloge());
    });

    // The atlas of one system of the galaxy (AD-atlas-1): one request, one transaction.
    scope.put(`${base}/outils/:module/:outil/galaxies/:gid/systemes/:cle/atlas`, {
      config: { portee: 'outil' }, errorHandler: erreurFichier,
    }, async (request) => {
      if (cleOutil(request) !== OUTIL_GALAXIE) throw introuvable();
      const { gid, cle } = request.params as { gid: string; cle: string };
      const { lot } = request.query as { lot?: unknown };
      return importerAtlasParJeton(app.db, jetonDe(request), lotDeRequete(lot), entier(gid), cle, request.body, app.horloge());
    });

    // The ship designs of the designer (I-1): the token carries `swn/vaisseaux`; a disabled tool answers like an unknown path.
    scope.put(`${base}/outils/:module/:outil/conceptions`, {
      config: { portee: 'outil' }, errorHandler: erreurFichier,
    }, async (request, reply) => {
      if (cleOutil(request) !== OUTIL_VAISSEAUX) return reply.callNotFound();
      const j = jetonDe(request);
      try { exigerOutil(app.db, { compteId: j.compteId }, j.universId, OUTIL_VAISSEAUX); } catch (e) {
        if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
        throw e;
      }
      const { lot } = request.query as { lot?: unknown };
      return importerConceptionsParJeton(app.db, j, lotDeRequete(lot), request.body, app.horloge());
    });

  }
}
