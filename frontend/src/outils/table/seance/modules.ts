// The registry of the page PER SESSION MODULE (session model § 9.4; AD-seance-1, AD-seance-4).
//
// The site already has a client registry by tool key (`outils/registre.ts`). The session of play adds one by SESSION
// MODULE (`table/fil`, `swn/pj`, `swn/sol`…), filled by the tool that brings the module. The core of the session knows no
// game system: when a state document, a view of the players' screen or a line of the journal names a module, the core
// finds here what to draw and how to word it.
//
// Three entries per module (§ 9.4), all optional:
//   - `panneau`: the GM's screen for ONE state document of this module (the card of a fight, the sheet of an NPC in play);
//   - `vueJoueurs`: the drawing of what the module gives the players' screen (the `donnees` of a view or of a layer `episode`);
//   - `phrases`: the sentences of the journal, the same function as `dire` of the module on the server.
// A module with no entry is still playable by commands: the core shows its raw state to the GM and nothing to the players.
//
// One more entry per TOOL, `regles`: the pure rules of its modules, which the page runs itself when it plays without a
// connection in the app (AD-seance-4). They are requested only then: online, the server decides and the page never loads them.
// One more case: the settings of a display that has a field to plug read the names of the published data there
// (`artefacts/publications.ts`, AD-seance-5).
//
// WHO WRITES WHERE. This file is the only one under `outils/table/` that names a game system: it lists the registries of
// the tools (`OUTILS_SEANCE`), as `outils/registre.ts` lists the tools. A tool writes its lines in its own registry
// (`outils/swn/seance/registre.ts`); the lines of the core itself (`SOCLE`) are written here. Both files are reserved to
// the hand that assembles a wave: a slice names its line in its assembly sheet.
import type { ComponentType } from 'react';
import type { z } from 'zod';

import type { Lecture, ModuleSeance, Noms } from '../../../../../src/outils/table/seance/contrat';
import type { Ecart } from '../../../../../src/outils/table/seance/ecarts';
import type { Dit, Ordre } from '../../../../../src/outils/table/seance/entree';
import { direFil, direSocle } from '../../../../../src/outils/table/seance/dire';
import type { VueOutil } from '../../../../../src/outils/table/seance/effets';
import type { ElementPaquet } from '../../../../../src/outils/table/seance/paquet';
import type { VueTable } from '../../../../../src/outils/table/seance/types-fil';
import { SWN_SEANCE } from '../../swn/seance/registre';
import type { CoquilleOutil } from './coquille/registre';
import type { AccesSeance, EtatLu, PreparationJouee } from './donnees/port';

/** The shape of a session module key, `<module>/<name>` (the pattern of `MOTIF_CLE_MODULE` in the module contract). */
const MOTIF_CLE = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/;

// ───────────────────────────────────────────────────────────── what a module draws and says

/**
 * What the GM's panel of a module receives: ONE state document of that module, and where it lives.
 *
 * The panel takes everything else from the access of the session (`donnees/port.ts`), which the provider of the game
 * screen hands it: the other documents it needs (`lireEtats`), the preparation (`lirePreparation`), and its commands
 * (`commander`, with `attendus: { [espace]: document.version }`). It never reads the server nor the bridge by itself.
 */
export interface PropsPanneau<E = unknown> {
  /** The space of the document: `entite:<participant key>` or `episode:<episode key>` (`fil` for the thread). */
  espace: string;
  /** The document as the access read it (`AccesSeance.lireEtats`): its state, its version, its alert. Read again by the screen after each change. */
  document: EtatLu<E>;
}

/**
 * What the drawing of a module on the players' screen receives: ONLY what the built view carries (`schemaVueTable`).
 * Nothing of the GM's state, no key of a participant, no content hash: a reference is a `pid` or an episode alias, a medium
 * is a token. The same component draws the television, the GM's preview and the enlarged preview.
 */
export interface PropsVueJoueurs<D = unknown> {
  /** Where the data sit in the view: the main view of the screen (`vue`), or a layer over it (`calque`). */
  place: 'vue' | 'calque';
  /** The `donnees` of the view or of the layer of genre `episode`: made by the module's `vue`, checked against the schema it declares. */
  donnees: D;
  /** The directory of the view: the name and the media token of each participant shown, by `pid` or alias. A hidden one is absent. */
  annuaire: VueTable['annuaire'];
  /** The tokens of the pictures the module named (`ModuleSeance.images`), by the same names: whatever has no picture is absent. */
  images?: Readonly<Record<string, string>>;
  /** No animation (`calme` of the view). */
  calme: boolean;
  /** The address of a medium of the view, by its token (`adresseMediaVue` of the access of the GM, `adresseMedia` of the players' one). */
  adresseMedia(jeton: string): string;
}

/** A component loaded on demand, as `charger` of `outils/registre.ts`: its code is requested only when a screen needs it. */
export type ComposantCharge<P> = () => Promise<{ default: ComponentType<P> }>;

/**
 * What the page draws and says for ONE session module (session model § 9.4).
 *
 * - `panneau`: the GM's screen for a state document of the module. Absent: the core shows the raw state.
 * - `vueJoueurs`: the drawing on the players' screen. Absent: the players' screen shows nothing for this module.
 * - `phrases`: the sentence of a journal line from its template and data (`dit`), and of what the module proposes
 *   (`Proposition.dit`). It MUST be the `dire` of the module, imported from the pure file the server uses, so that the
 *   screen and an agent read the same sentence. `noms` gives the names by the reference the data carry; a reference with
 *   no name is worded without one. Absent: the screen shows the template name.
 */
export interface EcransModule {
  panneau?: ComposantCharge<PropsPanneau>;
  vueJoueurs?: ComposantCharge<PropsVueJoueurs>;
  phrases?: (dit: Dit, noms: Noms) => string;
}

// ───────────────────────────────────────────────────────────── what a tool brings to the page

/**
 * The PURE share of what a tool brings to the session (AD-seance-4): its `seance` contribution on the server
 * (`ContributionSeance`, `src/outils/declaration.ts`) WITHOUT the functions that read the database, member for member and
 * under the same names. The page runs these rules itself when it plays in the app; they are the same objects the server
 * runs, imported from the same pure files. When this interface and `ContributionSeance` differ, the server's is right.
 *
 * - `modules`: the pure modules of the tool (entities, episodes).
 * - `mesures`: the only measures its modules may write.
 * - `genresParticipant`: the kinds of participant it brings, each owned by one of its entity modules; `joueurs: true` on a kind
 *   the players play; `images`, the field of the share that holds pictures for that kind alone (read by the server).
 * - `joueurs`: whose side ONE participant is on, for a kind both sides use; its answer wins over the mark of the kind.
 * - `genresEffet`: the effects of an action it brings: a strict schema and the pure function state -> deltas.
 * - `jets`: the rolls cited in a text: who may roll, and with which dice.
 * - `contexte`: the context handed to the modules, built from the share of the tool in the package (`paquet.contributions[outil]`).
 */
export interface ReglesOutil {
  modules(): ModuleSeance[];
  mesures: { nom: string; libelle: string; unite: string }[];
  genresParticipant: { genre: string; module: string; libelle: string; joueurs?: true; images?: string }[];
  joueurs?(participant: { cle: string; genre: string; etat: unknown }): boolean | undefined;
  genresEffet?: {
    effet: string;
    schema: z.ZodObject;
    appliquer(l: Lecture<unknown>, effet: unknown): { ecarts: Ecart[]; ordres?: Ordre[] };
  }[];
  jets?: {
    verifier(cle: string, ctx: unknown): boolean;
    candidats(l: Lecture<unknown>, cle: string): { participant: string; bonus: number }[];
    preparer(l: Lecture<unknown>, cle: string, sujet: string, choix?: Record<string, string>): { des: string; garder?: { n: number; sens: 'haut' | 'bas' }; bonus: number; sys: Record<string, unknown> } | { refus: string };
  };
  contexte(part: unknown): unknown;
  /** What it draws on the players' screen that is no episode (view of genre `outil`): the `vues` of the server, without `lire`. */
  vues?: VueOutil[];
}

/**
 * What ONE tool registers on the page for the session of play.
 *
 * - `outil`: the key of the tool (`swn/seance`): the key of its share in a package (`paquet.contributions`).
 * - `modules`: what the page draws and says for each of its session modules, by module key (`swn/sol`).
 * - `regles`: its pure rules, loaded on demand and only when the page itself plays. Absent: the tool has none yet, and a
 *   session that names one of its modules cannot be played without a connection.
 * - `coquille`: what it brings to the shell of the game screen (`coquille/registre.ts`): its tabs, its panels, the place
 *   of the scene, the right-hand column. Absent: the tool fills nothing of the shell.
 */
export interface OutilSeance {
  outil: string;
  modules: Readonly<Record<string, EcransModule>>;
  regles?: () => Promise<ReglesOutil>;
  coquille?: CoquilleOutil;
  /**
   * Who may make a cited roll, the strongest first, with what the GM compares before choosing: read online as in the app, and never
   * asked of the rules above (online, the page does not load them). Absent: « Qui lance ? » lists everyone, without figures.
   */
  candidats?: (acces: AccesSeance, cle: string) => Promise<CandidatsLus>;
  /**
   * The band at the foot of the GM's half of the notes: the people and the ships a place names, one touch away from their sheet.
   * Never drawn while the tablet is shown to the players. Absent: no band.
   */
  bandeNotes?: () => Promise<{ default: ComponentType<PropsBandeNotes> }>;
  /**
   * The genres of element it brings, each with the form that prepares it (session model § 7.5). The preparation offers them beside
   * those of the core. A genre met in a session and absent from here has only the form deduced from its own data.
   */
  genresElement?: readonly GenreElementPage[];
  /** The rolls a prepared text or element may cite, by name: the online catalogue of the tool. Absent: the key is typed. */
  jetsCitables?: (univers: number) => Promise<{ cle: string; nom: string }[]>;
}
/** A genre of element on the page. `forme`: the shape a new one is written in. */
export interface GenreElementPage { genre: string; libelle: string; forme: number; charger: () => Promise<FormulaireGenre> }
/** The form of a genre, what a new element starts from, and what is wrong in one, by path (`''`: of the whole). Empty: it can be sent. */
export interface FormulaireGenre {
  Formulaire: ComponentType<PropsFormulaireElement>;
  depart: () => Record<string, unknown>;
  fautes: (donnees: Record<string, unknown>, preparation: PreparationJouee) => ReadonlyMap<string, string>;
}
/** `fautes` is empty until a first attempt to save. `voisins`: the elements of the list that carries this one, by the keys it knows. */
export interface PropsFormulaireElement {
  univers: number;
  donnees: Record<string, unknown>;
  fautes: ReadonlyMap<string, string>;
  preparation: PreparationJouee;
  voisins: readonly Pick<ElementPaquet, 'cle' | 'genre' | 'donnees'>[];
  onChange: (donnees: Record<string, unknown>) => void;
}
/** `mots`: the words of the place on screen; `deja`: the lore sheet of who is already shown beside, and need not be again. */
export interface PropsBandeNotes { mots: string; scene: string; deja: string | null }
/** One who may make a roll. `bonus` is counted by the dice; `attributs` is what is chosen before they fall, each with what it adds. */
export interface CandidatLu { participant: string; nom: string; bonus: number; des: number; attributs: { id: string; mod: number }[] }
/** `sans_fiche`: those nothing can be worked out for, whose dice are thrown at the table. */
export interface CandidatsLus { candidats: CandidatLu[]; sans_fiche: { participant: string; nom: string }[] }

// ───────────────────────────────────────────────────────────── the registry

/**
 * The lines of the core itself: the thread (`table/fil`) and the kinds of the core (`table/socle`). Their sentences are the
 * `dire` of the server (`dire.ts`). « Annulé : … » says again the gesture it takes back, so the core's sentences read those
 * of every other module, through the table gathered below (read when a sentence is asked, never when the page loads).
 */
const SOCLE: Readonly<Record<string, EcransModule>> = {
  'table/fil': { phrases: direFil },
  'table/socle': { phrases: (dit, noms) => direSocle(dit, noms, (module) => ecransDuModule(module)?.phrases) },
};

/** The tools that bring session modules to the page, in the order of the modules of the server (`src/outils/modules.ts`). */
export const OUTILS_SEANCE: readonly OutilSeance[] = [SWN_SEANCE];

/**
 * Gathers the lines of the core and of the tools in one table by module key. It throws, when the page loads, on a key that
 * is not a module key, on a module registered twice, and on a tool registered twice: a slip of assembly, never a state of play.
 */
export function rassemblerModules(socle: Readonly<Record<string, EcransModule>>, outils: readonly OutilSeance[]): Readonly<Record<string, EcransModule>> {
  const table: Record<string, EcransModule> = {};
  const poser = (cle: string, ecrans: EcransModule, qui: string): void => {
    if (!MOTIF_CLE.test(cle)) throw new Error(`Session registry: « ${cle} » (${qui}) is not a module key.`);
    if (Object.hasOwn(table, cle)) throw new Error(`Session registry: the module ${cle} is registered twice.`);
    table[cle] = ecrans;
  };
  for (const [cle, ecrans] of Object.entries(socle)) poser(cle, ecrans, 'core');
  const vus = new Set<string>();
  for (const o of outils) {
    if (vus.has(o.outil)) throw new Error(`Session registry: the tool ${o.outil} is registered twice.`);
    vus.add(o.outil);
    for (const [cle, ecrans] of Object.entries(o.modules)) poser(cle, ecrans, o.outil);
  }
  return table;
}

/** What the page draws and says, by session module key: the lines of the core, then those of each tool. */
export const MODULES_SEANCE: Readonly<Record<string, EcransModule>> = rassemblerModules(SOCLE, OUTILS_SEANCE);

/** The entry of a session module, `undefined` when the module has none: the caller then falls back (raw state, nothing, template name). */
export const ecransDuModule = (cle: string): EcransModule | undefined => (Object.hasOwn(MODULES_SEANCE, cle) ? MODULES_SEANCE[cle] : undefined);

/**
 * The module of a kind of entry (`swn/sol:tirer` -> `swn/sol`): the key to read `phrases` by for a line of the journal.
 * `null` when the text is not a kind.
 */
export function moduleDeLaSorte(sorte: string): string | null {
  const deux = sorte.indexOf(':');
  const cle = deux < 0 ? '' : sorte.slice(0, deux);
  return MOTIF_CLE.test(cle) ? cle : null;
}
