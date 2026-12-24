import type { FastifyInstance } from 'fastify';

import { introuvable, invalide } from '../services/erreurs.js';
import {
  ajouterMembre,
  changerRole,
  listerMembres,
  retirerMembre,
} from '../services/membres.js';
import { suggererComptes } from '../services/comptes.js';
import { env } from '../config/env.js';
import { estAdminSession } from './instance.js';
import { creerUnivers, lireUnivers, listerUnivers, supprimerUnivers } from '../services/univers.js';
import { acteur } from './fiches.js';
import type { Role } from '../services/types.js';

/** A path identifier that is not a positive integer names nothing: not found. */
export function idDeChemin(valeur: unknown): number {
  const n = Number(valeur);
  if (typeof valeur !== 'string' || !/^\d+$/.test(valeur) || !Number.isSafeInteger(n)) {
    throw introuvable();
  }
  return n;
}

export function corps(request: { body?: unknown }): Record<string, unknown> {
  const b = request.body;
  return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
}

/** Body of a member addition: identifier and optional role (defaults to player). */
export function corpsAjout(request: { body?: unknown }): { designation: string | { compteId: number }; role: Role } {
  const b = corps(request);
  let designation: string | { compteId: number };
  if (b.compteId !== undefined) {
    if (typeof b.compteId !== 'number' || !Number.isInteger(b.compteId)) throw invalide('Compte inconnu.');
    designation = { compteId: b.compteId };
  } else if (typeof b.username === 'string') designation = b.username;
  else throw invalide("L'identifiant est vide.");
  if (b.role !== undefined && typeof b.role !== 'string') throw invalide('Rôle inconnu.');
  return { designation, role: (b.role ?? 'joueur') as Role };
}

/** Body of a role change. */
export function corpsRole(request: { body?: unknown }): Role {
  const b = corps(request);
  if (typeof b.role !== 'string') throw invalide('Rôle inconnu.');
  return b.role as Role;
}

/** Who may create a universe: the instance admin, and everyone in stub mode (AD-connexion-6). */
export const peutCreerUnivers = (session: { groups: string[]; fournisseur: string }): boolean =>
  Boolean(env.KANEVAS_STUB) || estAdminSession(session);

/** Universes and members; thin routes over `services/` (AD-2, AD-4). Guarded scope only. */
export function registerUniversRoutes(app: FastifyInstance) {
  app.post('/api/univers', async (request, reply) => {
    const b = corps(request);
    if (typeof b.nom !== 'string') throw invalide('Le nom doit faire de 1 à 80 caractères.');
    if (b.description !== undefined && typeof b.description !== 'string') {
      throw invalide('La description doit être un texte.');
    }
    const univers = creerUnivers(app.db, request.session!.id, {
      nom: b.nom,
      description: b.description,
      admin: peutCreerUnivers(request.session!),
    });
    return reply.code(201).send({ ...univers, role: 'mj' });
  });

  app.get('/api/univers', async (request) => listerUnivers(app.db, request.session!.id));

  app.get('/api/univers/:id', async (request) =>
    lireUnivers(app.db, request.session!.id, idDeChemin((request.params as { id: string }).id)),
  );

  // The name is re-compared by the service (AD-119 (5)); 204 when the universe is gone.
  app.delete('/api/univers/:id', async (request, reply) => {
    const id = idDeChemin((request.params as { id: string }).id);
    supprimerUnivers(app.db, acteur(request), id, corps(request).nom);
    return reply.code(204).send();
  });

  app.get('/api/univers/:id/membres', async (request) =>
    listerMembres(app.db, request.session!.id, idDeChemin((request.params as { id: string }).id)),
  );

  app.get('/api/univers/:id/comptes', async (request) => {
    const q = (request.query as { q?: unknown }).q;
    const comptes = suggererComptes(
      app.db,
      { compteId: request.session!.id },
      { univers: idDeChemin((request.params as { id: string }).id) },
      typeof q === 'string' ? q : '',
    );
    return { comptes };
  });

  app.post('/api/univers/:id/membres', async (request, reply) => {
    const id = idDeChemin((request.params as { id: string }).id);
    const { designation, role } = corpsAjout(request);
    const membre = ajouterMembre(app.db, request.session!.id, id, designation, role);
    return reply.code(201).send(membre);
  });

  app.patch('/api/univers/:id/membres/:compteId', async (request) => {
    const p = request.params as { id: string; compteId: string };
    return changerRole(
      app.db,
      request.session!.id,
      idDeChemin(p.id),
      idDeChemin(p.compteId),
      corpsRole(request),
    );
  });

  app.delete('/api/univers/:id/membres/:compteId', async (request, reply) => {
    const p = request.params as { id: string; compteId: string };
    retirerMembre(app.db, request.session!.id, idDeChemin(p.id), idDeChemin(p.compteId));
    return reply.code(204).send();
  });
}
