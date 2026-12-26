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
  /** The login, null for an account known by its mail alone. */
  username: string | null;
  mail?: string | null;
  pseudo?: string | null;
  /** The displayed name: pseudo, else login, else mail. */
  nom: string;
  /** What a player gives their GM: the login, else the mail. */
  identifiant?: string | null;
  groups: string[];
  /** The label of the provider that opened the session. */
  connexion?: string | null;
  limites: { contenuSection: number };
  /** The account is a GM of at least one universe or system: the global sound library is for it alone. */
  mjQuelquePart?: boolean;
  /** Only the instance admin creates a universe (AD-connexion-6; everyone in stub mode). */
  peutCreerUnivers?: boolean;
}

/** A game system as the account sees it (AD-94): only its own universes are ever named. */
export interface SystemeCompte {
  id: number;
  nom: string;
  nbUnivers: number;
  mesUnivers: { id: number; nom: string; role: Role }[];
  peutEcrire: boolean;
}

/**
 * `GET /api/systemes/:sid` (`lireSystemeComplet`): the system as the account reads it. `fiches` is present
 * only for who reads the elements — the instance admin with no role on the system gets the types and none (AD-espace-systeme-4).
 */
export interface SystemeComplet extends SystemeCompte {
  types: { type: string; active: boolean }[];
  mots: { type: string; singulier: string; pluriel: string; nouveau: string; icone: string }[];
  fiches?: unknown[];
  suivant?: string | null;
}
