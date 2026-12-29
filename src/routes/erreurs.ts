import type { FastifyInstance } from 'fastify';

import { ErreurCatalogue } from '../services/catalogues.js';
import { ErreurFondTropLourd } from '../services/cartes.js';
import { ErreurFichierTropLourd } from '../services/reglages.js';
import { ErreurSonExistant, ErreurSonModifie, ErreurSonUtilise } from '../services/sons.js';
import { ErreurCompteChange } from '../services/sons-admin.js';
import { ErreurActionPersonnage, ErreurService, type CodeErreur } from '../services/erreurs.js';

const STATUT: Record<CodeErreur, number> = {
  introuvable: 404,
  refuse: 403,
  invalide: 400,
  conflit: 409,
  indisponible: 503,
};

/**
 * Maps a service error to its HTTP answer: `{message}`, plus `code` when the service gives one
 * (`section_modifiee` AD-59, `relation_existante`, `auto_relation`…). Anything else stays a 500.
 */
export function registerErreurs(app: FastifyInstance) {
  app.setErrorHandler((erreur, request, reply) => {
    if (erreur instanceof ErreurService) {
      const corps: { message: string; code?: string; detail?: string; champ?: string; cause?: string; attendu?: string; recu?: unknown; limiteMo?: number; compte?: number; cle?: string; courant?: unknown; sections?: unknown } =
        { message: erreur.message };
      if (erreur instanceof ErreurCatalogue) {
        corps.cause = erreur.cause;
        if (erreur.attendu !== undefined) Object.assign(corps, { attendu: erreur.attendu, recu: erreur.recu });
      }
      if (erreur.detail) corps.code = erreur.detail;
      // A refused action of a character: the module's own code rides beside `action_refusee` (AD-personnages-monter-4).
      if (erreur instanceof ErreurActionPersonnage) corps.detail = erreur.codeModule;
      if (erreur.champ) {
        corps.champ = erreur.champ;
        corps.code ??= 'invalide';
      }
      // The identical sound the caller already sees: its key rides with the refusal (rule 6).
      if (erreur instanceof ErreurSonExistant) corps.cle = erreur.cle;
      // A stale `version`: the current common part rides with the refusal.
      if (erreur instanceof ErreurSonModifie) corps.courant = erreur.courant;
      // A removal whose count moved: the new count rides with the refusal (AD-sons-admin-1).
      if (erreur instanceof ErreurCompteChange) corps.compte = erreur.compte;
      // A sound removed while placed: the sections the caller reads that hold it ride with the refusal.
      if (erreur instanceof ErreurSonUtilise) corps.sections = erreur.sections;
      let statut = STATUT[erreur.code];
      // A stale `If-Match` on a sound (AD-sons-api-1): 412, where a stale `commun.version` stays 409.
      if (erreur instanceof ErreurSonModifie && erreur.precondition) statut = 412;
      // Attachments: an empty file is a 400, a full section a 409 or 403 (B-24, AD-117); both carry their code.
      if (erreur.detail === 'fichier_vide') corps.code = erreur.detail;
      // The 101st joined file keeps its code; the status is the error's own (409 for the GM, 403 for a player).
      if (erreur.detail === 'limite_pieces') corps.code = erreur.detail;
      // A background over the instance ceiling (AD-69, AD-143): 413, carrying the limit in MB.
      if (erreur.detail === 'fond_trop_lourd') {
        statut = 413;
        if (erreur instanceof ErreurFondTropLourd) corps.limiteMo = erreur.limiteMo;
      }
      // A file over the instance limit (B-135): 413, carrying the limit in MB.
      if (erreur.detail === 'fichier_trop_lourd') {
        statut = 413;
        if (erreur instanceof ErreurFichierTropLourd) corps.limiteMo = erreur.limiteMo;
      }
      // A tag name already taken (B-125): the service refuses it as invalid, the door answers 409.
      if (erreur.detail === 'nom_existant') statut = 409;
      // A stale fingerprint on an import write (AD-140): 412, where `section_modifiee` stays 409.
      if (erreur.detail === 'empreinte_perimee') statut = 412;
      return reply.code(statut).send(corps);
    }
    const statut = (erreur as { statusCode?: number }).statusCode;
    if (statut === 413) return reply.code(413).send({ message: 'Corps de requête trop volumineux.' });
    if (statut && statut >= 400 && statut < 500) {
      return reply.code(statut).send({ message: 'Requête invalide.' });
    }
    request.log.error(erreur);
    return reply.code(500).send({ message: 'Erreur interne.' });
  });
}
