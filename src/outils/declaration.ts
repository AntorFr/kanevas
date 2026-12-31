import { z } from 'zod';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import type { Db } from '../db/db.js';
import type { Acteur, Role } from '../services/types.js';
import type { Outil, Porte } from '../services/assistant/types.js';
import type { ElementLivre } from '../services/assistant/elements.js';
import {
  MOTIF_CLE_MODULE, verifierModuleSeance,
  type ChoixReport, type Lecture, type LigneReport, type ModuleSeance, type ParticipantAReporter, type ResultatReport,
} from './table/seance/contrat.js';
import type { Ecart } from './table/seance/ecarts.js';
import type { VueOutil } from './table/seance/effets.js';
import { MOTIF_NOM_POINTE, type Ordre } from './table/seance/entree.js';

export type ValeurReglage = boolean | number | string;
export type Forme =
  | { type: 'booleen' }
  | { type: 'nombre'; min: number; max: number; entier?: boolean }
  | { type: 'texte'; max: number }
  | { type: 'choix'; valeurs: string[] };
export interface Reglage {
  libelle: string;
  aide?: string;
  niveau: 'systeme+univers' | 'univers';
  forme: Forme;
  defaut: ValeurReglage;
  protege?: boolean;
}
export type Reglages = Record<string, Reglage>;
export interface ContexteOutil {
  db: Db;
  acteur: Acteur;
  universId: number;
  role: Role;
  /** The door asking and, on the MCP door, the token's level: a tool offers its writes only where the token writes (AD-mcp-2). */
  porte?: Porte;
  niveau?: 'lecture' | 'ecriture';
}
export type CibleCatalogue = { systemeId: number } | { universId: number };
export interface LigneCatalogue {
  nature: string; cle: string; nom: string; donnees: Record<string, unknown>;
  masque: boolean; version: number;
}
export interface StockageCatalogue {
  lister(db: Db, cible: CibleCatalogue, nature?: string, page?: { curseur?: string; limite?: number }): LigneCatalogue[];
  lirePar(db: Db, cible: CibleCatalogue, nature: string, cle: string): LigneCatalogue | null;
  ecrire(db: Db, cible: CibleCatalogue, nature: string,
    element: { cle: string; donnees: Record<string, unknown>; versionCatalogue: string }): 'cree' | 'modifie' | 'inchange';
  poserMasque(db: Db, universId: number, nature: string, cle: string, masque: boolean, versionLue: number): LigneCatalogue;
  retraits(db: Db, universId: number): { nature: string; cle: string }[];
  poserRetrait(db: Db, universId: number, nature: string, cle: string, retire: boolean): void;
  /** Rows of **one level** per nature (D-1); for a universe, its withdrawals count under the nature `retraits`. Read only. */
  compter(db: Db, cible: CibleCatalogue): { nature: string; nombre: number }[];
  /** Deletes the rows of **one level**, a universe's withdrawals included; the core's transaction wraps it (D-1). */
  effacer(db: Db, cible: CibleCatalogue): void;
}
/** What a nature may check beyond its own schema: whether another element is known at the import's level (V-10). */
export interface ContexteVerification {
  /** The key of the element being checked. */
  cle: string
  existe(nature: string, cle: string): boolean
  /** The data of an element known at the import's level (the file's valid ones first), `null` when unknown. */
  donnees(nature: string, cle: string): Record<string, unknown> | null
}
export interface DeclarationCatalogue {
  natures: { nom: string; libelle: string; libellePluriel: string;
    schema: z.ZodObject; resume(donnees: Record<string, unknown>): string }[];
  stockage: StockageCatalogue;
  /**
   * Cross-element check of a valid element, run after its schema; natures are read in declared order, so an element may
   * rely on the valid ones of the same file declared before it. A refusal gives the field and the reason.
   */
  verifier?(nature: string, donnees: Record<string, unknown>, ctx: ContexteVerification): { champ: string; raison: string } | null;
  /** The part of a valid element the storage keeps; the replay compares this form with the stored one. Left out: all of it. */
  conserve?(nature: string, donnees: Record<string, unknown>): Record<string, unknown>;
  /** The fields of a file's element as the schema reads them: a default one effect states for its own lines (absent = 0). Left out: as written. */
  preparer?(nature: string, champs: Record<string, unknown>): Record<string, unknown>;
}
/** Where a tool's data are counted and erased: one universe, or one system's shared level (D-1). */
export type Portee = { niveau: 'univers'; universId: number } | { niveau: 'systeme'; systemeId: number };
/** One line of a deletion summary: `cle` identifies it between the reading and the confirmation. */
export interface LigneDonnees { cle: string; singulier: string; pluriel: string; nombre: number }
/** What a tool keeps besides its sheets and its catalogue; the core counts and erases through it (D-1, D-2). */
export interface DonneesOutil {
  /** Read only. A line at 0 is dropped by the core. */
  compter(db: Db, portee: Portee): LigneDonnees[];
  /** Runs inside the core's transaction; leaves the sheets and the catalogue to the core. */
  effacer(db: Db, portee: Portee): void;
  /** System level only: what still uses the system's data. */
  utilisations?(db: Db, systemeId: number): LigneDonnees[];
}
/** A tool a script pushes data into without a catalogue (T-9): the natures key the batch's counters. */
export interface DeclarationImportation {
  natures: { nom: string; libelle: string; libellePluriel: string }[];
  appliquer(db: Db, acteur: Acteur, universId: number, cibleId: number, corps: unknown): unknown;
}
/** One line of a block a tool adds to a sheet: its text and the address it opens (AD-liens-3). */
export interface LigneBlocFiche { texte: string; adresse: string }
/** A block of a sheet that a tool computes under the reader's guards; the key is generic, the core names no module. */
export interface BlocFiche { cle: string; titre: string; lignes: LigneBlocFiche[] }
export const schemaBlocFiche = z.strictObject({
  cle: z.string().min(1), titre: z.string().min(1),
  lignes: z.array(z.strictObject({ texte: z.string().min(1), adresse: z.string().min(1) })).min(1),
});
/**
 * What a tool brings to the session of play (AD-seance-1, session model § 9.2): the core of the session knows no game
 * system and DISCOVERS the rules through this field. It is a declaration, not a dependency: the link does not go through
 * `dependances`, which never leave a module, so it has its own activation rule (`src/outils/table/activation.ts`).
 *
 * The functions that take `db` read the durable sheets through the owning tool's own functions, with the actor's rights;
 * the pure modules never see the database.
 */
export interface ContributionSeance {
  /** The pure modules of this tool: entities and episodes. Checked at registration (`verifierModuleSeance`). */
  modules(): ModuleSeance[];
  /** The only measures its modules may write (§ 3.8). */
  mesures: { nom: string; libelle: string; unite: string }[];
  /**
   * The kinds of participant it brings, each owned by one of its entity modules: `swn/pj` -> module `swn/pj`.
   * `joueurs: true`: the players play this kind. The thread then names its participants to the table (a roll, a find), gives
   * them a line in the directory and a counter of their own; without the mark it says nothing of them.
   * `images`: the field of `descendre`'s share that holds pictures, by source, for the participants of this kind ALONE: two
   * kinds may share a source key, and the core shows no other kind what that field holds.
   */
  genresParticipant: { genre: string; module: string; libelle: string; joueurs?: true; images?: string }[];
  /**
   * Whether the players play THIS participant, for a kind both sides use: a ship is the players' or their opponents', which
   * its state says, not its kind. `etat` is the state of its entity, `undefined` before it is born. A boolean wins over the
   * mark of the kind; `undefined` leaves `joueurs: true` of the kind to say. Pure: it runs in the page too.
   */
  joueurs?(participant: { cle: string; genre: string; etat: unknown }): boolean | undefined;
  /** The genres of element of preparation it brings (§ 7.5): a strict schema, a shape version, and its migration. */
  genresElement: {
    genre: string; libelle: string; forme: number; schema: z.ZodObject;
    migrer(donnees: unknown, deForme: number): unknown;
    verifier?(donnees: unknown, ctx: ContexteVerification): string | null;
  }[];
  /** The effects of an action it brings (§ 7.4): a strict schema with its own literal `effet`, and the pure function state -> deltas. */
  genresEffet?: {
    effet: string; schema: z.ZodObject;
    appliquer(l: Lecture<unknown>, effet: unknown): { ecarts: Ecart[]; ordres?: Ordre[] };
  }[];
  /**
   * The rolls cited in a text (§ 7.6): whether the key exists, who may roll, and with which dice. The core knows the shape only.
   * `verifier` checks the key of a CITED ROLL and nothing else: the weapons and objects a profile names (§ 6.1, § 6.2) are
   * checked by the service of the profiles, which reads the equipment catalogue of the tool that owns it; else `manques`.
   */
  jets?: {
    verifier(cle: string, ctx: unknown): boolean;
    candidats(l: Lecture<unknown>, cle: string): { participant: string; bonus: number }[];
    preparer(l: Lecture<unknown>, cle: string, sujet: string, choix?: Record<string, string>): { des: string; garder?: { n: number; sens: 'haut' | 'bas' }; bonus: number; sys: Record<string, unknown> } | { refus: string };
  };
  /**
   * What it draws on the players' screen that is no episode (§ 8.1, view of genre `outil`): pure, the same in the page. `lire` gives
   * `rendre` its share on the server, read with the rights of a GM; it is asked at each reading of the view, so it keeps what it read.
   */
  vues?: (VueOutil & { lire(db: Db, acteur: Acteur, universId: number): unknown })[];
  /** The participants (by durable source) this account holds through the tool's own links. Read at every request (§ 10.2). */
  lies(db: Db, universId: number, compteId: number): { genre: string; source: string }[];
  /** Reads the durable sheet through the owning tool's functions, with the actor's rights, and returns the start (§ 4.2). */
  amorcer(db: Db, acteur: Acteur, universId: number, demande: { genre: string; source: string }): unknown;
  /**
   * The deltas that bring a durable sheet READ AGAIN during the play into the entity of one participant (§ 4.3,
   * `table/socle:rafraichir`): `etat` is the state of its entity, `amorce` what `amorcer` returns today, `contexte` what
   * `contexte` built. Pure. Nothing to write is `[]`; a tool whose sheets never change in play does not provide it.
   */
  rafraichir?(participant: { cle: string; genre: string; espace: string; etat: unknown; amorce: unknown }, contexte: unknown): Ecart[];
  /** Ready starts for those who may walk in without notice (§ 4.2). */
  reserve(db: Db, acteur: Acteur, universId: number): { genre: string; source: string; nom: string; amorce: unknown }[];
  /** This tool's share of the package: resolved catalogue, settings. Read only (§ 11.2 `contributions`). */
  descendre(db: Db, acteur: Acteur, universId: number, participants: readonly { genre: string; source: string }[]): unknown;
  /** The context handed to the pure modules, built from that share, on the server and in the page. */
  contexte(part: unknown): unknown;
  /** The lines of the report for one participant (§ 4.5). */
  proposerReport(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter): LigneReport[];
  /** Writes the GM's choices on the durable sheet (§ 4.5); the core files the entry in the same transaction. */
  reporter(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, choix: ChoixReport[]): ResultatReport;
}
interface BaseOutil {
  cle: string;
  libelle: string;
  description: string;
  /** Where the tool applies (AD-sans-systeme-1); `applicable` alone decides it, `outilsOffrables` words the reason from it. */
  portee: 'tous' | 'avec-systeme' | { noms: string[] };
  dependances: string[];
  visibiliteParDefaut: { mj: boolean; joueur: boolean };
  usages: { nom: string; mjSeul: boolean }[];
  reglages: Reglages;
  catalogue?: DeclarationCatalogue;
  donnees?: DonneesOutil;
  importation?: DeclarationImportation;
  /** `false` hides the tool from the registry (decided at each read, never stored): the generation without an image engine (AD-88). */
  disponible?(): boolean;
  /** Carried by a token with no catalogue nor importation (AD-battlemap-api-3): a tool of the script door. */
  parJeton?: true;
  outilsAssistant?(ctx: ContexteOutil): Outil[];
  /**
   * Called by `retirerMembreNoyau` inside its transaction, before the member goes, for every registered tool, enabled or not
   * (disabling erases nothing, links must still follow; AD-personnages-gerer-4).
   */
  membreRetire?(db: Db, universId: number, compteId: number): void;
  /** Called by `supprimerFiche` inside its transaction, before the sheet goes, for every registered tool (AD-personnages-gerer-4). */
  ficheSupprimee?(db: Db, universId: number, ficheId: number): void;
  /** The block this tool adds to a sheet, read only, or null when the reader sees nothing (AD-liens-3). */
  blocsFiche?(db: Db, acteur: Acteur, universId: number, ficheId: number): BlocFiche | null;
  /** The live images of the sheets that name this tool (AD-image-astre-2): read only, one call per page, the reader's guards. */
  illustrationsFiches?(db: Db, acteur: Acteur, universId: number, demandes: { ficheId: number; ref: string }[]): Map<number, { adresse: string; nom: string }>;
  /** What this tool brings to the session of play: rules, kinds, adaptors (AD-seance-1). */
  seance?: ContributionSeance;
  /** `phrase`: what the tool does, 1 to 80 characters; `groupe`: the menu group (AD-menu-2). */
  ecran: { libelle: string; icone: string; phrase: string; groupe: GroupeMenuOutil };
}
/** The menu groups of a tool's line (AD-menu-2). */
export const GROUPES_MENU_OUTIL = ['univers', 'systeme', 'fonction'] as const;
export type GroupeMenuOutil = (typeof GROUPES_MENU_OUTIL)[number];
/** `version` is the optimistic-concurrency token of the map's own row, when its tool can change its visibility (E-10). */
export interface CarteOutil {
  id: number; titre: string; visible: boolean; version?: number;
  /** Size in cells, for the maps that have one (a composed map). */
  largeur?: number; hauteur?: number;
  /** Where the map opens in its editor, for the callers who may edit it; absent for the maps that have none. */
  adresse?: string;
}
/** Maps recompute on read after a setting changes (AD-128). */
export interface DeclarationCarte extends BaseOutil {
  type: 'carte';
  cartes(db: Db, acteur: Acteur, universId: number): CarteOutil[];
  creation?: CreationCarte;
  /** A map may carry managed sections too (T-7). */
  sections?: SectionGeree[];
}
/** How E-10 creates and shows a map of this tool without the core knowing the module (T-6). */
export interface CreationCarte {
  libelle: string;
  /** `taille` is optional: the tool applies its own defaults (AD-155, composed maps). */
  creer(db: Db, acteur: Acteur, universId: number, titre: string, taille?: { largeur?: number; hauteur?: number }): { id: number };
  rendreVisible(db: Db, acteur: Acteur, universId: number, id: number, visible: boolean, version: number): { version: number };
  /** Deletes one map of the tool; a tool whose maps cannot be deleted from E-10 leaves it out. */
  supprimer?(db: Db, acteur: Acteur, universId: number, id: number): void;
}
export interface ContexteSection {
  db: Db;
  acteur: Acteur;
  universId: number;
  ficheId: number;
  sectionId: number | null;
}
/** What was just written in a managed section. */
export interface EcritSection { contenu: string; sourceVersion: string; charge?: unknown }
/** A section a generator writes and locks (AD-122, AD-127): the section holds the text version only. */
export interface SectionGeree {
  /** Third part of `gere_par` (`module/outil/type`). */
  type: string;
  libelle: string;
  /** The declared usage (AD-126) the writer needs, e.g. `concevoir`. */
  usage: string;
  recalcul: 'geste' | 'proposition';
  /** The module ships a display component for this type (the browser then loads it, S-7). */
  composant?: boolean;
  /** The current version of the sources (catalogue, settings): cheap, read-only. */
  versionSource(ctx: ContexteSection): string;
  /** The text version and the source version it was made with; reads what the actor may read, never writes. */
  produire(ctx: ContexteSection): { contenu: string; sourceVersion: string; charge?: unknown };
  /**
   * Runs in the transaction of every write of the section, after it (S-3, V-4); an error rolls the write back.
   * `charge` is the opaque value `produire` returned, when the write comes from it.
   */
  apresEcriture?(ctx: ContexteSection, ecrit: EcritSection): void;
}
/** Generators record settings versions to mark designs stale (AD-128). */
export interface DeclarationGenerateur extends BaseOutil { type: 'generateur'; sections?: SectionGeree[] }
/** A play aid reads its settings live (AD-128); its screen is its entry point. */
export interface DeclarationAide extends BaseOutil { type: 'aide' }
export type DeclarationOutil = DeclarationCarte | DeclarationGenerateur | DeclarationAide;
export interface DeclarationModule {
  nom: string;
  libelle: string;
  /** Only the trial module sets it: offered under `KANEVAS_STUB=1` or `NODE_ENV=test`, never in a real deployment. */
  reserveBouchon?: true;
  reglagesCommuns: Reglages;
  outils: DeclarationOutil[];
  /** The delivered elements (instructions, skills, agents) this module brings to the assistant, no registry naming any (AD-agentique-2). */
  elementsAgentiques?(): ElementLivre[];
  routes?(app: FastifyInstance, garde: (cle: string) => preHandlerHookHandler): void | Promise<void>;
}

export function schemaValeur(forme: Forme): z.ZodType<ValeurReglage> {
  switch (forme.type) {
    case 'booleen': return z.boolean();
    case 'nombre': {
      const nombre = z.number().min(forme.min).max(forme.max);
      return forme.entier ? nombre.int() : nombre;
    }
    case 'texte': return z.string().max(forme.max);
    case 'choix': return z.enum(forme.valeurs);
  }
}
const forme = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('booleen') }),
  z.strictObject({ type: z.literal('nombre'), min: z.number(), max: z.number(), entier: z.boolean().optional() })
    .refine((f) => f.min <= f.max),
  z.strictObject({ type: z.literal('texte'), max: z.number().int().nonnegative() }),
  z.strictObject({ type: z.literal('choix'), valeurs: z.array(z.string()).min(1) }),
]);
const reglages = z.record(z.string().min(1), z.strictObject({
  libelle: z.string().min(1), aide: z.string().optional(),
  niveau: z.enum(['systeme+univers', 'univers']), forme,
  defaut: z.union([z.boolean(), z.number(), z.string()]), protege: z.boolean().optional(),
}));
const fonction = z.custom<(...args: never[]) => unknown>((v) => typeof v === 'function');
const schemaStrict = z.instanceof(z.ZodObject).refine((s) => s._zod.def.catchall instanceof z.ZodNever);
/** The `seance` field (AD-seance-1): strict like the rest, so that a misspelt member stops the registration. */
const seance = z.strictObject({
  modules: fonction,
  mesures: z.array(z.strictObject({ nom: z.string().regex(MOTIF_NOM_POINTE), libelle: z.string().min(1), unite: z.string() })),
  genresParticipant: z.array(z.strictObject({ genre: z.string().regex(MOTIF_CLE_MODULE), module: z.string().regex(MOTIF_CLE_MODULE), libelle: z.string().min(1), joueurs: z.literal(true).optional(), images: z.string().min(1).optional() })),
  genresElement: z.array(z.strictObject({
    genre: z.string().regex(MOTIF_CLE_MODULE), libelle: z.string().min(1), forme: z.number().int().min(1),
    schema: schemaStrict, migrer: fonction, verifier: fonction.optional(),
  })),
  genresEffet: z.array(z.strictObject({ effet: z.string().regex(MOTIF_CLE_MODULE), schema: schemaStrict, appliquer: fonction })).optional(),
  jets: z.strictObject({ verifier: fonction, candidats: fonction, preparer: fonction }).optional(),
  vues: z.array(z.strictObject({ module: z.string().regex(MOTIF_CLE_MODULE), reglages: schemaStrict, donnees: schemaStrict, rendre: fonction, lire: fonction })).optional(),
  joueurs: fonction.optional(), rafraichir: fonction.optional(),
  lies: fonction, amorcer: fonction, reserve: fonction, descendre: fonction, contexte: fonction,
  proposerReport: fonction, reporter: fonction,
});
const declaration = z.strictObject({
  nom: z.string().regex(/^[a-z][a-z0-9-]*$/), libelle: z.string().min(1), reserveBouchon: z.literal(true).optional(), reglagesCommuns: reglages,
  outils: z.array(z.strictObject({
    cle: z.string(), libelle: z.string().min(1), description: z.string(),
    type: z.enum(['carte', 'generateur', 'aide']),
    portee: z.union([z.literal('tous'), z.literal('avec-systeme'), z.strictObject({ noms: z.array(z.string().trim().min(1)).min(1) })]),
    dependances: z.array(z.string()),
    visibiliteParDefaut: z.strictObject({ mj: z.boolean(), joueur: z.boolean() }),
    usages: z.array(z.strictObject({ nom: z.string().min(1), mjSeul: z.boolean() })),
    catalogue: z.strictObject({
      natures: z.array(z.strictObject({ nom: z.string().regex(/^[a-z][a-z0-9_-]*$/),
        libelle: z.string().min(1), libellePluriel: z.string().min(1),
        schema: z.instanceof(z.ZodObject).refine((s) => s._zod.def.catchall instanceof z.ZodNever && !('cle' in s.shape)),
        resume: fonction })).min(1),
      stockage: z.strictObject({ lister: fonction, lirePar: fonction, ecrire: fonction,
        poserMasque: fonction, retraits: fonction, poserRetrait: fonction, compter: fonction, effacer: fonction }),
      verifier: fonction.optional(),
      conserve: fonction.optional(),
      preparer: fonction.optional(),
    }).optional(),
    donnees: z.strictObject({ compter: fonction, effacer: fonction, utilisations: fonction.optional() }).optional(),
    importation: z.strictObject({
      natures: z.array(z.strictObject({ nom: z.string().regex(/^[a-z][a-z0-9_-]*$/),
        libelle: z.string().min(1), libellePluriel: z.string().min(1) })).min(1),
      appliquer: fonction,
    }).optional(),
    reglages, seance: seance.optional(), disponible: fonction.optional(), parJeton: z.literal(true).optional(), outilsAssistant: fonction.optional(), membreRetire: fonction.optional(), ficheSupprimee: fonction.optional(), blocsFiche: fonction.optional(), illustrationsFiches: fonction.optional(), cartes: fonction.optional(),
    creation: z.strictObject({ libelle: z.string().min(1), creer: fonction, rendreVisible: fonction, supprimer: fonction.optional() }).optional(),
    sections: z.array(z.strictObject({
      type: z.string().regex(/^[a-z][a-z0-9_-]*$/), libelle: z.string().min(1), usage: z.string().min(1),
      recalcul: z.enum(['geste', 'proposition']), composant: z.boolean().optional(), versionSource: fonction, produire: fonction, apresEcriture: fonction.optional(),
    })).optional(),
    ecran: z.strictObject({ libelle: z.string().min(1), icone: z.string().min(1), phrase: z.string().min(1).max(80), groupe: z.enum(GROUPES_MENU_OUTIL) }),
  })), elementsAgentiques: fonction.optional(), routes: fonction.optional(),
});

/**
 * The `seance` contribution of one tool (AD-seance-1): every name it brings is its module's (`<module>/…`, `<module>.…` for a
 * measure) and is brought once; each of its pure modules holds the contract (a `joueur` command comes with
 * `verifierJoueur`); a kind of participant is owned by one of its entity modules; an effect carries its own literal.
 * The genres and the effects of the core have no module prefix (`moment`, `montrer`), so a tool can never take their names.
 */
function verifierSeance(nomModule: string, cle: string, s: ContributionSeance): void {
  const refuser = (texte: string): never => { throw new Error(`Invalid seance contribution of ${cle}: ${texte}.`); };
  const unique = (noms: string[], quoi: string) => {
    if (new Set(noms).size !== noms.length) refuser(`duplicate ${quoi}`);
  };
  const duModule = (noms: string[], quoi: string) => {
    for (const nom of noms) if (!nom.startsWith(`${nomModule}/`)) refuser(`${quoi} ${nom} is not under ${nomModule}/`);
  };
  const modules = s.modules();
  const fautes = modules.flatMap((m) => verifierModuleSeance(m));
  if (fautes.length > 0) refuser(fautes.join('; '));
  unique(modules.map((m) => m.cle), 'module');
  duModule(modules.map((m) => m.cle), 'module');
  unique(s.mesures.map((m) => m.nom), 'measure');
  for (const m of s.mesures) if (!m.nom.startsWith(`${nomModule}.`)) refuser(`measure ${m.nom} is not under ${nomModule}.`);
  unique(s.genresParticipant.map((g) => g.genre), 'kind of participant');
  duModule(s.genresParticipant.map((g) => g.genre), 'kind of participant');
  for (const g of s.genresParticipant) {
    if (!modules.some((m) => m.cle === g.module && m.role === 'entite')) refuser(`kind of participant ${g.genre} names no entity module`);
  }
  unique(s.genresElement.map((g) => g.genre), 'genre of element');
  duModule(s.genresElement.map((g) => g.genre), 'genre of element');
  const vues = (s.vues ?? []).map((v) => v.module);
  unique(vues, 'view');
  duModule(vues, 'view');
  const effets = s.genresEffet ?? [];
  unique(effets.map((e) => e.effet), 'effect');
  duModule(effets.map((e) => e.effet), 'effect');
  for (const e of effets) {
    const litteral = e.schema.shape.effet;
    if (!(litteral instanceof z.ZodLiteral) || !litteral.values.has(e.effet)) refuser(`effect ${e.effet} does not carry its own literal`);
  }
}

/** Developer errors abort registration, before a module can serve anything. */
export function verifierDeclaration(module: DeclarationModule): void {
  declaration.parse(module);
  const outils = new Map<string, DeclarationOutil>();
  const verifierReglages = (r: Reglages) => {
    for (const [nom, reglage] of Object.entries(r)) {
      if (!schemaValeur(reglage.forme).safeParse(reglage.defaut).success) {
        throw new Error(`Invalid default for ${module.nom}/${nom}.`);
      }
    }
  };
  verifierReglages(module.reglagesCommuns);
  for (const outil of module.outils) {
    if (!new RegExp(`^${module.nom}/[a-z][a-z0-9-]*$`).test(outil.cle) || outils.has(outil.cle)) {
      throw new Error(`Invalid or duplicate tool key: ${outil.cle}.`);
    }
    if (outil.type === 'carte' && typeof outil.cartes !== 'function') throw new Error('A map needs its map reader.');
    if ((outil as { creation?: unknown }).creation !== undefined && outil.type !== 'carte') throw new Error('Only a map declares a creation.');
    if (outil.type === 'generateur' && !outil.usages.some((u) => u.nom === 'concevoir')) {
      throw new Error('A generator needs the concevoir usage.');
    }
    const sections = (outil as { sections?: SectionGeree[] }).sections;
    if (sections !== undefined) {
      if (outil.type !== 'generateur' && outil.type !== 'carte') throw new Error('Only a generator or a map declares sections.');
      if (new Set(sections.map((s) => s.type)).size !== sections.length) {
        throw new Error(`Duplicate section type in ${outil.cle}.`);
      }
      for (const s of sections) {
        if (!outil.usages.some((u) => u.nom === s.usage)) throw new Error(`Unknown usage ${s.usage} for ${outil.cle}/${s.type}.`);
      }
    }
    if (new Set(outil.usages.map((u) => u.nom)).size !== outil.usages.length) throw new Error('Duplicate usage.');
    if (outil.catalogue) {
      const noms = outil.catalogue.natures.map((n) => n.nom);
      if (new Set(noms).size !== noms.length || noms.some((n) => ['catalogue', 'version'].includes(n))) {
        throw new Error('Invalid or duplicate catalogue nature.');
      }
    }
    if (outil.importation) {
      const noms = outil.importation.natures.map((n) => n.nom);
      if (new Set(noms).size !== noms.length || noms.some((n) => outil.catalogue?.natures.some((c) => c.nom === n))) throw new Error('Duplicate importation nature.');
    }
    if (outil.seance) verifierSeance(module.nom, outil.cle, outil.seance);
    verifierReglages(outil.reglages);
    outils.set(outil.cle, outil);
  }
  const enCours = new Set<string>();
  const vus = new Set<string>();
  const visiter = (cle: string) => {
    if (enCours.has(cle)) throw new Error(`Cyclic dependency: ${cle}.`);
    if (vus.has(cle)) return;
    const outil = outils.get(cle);
    if (!outil) throw new Error(`Unknown dependency: ${cle}.`);
    enCours.add(cle);
    outil.dependances.forEach(visiter);
    enCours.delete(cle);
    vus.add(cle);
  };
  outils.forEach((o) => visiter(o.cle));
}

/** The one place that decides from `portee` whether a tool applies; `null` is a universe without a game system. */
export function applicable(outil: DeclarationOutil, nomSysteme: string | null): boolean {
  const plier = (s: string) => s.trim().toLowerCase();
  if (outil.portee === 'tous') return true;
  if (nomSysteme === null) return false;
  return outil.portee === 'avec-systeme' || outil.portee.noms.some((n) => plier(n) === plier(nomSysteme));
}
