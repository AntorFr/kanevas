import type { FastifyInstance, FastifyRequest } from 'fastify';

import { ErreurService } from '../services/erreurs.js';
import {
  ajouterCategorie,
  ajouterValeur,
  compteCategorie,
  compteValeur,
  listerPurge,
  listerTagsAdmin,
  purger,
  renommerCategorie,
  renommerValeur,
  retirerCategorie,
  retirerValeur,
} from '../services/sons-admin.js';
import { idDeChemin } from './univers.js';

/**
 * Sound administration by the instance door (AD-sons-admin-1, AD-86): the tags and the purge. The same handlers serve
 * the session twin (`/api/instance/sons/…`, the administrator's cookie, checked by the hook of `routes/instance.ts`) and
 * the token twin (`/api/v1/instance/sons/…`, a token of level `administrateur`, checked by the guard of the import scope).
 * No SQL and no rule here: `services/sons-admin.ts` does both.
 */

function corpsObjet(request: FastifyRequest): Record<string, unknown> {
  const b = request.body;
  return typeof b === 'object' && b !== null && !Array.isArray(b) ? (b as Record<string, unknown>) : {};
}

/** The `?compte=N` of a removal: the count the window showed. */
function compteAttendu(request: FastifyRequest): number {
  const v = (request.query as { compte?: unknown }).compte;
  if (typeof v !== 'string' || !/^\d{1,9}$/.test(v)) {
    throw new ErreurService('invalide', 'Le compte affiché est requis.', 'compte_requis', 'compte');
  }
  return Number(v);
}

type Enregistreur = (
  methode: 'get' | 'post' | 'patch' | 'delete',
  chemin: string,
  gestionnaire: (request: FastifyRequest, compteId: number) => unknown,
  statut?: number,
) => void;

function enregistrerRoutes(app: FastifyInstance, enregistrer: Enregistreur) {
  const db = app.db;
  const id = (request: FastifyRequest) => idDeChemin((request.params as { id: string }).id);

  enregistrer('get', '/tags', () => ({ categories: listerTagsAdmin(db) }));
  enregistrer('get', '/categories', () => ({ categories: listerTagsAdmin(db) }));
  enregistrer('get', '/valeurs', () => ({ valeurs: listerTagsAdmin(db).flatMap((c) => c.valeurs.map((v) => ({ ...v, categorieId: c.id }))) }));

  enregistrer('post', '/categories', (r, compteId) => ajouterCategorie(db, compteId, corpsObjet(r).nom), 201);
  enregistrer('patch', '/categories/:id', (r, compteId) => renommerCategorie(db, compteId, id(r), corpsObjet(r).nom));
  enregistrer('get', '/categories/:id/compte', (r) => compteCategorie(db, id(r)));
  enregistrer('delete', '/categories/:id', (r, compteId) => {
    retirerCategorie(db, compteId, id(r), compteAttendu(r));
  }, 204);

  enregistrer('post', '/valeurs', (r, compteId) => {
    const c = corpsObjet(r).categorieId;
    if (typeof c !== 'number' || !Number.isSafeInteger(c) || c < 1) {
      throw new ErreurService('invalide', 'La catégorie est requise.', 'categorie_invalide', 'categorieId');
    }
    return ajouterValeur(db, compteId, c, corpsObjet(r).nom);
  }, 201);
  enregistrer('patch', '/valeurs/:id', (r, compteId) => renommerValeur(db, compteId, id(r), corpsObjet(r).nom));
  enregistrer('get', '/valeurs/:id/compte', (r) => compteValeur(db, id(r)));
  enregistrer('delete', '/valeurs/:id', (r, compteId) => {
    retirerValeur(db, compteId, id(r), compteAttendu(r));
  }, 204);

  enregistrer('get', '/purge', (r) => {
    const apres = (r.query as { apres?: unknown }).apres;
    return listerPurge(db, typeof apres === 'string' ? apres : null);
  });
  enregistrer('post', '/purge', (r, compteId) => {
    // Only the body names what goes: any address parameter (« tout » included) refuses the whole request.
    if (Object.keys((r.query as Record<string, unknown>) ?? {}).length > 0) {
      throw new ErreurService('invalide', 'Seule la liste des identifiants est admise.', 'purge_invalide', 'ids');
    }
    return purger(db, compteId, r.body);
  });
}

/** The session twin, in the guarded scope: the hook of `registerInstanceRoutes` answers 404 to a non-administrator first. */
export function registerInstanceSonsRoutes(app: FastifyInstance) {
  enregistrerRoutes(app, (methode, chemin, gestionnaire, statut) => {
    app[methode](`/api/instance/sons${chemin}`, async (request, reply) => {
      const sortie = await gestionnaire(request, request.session!.id);
      return statut ? reply.code(statut).send(sortie ?? undefined) : sortie;
    });
  });
}

/** The token twin, in the `/api/v1/instance` scope that the import door lays down. */
export function registerInstanceSonsJeton(app: FastifyInstance) {
  app.routesInstance((scope) => {
    enregistrerRoutes(app, (methode, chemin, gestionnaire, statut) => {
      scope[methode](`/api/v1/instance/sons${chemin}`, { config: { portee: 'instance' } }, async (request, reply) => {
        const sortie = await gestionnaire(request, request.jeton!.compteId);
        return statut ? reply.code(statut).send(sortie ?? undefined) : sortie;
      });
    });
  });
}
