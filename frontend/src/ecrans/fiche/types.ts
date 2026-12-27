import type { Role } from '../../types';

export interface Audience {
  joueursLisent: boolean;
  joueursEcrivent: boolean;
  auteurId: number | null;
  auteurLit: boolean;
  auteurEcrit: boolean;
}

/** An attachment as the sheet read carries it (AD-67); `secrete` only in a GM view. */
export interface PieceJointe {
  id: number;
  nom: string;
  taille: number;
  image: boolean;
  secrete?: boolean;
  /** Closed to this reader: `nom` is the sentence « … réservé au MJ. ». */
  ferme?: boolean;
  /** Origin key of a file the import has not delivered yet (GM only): `nom` is the sentence (E-9). */
  attente?: string;
}

/** The `geree` object of a managed section's view (AD-128): never the source, only what the banner needs. */
export interface Geree {
  outil: string | null;
  libelle: string | null;
  type: string;
  lien: string | null;
  etat: 'a_jour' | 'perime' | 'desactive';
  recalcul: 'geste' | 'proposition' | null;
  peutRecalculer: boolean;
  peutOuvrir: boolean;
  propositionId: number | null;
  composant: boolean;
}

/** One sound entry of a section as the sheet read carries it (E-36, `EntreeSon` of the service). */
export interface EntreeSonSection {
  position: number;
  /** The sound, when the reader reads it; null for a missing one (GM only). */
  son: { cle: string; nom: string; type: 'musique' | 'fond' | 'bruitage'; visibilite: 'joueurs' | 'mj'; boucleSansCouture: boolean } | null;
  /** A missing sound (GM only); `cle` when the sound still exists but the GM no longer reads it (removed). */
  manquant: { nom: string; description: string; ou: string; cle?: string } | null;
  libelle: string;
  lecture: 'musique' | 'fond' | 'bruitage' | null;
  gainDb: number;
  boucle: boolean;
  consigne: string;
}

export interface SectionVue {
  id: number;
  titre: string;
  ordre: number;
  /** Markdown source: only when the caller may write the section (AD-113). */
  contenu?: string;
  /** The rendered source (AD-113), for every reader. */
  html: string;
  version: number;
  modifieLe: string;
  peutEcrire: boolean;
  piecesJointes?: PieceJointe[];
  /** Only in a GM view (never in player mode). */
  audience?: Audience;
  /** Present for a section written by a tool (no editor, a banner). */
  geree?: Geree;
  /** The sound entries the reader reads (E-36); absent or empty when none. */
  sons?: EntreeSonSection[];
}

export interface Fiche {
  id: number;
  /** `systeme`: an element of the attached game system, read-only here (AD-157); `univers` otherwise. */
  origine?: 'univers' | 'systeme' | 'surcharge';
  /** The system of an element. */
  systeme?: { id: number; nom: string };
  /** The element a customisation copies (AD-surcharge-2): only for a copy, and only to a reader of the system. */
  surchargeDe?: number;
  /** Readable key `type:name` (B-99): only in the body of a GM outside player mode (AD-146). */
  cle?: string;
  universId: number;
  type: string;
  titre: string;
  creeLe?: string;
  /** Free sub-type under the title (AD-120), absent when the sheet has none. */
  sousType?: string | null;
  charge: { v?: number; pj?: boolean; statut?: string; disparu?: boolean };
  /** The sheet's illustration (AD-93): `jeton` changes at each replacement and goes in the image address. */
  illustration?: { id: number; jeton: string } | { fermee: true; message: string } | { attente: true; cle: string }
    /** The live image of a body (AD-image-astre-2): `adresse` is the route, the client adds `?cote=`. */
    | { vivante: true; adresse: string; nom: string }
    /** The body of a live illustration is gone (GM only, AD-image-astre-3). */
    | { orpheline: true; message: string }
    | null;
  /** Aliases and labels (AD-118), sorted by the server. */
  alias?: string[];
  etiquettes?: string[];
  /** B-57: a GM outside player mode only; `false` = no section is readable by the players. Absent for anyone else. */
  visibleJoueurs?: boolean;
  /** With a search: the alias that answers when the title does not. */
  aliasTrouve?: string;
  /** Readable sub-place through which the linked-sheet search found this row (AD-130). */
  via?: { id: number; titre: string };
  /** A report only: the adventure it names, for a reader of that adventure; `campagneSupprimee` for a GM when it is gone. */
  campagneId?: number;
  campagneNom?: string;
  campagneSupprimee?: true;
}

/** One line of « Mentionnée dans » (AD-100). */
export interface Mention {
  ficheId: number;
  titre: string;
  type: string;
  pourquoi: ({ genre: 'lien'; section: string } | { genre: 'relation'; libelle: string })[];
}

/** A readable ancestor, highest first (AD-115 (2)). */
export interface Ancetre {
  id: number;
  titre: string;
  type: string;
}

/** A child in « Contient » (AD-115 (3)). */
export interface Enfant {
  id: number;
  titre: string;
  type: string;
  sousType: string | null;
  /** At least one child the caller reads, every type (AD-129). */
  aDesEnfants: boolean;
}

export interface PageEnfants {
  enfants: Enfant[];
  suivant: string | null;
}

export interface FicheVue extends Fiche {
  /** Readable ancestors, highest first; the unreadable ones are skipped by the server. */
  ancetres?: Ancetre[];
  sections: SectionVue[];
  /** « Mentionnée dans »: the first page, what the reader sees only. */
  mentions?: Mention[];
  mentionsSuite?: boolean;
  mentionsRestantes?: number;
  /** Blocks added by the accessible tools (E-9, AD-liens-3), e.g. « Sur la carte spatiale »: absent or empty when none. */
  blocs?: BlocOutil[];
  /** Origin key of an imported sheet (B-50): sent to the GM outside player mode only. */
  cleOrigine?: string;
}

export interface PageFiches {
  fiches: Fiche[];
  suivant: string | null;
}

/** What a section block receives (see `registre.ts`). `role` is the effective one (player mode = joueur). */
export interface PropsBlocSection {
  universId: number;
  fiche: FicheVue;
  section: SectionVue;
  role: Role;
  /** `?mode=joueur` when the GM views as a player, else ''. */
  suffixeMode?: string;
  /** Refetches the sheet after a write. */
  rafraichir: () => Promise<void>;
  /**
   * The sheet is an element of a system's space (E-36 on a system, AD-sons-9): the list is written at the system's door and
   * the choice list offers its library alone. `lecture` is the door that serves the sounds to this reader: the system's for
   * its GM, the universe's of a GM of an attached universe otherwise.
   */
  systeme?: { id: number; lecture: string };
}

/** A line of a tool's block: its text and the in-app address it opens. */
export interface LigneBlocOutil { texte: string; adresse: string }
/** A block a tool adds to the sheet (AD-liens-3). */
export interface BlocOutil { cle: string; titre: string; lignes: LigneBlocOutil[] }
