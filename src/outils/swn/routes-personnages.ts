import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';

import { acteur } from '../../routes/fiches.js';
import { ErreurService } from '../../services/erreurs.js';
import { lireJournalPersonnage } from '../../services/historique.js';
import { catalogueDe, jouerPersonnage, listerPersonnages, lirePersonnage } from '../../services/swn/personnages.js';

const BASE = '/api/univers/:id/outils/swn/personnages';
const entier = (v: unknown) => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : NaN);

/**
 * Read routes of the character tool (AD-personnages-socle-9), thin over `services/swn/personnages.ts`. A character the caller
 * cannot read, an unknown id and an id of another universe are the same 404 as an unregistered path. `/catalogue` is
 * registered before `/:pid`, and `:pid` is digits only: `/description` of the generic tool route (E-45 reads it) is not a character.
 */
export function routesPersonnages(app: FastifyInstance, garde: (cle: string) => preHandlerHookHandler): void {
  const errorHandler = (erreur: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (erreur instanceof ErreurService && erreur.code === 'introuvable') return reply.callNotFound();
    return app.errorHandler(erreur, request, reply);
  };
  const opts = { preHandler: garde('swn/personnages'), errorHandler };
  const univers = (request: { params: unknown }) => entier((request.params as { id: string }).id);
  const personnage = (request: { params: unknown }) => entier((request.params as { pid: string }).pid);

  app.get(`${BASE}`, opts, async (request) => listerPersonnages(app.db, acteur(request), univers(request)));
  app.get(`${BASE}/catalogue`, opts, async (request) => catalogueDe(app.db, acteur(request), univers(request)));
  app.get(`${BASE}/:pid(\\d+)`, opts, async (request) => lirePersonnage(app.db, acteur(request), univers(request), personnage(request)));
  app.put(`${BASE}/:pid(\\d+)/jeu`, opts, async (request) => {
    const corps = request.body;
    if (corps === null || typeof corps !== 'object' || Array.isArray(corps)) throw new ErreurService('invalide', 'Requête invalide.', undefined, 'corps');
    const inconnue = Object.keys(corps).find((k) => k !== 'version_jeu' && k !== 'etat_jeu');
    if (inconnue !== undefined) throw new ErreurService('invalide', 'Champ inconnu.', undefined, inconnue);
    return jouerPersonnage(app.db, acteur(request), univers(request), personnage(request), corps as { version_jeu: unknown; etat_jeu: unknown });
  });
  app.get(`${BASE}/:pid(\\d+)/journal`, opts, async (request) => {
    const brut = (request.query as { avant?: unknown }).avant;
    const avant = brut === undefined ? undefined : entier(brut);
    const lignes = lireJournalPersonnage(app.db, acteur(request), univers(request), personnage(request),
      avant === undefined ? {} : { avant });
    return { lignes };
  });
}
