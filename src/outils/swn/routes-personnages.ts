import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';

import { acteur } from '../../routes/fiches.js';
import { ErreurService } from '../../services/erreurs.js';
import { lireJournalBrouillon, lireJournalPersonnage } from '../../services/swn/journal-personnages.js';
import {
  abandonnerBrouillon, agirPersonnage, catalogueDe, changerIdentite, creerPersonnage, donnerXp, enregistrerBrouillon, jouerPersonnage, lierFiche, lierJoueur,
  listerPersonnages, lireBrouillon, lirePersonnage, poserLibre, supprimerPersonnage,
} from '../../services/swn/personnages.js';

const BASE = '/api/univers/:id/outils/swn/personnages';
const objet = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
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

  // The caller's draft and « Créer » (AD-personnages-creer-5, 6): no parameter names another account's.
  app.get(`${BASE}/brouillon`, opts, async (request) => lireBrouillon(app.db, acteur(request), univers(request)));
  app.put(`${BASE}/brouillon`, opts, async (request) => {
    const corps = request.body;
    if (corps === null || typeof corps !== 'object' || Array.isArray(corps)) throw new ErreurService('invalide', 'Requête invalide.', undefined, 'corps');
    const inconnue = Object.keys(corps).find((k) => k !== 'choix' && k !== 'etape');
    if (inconnue !== undefined) throw new ErreurService('invalide', 'Champ inconnu.', undefined, inconnue);
    return enregistrerBrouillon(app.db, acteur(request), univers(request), corps as { choix: unknown; etape: unknown });
  });
  app.delete(`${BASE}/brouillon`, opts, async (request, reply) => {
    abandonnerBrouillon(app.db, acteur(request), univers(request));
    return reply.code(204).send();
  });
  app.get(`${BASE}/brouillon/journal`, opts, async (request) => {
    const brut = (request.query as { avant?: unknown }).avant;
    const avant = brut === undefined ? undefined : entier(brut);
    return { lignes: lireJournalBrouillon(app.db, acteur(request), univers(request), avant === undefined ? {} : { avant }) };
  });
  app.post(`${BASE}`, opts, async (request, reply) => {
    const corps = request.body ?? {};
    if (typeof corps !== 'object' || Array.isArray(corps)) throw new ErreurService('invalide', 'Requête invalide.', undefined, 'corps');
    const inconnue = Object.keys(corps).find((k) => k !== 'joueur');
    if (inconnue !== undefined) throw new ErreurService('invalide', 'Champ inconnu.', undefined, inconnue);
    return reply.code(201).send(creerPersonnage(app.db, acteur(request), univers(request), corps as { joueur?: unknown }));
  });

  app.get(`${BASE}/:pid(\\d+)`, opts, async (request) => lirePersonnage(app.db, acteur(request), univers(request), personnage(request)));
  app.put(`${BASE}/:pid(\\d+)/jeu`, opts, async (request) => {
    const corps = request.body;
    if (corps === null || typeof corps !== 'object' || Array.isArray(corps)) throw new ErreurService('invalide', 'Requête invalide.', undefined, 'corps');
    const inconnue = Object.keys(corps).find((k) => k !== 'version_jeu' && k !== 'etat_jeu');
    if (inconnue !== undefined) throw new ErreurService('invalide', 'Champ inconnu.', undefined, inconnue);
    return jouerPersonnage(app.db, acteur(request), univers(request), personnage(request), corps as { version_jeu: unknown; etat_jeu: unknown });
  });
  app.post(`${BASE}/:pid(\\d+)/actions`, opts, async (request) => {
    const corps = request.body;
    if (corps === null || typeof corps !== 'object' || Array.isArray(corps)) throw new ErreurService('invalide', 'Requête invalide.', undefined, 'corps');
    const inconnue = Object.keys(corps).find((k) => k !== 'action' && k !== 'version');
    if (inconnue !== undefined) throw new ErreurService('invalide', 'Champ inconnu.', undefined, inconnue);
    return agirPersonnage(app.db, acteur(request), univers(request), personnage(request), corps as { action: unknown; version: unknown });
  });
  app.get(`${BASE}/:pid(\\d+)/journal`, opts, async (request) => {
    const brut = (request.query as { avant?: unknown }).avant;
    const avant = brut === undefined ? undefined : entier(brut);
    const lignes = lireJournalPersonnage(app.db, acteur(request), univers(request), personnage(request),
      avant === undefined ? {} : { avant });
    return { lignes };
  });

  // The gestures (AD-personnages-gerer-1): each answers the character's view after the write, `DELETE` answers 204.
  const vue = (request: FastifyRequest) => lirePersonnage(app.db, acteur(request), univers(request), personnage(request));
  app.post(`${BASE}/:pid(\\d+)/xp`, opts, async (request) => {
    const b = objet(request.body);
    donnerXp(app.db, acteur(request), univers(request), personnage(request), { ajout: b.ajout as number, version: b.version as number });
    return vue(request);
  });
  app.put(`${BASE}/:pid(\\d+)/joueur`, opts, async (request) => {
    lierJoueur(app.db, acteur(request), univers(request), personnage(request), (objet(request.body).compteId ?? null) as number | null);
    return vue(request);
  });
  app.put(`${BASE}/:pid(\\d+)/fiche`, opts, async (request) => {
    lierFiche(app.db, acteur(request), univers(request), personnage(request), (objet(request.body).ficheId ?? null) as number | null);
    return vue(request);
  });
  app.put(`${BASE}/:pid(\\d+)/libre`, opts, async (request) => {
    const b = objet(request.body);
    poserLibre(app.db, acteur(request), univers(request), personnage(request), { libre: b.libre as boolean, version: b.version as number });
    return vue(request);
  });
  app.patch(`${BASE}/:pid(\\d+)/identite`, opts, async (request) => {
    const b = objet(request.body);
    changerIdentite(app.db, acteur(request), univers(request), personnage(request), {
      ...('nom' in b ? { nom: b.nom as string } : {}), ...('notes' in b ? { notes: b.notes as string } : {}),
      ...('portrait' in b ? { portrait: b.portrait as number | null } : {}), version: b.version as number,
    });
    return vue(request);
  });
  app.delete(`${BASE}/:pid(\\d+)`, opts, async (request, reply) => {
    supprimerPersonnage(app.db, acteur(request), univers(request), personnage(request));
    return reply.code(204).send();
  });
}
