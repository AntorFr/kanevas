import { randomBytes } from 'node:crypto';

import type { Db } from '../../db/db.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import { appliquerLot, lecture, type Applique, type Auteur, type Seance } from '../../outils/table/seance/appliquer.js';
import { bascules, estLue, type Ligne, type LigneLue } from '../../outils/table/seance/compter.js';
import { REFUS_JOUEUR, type CommandeEnvoyee, type ElementLu, type Hasard, type ModuleSeance, type Refus } from '../../outils/table/seance/contrat.js';
import type { Ecart } from '../../outils/table/seance/ecarts.js';
import { MODULE_SOCLE, PLUME_SERVEUR, type PorteActeur } from '../../outils/table/seance/entree.js';
import { assemblerRegles, type DecideurSocle, type Regles } from '../../outils/table/seance/frontiere.js';
import type { StatutSeance } from '../../outils/table/seance/paquet.js';
import { ecartsRafraichir } from '../../outils/table/seance/socle.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { schemaLotCommandes, schemaLotCommandesJoueur, type LotReponse } from '../../outils/table/seance/portes.js';
import { roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable, refuse } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { contributionsActives } from './gardes.js';
import {
  lecteurDe, lireDocuments, rangerDocuments, suivreParticipants, suivreStatut, type LigneSeance, type Moteur,
} from './etats.js';
import {
  dernierN, journalDeSeance, lireJournalSeance, ouvrirJournal, rangeesDuGeste, rangerSuiteDuJournal, type LigneARanger, type Rangement,
} from './journal.js';

/**
 * The cycle of a command on the server (session model § 5.1, § 11.5): the batch received goes to the core, and what the core
 * decided is filed in ONE transaction, the entries with the states they lead to; or nothing is written at all.
 *
 * Whoever follows the session is told AFTER the transaction, never inside it: a subscriber that reads again would read a base
 * that may still fall back.
 */

/** The server's chance: 48 bits out of the system's generator, and names of 12 letters and digits. */
export const HASARD_SERVEUR: Hasard = {
  reel: () => randomBytes(6).readUIntBE(0, 6) / 2 ** 48,
  cle: () => Array.from(randomBytes(12), (o) => (o % 32).toString(32)).join(''),
};

/** What a batch changed, handed to whoever follows the session once it is written (§ 8.3). NEVER sent as it is: it holds what the players may not see. */
export interface Annonce {
  universId: number;
  seance: LigneSeance;
  statut: StatutSeance;
  /** The session before and after: a reader's own view is compared, print against print, before a player is told anything. */
  avant: Seance;
  apres: Seance;
  lignes: readonly LigneLue[];
  /** The new version of every document touched, by space. */
  versions: Record<string, number>;
}

/** The answer to a batch: what a GM reads, or the only thing a player ever learns (§ 10.3). */
export type ReponseLot = LotReponse | { ok: true };

/** Where a batch comes from, and what goes with it. */
export interface OptionsLot {
  /** The door, written in each entry. The screen's when absent. */
  porte?: PorteActeur;
  /** Told once the batch is written; not for a batch that was only answered again. */
  annoncer?(a: Annonce): void;
}

const refusJoueur = (): ErreurService => new ErreurService('refuse', 'Cette action n’est pas possible.', REFUS_JOUEUR);
/** A refusal of play, for a GM: its code in `detail`, its reason, the field at fault, the rank of the command (`index`). */
const refusDuJeu = (r: Refus, commande?: number): ErreurService =>
  new ErreurService(r.code === 'page_perimee' ? 'conflit' : 'invalide', r.raison, r.code, r.champ, commande);
export const seanceEmportee = (): ErreurService => new ErreurService('conflit', 'La séance est emportée sur un appareil : elle ne se joue pas ici.', 'seance_emportee');
const seancePerimee = (): ErreurService => new ErreurService('conflit', 'La séance a changé depuis que vous l’avez lue.', 'seance_perimee');

/** Whether a device holds the pen of a session (§ 11.1): nothing of the play is then written here. */
export const estEmportee = (db: Db, seanceId: number): boolean =>
  db.prepare("SELECT 1 FROM seance_baux WHERE seance_id = ? AND statut = 'actif'").get(seanceId) !== undefined;

/** The commands of a batch with those a gesture gathers. */
const aPlat = (commandes: readonly CommandeEnvoyee[]): CommandeEnvoyee[] => commandes.flatMap((c) =>
  (c.sorte === `${MODULE_SOCLE}:geste` && Array.isArray(c.donnees.commandes) ? [c, ...(c.donnees.commandes as CommandeEnvoyee[])] : [c]));

/**
 * What the status of the session allows (§ 1.1). The core does not know the status: it only knows whether the thread exists. A
 * closed session is read, reported and reopened, never played; the report has its own door, which writes the sheets too.
 */
function refusDuStatut(statut: StatutSeance, commandes: readonly CommandeEnvoyee[]): Refus | null {
  let courant = statut;
  for (const { sorte } of aPlat(commandes)) {
    if (sorte === `${MODULE_SOCLE}:rouvrir`) {
      if (courant !== 'close') return { code: 'seance_non_close', raison: 'La séance n’est pas close.' };
      courant = 'ouverte';
    } else if (courant === 'close' && sorte !== `${MODULE_SOCLE}:reporter`) {
      return { code: 'seance_close', raison: 'La séance est close : rouvrez-la pour y jouer.' };
    } else if (sorte === `${MODULE_SOCLE}:clore`) courant = 'close';
  }
  return null;
}

/** What a play gives to file: what `appliquerLot` returns, or what `recevoir` does for an entry brought back. */
export interface AMettre { avant: Seance; apres: Seance; lignes: readonly LigneARanger[]; touches: Iterable<string>; compteChange: boolean }

/**
 * Files a play, whole: the rows, the projections, the durable actions, the documents, the participants, the status. The ONLY
 * writer of the states of a session, for a batch played here as for entries brought back by a device. Called inside
 * the caller's transaction; it decides nothing and checks no right.
 */
export function rangerJeu(db: Db, seance: LigneSeance, d: AMettre, r: Rangement): StatutSeance {
  const { id } = ouvrirJournal(db, seance, r.recuLe);
  rangerSuiteDuJournal(db, id, d.apres.journal, d.lignes, d.compteChange, r);
  const touches = new Set(d.touches);
  rangerDocuments(db, seance.id, d.apres.etats, touches, r.recuLe);
  if (touches.has('fil')) suivreParticipants(db, seance.id, d.apres.etats, r.recuLe);
  return suivreStatut(db, seance, d.apres.journal, r.compteId, r.recuLe);
}

/** The session as it is filed: its documents and its whole journal. */
export const lireSeance = (db: Db, seance: LigneSeance): Seance =>
  ({ etats: lireDocuments(db, seance.id), journal: lireJournalSeance(db, journalDeSeance(db, seance.id)?.id) });

const entreesVues = (lignes: readonly LigneLue[]): LotReponse['entrees'] => lignes.map(({ rang, entree, public: part }) => ({ rang, entree, public: part }));
const versionsDe = (s: Seance, touches: Iterable<string>): Record<string, number> =>
  Object.fromEntries([...new Set(touches)].flatMap((e) => (s.etats[e] ? [[e, s.etats[e].version]] : [])));

/**
 * The answer to a gesture already played (§ 11.5): its entries, and the documents it touched at the version they have TODAY. The
 * spaces are found again from the journal: those its deltas write, and those where it changed what counts.
 */
function repondreEncore(s: Seance, rangs: readonly number[]): LotReponse {
  const debut = rangs[0]!;
  const fin = rangs.at(-1)!;
  const lignes = s.journal.filter((l): l is LigneLue => estLue(l) && l.rang >= debut && l.rang <= fin);
  const jusque = (rang: number): readonly Ligne[] => s.journal.filter((l) => l.rang <= rang);
  const touches = [
    ...lignes.flatMap((l) => l.entree.ecarts.map((e) => e.espace)),
    ...bascules(jusque(debut - 1), jusque(fin)).flatMap((b) => b.ecarts.map((e) => e.espace)),
    ...lignes.flatMap((l) => (l.entree.sorte === `${MODULE_SOCLE}:remettre` ? l.entree.donnees.espaces as string[] : [])),
  ];
  return { entrees: entreesVues(lignes), versions: versionsDe(s, touches) };
}

/**
 * Plays a batch inside the transaction of the caller, and gives the answer with what is to be announced ONCE THAT TRANSACTION IS
 * WRITTEN (`null` when the gesture was only answered again). `jouer` is this in a transaction of its own; the report
 * (§ 4.5), which writes a sheet in the same one, calls this with `reporter: true`.
 */
export function jouerDedans(
  db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, lot: unknown, options: { porte?: PorteActeur; reporter?: boolean } = {},
): { reponse: ReponseLot; annonce: Annonce | null } {
  const { seance, mj, tenus } = lecteurDe(db, moteur, acteur, universId, cle);
  const lu = (mj ? schemaLotCommandes : schemaLotCommandesJoueur).safeParse(lot);
  if (!lu.success) {
    const i = lu.error.issues[0]!;
    throw mj ? new ErreurService('invalide', i.message, 'lot_invalide', `/${i.path.join('/')}`) : refusJoueur();
  }
  const { geste } = lu.data;
  const commandes = lu.data.commandes as readonly CommandeEnvoyee[];
  const avant = lireSeance(db, seance);

  // Before anything that may have changed since: a gesture already played is answered, even if the session was closed or taken away.
  const journal = journalDeSeance(db, seance.id);
  const deja = journal ? rangeesDuGeste(db, journal.id, acteur.compteId, geste) : [];
  if (deja.length > 0) return { reponse: mj ? repondreEncore(avant, deja) : { ok: true }, annonce: null };

  if (estEmportee(db, seance.id)) throw mj ? seanceEmportee() : refusJoueur();
  const nonStatut = refusDuStatut(seance.statut, commandes);
  if (nonStatut) throw mj ? refusDuJeu(nonStatut) : refusJoueur();
  if (options.reporter !== true && aPlat(commandes).some((c) => c.sorte === `${MODULE_SOCLE}:reporter`)) {
    throw mj ? refusDuJeu({ code: 'commande_reservee', raison: 'Le report s’écrit par sa propre porte.' }) : refusJoueur();
  }
  const attendus = 'attendus' in lu.data ? lu.data.attendus ?? {} : {};
  for (const [espace, version] of Object.entries(attendus)) if (avant.etats[espace]?.version !== version) throw seancePerimee();

  const le = moteur.maintenant?.() ?? new Date().toISOString();
  const auteur: Auteur = { compte: acteur.compteId, role: mj ? 'mj' : 'joueur', porte: options.porte ?? 'ecran', tenus: tenus.map((t) => t.cle) };
  const regles = moteur.regles(db, acteur, seance);
  const r = appliquerLot(avant, regles, auteur, commandes, {
    plume: PLUME_SERVEUR, dernierN: journal ? dernierN(db, journal.id, PLUME_SERVEUR) : 0, le, hasard: moteur.hasard ?? HASARD_SERVEUR,
    apport: mj ? moteur.apport?.(db, acteur, seance, avant, commandes, regles) : undefined,
  });
  if ('refus' in r) throw mj ? refusDuJeu(r.refus, r.commande) : refusJoueur();
  const applique: Applique = r;
  const statut = rangerJeu(db, seance, {
    avant, apres: applique.seance, lignes: applique.lignes.map((ligne) => ({ ligne })), touches: applique.touches, compteChange: applique.compteChange,
  }, { compteId: acteur.compteId, geste, recuLe: le });
  const versions = versionsDe(applique.seance, applique.touches);
  return {
    reponse: mj ? { entrees: entreesVues(applique.lignes), versions } : { ok: true },
    annonce: { universId, seance, statut, avant, apres: applique.seance, lignes: applique.lignes, versions },
  };
}

/**
 * Plays a batch of commands on a session, all or nothing (§ 5.1, § 11.5). `lot` is the body AS RECEIVED.
 *
 * - `introuvable`: whoever may not read the session learns nothing of it.
 * - A player learns `{ ok: true }` or the one refusal `refuse`, whatever the reason.
 * - A GM learns `seance_emportee` (a device holds the lease), `seance_perimee` (an expected version no longer holds), or the
 *   refusal of the play: its code in `detail`, the rank of the command in `index`.
 * - `FauteModule` goes through: a module broke its contract. The door answers 500, logs its code, and tells nobody why.
 */
export function jouer(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, lot: unknown, options: OptionsLot = {}): ReponseLot {
  const { reponse, annonce } = db.transaction(() => jouerDedans(db, moteur, acteur, universId, cle, lot, options)).immediate();
  if (annonce) options.annoncer?.(annonce);
  return reponse;
}

// ---- The rules, from the active tools (§ 9.2).

/** What the core of the session brings to its own engine. */
export interface SocleDuMoteur {
  /** Reads the preparation of a session, once per batch: the module of the thread closed over it, and its elements by key. */
  preparer(db: Db, acteur: Acteur, seance: LigneSeance): { fil: ModuleSeance; element(cle: string): ElementLu | undefined };
  /** Decides the kinds of the core that are ordinary decisions on the thread. */
  decideur?: DecideurSocle;
  apport?: Moteur['apport'];
  phrase?: Moteur['phrase'];
}

/**
 * The rules of a session are built with the eyes of a GM, whoever plays or reads: a catalogue read for a player lacks what is hidden
 * from them, and the figures of a sheet that holds it would be false. The GM who asks, else the one who opened the session
 * if they still lead, else the first GM of the universe. Nothing of it goes to a player: what they receive is built apart.
 */
function auxYeuxDuMj(db: Db, acteur: Acteur, seance: LigneSeance): Acteur {
  const role = roleDe(db, seance.univers_id, acteur.compteId);
  if (role && vueMJ(role, acteur)) return acteur;
  const mj = db.prepare("SELECT compte_id AS id FROM membres WHERE univers_id = ? AND role = 'mj' ORDER BY compte_id IS ? DESC, rowid LIMIT 1")
    .get(seance.univers_id, seance.mj_id) as { id: number } | undefined;
  return mj ? { compteId: mj.id } : acteur;
}

/**
 * The `apport` of `table/socle:rafraichir` (§ 4.3), `undefined` when the batch holds no such command: the durable sheet of each
 * participant named is read again by its tool (`amorcer`, with the eyes of a GM), and the tool itself turns it into deltas
 * (`ContributionSeance.rafraichir`, through `ecartsRafraichir` of the core). An improvised participant has no sheet, and a
 * tool that provides no `rafraichir` has nothing to read again: both are skipped. A sheet that no longer reads refuses the
 * gesture (`fiche_illisible`), naming the participant.
 */
export function apportRafraichir(
  db: Db, demandeur: Acteur, seance: LigneSeance, lue: Seance, commandes: readonly CommandeEnvoyee[], regles: Regles,
  outils: readonly ContributionSeance[] = contributionsActives(db, seance.univers_id).map((o) => o.seance),
): Ecart[] | undefined {
  const commande = aPlat(commandes).find((c) => c.sorte === `${MODULE_SOCLE}:rafraichir`);
  if (!commande) return undefined;
  const acteur = auxYeuxDuMj(db, demandeur, seance);
  const l = lecture(lue.etats, regles, MODULE_SOCLE);
  const fil = l.etat<EtatFil>('fil');
  const nommes = Array.isArray(commande.donnees.participants) ? commande.donnees.participants.filter((x): x is string => typeof x === 'string') : [];
  const fraiches: Record<string, unknown> = {};
  for (const cle of new Set(nommes)) {
    const p = fil && Object.hasOwn(fil.participants, cle) ? fil.participants[cle] : undefined;
    const outil = p && outils.find((o) => o.genresParticipant.some((g) => g.genre === p.genre));
    if (!p?.source || !outil?.rafraichir) continue;
    try {
      fraiches[cle] = outil.amorcer(db, acteur, seance.univers_id, { genre: p.genre, source: p.source.cle });
    } catch (e) {
      if (!(e instanceof ErreurService)) throw e;
      throw new ErreurService('conflit', `La fiche de ${p.nom} ne se lit plus : ${e.message}`, 'fiche_illisible', cle);
    }
  }
  return ecartsRafraichir(l, outils, (genre) => regles.systeme(regles.genres.get(genre) ?? ''), fraiches);
}

/**
 * The engine of the server: the rules of every active tool that contributes, with the core's own. Whatever the core's own
 * `apport` is, the one of a refresh is made here (`apportRafraichir`): a batch carries one command with an `apport` at most. The context of a tool (its
 * catalogue, its settings) is built the first time one of its modules asks for it, then kept for that batch.
 */
export function moteurDesOutils(socle: SocleDuMoteur): Moteur {
  return {
    regles: (db, demandeur, seance) => {
      const acteur = auxYeuxDuMj(db, demandeur, seance);
      const outils = contributionsActives(db, seance.univers_id);
      const contextes = new Map<string, () => unknown>();
      for (const { seance: c } of outils) {
        let fait: { v: unknown } | undefined;
        const contexte = (): unknown => {
          if (!fait) {
            const genres = new Set(c.genresParticipant.map((g) => g.genre));
            const siens = (db.prepare('SELECT genre, source_cle AS source FROM seance_participants WHERE seance_id = ? AND source_cle IS NOT NULL ORDER BY cle')
              .all(seance.id) as { genre: string; source: string }[]).filter((p) => genres.has(p.genre));
            fait = { v: c.contexte(c.descendre(db, acteur, seance.univers_id, siens)) };
          }
          return fait.v;
        };
        for (const m of c.modules()) contextes.set(m.cle, contexte);
      }
      const { fil, element } = socle.preparer(db, acteur, seance);
      const regles = assemblerRegles({
        fil, element, ...(socle.decideur ? { socle: socle.decideur } : {}),
        outils: outils.map(({ seance: c }) => ({ modules: c.modules(), mesures: c.mesures, genresParticipant: c.genresParticipant, systeme: undefined })),
      });
      return { ...regles, systeme: (module) => contextes.get(module)?.() };
    },
    lies: (db, universId, compteId) => contributionsActives(db, universId).flatMap(({ seance }) => seance.lies(db, universId, compteId)),
    apport: (db, acteur, seance, lue, commandes, regles) =>
      apportRafraichir(db, acteur, seance, lue, commandes, regles) ?? socle.apport?.(db, acteur, seance, lue, commandes, regles),
    ...(socle.phrase ? { phrase: socle.phrase } : {}),
  };
}
