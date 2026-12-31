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
import { fichiersMaxMo, FOND_CARTE_MAX_MO_MAX, FOND_CARTE_MAX_MO_MIN, poserReglage } from '../services/reglages.js';
import { ErreurService } from '../services/erreurs.js';
import { enregistrerElementsAgentiques } from './instance-agentique.js';
import { libererCle, listerClesReservees, suggererComptes } from '../services/comptes.js';
import { corpsAjout, corpsRole, idDeChemin } from './univers.js';

export { GROUPE_ADMIN } from './groupe-admin.js';
import { estAdminSession } from './groupe-admin.js';

/**
 * Instance administration routes (B-6, AD-86): thin wrappers over `services/instance`.
 * The admin actor is built here from the session groups, never from the request.
 * Without the group every route answers exactly like an unknown address (AD-87).
 * Guarded scope only.
 */
export function registerInstanceRoutes(app: FastifyInstance) {
  const acteur = (request: FastifyRequest): ActeurInstance => ({
    compteId: request.session!.id,
    admin: estAdminSession(request.session!),
  });

  // Runs before any parameter or body validation, so a non-admin learns nothing.
  app.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    // The route the router retained, never the raw address: `/api/%69nstance` reaches the same handler.
    if (!request.routeOptions.url?.startsWith('/api/instance')) return;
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
  app.get('/api/instance/reglages', async () => ({ fichiersMaxMo: fichiersMaxMo(app.db) }));

  app.put('/api/instance/reglages', async (request) => {
    const v = ((request.body ?? {}) as { fichiersMaxMo?: unknown }).fichiersMaxMo;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < FOND_CARTE_MAX_MO_MIN || v > FOND_CARTE_MAX_MO_MAX) {
      throw new ErreurService('invalide', 'Entre 1 et 500 Mo.', undefined, 'fichiersMaxMo');
    }
    poserReglage(app.db, 'fichiers_max_mo', String(v), request.session!.id);
    return { fichiersMaxMo: v };
  });

  // AD-connexion-10: the former logins and mails still reserved, and the release of one.
  app.get('/api/instance/cles-connexion', async (request) => ({
    cles: listerClesReservees(app.db, acteur(request), app.horloge()),
  }));

  app.delete('/api/instance/cles-connexion/:id', async (request, reply) => {
    libererCle(app.db, acteur(request), idDeChemin((request.params as { id: string }).id), app.horloge());
    return reply.code(204).send();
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
    const { designation, role } = corpsAjout(request);
    const membre = ajouterMembreInstance(app.db, acteur(request), id, designation, role);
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
    const { designation } = corpsAjout(request);
    return reply.code(201).send(ajouterMJSysteme(app.db, acteur(request), sid, designation));
  });

  app.delete('/api/instance/systemes/:sid/membres/:compteId', async (request, reply) => {
    const p = request.params as { sid: string; compteId: string };
    retirerMJSysteme(app.db, acteur(request), idDeChemin(p.sid), idDeChemin(p.compteId));
    return reply.code(204).send();
  });

  enregistrerElementsAgentiques(app, '/api/instance');
}
