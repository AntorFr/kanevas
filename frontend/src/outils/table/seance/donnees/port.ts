// The access to a session of play, as the screens see it (session model § 8.3, § 9.4, § 11; AD-seance-3).
//
// A screen of the session never talks to the server nor to the app: it asks ONE of the three accesses below, and the folder
// `donnees/` decides who answers. Online, the server answers (`http.ts`). In the app, the page itself plays, on the package it
// took away and on the local base behind the bridge (`moteur.ts` on a `depot`). `source.test.ts` holds the frontier: outside
// `donnees/`, no file under `outils/table/seance/` names the API, `fetch`, `EventSource`, `useCharge` nor `useConnexionPerdue`.
//
// Rules every realisation holds:
//  - a method is a GESTURE OF PLAY, never an address nor an HTTP verb; no method exists for one realisation only;
//  - a change is a SIGNAL: the screen reads again, it never patches what it holds from the signal;
//  - a failure is an `ErreurAcces` with a code of `CODES_ERREUR_ACCES`, never an HTTP status nor a refusal of the bridge;
//  - texts arrive RENDERED (the HTML of a scene, the sentence of a journal line): a screen renders no Markdown and words no entry;
//  - what a player may not see never crosses the access of the players' screen (`AccesVue`): it is filtered before, never by a screen;
//  - the role and the universe come from the access (`SeanceJouee`), never from the frame's providers, which are mute without a connection;
//  - which realisation serves is chosen ONCE, when the provider mounts, from the tag `<meta name="kanevas-app">` (`contrat.ts`),
//    never from `navigator.onLine`: a tablet on a network without Internet says it is online.
//
// This file has no runtime import: every import below is a type of the contracts shared with the server.
import type { z } from 'zod';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { FichierArtefact } from '../../../../../../src/outils/table/seance/manifeste';
import type {
  Bail, ElementPaquet, EnteteSeance, Manque, ScenarioSeance, VersionModule, schemaParticipantPaquet, schemaReserve,
} from '../../../../../../src/outils/table/seance/paquet';
import type {
  EtatLu, ElementPose, LigneJournal, LotReponse, RapportElements, SeanceListee, SeanceLue, SeancePoser, VueLue, schemaArtefactLu, schemaParticipantsPoser,
  schemaScenariosPoser, schemaScenesPoser,
} from '../../../../../../src/outils/table/seance/portes';
import type { EtatFil, LectureSon } from '../../../../../../src/outils/table/seance/types-fil';

// ───────────────────────────────────────────────────────────────── failures

/**
 * Why an access could not do what was asked. The screens branch on these codes and on nothing else.
 *
 * - `introuvable`: the session, or what was asked of it, does not exist FOR THIS READER (unknown, hidden, tool disabled). The
 *   screen answers « Page introuvable. »; it never says which of the three it is.
 * - `seance_perimee`: an expected version no longer holds (`attendus` of `commander`, `version_lue` of a preparation write):
 *   someone else wrote meanwhile. Nothing was written; the screen reads again.
 * - `seance_emportee`: online only. A device holds the lease of the session: nothing of the play can be written on the site.
 *   The error carries the code alone; the screen reads the session again and shows `bail.appareil` and `bail.pris_le`.
 * - `partie_verrouillee`: in the app only. The end of the upload was asked (or the lease was given back or broken): this
 *   device no longer writes the session.
 * - `refuse`: a refusal OF PLAY, said by a module (`refus`: its code, its reason for the GM, the field at fault). Nothing was written.
 * - `invalide`: what was sent does not fit its schema (a bug of the screen, never a gesture of the GM). `message` says which field.
 * - `indisponible`: the server cannot be reached, or the local base failed. NOTHING WAS WRITTEN and nothing is kept to be
 *   sent later: the screen says so and offers to try again.
 */
export const CODES_ERREUR_ACCES = ['introuvable', 'seance_perimee', 'seance_emportee', 'partie_verrouillee', 'refuse', 'invalide', 'indisponible'] as const;
/** The code of a failure of an access. */
export type CodeErreurAcces = (typeof CODES_ERREUR_ACCES)[number];

/** A refusal of play as a module says it (the `Refus` of the module contract): a code, a reason for the GM, the field at fault. */
export interface RefusDeJeu {
  code: string;
  raison: string;
  champ?: string;
}

/**
 * The one error an access throws or rejects with. `message` is an English text for the logs, never shown: the screen words
 * the failure itself from `code` (and, for `refuse`, shows `refus.raison`, which the module wrote for the GM).
 */
export class ErreurAcces extends Error {
  readonly code: CodeErreurAcces;
  /** Present for `refuse` only. */
  readonly refus?: RefusDeJeu;

  constructor(code: CodeErreurAcces, message?: string, refus?: RefusDeJeu) {
    super(message ?? code);
    this.name = 'ErreurAcces';
    this.code = code;
    if (refus) this.refus = refus;
  }
}

/** Whether a thrown value is a failure of an access, with that code when one is given. Works across bundles: it reads the name, not the class. */
export function estErreurAcces(e: unknown, code?: CodeErreurAcces): e is ErreurAcces {
  if (typeof e !== 'object' || e === null || (e as { name?: unknown }).name !== 'ErreurAcces') return false;
  const c = (e as { code?: unknown }).code;
  return typeof c === 'string' && (CODES_ERREUR_ACCES as readonly string[]).includes(c) && (code === undefined || c === code);
}

// ───────────────────────────────────────────────────────────── state of the access

/** The four states of the live link with the server: connecting, live stream, polling, lost. The words of `outils/battlemap/flux.ts`. */
export type ConnexionServeur = 'connexion' | 'direct' | 'sondage' | 'perdue';

/**
 * Where the lease of a session taken away stands on this device (session model § 11.3, column `statut_bail`): `actif` (this
 * device writes), `fin_demandee` (the end of the upload was asked: locked, the answer may be lost and asked again), `rendu`
 * and `rompu` (the session is written online again: what was played here and not uploaded will go to a branch).
 */
export type StatutBailLocal = 'actif' | 'fin_demandee' | 'rendu' | 'rompu';

/**
 * What a screen needs to know of the access to enable or disable its buttons. A button of play is enabled when
 * `ecritureOuverte(etat)` is true; the frame's « Connexion perdue » banner is NOT read by the screens of the session.
 *
 * - `serveur`: the server plays; `connexion` is the state of the live link.
 * - `local`: the page plays on the local base; always ready. `aRemonter` is the number of entries played here that the
 *   server has not received yet; `bail` is where the lease stands.
 */
export type EtatAcces =
  | { mode: 'serveur'; connexion: ConnexionServeur }
  | { mode: 'local'; aRemonter: number; bail: StatutBailLocal };

/** Whether a gesture of play can be written right now: online unless the link is lost; in the app while the lease is active. */
export const ecritureOuverte = (etat: EtatAcces): boolean => (etat.mode === 'serveur' ? etat.connexion !== 'perdue' : etat.bail === 'actif');

// ───────────────────────────────────────────────────────────────── what is read

/**
 * A reference to the bytes of a medium (an image, a sound, a plan), OPAQUE to the screens: online it is the address the
 * server gave, in the app the SHA-256 print of the bytes. A screen never reads inside: it asks `adresseMedia(ref)` for an
 * address to put in `src`, and hands the reference as it is to the sound output (`SortieSon`).
 */
export type RefMedia = string;

/** A sound a scene prepared (session model § 7.1): how it plays, whether it loops, its gain in decibels (an integer, −24 to 12). `nom` is absent in the app: a package does not name its sounds. */
export interface SonPrepare {
  cle: string;
  nom?: string;
  media: RefMedia;
  lecture: LectureSon;
  boucle: boolean;
  gain_db: number;
}

/** A file a scene prepared (an image, a plan): its key, its bytes, its name as the GM reads it. */
export interface FichierPrepare {
  cle: string;
  media: RefMedia;
  nom: string;
}

/**
 * A scene as it is played (session model § 7.4, § 11.2 `scenes`). `html` is the text RENDERED for the GM: links, images and
 * rights are already resolved, the media addresses are those of this access, and the links `jet:` and `action:` are buttons
 * that carry their key. `section` is the name the ELEMENTS give to the section that carries the scene, behind the prefix of an
 * annex scenario, `null` when it has none.
 * Online, `fiche` is the key of the scenario sheet the scene comes from (`schemaScenePreparation`); a package does not say it.
 */
export interface SceneJouee {
  cle: string;
  position: number;
  titre: string;
  fiche?: string | null;
  section: string | null;
  html: string;
  sons: SonPrepare[];
  fichiers: FichierPrepare[];
}

/**
 * A participant expected before the opening (session model § 11.2 `participants`): its key, its public id, its kind, its name.
 * Online the preparation also says who holds it for this session (`confie`: the account the GM handed it to, `null` for
 * nobody) and the durable identity its tool knows it by (`source`); a package carries neither. `portrait` is its picture,
 * `null` without one.
 */
export type ParticipantAttendu = z.infer<typeof schemaParticipantPaquet> & { confie?: number | null; source?: string | null; portrait?: RefMedia | null };
/** A lore sheet the preparation cites: its picture, and its name, which a package does not carry. */
export interface FichePreparee { nom?: string; portrait: RefMedia | null }
/** A ready start for someone who may walk in without notice (session model § 4.2 `reserve`). */
export type DepartEnReserve = z.infer<typeof schemaReserve>;

/**
 * An animated display the session may show (session model § 7.7): its manifest, as an object the screen reads with
 * `lireManifeste` (`manifeste.ts`), and the files of its archive. A file is fetched at `adresseArtefact(cle, chemin)`.
 */
export interface ArtefactJoue {
  cle: string;
  manifeste: Record<string, unknown>;
  contenu: FichierArtefact[];
}

/**
 * The session as the game screen opens it: who reads, what is played, with which rules.
 *
 * - `univers`: the id of the universe. `role`: `mj` is a GM outside Player mode; in the app it is always `mj`.
 * - `entete`: key, title, series, status, opening and header version of the session.
 * - `bail`: the lease that holds the session, `null` when none is active. Online, an active lease is ANOTHER device's:
 *   every write of play answers `seance_emportee`. In the app, it is the lease of this device.
 * - `scenarios`: the scenarios the session plays, in order; position 0 is the main one, the others have a prefix.
 * - `modules`: the rules version and the state shape version of each session module the session is played with.
 */
export interface SeanceJouee {
  univers: number;
  role: 'mj' | 'joueur';
  entete: EnteteSeance;
  bail: Bail | null;
  scenarios: ScenarioSeance[];
  modules: VersionModule[];
}

/**
 * Everything the preparation gives to the play, read at once (session model § 7.8 « tout lire d'un coup », § 11.2).
 *
 * - `elements`: the elements of preparation, ALREADY migrated to the shape the modules read; `donnees` is checked by the
 *   schema of the genre (`genresElementSocle` for the twelve genres of the core, the tool's own for the others).
 * - `reserve`: empty when the realisation has none to offer.
 * - `manques`: what would keep from playing, as the server said it when the preparation was read (or the package made).
 *
 * In the app the preparation is the package's: it does not change while the session is taken away. Online it may change
 * (the texts and the elements of the scenarios stay open): the signal `preparation` of `suivre` says so.
 */
export interface PreparationJouee {
  scenes: SceneJouee[];
  elements: ElementPaquet[];
  participants: ParticipantAttendu[];
  /** The lore sheets the elements cite, by the key they are cited by. One that does not exist is not there. */
  fiches?: Readonly<Record<string, FichePreparee>>;
  /** The pictures a key names and no scene lists (a portrait), as the server or the package gives them. */
  fichiers?: FichierPrepare[];
  reserve: DepartEnReserve[];
  artefacts: ArtefactJoue[];
  manques: Manque[];
}

/**
 * One state document as read (session model § 4.1, § 11.2 `etats`): the module that owns it, the shape of `etat`, its
 * version (it grows by one at each write: the guard of `attendus`), the state itself and `alerte`, the reason why its
 * module refuses it today (`null` when it accepts it). `etat` is checked by the schema of its module, never by the access.
 */
export type { EtatLu };

/**
 * What to read of the journal (session model § 3.8): after a rank (`apres`, a cursor: 0 or absent for the start), filtered
 * by evening, scene, episode or kind. Lines come by INCREASING rank.
 */
export interface DemandeJournal {
  apres?: number;
  soiree?: number;
  scene?: string;
  episode?: string;
  /** `<module>:<command>`, e.g. `table/fil:noter`. */
  sorte?: string;
}

/**
 * One page of the journal. Each line carries the entry, whether it COUNTS (else why), the names of the participants it
 * cites and its sentence, already worded; a line that could not be read says so (`illisible`). `suite` is the rank to give
 * back as `apres` for the next page, `null` at the end.
 */
export interface PageJournal {
  lignes: LigneJournal[];
  suite: number | null;
}

/**
 * What a gesture wrote (session model § 5.1): the entries filed, each with its rank and its public part, and the new version
 * of every state document touched. THE DEVICE THAT SENT THE GESTURE plays ONCE the `ordres` of these entries (a one-shot
 * sound, `schemaOrdreSon`); the access plays no sound and replays no order when the journal is read again.
 */
export type ResultatCommandes = LotReponse;

/**
 * What changed since the last signal. A screen compares with what it holds and READS AGAIN; it never builds a state from
 * the signal.
 *
 * - `versions`: the new version of every state document that changed, by space (`fil`, `entite:<key>`, `episode:<key>`).
 *   A space that appears here for the first time was just created. The journal changed whenever this is not empty.
 * - `seance`: the header, the lease or the composition of the session changed: read `lireSeance()` again.
 * - `vue`: what the players see moved without a gesture of play (`montrerEnDirect`): read `lireVue()` again, and nothing else.
 * - `preparation`: scenes, elements, participants expected or what is missing changed: read `lirePreparation()` again.
 */
export interface Changement {
  versions: Readonly<Record<string, number>>;
  seance: boolean;
  preparation: boolean;
  vue?: true;
}

// ───────────────────────────────────────────────────────── the access of the one who leads

/**
 * The access of a GM to ONE session in play. One instance per session opened; the provider of the game screen
 * (`contexte.tsx`) builds it and closes it.
 *
 * Reading never writes. Every promise rejects with an `ErreurAcces`.
 */
export interface AccesSeance {
  /** The session: reader, header, lease, scenarios, modules. */
  lireSeance(): Promise<SeanceJouee>;
  /** The preparation, whole. */
  lirePreparation(): Promise<PreparationJouee>;
  /**
   * The state documents of these spaces, by space; without argument, of EVERY space of the session. A space asked that
   * does not exist is absent from the answer (it is not an error: an episode may not be born yet).
   */
  lireEtats(espaces?: readonly string[]): Promise<Record<string, EtatLu>>;
  /** The state of the thread (`fil`): what the GM shows, the asked sound, counters, marks, notes, participants, episodes. */
  lireFil(): Promise<EtatLu<EtatFil>>;
  /** One page of the journal, by increasing rank. */
  lireJournal(demande?: DemandeJournal): Promise<PageJournal>;
  /**
   * The view BUILT for the players' screen (`schemaVueTable`), as the table receives it right now: what « ce que voient
   * les joueurs » and the preview of the GM draw. Never the GM's state minus fields. `pour` is absent for the GM.
   */
  lireVue(): Promise<VueLue>;
  /**
   * ONE gesture: one to a hundred commands, all or nothing. Undoing is a command like another (`table/socle:annuler`).
   * `attendus` gives, per space, the version the screen saw: a stale one rejects with `seance_perimee`; without it the
   * commands are relative and pass. The access draws the token of the gesture itself, so that a gesture sent twice is
   * answered twice and played once.
   *
   * Rejects with `refuse` (a module said no), `seance_perimee`, `seance_emportee`, `partie_verrouillee`, `invalide` or
   * `indisponible`; in every case NOTHING was written.
   */
  commander(commandes: readonly CommandeEnvoyee[], options?: { attendus?: Readonly<Record<string, number>> }): Promise<ResultatCommandes>;
  /**
   * What the drawing of a tool shows the players right now (view of genre `outil`), while the GM moves it: the last one wins,
   * nothing is journalled nor filed, and it holds only while the thread shows the drawing of `module` (`EnDirect`, `vue.ts`). The
   * players receive what the tool makes PUBLIC of it, as for `lireVue`. Resolves once handed over, so that the caller sends the next
   * one after; the caller also says how often. Whoever follows is told, for the previews.
   */
  montrerEnDirect(module: string, reglages: Record<string, unknown>): Promise<void>;
  /**
   * Follows the session: `surChangement` is called after every change, the gestures of this very access included. Returns
   * the function that stops following. Online it is the GM's stream; in the app, the page's own writes.
   */
  suivre(surChangement: (changement: Changement) => void): () => void;
  /** The address of a prepared medium, to put in `src`. Never fetched by a screen. */
  adresseMedia(ref: RefMedia): string;
  /** The address of a medium the VIEW names by its token (`VueTable`: `media` of a view, of a layer, of the directory). */
  adresseMediaVue(jeton: string): string;
  /** The address of one file of the archive of a display; `chemin` is the path of `ArtefactJoue.contenu`. The frame of a display loads `manifeste.entree`. */
  adresseArtefact(cle: string, chemin: string): string;
  /** The state of the access, for `useSyncExternalStore`: the same object while nothing changed. */
  etat(): EtatAcces;
  /** Subscribes to the changes of `etat()`. Returns the function that unsubscribes. */
  abonnerEtat(surChangement: () => void): () => void;
  /** Closes the stream and frees what the access holds. The access is not used afterwards. */
  fermer(): void;
}

// ───────────────────────────────────────────────────────── the access of the players' screen

/**
 * The access of the players' screen (`ecrans/seance-affichage.tsx`) and of every preview of it. It receives ONLY the view
 * built for the table: no state, no journal, no key of a participant, no element of preparation.
 *
 * Online it reads `GET …/seances/:cle/vue` (the view of a player, forced) and follows the reader's stream, which signals
 * only when THIS view changed. In the app, the second view has no bridge: the app pushes the view to it (event `vue` of
 * `contrat.ts`), and the access hands it over.
 */
export interface AccesVue {
  /** The view as the table receives it right now. Before the GM showed anything: the waiting screen (`vue.genre: 'rien'`). */
  lireVue(): Promise<VueLue>;
  /** `surChangement` is called when the view changed: read it again. Returns the function that stops following. */
  suivre(surChangement: () => void): () => void;
  /** The address of a medium the view names by its token. Only the media of the current view are served. */
  adresseMedia(jeton: string): string;
  /** The address of one file of the display the view shows. Only the display of the current view is served. */
  adresseArtefact(cle: string, chemin: string): string;
  /** The state of the access, for `useSyncExternalStore`. */
  etat(): EtatAcces;
  /** Subscribes to the changes of `etat()`. Returns the function that unsubscribes. */
  abonnerEtat(surChangement: () => void): () => void;
  /** Closes the stream. The access is not used afterwards. */
  fermer(): void;
}

// ───────────────────────────────────────────────────────── the access of the preparation

/** An animated display as the preparation lists it (session model § 7.8 `GET /artefacts`). */
export type ArtefactLu = z.infer<typeof schemaArtefactLu>;
/** The scenarios of a session as they are written, in order (`PUT …/scenarios`); `version_lue` is the header version read. */
export type ScenariosPoses = z.infer<typeof schemaScenariosPoser>;
/** The scenes of a session as they are written, in order (`PUT …/scenes`). */
export type ScenesPosees = z.infer<typeof schemaScenesPoser>;
/** Who is expected, as written before the opening (`PUT …/participants`). */
export type ParticipantsPoses = z.infer<typeof schemaParticipantsPoser>;

/** Which list of elements: those of a scenario (by the key of its sheet) or those of a session (by its key). */
export type PorteurElements = { scenario: string } | { seance: string };

/**
 * The access of the PREPARATION of the sessions of a universe (session model § 7.8). ONLINE ONLY: a session taken away is
 * read only, and the app prepares nothing. A GM outside Player mode and nobody else: for any other reader every method
 * rejects with `introuvable`.
 *
 * Every write names the version it read (`version_lue`); a stale one rejects with `seance_perimee`. Under a lease the
 * header, the scenarios, the scenes, the participants and the session's own elements reject with `seance_emportee`; the
 * elements of a scenario stay open.
 */
export interface AccesPreparation {
  /** The sessions of the universe, one page; `curseur` is given back for the next one, `null` at the end. */
  listerSeances(curseur?: string): Promise<{ seances: SeanceListee[]; curseur: string | null }>;
  /** One session: its header, when it was opened and closed, its lease. */
  lireSeance(cle: string): Promise<SeanceLue>;
  /** Creates the session `cle` (no `version_lue`) or changes its header (with it). */
  poserSeance(cle: string, entete: SeancePoser): Promise<SeanceLue>;
  /** Deletes a session. Refused while one of its branches is not settled. */
  supprimerSeance(cle: string): Promise<void>;
  /** The scenarios the session plays, in order. */
  poserScenarios(cle: string, scenarios: ScenariosPoses): Promise<SeanceLue>;
  /** The scenes the session cites, in order. */
  poserScenes(cle: string, scenes: ScenesPosees): Promise<SeanceLue>;
  /** Who is expected, before the opening. */
  poserParticipants(cle: string, participants: ParticipantsPoses): Promise<SeanceLue>;
  /** Hands a participant to an account for this session, or takes it back (`null`). A right, never an entry of the journal. */
  confier(cle: string, participant: string, compteId: number | null): Promise<void>;
  /** The whole preparation of a session, as the play reads it, with what is missing. */
  lirePreparation(cle: string): Promise<{ seance: SeanceLue; scenarios: ScenarioSeance[]; preparation: PreparationJouee }>;
  /** What would keep from playing. */
  lireManques(cle: string): Promise<Manque[]>;
  /** The elements of a scenario or of a session, migrated, and the print of the list (given back to `poserElements`). */
  lireElements(porteur: PorteurElements): Promise<{ elements: ElementPaquet[]; empreinte: string }>;
  /**
   * Writes elements by key; nothing is deleted by omission. With `empreinte` (the print read), a list that moved meanwhile
   * rejects with `seance_perimee` and nothing is written. An element refused alone is counted in the report.
   */
  poserElements(porteur: PorteurElements, elements: readonly ElementPose[], empreinte?: string): Promise<RapportElements>;
  /** Removes one element. */
  retirerElement(porteur: PorteurElements, element: string): Promise<void>;
  /** The animated displays of the universe. */
  listerArtefacts(): Promise<ArtefactLu[]>;
  /** Names the archive of a display by the key of its file in the media library; `version_lue` absent creates it. */
  poserArtefact(cle: string, fichier: string, versionLue?: number): Promise<ArtefactLu>;
  /** Removes a display. */
  retirerArtefact(cle: string): Promise<void>;
  /** The address of a prepared medium, to put in `src`. */
  adresseMedia(ref: RefMedia): string;
}

// ───────────────────────────────────────────────────────────── the sound that comes out

/** The four volumes of the device (0 to 1, linear): the general one and one per way of playing. Device state, never session state. */
export type VolumesSortie = Record<'general' | LectureSon, number>;

/**
 * A sound to start. `id` names it for the other orders: the key of the sound in the session (a key plays once at a time).
 * `gainDb` is its level in decibels, any finite number from −60 to 24: the gain asked by the session (`schemaGainDb`) plus
 * the gain of its loudness measure when there is one. `fonduS` is the length in seconds of the linear fade-in, 0 for none.
 */
export interface SonADemarrer {
  id: string;
  media: RefMedia;
  /** Its name as the GM reads it; the app also shows it on the locked screen. */
  nom: string;
  lecture: LectureSon;
  boucle: boolean;
  gainDb: number;
  fonduS: number;
}

/** A sound the output holds: `chargement` until it is heard, `joue`, or `interrompue` when it stopped on an error and can be tried again. */
export interface SonEnSortie {
  id: string;
  nom: string;
  lecture: LectureSon;
  boucle: boolean;
  gainDb: number;
  statut: 'chargement' | 'joue' | 'interrompue';
}

/**
 * What the output plays right now. `bloque`: the browser refuses audio before a first click (never true in the app).
 * `interrompu`: the system took the audio away (a call, another app); the app resumes by itself.
 */
export interface EtatSortieSon {
  sons: readonly SonEnSortie[];
  volumes: VolumesSortie;
  bloque: boolean;
  interrompu: boolean;
}

/** Why a sound could not start: its bytes are not on the device, or they cannot be decoded. */
export type RefusSon = 'media_absent' | 'son_illisible';

/**
 * The sound that COMES OUT (session model § 8.1: the sound asked is session state, the sound that comes out is device
 * state). The page decides WHAT plays, from the state `fil` (`/son`) and from the one-shot orders of the entries it wrote;
 * the output only EXECUTES: start, stop, gain, fade, cut everything. It holds no rule (a music replacing another is the
 * page's decision, `sons/regles.ts`).
 *
 * Two realisations of this one interface: in the app the sound is played NATIVELY, through the messages `son` of the bridge
 * (`contrat.ts`), so that it goes on with the tablet locked; in a browser, a Web Audio player of the page. The page never
 * plays a sound by itself when the bridge is there: two audio sessions would fight.
 */
export interface SortieSon {
  /** Starts a sound. Starting an `id` that already plays restarts it. Rejects with a `RefusSon`. */
  demarrer(son: SonADemarrer): Promise<void>;
  /** Stops a sound with a linear fade-out of `fonduS` seconds (0: at once). An unknown `id` is not an error. */
  arreter(id: string, fonduS: number): Promise<void>;
  /** Changes the level of a playing sound, in decibels, over `fonduS` seconds. */
  reglerGain(id: string, gainDb: number, fonduS: number): Promise<void>;
  /** Cuts everything that plays, or only these ways of playing, with a fade-out of `fonduS` seconds. */
  toutCouper(fonduS: number, lectures?: readonly LectureSon[]): Promise<void>;
  /** Sets one of the four volumes of the device (0 to 1). */
  reglerVolume(cible: 'general' | LectureSon, volume: number): Promise<void>;
  /** In a browser, the one click that lifts the block of audio; nothing to do in the app. */
  activer(): Promise<void>;
  /** What plays right now, for `useSyncExternalStore`: the same object while nothing changed. */
  etat(): EtatSortieSon;
  /** Subscribes to the changes of `etat()` (a sound ended by itself, an interruption). Returns the function that unsubscribes. */
  abonner(surChangement: () => void): () => void;
}
