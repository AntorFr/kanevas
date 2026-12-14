import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';

import { listerElements, lireElement, vueElementAjoute } from '../services/assistant/bibliotheque.js';
import {
  ajouterElement,
  importerElement,
  modifierElement,
  retirerElement,
  retirerImport,
} from '../services/assistant/elements.js';
import { ErreurService } from '../services/erreurs.js';
import { idDeChemin } from './univers.js';

const SORTE = z.enum(['instruction', 'skill', 'agent']);
const CORPS_AJOUT = z.strictObject({
  sorte: SORTE,
  nom: z.string().optional(),
  description: z.string().optional(),
  contenu: z.string(),
  outils: z.array(z.string()).nullable().optional(),
  global: z.boolean().optional(),
});
const CORPS_MODIF = z.strictObject({
  version: z.number().int(),
  nom: z.string().optional(),
  description: z.string().optional(),
  contenu: z.string().optional(),
  outils: z.array(z.string()).nullable().optional(),
  global: z.boolean().optional(),
});
const CORPS_IMPORT = z.strictObject({ visibilite: z.enum(['tous', 'mj']) });

/** A body outside its strict schema is `invalide` (400): an unknown field, a wrong type, a missing `visibilite`. */
function lireCorps<T>(schema: z.ZodType<T>, request: FastifyRequest, detail = 'contenu_invalide'): T {
  const r = schema.safeParse(request.body ?? {});
  if (!r.success) throw new ErreurService('invalide', 'Requête invalide.', detail);
  return r.data;
}

/** AD-ajout-3, -4: a delivered element is refused first, before any body validation. */
function refuserLivre(id: string): void {
  if (id.startsWith('livre:')) throw new ErreurService('refuse', 'Un élément livré ne se modifie pas.', 'element_livre');
}

/**
 * The nine routes of the agentic library (AD-agentique-7), registered under `prefixe`: `/api/instance` in the session scope
 * (the administrator hook of `instance.ts` guards it) and `/api/v1/instance` in the token scope (AD-portes-2, the guard of
 * `routes/import.ts` answers 403 `niveau_insuffisant` through `config.portee`). The handlers are the same: the account is
 * the session's, or the token's. No second guard here.
 */
export function enregistrerElementsAgentiques(
  scope: FastifyInstance,
  prefixe: string,
  opts: { config?: { portee: 'instance' } } = {},
): void {
  const db = scope.db;
  const compteDe = (request: FastifyRequest): number =>
    request.jeton && 'compteId' in request.jeton ? request.jeton.compteId : request.session!.id;

  // AD-agentique-6/7: the library, read-only here; a non-administrator never reaches it (hook above).
  scope.get(`${prefixe}/agentique/elements`, opts, async () => ({ elements: listerElements(db) }));
  scope.get(`${prefixe}/agentique/elements/:id`, opts, async (request) =>
    lireElement(db, (request.params as { id: string }).id),
  );

  // AD-agentique-7, AD-ajout-3, -4: the administrator's writes; the hook above answers anyone else like an unknown address.
  scope.post(`${prefixe}/agentique/elements`, opts, async (request, reply) => {
    const e = ajouterElement(db, compteDe(request), lireCorps(CORPS_AJOUT, request));
    return reply.code(201).send(vueElementAjoute(db, e.id));
  });

  scope.patch(`${prefixe}/agentique/elements/:id`, opts, async (request) => {
    const { id } = request.params as { id: string };
    refuserLivre(id);
    const e = modifierElement(db, compteDe(request), id, lireCorps(CORPS_MODIF, request));
    return vueElementAjoute(db, e.id);
  });

  scope.delete(`${prefixe}/agentique/elements/:id`, opts, async (request, reply) => {
    retirerElement(db, (request.params as { id: string }).id);
    return reply.code(204).send();
  });

  scope.put(`${prefixe}/agentique/elements/:id/imports/univers/:uid`, opts, async (request, reply) => {
    const p = request.params as { id: string; uid: string };
    refuserLivre(p.id);
    const { visibilite } = lireCorps(CORPS_IMPORT, request, 'visibilite_invalide');
    const r = importerElement(db, compteDe(request), p.id, idDeChemin(p.uid), visibilite);
    return reply.code(r.cree ? 201 : 200).send({ visibilite: r.visibilite });
  });

  scope.delete(`${prefixe}/agentique/elements/:id/imports/univers/:uid`, opts, async (request, reply) => {
    const p = request.params as { id: string; uid: string };
    retirerImport(db, p.id, idDeChemin(p.uid));
    return reply.code(204).send();
  });

  // AD-sourcesys-2: the same import into a game system; `visibilite` is required, the codes are those of the universe's.
  scope.put(`${prefixe}/agentique/elements/:id/imports/systemes/:sid`, opts, async (request, reply) => {
    const p = request.params as { id: string; sid: string };
    refuserLivre(p.id);
    const { visibilite } = lireCorps(CORPS_IMPORT, request, 'visibilite_invalide');
    const r = importerElement(db, compteDe(request), p.id, { systeme: idDeChemin(p.sid) }, visibilite);
    return reply.code(r.cree ? 201 : 200).send({ visibilite: r.visibilite });
  });

  scope.delete(`${prefixe}/agentique/elements/:id/imports/systemes/:sid`, opts, async (request, reply) => {
    const p = request.params as { id: string; sid: string };
    retirerImport(db, p.id, { systeme: idDeChemin(p.sid) });
    return reply.code(204).send();
  });
}
