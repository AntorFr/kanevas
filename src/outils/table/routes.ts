import type { FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';

import { acteur } from '../../routes/fiches.js';
import { dispositionAttachement } from '../../routes/fichiers.js';
import { ErreurService } from '../../services/erreurs.js';
import { lotDeRequete } from '../../services/import-fiches.js';
import type { JetonRequete } from '../../services/jetons.js';
import { listerArtefacts, retirerArtefact } from '../../services/table/artefacts.js';
import { poserDirect } from '../../services/table/direct.js';
import { lireElements, poserElements, retirerElement, type LotElements, type PorteurElements } from '../../services/table/elements.js';
import { lecteurDe, lireEtats } from '../../services/table/etats.js';
import { fermerFluxSeances, signaler, suivreSeance } from '../../services/table/flux.js';
import { exigerPreparation, lireCorps, refusChamp, REFUS_PREPARATION } from '../../services/table/gardes.js';
import { lireAnnexe, lireJournalJoueur, lireJournalMj, listerAnnexes, listerOrphelins, reglerAnnexe } from '../../services/table/journal.js';
import { jouer } from '../../services/table/jouer.js';
import { lireJeu, lireVersions, lireVue, ouvrirMediaVue } from '../../services/table/lecture-jeu.js';
import { lireManques } from '../../services/table/manques.js';
import { moteurSeance } from '../../services/table/moteur.js';
import { lirePreparation, lireReserve } from '../../services/table/preparation.js';
import {
  confierParticipant, lireSeance, listerSeances, poserParticipants, poserScenarios, poserScenes, poserSeance, supprimerSeance,
} from '../../services/table/seances.js';
import type { Acteur } from '../../services/types.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import { enregistrerArtefacts } from './routes-artefacts.js';
import { enregistrerHorsLigne } from './routes-hors-ligne.js';
import { enregistrerReport } from './routes-report.js';
import { schemaEtatsDemande, schemaJournalRegler } from './seance/portes.js';

const RACINE = '/api/univers/:id/outils/table';

/** The query of the list of the sessions: the cursor of the page before. */
const schemaListeDemande = z.strictObject({ curseur: z.string().max(200).optional() });

const entier = (v: unknown): number => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : NaN);

/**
 * The door a registration serves, as the battle map's (AD-battlemap-api-1): the session door passes the screen's values, the
 * token door its own. Handlers, body readers and refusals are the same code; only the door differs.
 */
export interface Porte {
  /** The address prefix, with `:id` for the universe; the routes of the tool `table/seance` go under `<racine>/seance`. */
  racine: string;
  /** The preHandler of a tool: the C-5 guard on the session door, the availability guard on the token door. */
  garde: (cle: string) => preHandlerHookHandler;
  acteur: (request: FastifyRequest) => Acteur;
  universId: (request: FastifyRequest) => number;
  /** True on the token door. */
  jeton?: boolean;
}

/** The session door of the screens. */
export const porteSession = (garde: (cle: string) => preHandlerHookHandler): Porte => ({
  racine: RACINE,
  garde,
  acteur: (request) => acteur(request),
  universId: (request) => entier((request.params as { id: string }).id),
});

/** A batch of elements holds 500 of them: more than the default ceiling of a body, on both doors. */
const MAX_CORPS_ELEMENTS = 8 * 1024 * 1024;

/** The settings of one drawing, sent several times a second: a frame, a region drawn by a finger. */
const MAX_CORPS_DIRECT = 64 * 1024;

/** The refusals of a door that have a status of their own; the others keep the one of their service code (`src/routes/erreurs.ts`). */
const STATUTS: Record<string, number> = { [REFUS_PREPARATION.emportee]: 423 };

type Requete = FastifyRequest;

/**
 * The routes of the module `table`, thin over `src/services/table/`, laid once for the session door (the module's `routes`)
 * and once for the token door (`src/routes/import-table.ts`). Their paths and their shapes are `ROUTES_SEANCE` in
 * `./seance/portes.ts`: a service reads the body AS RECEIVED, with the schema named there.
 *
 * - What a reader may not see does not exist for them: `introuvable` is the answer of an address nobody laid.
 * - The commands are open to a GM outside player mode only. The service knows how to judge a player (§ 10.3); the door is not
 *   open to them yet. They are laid on the session door ALONE: a token prepares a session, it never plays one. What the app
 *   plays without the server comes back by the upload, under its lease.
 * - Every write says that the session may have changed, once it is written (`signaler`): the stream then decides who is told.
 */
export function enregistrerTable(app: FastifyInstance, porte: Porte): void {
  const racine = `${porte.racine}/seance`;
  const db = app.db;
  /** Who asks, and where. */
  const de = (request: Requete): [Acteur, number] => [porte.acteur(request), porte.universId(request)];
  const p = (request: Requete, nom: string): string => (request.params as Record<string, string>)[nom]!;
  const cle = (request: Requete): string => p(request, 'cle');
  const affichage = (request: Requete): boolean => (request.query as Record<string, unknown>).role === 'affichage';

  const proteger = (fn: (request: Requete, reply: FastifyReply) => unknown) => async (request: Requete, reply: FastifyReply): Promise<unknown> => {
    try {
      return await fn(request, reply);
    } catch (e) {
      if (!(e instanceof ErreurService)) throw e;
      if (e.code === 'introuvable') return reply.callNotFound();
      const statut = STATUTS[e.detail ?? ''] ?? (e.index === undefined ? undefined : e.code === 'conflit' ? 409 : 400);
      if (statut === undefined) throw e;
      // The rank of the command, or of the element, that was refused: whoever sent a batch needs it to correct one.
      return reply.code(statut).send({
        message: e.message, code: e.detail ?? e.code, ...(e.champ === undefined ? {} : { champ: e.champ }), ...(e.index === undefined ? {} : { index: e.index }),
      });
    }
  };
  const garde = { preHandler: porte.garde(CLE_SOCLE_SEANCE), config: { portee: 'outil' as const, outil: CLE_SOCLE_SEANCE } };
  const poser = (method: 'GET' | 'PUT' | 'POST' | 'DELETE', chemin: string, fn: (request: Requete, reply: FastifyReply) => unknown, plus: { bodyLimit?: number; exposeHeadRoute?: boolean } = {}): void => {
    app.route({ method, url: `${racine}${chemin}`, ...garde, ...plus, handler: proteger(fn) });
  };
  const lire = (chemin: string, fn: (request: Requete, reply: FastifyReply) => unknown): void => poser('GET', chemin, fn);
  /** A write: what it answers, then the signal. `seance` says whether it touches one session, or any of the universe. */
  const ecrire = (method: 'PUT' | 'POST' | 'DELETE', chemin: string, fn: (request: Requete) => unknown, plus: { seance?: false; bodyLimit?: number } = {}): void => {
    const { seance, ...options } = plus;
    poser(method, chemin, (request, reply) => {
      const reponse = fn(request);
      signaler(porte.universId(request), seance === false ? undefined : cle(request));
      return reponse === undefined ? reply.code(204).send() : reponse;
    }, options);
  };

  // ---- The sessions, and what they are made of.

  lire('/seances', (request) => listerSeances(db, ...de(request), lireCorps(schemaListeDemande, request.query).curseur));
  lire('/seances/:cle', (request) => lireSeance(db, ...de(request), cle(request)));
  ecrire('PUT', '/seances/:cle', (request) => poserSeance(db, ...de(request), cle(request), request.body));
  ecrire('DELETE', '/seances/:cle', (request) => supprimerSeance(db, ...de(request), cle(request)));
  ecrire('PUT', '/seances/:cle/scenarios', (request) => poserScenarios(db, ...de(request), cle(request), request.body));
  ecrire('PUT', '/seances/:cle/scenes', (request) => poserScenes(db, ...de(request), cle(request), request.body));
  ecrire('PUT', '/seances/:cle/participants', (request) => poserParticipants(db, ...de(request), cle(request), request.body));
  ecrire('PUT', '/seances/:cle/participants/:participant/confie', (request) =>
    confierParticipant(db, ...de(request), cle(request), p(request, 'participant'), request.body));

  // ---- The elements, of a scenario and of a session: the same three doors.

  /** The batch of the import a write is counted in (`?lot=`): a batch belongs to a token, the screen has none. */
  const lot = (request: Requete): LotElements | null => {
    const lotId = lotDeRequete((request.query as Record<string, unknown>).lot);
    if (lotId === null) return null;
    if (!porte.jeton) throw refusChamp('lot_invalide', 'lot', 'Un lot d’import ne s’écrit que par un jeton.');
    return { jeton: request.jeton as JetonRequete, lotId };
  };
  const porteurs = [
    { chemin: '/scenarios/:fiche', porteur: (request: Requete): PorteurElements => ({ scenario: p(request, 'fiche') }), seance: false as const },
    { chemin: '/seances/:cle', porteur: (request: Requete): PorteurElements => ({ seance: cle(request) }) },
  ];
  for (const { chemin, porteur, ...ou } of porteurs) {
    lire(`${chemin}/elements`, (request) => lireElements(db, ...de(request), porteur(request)));
    ecrire('PUT', `${chemin}/elements`, (request) => poserElements(db, ...de(request), porteur(request), request.body, lot(request)), { ...ou, bodyLimit: MAX_CORPS_ELEMENTS });
    ecrire('DELETE', `${chemin}/elements/:element`, (request) => retirerElement(db, ...de(request), porteur(request), p(request, 'element')), ou);
  }

  // ---- The preparation read whole, and the displays.

  lire('/seances/:cle/preparation', (request) => lirePreparation(db, ...de(request), cle(request)));
  lire('/seances/:cle/reserve', (request) => lireReserve(db, ...de(request), cle(request)));
  lire('/seances/:cle/manques', (request) => lireManques(db, ...de(request), cle(request)));
  lire('/artefacts', (request) => listerArtefacts(db, ...de(request)));
  ecrire('DELETE', '/artefacts/:cle', (request) => retirerArtefact(db, ...de(request), cle(request)), { seance: false });

  // ---- The play: what a page opens with, the states, the journal.

  lire('/seances/:cle/jeu', (request) => lireJeu(db, ...de(request), cle(request)));
  lire('/seances/:cle/etats', (request) => {
    const { espaces } = lireCorps(schemaEtatsDemande, request.query);
    return { etats: lireEtats(db, moteurSeance, ...de(request), cle(request), espaces?.split(',')) };
  });
  lire('/seances/:cle/versions', (request) => lireVersions(db, ...de(request), cle(request)));
  lire('/seances/:cle/journal', (request) => {
    const [acteur, universId] = de(request);
    const { mj } = lecteurDe(db, moteurSeance, acteur, universId, cle(request));
    return (mj ? lireJournalMj : lireJournalJoueur)(db, moteurSeance, acteur, universId, cle(request), request.query);
  });
  lire('/seances/:cle/journaux', (request) => listerAnnexes(db, moteurSeance, ...de(request), cle(request)));
  lire('/seances/:cle/journaux/:journal', (request) => lireAnnexe(db, moteurSeance, ...de(request), cle(request), entier(p(request, 'journal'))));
  ecrire('PUT', '/seances/:cle/journaux/:journal/regle', (request) => {
    // Whether the journal exists is told first: a body is judged only for whoever may write.
    const [acteur, universId] = de(request);
    exigerPreparation(db, acteur, universId);
    return reglerAnnexe(db, moteurSeance, acteur, universId, cle(request), entier(p(request, 'journal')), lireCorps(schemaJournalRegler, request.body).regle);
  });
  lire('/orphelins', (request) => listerOrphelins(db, ...de(request)));

  // ---- What the table sees.

  lire('/seances/:cle/vue', (request) => lireVue(db, ...de(request), cle(request), affichage(request)));
  lire('/seances/:cle/vue/medias/:jeton', async (request, reply) => {
    const f = await ouvrirMediaVue(db, ...de(request), cle(request), p(request, 'jeton'));
    // The token does not follow the file: replaced under the same key, it must not come back from a cache. The rest is as in the
    // route of the library (`src/routes/fichiers.ts`): only a picture is shown, anything else is taken as a file.
    reply.header('X-Content-Type-Options', 'nosniff').header('Content-Security-Policy', "default-src 'none'; sandbox")
      .header('Cache-Control', 'private, no-store').header('Content-Length', f.taille);
    if (f.type.startsWith('image/')) return reply.type(f.type).header('Content-Disposition', 'inline').send(f.flux);
    return reply.type('application/octet-stream').header('Content-Disposition', dispositionAttachement(f.nom)).send(f.flux);
  });

  // Laying a display, and the bytes of its archive in their isolated frame.
  enregistrerArtefacts(app, porte, { signaler });

  // The package, the lease, the freshness and the upload: on both doors, the app takes a session away by token.
  enregistrerHorsLigne(app, porte, { moteur: moteurSeance, signaler });
  enregistrerReport(app, porte, { moteur: moteurSeance, signaler });

  // What follows is a matter of the screens: to play, and to be told at once (as AD-battlemap-api-6; a script reads `…/versions`).
  if (porte.jeton) return;
  ecrire('POST', '/seances/:cle/commandes', (request) => {
    const [acteur, universId] = de(request);
    exigerPreparation(db, acteur, universId);
    return jouer(db, moteurSeance, acteur, universId, cle(request), request.body, { porte: 'ecran' });
  });
  ecrire('PUT', '/seances/:cle/direct', (request) => poserDirect(db, ...de(request), cle(request), request.body), { bodyLimit: MAX_CORPS_DIRECT });
  // Before the server waits for its connections to end (`onClose` comes after that wait): an open stream would hold the stop.
  app.addHook('preClose', async () => fermerFluxSeances());
  poser('GET', '/seances/:cle/flux', (request, reply) => {
    const sortie = reply.raw;
    const suivi = suivreSeance(db, ...de(request), cle(request), affichage(request), {
      ecrire: (octets) => { sortie.write(octets); }, fermer: () => { if (!sortie.writableEnded) sortie.end(); },
    });
    reply.hijack();
    sortie.writeHead(200, {
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive',
    });
    sortie.write('retry: 3000\n\n');
    request.raw.on('close', suivi.liberer);
    sortie.on('close', suivi.liberer);
    suivi.commencer();
  }, { exposeHeadRoute: false });
}
