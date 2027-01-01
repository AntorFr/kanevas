/** What `GET …/outils/swn/personnages…` returns, as the browser reads it (AD-personnages-socle-3). Values come from the module's calculation. */
/** A picture of the library; `deLaFiche`: the character has none of its own, this is its linked sheet's illustration. */
export interface Image { id: number; url: string }
export type Portrait = Image & { deLaFiche?: true };

export interface LignePersonnage {
  id: number;
  cle: string;
  nom: string;
  niveau: number | null;
  classe: string | null;
  joueur: { nom: string } | null;
  perime: boolean;
  portrait: Portrait | null;
}

export interface Competence { cle: string; nom: string; niveau: number; attribut?: string | null; psychique: boolean; resume: string | null; description: string | null }
export interface Talent { cle: string; nom: string; niveau: number; resume: string | null; description: string | null; texte: string[] }
export interface Technique { id: string; nom: string; niveau: number; discipline_nom: string | null; resume: string | null; description: string | null }
export interface Discipline { cle: string; nom: string; niveau: number; resume: string | null; description: string | null }
export interface Trait { source: string; source_nom: string; nom: string; resume: string | null; description: string | null }
export interface Arme { nom: string; toucher: number | null; degats: string; portee?: string | null; chargeur?: number | null; choc: string | null; notes: string[]; etat: string; resume: string | null; description: string | null }
export interface Objet {
  ligne: number; nom: string; qte: number; etat: string; enc: number;
  charges: { max: number; restantes: number } | null;
  mods: { cle: string; nom: string }[]; resume: string | null; description: string | null;
}

export interface FichePersonnage {
  identite: { nom?: string };
  classe: { nom: string } | null;
  partielles: { nom: string }[];
  traits_classe: Trait[];
  origine: { nom: string } | null;
  espece: { nom: string } | null;
  niveau: number; xp: number | null; credits: number | null; xp_restants: number | null;
  attributs: { id: string; score: number; mod: number }[];
  competences: Competence[];
  sauvegardes: { physique: number; evasion: number; mentale: number };
  bonus_attaque: number; initiative: number;
  pv: { max: number; actuels: number };
  tension: { max: number | null; actuelle: number };
  effort: { max: number; libres: number; engage: { scene: number; jour: number } };
  mods: Record<string, number>; malus_tests: Record<string, number>;
  ca: number; ca_source: string; reduction: string | null; notes_combat: string[];
  armes: Arme[]; equipement: Objet[];
  enc: { pret: number; pret_max: number; range: number; range_max: number; etat: string };
  talents: Talent[]; techniques: Technique[]; disciplines: Discipline[];
  creation: { methode: string | null; attributs: Record<string, number> | null; des_attributs: Record<string, number[]> | null; mode_historique: string | null; loisir: string | null };
}

/** State of play as `etat_jeu` carries it (docs/donnees.md). */
export interface Jeu {
  pv_actuels?: number; tension?: number;
  effort_engage?: { scene?: number; jour?: number };
  lignes?: Record<string, { etat?: string; charges_restantes?: number }>;
  versions_enregistrees?: { catalogue?: string | number; reglages?: string | number };
}

export interface DroitsPersonnage { identite: boolean; supprimer: boolean; xp: boolean; lier: boolean; libre: boolean }

export interface VuePersonnage {
  id: number; nom: string; joueur: { nom: string } | null;
  fiche: FichePersonnage; non_apprises: Competence[]; erreurs: string[]; perime: boolean;
  version_jeu: number; etat_jeu: Jeu;
  /** The catalogue has no level progression: `fiche` is empty, the page says why (AD-personnages-progression-3). */
  manque?: 'progression';
  droits: DroitsPersonnage; version: number; xp: number; libre: boolean; notes: string;
  ficheDeLaBase: { id: number; titre: string; illustration: Image | null } | null; portrait: Portrait | null;
}

export interface LigneJournal {
  id: number; date: string;
  auteur: { nom: string } | { jeton: string } | 'assistant' | 'import';
  geste: string | null;
  /** The state before a `jeu` line (kept 30 days); absent after. */
  valeurAvant?: unknown;
}
