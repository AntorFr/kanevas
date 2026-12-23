import multipart from '@fastify/multipart';
import type { FastifyInstance, FastifyRequest } from 'fastify';

import { resoudreUnivers } from '../services/cles.js';
import { ErreurService, introuvable } from '../services/erreurs.js';
import { estAdministrateurJeton } from '../services/comptes.js';
import { niveauEffectif, niveauSysteme, verifierJeton, type Jeton, type JetonRequete, type JetonSysteme } from '../services/jetons.js';
import { registerErreurs } from './erreurs.js';

/** A registrar of the token scope: gets the guarded scope and the application (AD-sous-systeme-3). */
export type EnregistreurApi = (scope: FastifyInstance, app: FastifyInstance) => void | Promise<void>;

export const jetonDe = (request: FastifyRequest) => request.jeton as JetonRequete;
export const entier = (v: string) => (/^\d+$/.test(v) ? Number(v) : -1);

/** Body cap of the import API (AD-103/104). */
export const MAX_CORPS_IMPORT = 8 * 1024 * 1024;

declare module 'fastify' {
  interface FastifyInstance {
    /** The clock of the token guard and the batches; tests move it (token expiry). */
    horloge: () => Date;
    /**
     * Registers routes in the guarded scope of `/api/v1/instance/…` (AD-sons-admin-1): the callback gets the import scope and
     * gives each route `config: { portee: 'instance' }`; the guard then answers 403 `niveau_insuffisant` unless the token is
     * of level `administrateur` and its account's stamp is fresh. Call it before the app is ready.
     */
    routesInstance: (enregistrer: (scope: FastifyInstance) => void) => void;
  }
  interface FastifyRequest {
    /** The verified API token of the import scope; never set elsewhere. */
    jeton: JetonRequete | JetonSysteme | Jeton | null;
  }
}

/**
 * What a route of this scope accepts (K-6): `contenu` a token with the content permission, `outil` a token
 * carrying the tool of the address, `ouverture` the opening of a batch (content, or the tool of `?outil=`),
 * `lot` any token (a batch of its universe). A route without one is refused.
 */
export type PorteeImport = 'contenu' | 'outil' | 'ouverture' | 'lot' | 'instance';

declare module 'fastify' {
  interface FastifyContextConfig {
    portee?: PorteeImport;
    /** The tool a route of the `outil` scope carries when its address does not name it. */
    outil?: string;
  }
}

function porteeOuverte(portee: PorteeImport | undefined, jeton: Jeton, request: FastifyRequest): boolean {
  switch (portee) {
    case 'contenu': return jeton.contenu;
    case 'lot': return true;
    // Open to any token: the guard of the hook answers 403 `niveau_insuffisant`, not the 401 of an unknown token.
    case 'instance': return true;
    case 'ouverture': {
      const { outil } = request.query as { outil?: unknown };
      if (outil === undefined) return jeton.contenu;
      return typeof outil === 'string' && jeton.outils.includes(outil);
    }
    case 'outil': {
      const { module, outil } = request.params as { module?: string; outil?: string };
      // A route with no `:module/:outil` in its path names its tool in its config (AD-battlemap-api-2).
      const cle = module === undefined && outil === undefined ? request.routeOptions.config?.outil : `${module}/${outil}`;
      return typeof cle === 'string' && jeton.outils.includes(cle);
    }
    default: return false;
  }
}

/** The two prefixes of the token scope (AD-jetons-1). */
export const PREFIXES = ['/api/v1', '/api/import/v1'] as const;

const JETON_INVALIDE = { message: 'Jeton invalide.', code: 'jeton_invalide' };

/**
 * `/api/import/v1` (AD-103): a scope beside the session guard. Only a Bearer token opens it —
 * the session cookie is never read here, and no other route reads `Authorization`.
 */
export async function registerImportRoutes(app: FastifyInstance, api: EnregistreurApi[] = []) {
  app.decorateRequest('jeton', null);

  await app.register(async (scope) => {
    registerErreurs(scope);
    // The JSON cap does not cap streamed files (AD-7, AD-65).
    await scope.register(multipart, {
      limits: { fileSize: Number.MAX_SAFE_INTEGER, files: 1, fields: 6, parts: 7 },
    });
    // JSON routes of this scope (including those of later slices) take up to 8 MiB.
    scope.addHook('onRoute', (route) => {
      route.bodyLimit = MAX_CORPS_IMPORT;
    });
    // JSON, tolerating an empty body (POST /lots carries none).
    scope.addContentTypeParser(
      'application/json',
      { parseAs: 'string', bodyLimit: MAX_CORPS_IMPORT },
      (_request, corps, fait) => {
        if (corps === '') return fait(null, {});
        try {
          fait(null, JSON.parse(corps as string));
        } catch {
          const e = new ErreurService('invalide', 'JSON invalide.');
          fait(e as unknown as Error);
        }
      },
    );

    scope.addHook('onRequest', async (request, reply) => {
      request.jeton = null;
      const entete = request.headers.authorization;
      const m = typeof entete === 'string' ? /^Bearer (\S+)$/.exec(entete) : null;
      const jeton = m ? verifierJeton(app.db, m[1]!, app.horloge()) : null;
      if (!jeton) return reply.code(401).send(JETON_INVALIDE);
      // No route escapes the scope; an unmatched path is left to the not-found handler.
      if (!request.is404 && !porteeOuverte(request.routeOptions.config?.portee, jeton, request)) {
        return reply.code(401).send(JETON_INVALIDE);
      }
      // The instance routes (AD-sons-admin-1): a token of level `administrateur` whose account still is the admin, else 403.
      if (!request.is404 && request.routeOptions.config?.portee === 'instance') {
        const admin = jeton.tous && jeton.niveauTous === 'administrateur' && estAdministrateurJeton(app.db, jeton.compteId, app.horloge());
        if (!admin) return reply.code(403).send({ message: 'Niveau insuffisant.', code: 'niveau_insuffisant' });
        request.jeton = jeton;
        return;
      }
      // The universe of the address (AD-jetons-1): a key or an id; unknown, out of the token's reach or without
      // a current role for its account, it is the same 404. The level is that of the request, never stored.
      const { id, sid } = request.params as { id?: string; sid?: string };
      // The system door (AD-systemes-api-1, 2): `:sid` is digits only, the level is the token's row and the account's right now.
      if (sid !== undefined) {
        const systemeId = /^\d+$/.test(sid) && Number.isSafeInteger(Number(sid)) ? Number(sid) : -1;
        const { niveau: pose, droit } = niveauSysteme(app.db, jeton, systemeId);
        if (pose === 'aucun' || droit === null) throw introuvable();
        const niveau = pose === 'ecriture' && droit === 'mj' ? 'ecriture' : 'lecture';
        request.jeton = { ...jeton, systemeId, niveau };
        if (pose === 'lecture' && request.method !== 'GET' && request.method !== 'HEAD') {
          return reply.code(403).send({ message: 'Ce jeton est en lecture seule.', code: 'lecture_seule' });
        }
        // A write on a system belongs to no batch.
        if ((request.query as { lot?: unknown }).lot !== undefined) {
          throw new ErreurService('invalide', 'Un système ne se lit ni ne s\'écrit par un lot.', undefined, 'lot');
        }
        return;
      }
      // No space in the address (the global sound library): the verified token, with no level of its own.
      if (id === undefined) { request.jeton = jeton; return; }
      const univers = resoudreUnivers(app.db, id);
      if (!univers) throw introuvable();
      const { niveau } = niveauEffectif(app.db, jeton, univers.id);
      if (niveau === 'aucun') throw introuvable();
      request.jeton = { ...jeton, universId: univers.id, niveau };
      if (niveau === 'lecture' && request.method !== 'GET' && request.method !== 'HEAD') {
        return reply.code(403).send({ message: 'Ce jeton est en lecture seule.', code: 'lecture_seule' });
      }
    });

    app.decorate('routesInstance', (enregistrer: (porte: FastifyInstance) => void) => enregistrer(scope));

    // The routes of the scope are the registrars it receives (AD-sous-systeme-3): in order, each in this guarded scope.
    for (const enregistrer of api) await enregistrer(scope, app);
  });
}