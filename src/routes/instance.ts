import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { ErreurConnexion } from '../services/assistant/connexion-claude.js';
import { choisirAdaptateur } from '../services/images/index.js';
import { ErreurConnexionCodex } from '../services/images/connexion-codex.js';
import { disponibilite } from '../services/assistant/disponibilite.js';
import { etatJeton } from '../services/assistant/jeton.js';
import {
  ajouterMembreInstance,
  changerRoleInstance,
  listerMembresInstance,
  listerUniversInstance,
  retirerMembreInstance,
  type ActeurInstance,
  listerSystemesInstance,
  listerMJSysteme,
  ajouterMJSysteme,
  retirerMJSysteme,
} from '../services/instance.js';
import { fondCarteMaxMo, FOND_CARTE_MAX_MO_MAX, FOND_CARTE_MAX_MO_MIN, poserReglage } from '../services/reglages.js';
import { ErreurService } from '../services/erreurs.js';
import { z } from 'zod';
import { listerElements, lireElement, vueElementAjoute } from '../services/assistant/bibliotheque.js';
import {
  ajouterElement,
  importerElement,
  modifierElement,
  retirerElement,
  retirerImport,
} from '../services/assistant/elements.js';
import { suggererComptes } from '../services/comptes.js';
import { corpsAjout, corpsRole, idDeChemin } from './univers.js';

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

/** Authelia group that makes an instance admin (B-6, AD-86). */
export const GROUPE_ADMIN = 'parents';

/**
 * Instance administration routes (B-6, AD-86): thin wrappers over `services/instance`.
 * The admin actor is built here from the session groups, never from the request.
 * Without the group every route answers exactly like an unknown address (AD-87).
 * Guarded scope only.
 */
export function registerInstanceRoutes(app: FastifyInstance) {
  const acteur = (request: FastifyRequest): ActeurInstance => ({
    compteId: request.session!.id,
    admin: request.session!.groups.includes(GROUPE_ADMIN),
  });

  // Runs before any parameter or body validation, so a non-admin learns nothing.
  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.url.startsWith('/api/instance')) return;
    if (!acteur(request).admin) return reply.callNotFound();
  });

  // AD-112: the state of the assistant token, never its value.
  app.get('/api/instance/assistant/jeton', async () => {
    const config = app.configAssistant();
    return { ...etatJeton(config), assistant: disponibilite(config) };
  });

  // The session refuses with a fixed message and a code, never the cause (AD-112 4).
  const STATUT_CONNEXION = { connexion_impossible: 502, connexion_echouee: 400, connexion_expiree: 410 } as const;
  const refus = (reply: FastifyReply, e: unknown) => {
    if (!(e instanceof ErreurConnexion)) throw e;
    // The cause (bounded, no token) goes to the log only, never into the answer.
    if (e.diagnostic) app.log.warn({ code: e.code, cause: e.diagnostic }, 'connexion Claude impossible');
    return reply.code(STATUT_CONNEXION[e.code]).send({ message: e.message, code: e.code });
  };

  app.post('/api/instance/assistant/jeton/connexion', async (_request, reply) => {
    try {
      return reply.code(201).send(await app.connexionClaude.demarrer());
    } catch (e) {
      return refus(reply, e);
    }
  });

  app.post('/api/instance/assistant/jeton/code', async (request, reply) => {
    const b = (request.body ?? {}) as { connexionId?: unknown; code?: unknown };
    try {
      const etat = await app.connexionClaude.soumettreCode(b.code, b.connexionId ?? null);
      const config = app.configAssistant();
      return { ...etat, assistant: disponibilite(config) };
    } catch (e) {
      return refus(reply, e);
    }
  });

  app.delete('/api/instance/assistant/jeton/connexion', async (_request, reply) => {
    await app.connexionClaude.annuler();
    return reply.code(204).send();
  });

  // AD-codex-3: the image engine's connection (the file's date and the adapter's word, never the file).
  const etatMoteur = (e: { connecte: boolean; connecteLe: string | null }) => ({ ...e, moteur: choisirAdaptateur().nom });
  const refusCodex = (reply: FastifyReply, e: unknown) => {
    if (!(e instanceof ErreurConnexionCodex)) throw e;
    if (e.diagnostic) app.log.warn({ code: e.code, cause: e.diagnostic }, 'connexion Codex impossible');
    return reply.code(e.code === 'connexion_expiree' ? 410 : 502).send({ message: e.message, code: e.code });
  };

  app.get('/api/instance/image/codex', async () => etatMoteur(app.connexionCodex.etat()));

  app.post('/api/instance/image/codex/connexion', async (_request, reply) => {
    try {
      return reply.code(201).send(await app.connexionCodex.demarrer());
    } catch (e) {
      return refusCodex(reply, e);
    }
  });

  app.get('/api/instance/image/codex/connexion/:connexionId', async (request, reply) => {
    try {
      const { connexionId } = request.params as { connexionId: string };
      return { etat: app.connexionCodex.etatSession(connexionId) };
    } catch (e) {
      return refusCodex(reply, e);
    }
  });

  app.delete('/api/instance/image/codex/connexion', async (_request, reply) => {
    await app.connexionCodex.annuler();
    return reply.code(204).send();
  });

  app.delete('/api/instance/image/codex', async () => etatMoteur(await app.connexionCodex.deconnecter()));

  // AD-143: the instance settings (admin only, by the hook above).
  app.get('/api/instance/reglages', async () => ({ fondCarteMaxMo: fondCarteMaxMo(app.db) }));

  app.put('/api/instance/reglages', async (request) => {
    const v = ((request.body ?? {}) as { fondCarteMaxMo?: unknown }).fondCarteMaxMo;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < FOND_CARTE_MAX_MO_MIN || v > FOND_CARTE_MAX_MO_MAX) {
      throw new ErreurService('invalide', 'Entre 1 et 500 Mo.', undefined, 'fondCarteMaxMo');
    }
    poserReglage(app.db, 'fond_carte_max_mo', String(v), request.session!.id);
    return { fondCarteMaxMo: v };
  });

  app.get('/api/instance/univers', async (request) =>
    listerUniversInstance(app.db, acteur(request)),
  );

  app.get('/api/instance/univers/:id/membres', async (request) =>
    listerMembresInstance(
      app.db,
      acteur(request),
      idDeChemin((request.params as { id: string }).id),
    ),
  );

  app.get('/api/instance/univers/:id/comptes', async (request) => {
    const q = (request.query as { q?: unknown }).q;
    const comptes = suggererComptes(
      app.db,
      acteur(request),
      { instance: idDeChemin((request.params as { id: string }).id) },
      typeof q === 'string' ? q : '',
    );
    return { comptes };
  });

  app.post('/api/instance/univers/:id/membres', async (request, reply) => {
    const id = idDeChemin((request.params as { id: string }).id);
    const { username, role } = corpsAjout(request);
    const membre = ajouterMembreInstance(app.db, acteur(request), id, username, role);
    return reply.code(201).send(membre);
  });

  app.patch('/api/instance/univers/:id/membres/:compteId', async (request) => {
    const p = request.params as { id: string; compteId: string };
    return changerRoleInstance(
      app.db,
      acteur(request),
      idDeChemin(p.id),
      idDeChemin(p.compteId),
      corpsRole(request),
    );
  });

  app.delete('/api/instance/univers/:id/membres/:compteId', async (request, reply) => {
    const p = request.params as { id: string; compteId: string };
    retirerMembreInstance(app.db, acteur(request), idDeChemin(p.id), idDeChemin(p.compteId));
    return reply.code(204).send();
  });

  // AD-157: the systems and their GMs (the space's members), with no floor of one GM (B-114).
  app.get('/api/instance/systemes', async (request) => listerSystemesInstance(app.db, acteur(request)));

  app.get('/api/instance/systemes/:sid/membres', async (request) =>
    listerMJSysteme(app.db, acteur(request), idDeChemin((request.params as { sid: string }).sid)),
  );

  app.get('/api/instance/systemes/:sid/comptes', async (request) => {
    const q = (request.query as { q?: unknown }).q;
    const comptes = suggererComptes(
      app.db,
      acteur(request),
      { systeme: idDeChemin((request.params as { sid: string }).sid) },
      typeof q === 'string' ? q : '',
    );
    return { comptes };
  });

  app.post('/api/instance/systemes/:sid/membres', async (request, reply) => {
    const sid = idDeChemin((request.params as { sid: string }).sid);
    const { username } = corpsAjout(request);
    return reply.code(201).send(ajouterMJSysteme(app.db, acteur(request), sid, username));
  });

  app.delete('/api/instance/systemes/:sid/membres/:compteId', async (request, reply) => {
    const p = request.params as { sid: string; compteId: string };
    retirerMJSysteme(app.db, acteur(request), idDeChemin(p.sid), idDeChemin(p.compteId));
    return reply.code(204).send();
  });

  // AD-agentique-6/7: the library, read-only here; a non-administrator never reaches it (hook above).
  app.get('/api/instance/agentique/elements', async () => ({ elements: listerElements(app.db) }));
  app.get('/api/instance/agentique/elements/:id', async (request) =>
    lireElement(app.db, (request.params as { id: string }).id),
  );

  // AD-agentique-7, AD-ajout-3, -4: the administrator's writes; the hook above answers anyone else like an unknown address.
  app.post('/api/instance/agentique/elements', async (request, reply) => {
    const e = ajouterElement(app.db, request.session!.id, lireCorps(CORPS_AJOUT, request));
    return reply.code(201).send(vueElementAjoute(app.db, e.id));
  });

  app.patch('/api/instance/agentique/elements/:id', async (request) => {
    const { id } = request.params as { id: string };
    refuserLivre(id);
    const e = modifierElement(app.db, request.session!.id, id, lireCorps(CORPS_MODIF, request));
    return vueElementAjoute(app.db, e.id);
  });

  app.delete('/api/instance/agentique/elements/:id', async (request, reply) => {
    retirerElement(app.db, (request.params as { id: string }).id);
    return reply.code(204).send();
  });

  app.put('/api/instance/agentique/elements/:id/imports/univers/:uid', async (request, reply) => {
    const p = request.params as { id: string; uid: string };
    refuserLivre(p.id);
    const { visibilite } = lireCorps(CORPS_IMPORT, request, 'visibilite_invalide');
    const r = importerElement(app.db, request.session!.id, p.id, idDeChemin(p.uid), visibilite);
    return reply.code(r.cree ? 201 : 200).send({ visibilite: r.visibilite });
  });

  app.delete('/api/instance/agentique/elements/:id/imports/univers/:uid', async (request, reply) => {
    const p = request.params as { id: string; uid: string };
    retirerImport(app.db, p.id, idDeChemin(p.uid));
    return reply.code(204).send();
  });

  // AD-sourcesys-2: the same import into a game system; `visibilite` is required, the codes are those of the universe's.
  app.put('/api/instance/agentique/elements/:id/imports/systemes/:sid', async (request, reply) => {
    const p = request.params as { id: string; sid: string };
    refuserLivre(p.id);
    const { visibilite } = lireCorps(CORPS_IMPORT, request, 'visibilite_invalide');
    const r = importerElement(app.db, request.session!.id, p.id, { systeme: idDeChemin(p.sid) }, visibilite);
    return reply.code(r.cree ? 201 : 200).send({ visibilite: r.visibilite });
  });

  app.delete('/api/instance/agentique/elements/:id/imports/systemes/:sid', async (request, reply) => {
    const p = request.params as { id: string; sid: string };
    retirerImport(app.db, p.id, { systeme: idDeChemin(p.sid) });
    return reply.code(204).send();
  });
}
