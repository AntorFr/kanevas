import { ErreurService, introuvable } from '../services/erreurs.js';
import { importerAtlasParJeton, importerGalaxieParJeton } from '../services/swn/import-galaxie-lot.js';
import { importerConceptionsParJeton } from '../services/swn/import-conceptions-lot.js';
import { OUTIL_VAISSEAUX } from '../services/swn/calcul-vaisseau.js';
import { exigerOutil } from '../services/outils.js';
import { listerGalaxiesImport } from '../services/swn/import-galaxie.js';
import { OUTIL_GALAXIE } from '../services/swn/galaxies.js';
import { lotDeRequete } from '../services/import-fiches.js';
import type { FastifyInstance } from 'fastify';
import { cleOutilDe, erreurFichierDe } from './import-outils.js';
import { entier, jetonDe, PREFIXES } from './import.js';

/** The star map's imports by token (T-9, I-1): galaxy, atlas and ship designs; the token carries the tool of the address (AD-sous-systeme-7). */
export async function enregistrerImportCarteSpatiale(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  for (const prefixe of PREFIXES) {
    const base = `${prefixe}/univers/:id`;
    const erreurFichier = erreurFichierDe(scope);
    const cleOutil = cleOutilDe;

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
