import type { EntreeSon } from './sons.js';
import type { BlocFiche } from '../outils/declaration.js';
export type Role = 'mj' | 'joueur';

export { TYPES_FICHE, type TypeFiche } from './types-fiche.js';
import type { TypeFiche } from './types-fiche.js';
import type { Geree } from './sections-gerees.js';

/**
 * Who is asking. `modeJoueur` (AD-39) only restricts READS: the caller is read
 * as a player who authors no section. Writes ignore it.
 */
export interface Acteur {
  compteId: number;
  modeJoueur?: boolean;
}

export interface Compte {
  id: number;
  /** The login (the principal provider's key), null for an account known by its mail alone. */
  username: string | null;
  email: string | null;
  pseudo: string | null;
  /** The displayed name: pseudo, else login, else mail (`comptes.nom_affiche`). */
  nom: string;
  creeLe: string;
}

export interface Univers {
  id: number;
  /** Readable identifier, the address of the universe (AD-146); a member reads it. */
  cle: string;
  nom: string;
  description: string;
  creeLe: string;
}

export interface Membre {
  compteId: number;
  /** The login, null for an account without one. */
  username: string | null;
  /** The displayed name. */
  nom: string;
  role: Role;
}

export interface SectionRow {
  id: number;
  fiche_id: number;
  titre: string;
  ordre: number;
  cle: string;
  contenu: string;
  /** `contenu` without the GM blocks (AD-114), kept by `sections.ts` at each write. */
  contenu_public: string;
  version: number;
  modifie_le: string;
  joueurs_lisent: number;
  joueurs_ecrivent: number;
  auteur_id: number | null;
  auteur_lit: number;
  auteur_ecrit: number;
  /** `module/outil/type` of the tool that manages the section (AD-127), null for a free section. */
  gere_par: string | null;
  /** Version of the sources the managed text was produced with (AD-128), null with `gere_par`. */
  source_version: string | null;
}

export interface Audience {
  joueursLisent: boolean;
  joueursEcrivent: boolean;
  auteurId: number | null;
  auteurLit: boolean;
  auteurEcrit: boolean;
}

export interface SectionVue {
  id: number;
  /** Key of the section (B-104): the GM outside player mode only, like the sheet's. */
  cle?: string;
  titre: string;
  ordre: number;
  /** Markdown source: only when the caller may write the section (AD-113). */
  contenu?: string;
  /** The source rendered by `rendreMarkdown`, for every reader. */
  html: string;
  version: number;
  modifieLe: string;
  /** Whether the caller may write the content (as seen in this view). */
  peutEcrire: boolean;
  /** Only in a GM view (never in player mode): the four switches and the author. */
  audience?: Audience;
  /** Attachments the caller sees; filled by a sheet read (AD-67). */
  piecesJointes?: PieceJointeVue[];
  /** The sound entries the caller reads, in order (AD-sons-7); filled by a sheet read. */
  sons?: EntreeSon[];
  /** Only on a section managed by a tool (AD-128): the banner's state, never the source. */
  geree?: Geree;
}

export interface PieceJointeVue {
  id: number;
  nom: string;
  taille: number;
  image: boolean;
  /** Only rendered to the GM outside player mode. */
  secrete?: boolean;
  /** The file is closed to this reader: `nom` is the sentence, nothing else of the file. */
  ferme?: boolean;
  /** The origin key of a file the import has not delivered yet (GM only, E-9); `id` is negative, `nom` the sentence. */
  attente?: string;
}

/** A passage of a readable section that matches a search (AD-145). */
export interface Passage {
  section: number;
  titre: string;
  extrait: string;
}

export interface Fiche {
  id: number;
  /** Key of the sheet (AD-146): the GM outside player mode only; a reader's body never carries it. */
  cle?: string;
  universId: number;
  type: TypeFiche;
  titre: string;
  /** Free sub-type (B-52), null when none. */
  sousType: string | null;
  /** Derived from player-readable sections (B-57); GM outside player mode only. */
  visibleJoueurs?: boolean;
  /** Where the sheet comes from (AD-154, AD-157): the universe's own, or an element of its attached system. */
  origine?: 'univers' | 'systeme' | 'surcharge';
  /** The element this sheet customises (AD-surcharge-2): only for a copy, and only to a reader of the system. */
  surchargeDe?: number;
  /** The system of an element (AD-157); absent for a universe's own sheet. */
  systeme?: { id: number; nom: string };
  charge: Record<string, unknown>;
  creeLe: string;
  modifieLe: string;
  /** Opaque token of the illustration (AD-93), null when the sheet has none. */
  illustration: IllustrationVue | null;
  /** Aliases and labels, sorted (AD-118); carried by the sheets of the list. */
  alias?: string[];
  etiquettes?: string[];
  /** With a search: the first alias that answers when the title does not (AD-118 (3)). */
  aliasTrouve?: string;
  /** With `extraits` (AD-145): the matching readable sections with their excerpt. */
  passages?: Passage[];
  /** With a linked search including descendants: the readable other end, absent for a direct link. */
  via?: { id: number; titre: string };
}

export type IllustrationVue =
  | {
      /** The file of the media library (bytes at `GET /fichiers/:id?v=<jeton>`). */
      id: number;
      jeton: string;
    }
  /** The reader may not read the file: no address, only the state (AD-117). */
  | { fermee: true; message: string }
  /** The file of this origin key is not delivered yet (GM outside player mode only, E-9). */
  | { attente: true; cle: string }
  /** The live image of a tool's body, drawn at each display (AD-image-astre-2); the client adds `?cote=`. */
  | { vivante: true; adresse: string; nom: string }
  /** The body of a live illustration is gone, unlinked or its tool off (GM outside player mode only, AD-image-astre-3). */
  | { orpheline: true; message: string };

/** Why a sheet cites another one (AD-100): a link in one of its sections, or a relation. */
export type Pourquoi = { genre: 'lien'; section: string } | { genre: 'relation'; libelle: string };

/** One line of « Mentionnée dans »: a source sheet the reader may read, once, with all its reasons. */
export interface Mention {
  ficheId: number;
  titre: string;
  type: TypeFiche;
  pourquoi: Pourquoi[];
}

export interface PageMentions {
  mentions: Mention[];
  /** More sources exist beyond this page — computed on what the reader sees only. */
  suite: boolean;
  /** How many sources follow this page, for the reader (0 when `suite` is false). */
  restantes: number;
}

/** An ancestor the reader may read (AD-115 (2)). */
export interface Ancetre {
  id: number;
  titre: string;
  type: TypeFiche;
}

/** A child in « Contient » (AD-115 (3)): no count of what is hidden. */
export interface Enfant {
  id: number;
  titre: string;
  type: TypeFiche;
  sousType: string | null;
  /** Derived from player-readable sections (B-57); GM outside player mode only. */
  visibleJoueurs?: boolean;
  /** At least one child the caller reads, every type (AD-129). */
  aDesEnfants: boolean;
}

export interface PageEnfants {
  enfants: Enfant[];
  suivant: string | null;
}

/** A sheet of the tree of a type: `dans` is its readable parent of another type. */
export interface FicheArbre extends Fiche {
  aDesEnfants: boolean;
  dans: { id: number; titre: string } | null;
}

export interface FicheVue extends Fiche {
  /** Readable ancestors, highest first (AD-115 (2)). */
  ancetres: Ancetre[];
  /** Other names of the sheet and its labels (AD-118), sorted. */
  alias: string[];
  etiquettes: string[];
  sections: SectionVue[];
  /** « Mentionnée dans »: the first page (AD-100); the rest through `GET …/mentions?apres=`. */
  mentions: Mention[];
  mentionsSuite: boolean;
  /** The sources beyond the first page, as this reader sees them. */
  mentionsRestantes: number;
  /** Blocks the accessible tools add (AD-liens-3, E-9); empty for most sheets, no count of what is hidden. */
  blocs: BlocFiche[];
  /** Import origin key (B-50): only in the GM view (outside player mode), never in a reader's answer. */
  cleOrigine?: string;
  /** A report only (AD-124 (4)): the adventure it names, for a reader of that adventure; `campagneSupprimee` for a GM when it is gone. */
  campagneId?: number;
  campagneNom?: string;
  campagneSupprimee?: true;
}
