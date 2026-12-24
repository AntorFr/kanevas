import fastifyStatic from '@fastify/static';
import { join } from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { env } from '../config/env.js';
import type { Compte } from '../services/types.js';
import { lireCompte, modifierCompte, poserEstampilleAdmin } from '../services/comptes.js';
import { resoudreFiche, resoudreUnivers } from '../services/cles.js';
import { introuvable } from '../services/erreurs.js';
import { estMJQuelquePart } from '../services/sons.js';
import { invalide } from '../services/erreurs.js';
import { contenuPublic, rendreApercu } from '../services/markdown.js';
import { exigerRole, resolveurLiens } from '../services/droits.js';
import { resolveurFichiers, resolveurFichiersEnAttente } from '../services/fichiers-lecture.js';
import { MAX_CONTENU_SECTION, validerContenu } from '../services/sections.js';
import {
  decoderSession,
  encoderSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  type Session,
} from '../services/session.js';
import multipart from '@fastify/multipart';
import { registerErreurs } from './erreurs.js';
import { registerCartesRoutes } from './cartes.js';
import { registerSonsRoutes } from './sons.js';
import { registerInstanceSonsRoutes } from './instance-sons.js';
import { peutCreerUnivers } from './univers.js';
import { registerInstanceRoutes, estAdminSession } from './instance.js';
import { registerFichesRoutes } from './fiches.js';
import { registerFichiersRoutes } from './fichiers.js';
import { registerUniversRoutes } from './univers.js';
import { registerSystemesRoutes } from './systemes.js';
import { registerSuiviRoutes } from './suivi.js';
import { registerAssistantRoutes } from './assistant.js';
import { registerAccesApiRoutes } from './acces-api.js';
import { registerHistoriqueRoutes } from './historique.js';
import { registerJetonsRoutes } from './jetons.js';
import { registerOutilsRoutes } from './outils.js';
import { registerPropositionsRoutes } from './propositions.js';
import { adresseLisible, chargerFrontend } from './frontend.js';
import { pageIntrouvable, urlConnexion } from './pages.js';
import { getOidcSettings, type Fournisseur } from '../services/oidc.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** The verified session, or null: absent, forged or pointing to no account all mean "none". */
    session: Session | null;
  }
}

/** The seven brand files served without a session (AD-135), and no other root file. */
export const FICHIERS_MARQUE = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'site.webmanifest',
] as const;

/** Sets the session cookie after an authentication (OIDC callback or stub choice). */
export function ouvrirSession(
  app: FastifyInstance,
  reply: FastifyReply,
  compte: Compte,
  groups: string[],
  fournisseur: Fournisseur = 'principal',
) {
  // Only the main provider's groups count (AD-connexion-5): the second opens a session with none and never
  // touches the admin stamp, or its sign-in would strip the tokens of level « Administrateur ».
  const groupes = fournisseur === 'principal' ? groups : [];
  if (fournisseur === 'principal') {
    // The admin stamp of a token of level « Administrateur » (AD-sons-admin-1): written at every sign-in, null without the group.
    poserEstampilleAdmin(app.db, compte.id, estAdminSession({ groups: groupes, fournisseur }), app.horloge());
  }
  reply.setCookie(SESSION_COOKIE, encoderSession({ id: compte.id, groups: groupes, fournisseur }), {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production' && !env.KANEVAS_STUB,
    signed: true,
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function registerSessionRoutes(app: FastifyInstance) {
  app.decorateRequest('session', null);
  const frontend = chargerFrontend();

  // Resolve the session on every request; the guard below decides what to do without one.
  app.addHook('onRequest', async (request: FastifyRequest) => {
    request.session = null;
    const brut = request.cookies[SESSION_COOKIE];
    if (!brut) return;
    const signe = request.unsignCookie(brut);
    if (!signe.valid || !signe.value) return;
    const session = decoderSession(signe.value);
    if (session && lireCompte(app.db, session.id)) request.session = session;
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { loginUrl: urlConnexion() };
  });

  // Brand files (AD-135): public, before the guard scope — a browser fetches them without the cookie.
  if (frontend) {
    await app.register(async (publics) => {
      await publics.register(fastifyStatic, { root: frontend.racine, serve: false, maxAge: 86_400_000 });
      for (const nom of FICHIERS_MARQUE) {
        publics.get(`/${nom}`, async (_request, reply) => {
          if (nom === 'site.webmanifest') reply.type('application/manifest+json');
          return reply.sendFile(nom);
        });
      }
    });
  }

  // Unknown addresses: /api answers 404 even without a session; elsewhere no session means the sign-in.
  app.setNotFoundHandler(async (request, reply) => {
    const chemin = request.url.split('?')[0]!;
    if (!chemin.startsWith('/api') && !request.session) {
      return reply.redirect(urlConnexion());
    }
    // The components demo page exists only in stub mode (docs/ecrans.md, « Maquettes »): otherwise it is unknown.
    // A numeric screen address leads to its readable one (B-101, AD-146); an unreadable sheet answers like an unknown one.
    if (frontend && request.session && request.method === 'GET') {
      const lisible = adresseLisible(app.db, request.session.id, chemin, request.url.slice(chemin.length));
      if (lisible === 'introuvable') return reply.code(404).type('text/html; charset=utf-8').send(pageIntrouvable());
      if (lisible !== null) return reply.redirect(lisible, 302);
    }
    const demoAbsente = chemin.replace(/\/+$/, '') === '/demo-composants' && !env.KANEVAS_STUB;
    // An address no server route owns is a frontend screen (or its "Page introuvable.", AD-57).
    if (frontend && !demoAbsente && request.method === 'GET' && !chemin.startsWith('/api') && !chemin.startsWith('/assets/')) {
      return reply
        .type('text/html; charset=utf-8')
        .header('cache-control', 'no-cache')
        .send(frontend.index);
    }
    return reply.code(404).type('text/html; charset=utf-8').send(pageIntrouvable());
  });

  // Every route registered in this scope requires a session (AD-15): 401 under /api,
  // a redirect to the sign-in elsewhere.
  await app.register(async (garde) => {
    garde.addHook('onRequest', async (request, reply) => {
      if (request.session) return;
      if (request.url.startsWith('/api')) {
        return reply.code(401).send({ message: 'Non authentifié.' });
      }
      return reply.redirect(urlConnexion());
    });
    registerErreurs(garde);
    // A universe or a sheet is named in a path by its id, its key or a former key (AD-146, B-99, B-100): the handlers
    // below only ever see ids. A reference that names nothing is left as it came: the handler (or the tool's own
    // « not found », which is not ours to change) answers as it always did, « introuvable » for an unknown name.
    garde.addHook('preHandler', async (request) => {
      const p = request.params as Record<string, string> | undefined;
      const modele = request.routeOptions.url ?? '';
      if (!p || !modele.startsWith('/api/univers/:id')) return;
      // A system's space is no universe: its id answers « not found » (AD-151).
      if (/^\d+$/.test(p.id!) && app.db.prepare('SELECT 1 FROM univers WHERE id = ? AND espace_systeme_id IS NOT NULL').get(Number(p.id))) {
        throw introuvable();
      }
      const u = resoudreUnivers(app.db, p.id!);
      if (!u) return;
      p.id = String(u.id);
      if (p.fid !== undefined && modele.startsWith('/api/univers/:id/fiches/:fid')) {
        const f = resoudreFiche(app.db, u.id, p.fid, request.session!.id);
        if (f) p.fid = String(f.id);
      }
    });
    // Uploads are streamed to the service, never buffered: no size cap on the file (AD-65),
    // one file and a couple of small fields per request.
    await garde.register(multipart, {
      limits: { fileSize: Number.MAX_SAFE_INTEGER, files: 1, fields: 16, parts: 18 },
    });
    // Build assets (Vite's `assets/`) sit behind the session guard; every other address falls
    // through to the not-found handler, which serves `index.html`.
    if (frontend) {
      await garde.register(fastifyStatic, {
        root: join(frontend.racine, 'assets'),
        prefix: '/assets/',
        index: false,
      });
    }
    registerGuardedRoutes(garde);
    registerUniversRoutes(garde);
    registerInstanceRoutes(garde);
    registerInstanceSonsRoutes(garde);
    registerFichesRoutes(garde);
    registerFichiersRoutes(garde);
    registerSystemesRoutes(garde);
    registerSuiviRoutes(garde);
    registerCartesRoutes(garde);
    registerSonsRoutes(garde);
    registerAssistantRoutes(garde);
    registerPropositionsRoutes(garde);
    registerAccesApiRoutes(garde);
    registerJetonsRoutes(garde);
    registerHistoriqueRoutes(garde);
    await registerOutilsRoutes(garde);
  });
}

function registerGuardedRoutes(app: FastifyInstance) {
  const vueMoi = (request: FastifyRequest) => {
    const compte = lireCompte(app.db, request.session!.id)!;
    return {
      username: compte.username,
      mail: compte.email,
      pseudo: compte.pseudo,
      nom: compte.nom,
      identifiant: compte.username ?? compte.email,
      groups: request.session!.fournisseur === 'principal' ? request.session!.groups : [],
      fournisseur: request.session!.fournisseur,
      // The label of the provider that opened the session; the stub's own words in stub mode.
      connexion: env.KANEVAS_STUB
        ? 'Mode bouchon'
        : (getOidcSettings(request.session!.fournisseur)?.libelle ?? null),
      limites: { contenuSection: MAX_CONTENU_SECTION },
      mjQuelquePart: estMJQuelquePart(app.db, compte.id),
      peutCreerUnivers: peutCreerUnivers(request.session!),
    };
  };
  app.get('/api/moi', async (request) => vueMoi(request));

  // The account's own three names (AD-connexion-4); a field absent is untouched, null or blank clears it.
  app.patch('/api/moi', async (request) => {
    const corps = (request.body ?? {}) as Record<string, unknown>;
    modifierCompte(app.db, request.session!.id, {
      pseudo: corps.pseudo as string | null | undefined,
      login: corps.login as string | null | undefined,
      mail: corps.mail as string | null | undefined,
    });
    return vueMoi(request);
  });

  // Preview (AD-113): renders what the reading would, reads and writes nothing.
  app.post('/api/apercu', async (request) => {
    const corps = (request.body ?? {}) as Record<string, unknown>;
    const texte = corps.texte;
    if (typeof texte !== 'string') throw invalide('Le texte doit être une chaîne.');
    validerContenu(texte);
    // Optional context, nested under `contexte` or flat in the body: `{nature, univers_id, mode}`.
    const ctx =
      corps.contexte !== null && typeof corps.contexte === 'object'
        ? (corps.contexte as Record<string, unknown>)
        : corps;
    if (ctx.nature !== 'section') return { html: rendreApercu(texte, null) };
    if (!Number.isInteger(ctx.univers_id)) throw invalide("L'univers est requis pour l'aperçu d'une section.");
    const role = exigerRole(app.db, ctx.univers_id as number, request.session!.id);
    const acteur = { compteId: request.session!.id, modeJoueur: ctx.mode === 'joueur' };
    const mj = role === 'mj' && !acteur.modeJoueur;
    // The links resolve against what the preview shows: the public text for a non-GM.
    const liens = resolveurLiens(app.db, ctx.univers_id as number, role, acteur, mj ? texte : contenuPublic(texte));
    // The files resolve like the reading does, so the preview shows an image at its size and placement.
    const lisible = mj ? texte : contenuPublic(texte);
    const fichiers = {
      fichiers: resolveurFichiers(app.db, ctx.univers_id as number, role, acteur, lisible),
      fichiersEnAttente: resolveurFichiersEnAttente(role, acteur),
    };
    return { html: rendreApercu(texte, mj, liens, 'texte', fichiers) };
  });
}
