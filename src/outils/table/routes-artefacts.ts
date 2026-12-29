import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';

import { ErreurService } from '../../services/erreurs.js';
import { accessible } from '../../services/outils.js';
import {
  deposerArtefact, lireFichierArtefact, trouverFichierArtefact, type DemandeFichierArtefact, type FichierLu,
} from '../../services/table/artefacts.js';
import type { Acteur } from '../../services/types.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import { brancherDepotArtefact } from './assistant.js';
import type { Porte } from './routes.js';

/**
 * The routes of the animated displays (session model § 7.7, AD-seance-5): laying one, and the bytes of its archive.
 *
 * A display runs in a frame with no origin of its own. Such a frame sends no session cookie with the files beside its page, and
 * a module or a font asks for them as another site would: a route guarded by the session answers 401 to all of them. So the
 * session door does not serve the bytes: it checks who asks, then REDIRECTS the frame to an open address that carries its own
 * right, a signed ticket. The files beside the page resolve on that address by themselves.
 *
 * | Route | Answer |
 * |---|---|
 * | `PUT /artefacts/:cle` | the display laid (`schemaArtefactPoser` → `schemaArtefactLu`) |
 * | `GET /artefacts/:cle/fichiers/*` | one file, for the GM: a redirect on the session door, the bytes on the token door |
 * | `GET /seances/:cle/vue/artefacts/:artefact/*` | the same, for whoever watches the view, only while the view shows this display |
 * | `GET /api/affichages/:billet/*` | the bytes, for whoever holds a ticket whose account STILL has the right |
 *
 * An address that ends at the display (`…/fichiers/`, `…/artefacts/<key>/`) leads to its page of entry.
 */

/** The open address of the displays. */
export const RACINE_AFFICHAGES = '/api/affichages';

/**
 * What a file of a display is served with. `source` is where its files come from: `'self'` on the site, the scheme of the app in
 * the app (`'self'` matches nothing there for a frame without an origin: checked in WebKit, AD-seance-5).
 */
export const politiqueArtefact = (source = "'self'"): string => [
  // Whatever way the file is opened, it has no origin: neither the page, nor its storage, nor its cookies.
  'sandbox allow-scripts', "default-src 'none'",
  `script-src ${source} 'unsafe-inline'`, `style-src ${source} 'unsafe-inline'`, `img-src ${source} data: blob:`, `font-src ${source} data:`,
  // It says and asks nothing outside: what it knows of the session comes by message.
  "connect-src 'none'", "form-action 'none'", "base-uri 'none'", `frame-ancestors ${source}`,
].join('; ');

const ENTETES: Readonly<Record<string, string>> = {
  'Content-Security-Policy': politiqueArtefact(),
  'X-Content-Type-Options': 'nosniff',
  // A module, a font or a picture for a canvas is asked with `Origin: null`. The address is the right: no cookie counts here.
  'Access-Control-Allow-Origin': '*',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'private, no-cache',
};

function servir(request: FastifyRequest, reply: FastifyReply, f: FichierLu): FastifyReply {
  const marque = `"${f.sha256}"`;
  reply.headers(ENTETES).header('ETag', marque);
  if (request.headers['if-none-match'] === marque) return reply.code(304).send();
  return reply.type(/^(text\/|application\/json)/.test(f.type) ? `${f.type}; charset=utf-8` : f.type).send(f.octets);
}

// ---- The ticket.

const TRANCHE_MS = 6 * 3600 * 1000;
/** What a ticket says: for whom, which display, from which door, until when. It gives no right: it names whose rights are read again. */
const schemaBillet = z.strictObject({
  affichage: z.string().min(1).max(64), univers: z.int().positive(), compte: z.int().positive(), joueur: z.literal(true).optional(),
  seance: z.string().min(1).max(64).optional(), fin: z.int().positive(),
});

/** A ticket good for 6 to 12 hours. It is the same all along a period of 6 hours, so that a display opened again comes from the cache. */
function signerBillet(app: FastifyInstance, acteur: Acteur, universId: number, d: DemandeFichierArtefact): string {
  const billet: z.infer<typeof schemaBillet> = {
    affichage: d.cle, univers: universId, compte: acteur.compteId, ...(acteur.modeJoueur ? { joueur: true } : {}),
    ...(d.seance === undefined ? {} : { seance: d.seance }), fin: (Math.floor(app.horloge().getTime() / TRANCHE_MS) + 2) * TRANCHE_MS,
  };
  // The signature is written so that it holds in a path: a proxy may read `%2F` as a slash.
  return app.signCookie(Buffer.from(JSON.stringify(billet)).toString('base64url')).replaceAll('+', '-').replaceAll('/', '_');
}

/** What a ticket says, `null` when it was not signed here, says something else or is over. */
function lireBillet(app: FastifyInstance, texte: string): z.infer<typeof schemaBillet> | null {
  const point = texte.indexOf('.');
  if (point < 0) return null;
  const signe = app.unsignCookie(texte.slice(0, point) + texte.slice(point).replaceAll('-', '+').replaceAll('_', '/'));
  if (!signe.valid || !signe.value) return null;
  try {
    const lu = schemaBillet.safeParse(JSON.parse(Buffer.from(signe.value, 'base64url').toString('utf8')));
    return lu.success && lu.data.fin > app.horloge().getTime() ? lu.data : null;
  } catch {
    return null;
  }
}

const adresse = (racine: string, chemin: string): string => `${racine}/${chemin.split('/').map(encodeURIComponent).join('/')}`;
const chemin = (request: FastifyRequest): string => (request.params as Record<string, string>)['*'] ?? '';

/**
 * The open route of the bytes, OUTSIDE the session guard (an exception to AD-15, AD-seance-5): registered by the application among
 * its `ouvertes`. Everything that is wrong is the answer of an address nobody laid.
 */
export function registerAffichagesRoutes(app: FastifyInstance): void {
  app.get(`${RACINE_AFFICHAGES}/:billet/*`, (request, reply) => {
    const billet = lireBillet(app, (request.params as { billet: string }).billet);
    if (!billet) return reply.callNotFound();
    const acteur: Acteur = { compteId: billet.compte, ...(billet.joueur ? { modeJoueur: true } : {}) };
    try {
      // The rights of the account NOW: a tool closed, a member gone, another picture on the screen, and the ticket opens nothing.
      if (!accessible(app.db, acteur, billet.univers, CLE_SOCLE_SEANCE)) return reply.callNotFound();
      return servir(request, reply, lireFichierArtefact(app.db, acteur, billet.univers, { cle: billet.affichage, seance: billet.seance }, chemin(request)));
    } catch (e) {
      if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
      throw e;
    }
  });
}

/** What the routes need of whoever lays them. */
export interface OptionsArtefacts {
  /** Told once a display was laid: any session of the universe may show it. */
  signaler?(universId: number): void;
}

/** The routes of the displays of one door, beside those of `routes.ts`. */
export function enregistrerArtefacts(app: FastifyInstance, porte: Porte, { signaler }: OptionsArtefacts = {}): void {
  const { db } = app;
  const racine = `${porte.racine}/seance`;
  const garde = { preHandler: porte.garde(CLE_SOCLE_SEANCE), config: { portee: 'outil' as const, outil: CLE_SOCLE_SEANCE } };
  const p = (request: FastifyRequest, nom: string): string => (request.params as Record<string, string>)[nom]!;
  const proteger = (fn: (request: FastifyRequest, reply: FastifyReply) => unknown) => async (request: FastifyRequest, reply: FastifyReply): Promise<unknown> => {
    try {
      return await fn(request, reply);
    } catch (e) {
      if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
      throw e;
    }
  };

  // The same service behind the tool of an agent: it is offered once the routes are laid.
  brancherDepotArtefact(deposerArtefact);
  app.put(`${racine}/artefacts/:cle`, { ...garde, handler: proteger((request) => {
    const universId = porte.universId(request);
    const lu = deposerArtefact(db, porte.acteur(request), universId, p(request, 'cle'), request.body);
    signaler?.(universId);
    return lu;
  }) });

  const fichier = (chemins: string, demande: (request: FastifyRequest) => DemandeFichierArtefact): void => {
    app.get(`${racine}${chemins}`, { ...garde, handler: proteger((request, reply) => {
      const [acteur, universId, d] = [porte.acteur(request), porte.universId(request), demande(request)];
      const range = trouverFichierArtefact(db, acteur, universId, d, chemin(request));
      // By token, no frame: the bytes, at this very address. No path leads to the page of entry, as in a browser.
      if (porte.jeton) {
        if (chemin(request) === '') return reply.redirect(adresse('.', range.chemin), 302);
        return servir(request, reply, lireFichierArtefact(db, acteur, universId, d, range.chemin));
      }
      reply.header('Cache-Control', 'no-store').header('Referrer-Policy', 'no-referrer');
      return reply.redirect(adresse(`${RACINE_AFFICHAGES}/${signerBillet(app, acteur, universId, d)}`, range.chemin), 302);
    }) });
  };
  fichier('/artefacts/:cle/fichiers/*', (request) => ({ cle: p(request, 'cle') }));
  fichier('/seances/:cle/vue/artefacts/:artefact/*', (request) => ({ cle: p(request, 'artefact'), seance: p(request, 'cle') }));
}
