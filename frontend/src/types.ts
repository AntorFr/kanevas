export type Role = 'mj' | 'joueur';

export interface UniversListe {
  id: number;
  /** Readable identifier (B-100): the address of the universe; absent from older answers. */
  cle?: string;
  nom: string;
  description: string;
  role: Role;
  /** `personnalisees`: the GM's count of customised sheets (AD-surcharge-4), absent for a player. */
  systeme?: { id: number; nom: string; personnalisees?: number } | null;
  nbMembres?: number;
}

export interface Moi {
  username: string;
  groups: string[];
  limites: { contenuSection: number };
  /** The account is a GM of at least one universe or system: the global sound library is for it alone. */
  mjQuelquePart?: boolean;
}

/** A game system as the account sees it (AD-94): only its own universes are ever named. */
export interface SystemeCompte {
  id: number;
  nom: string;
  nbUnivers: number;
  mesUnivers: { id: number; nom: string; role: Role }[];
  peutEcrire: boolean;
}
