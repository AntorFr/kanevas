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
/** `bonus`: the key of the bonus skill; `pris_au`: the level it was last taken at (1 at creation, `null` from an imported base). */
export interface Talent {
  cle: string; id: string; nom: string; niveau: number; competence: string | null; bonus: string | null; type: string | null; pris_au?: number | null;
  resume: string | null; description: string | null; texte: string[];
}
export interface Technique { id: string; nom: string; niveau: number; discipline_nom: string | null; resume: string | null; description: string | null }
export interface Discipline { cle: string; nom: string; niveau: number; resume: string | null; description: string | null }
export interface Trait { source: string; source_nom: string; nom: string; resume: string | null; description: string | null }
export interface Arme { nom: string; toucher: number | null; degats: string; portee?: string | null; chargeur?: number | null; choc: string | null; notes: string[]; etat: string; resume: string | null; description: string | null }
export interface Objet {
  ligne: number; nom: string; qte: number; etat: string; enc: number;
  charges: { max: number; restantes: number } | null;
  mods: { cle: string; nom: string; resume?: string | null; inconnu?: boolean }[]; resume: string | null; description: string | null;
  /** The catalogue's key; `nom_fiche`: the name given on the sheet, `nom_catalogue`: the catalogue's. */
  cle?: string; nom_fiche?: string | null; nom_catalogue?: string | null;
  /** Why a line stowed by default is (AD-personnages-equiper-4). */
  raison_etat?: string | null;
  categorie?: string | null; sans_mod?: boolean;
  /** The object left the catalogue. */
  inconnu?: boolean;
}

/** The level's hit points: the dice or the typed maximum, and the figures the module computed. */
export interface PvNiveau {
  niveau: number; des: number[] | null; pv: number | null; con: number;
  par_niveau: { nom: string; valeur: number }[];
  total: number | null; ancien: number; nouveau: number | null;
}

interface Verdict { ok: boolean; raison?: string }
export interface OptionCompetence extends Verdict {
  id: string; nom: string; actuel?: number; vers: number; cout?: number; a_payer?: number; expert?: boolean; psy: boolean; reserve: number;
  resume: string | null; description: string | null;
}
export interface OptionAttribut extends Verdict { id: string; score: number; mod: number; mod_apres: number; cout?: number }

/** A talent the level may give; `bonus` lists the bonus skills to choose among, `competence` is that of a repeatable talent. */
export interface OptionTalent {
  id: string; nom: string; niveau: number; type?: string | null; competence: string | null; bonus: string[]; nouveau: boolean;
  texte?: string | null; resume: string | null; description: string | null; raison?: string;
}
export interface OptionTechnique extends Verdict {
  id: string; nom: string; discipline: string; id_discipline: string; niveau: number; a_payer: number; connue?: boolean;
  resume: string | null; description: string | null;
}
export interface OptionGratuite extends Verdict {
  id: string; nom: string; discipline: string; id_discipline: string; niveau: number; choisie: boolean;
  resume: string | null; description: string | null;
}
export interface TechniquesGratuites {
  dues: number;
  /** Key `*`: any discipline (the wild psychic's power). */
  par_discipline: Record<string, number>;
  choisies: string[];
  choix: OptionGratuite[];
  retraits: (Verdict & { id: string })[];
}

/** What the level in progress offers, each verdict the module's (`options.ts`); `null` when no level was gained. */
export interface Options {
  niveau: number;
  points: { reste: number; reste_expert: number; reste_psy: number; reste_comp: number; formation: { competence: string; reste: number } | null };
  expert: boolean; psychique: boolean;
  competences: OptionCompetence[];
  attributs: OptionAttribut[];
  techniques: OptionTechnique[];
  gratuites: TechniquesGratuites | null;
  /** `null`: the level gives no talent. */
  talents: { permis: OptionTalent[]; exclus: OptionTalent[]; choisi: { id: string; competence?: string } | null } | null;
  annulations: (Verdict & { type: string; id: string })[];
}

export interface FichePersonnage {
  identite: { nom?: string };
  classe: { nom: string } | null;
  partielles: { nom: string }[];
  traits_classe: Trait[];
  origine: { nom: string } | null;
  espece: { nom: string } | null;
  niveau: number; xp: number | null; credits: number | null; xp_restants: number | null; xp_prochain: number;
  /** The steps of the level in progress and its hit points as written out (AD-personnages-monter-1). */
  etapes?: { nom: string; fait: boolean }[];
  pv_niveau?: PvNiveau | null;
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
  enc: { pret: number; pret_max: number; range: number; range_max: number; etat: string; mouvement?: number; trop?: boolean };
  talents: Talent[]; techniques: Technique[]; disciplines: Discipline[];
  reserves?: Record<string, number>;
  creation: { methode: string | null; attributs: Record<string, number> | null; des_attributs: Record<string, number[]> | null; mode_historique: string | null; loisir: string | null };
}

/** State of play as `etat_jeu` carries it (docs/donnees.md). */
export interface Jeu {
  pv_actuels?: number; tension?: number;
  effort_engage?: { scene?: number; jour?: number };
  lignes?: Record<string, { etat?: string; charges_restantes?: number }>;
  versions_enregistrees?: { catalogue?: string | number; reglages?: string | number };
}

export interface DroitsPersonnage { equiper: boolean; identite: boolean; supprimer: boolean; xp: boolean; lier: boolean; libre: boolean; monter: boolean; relancer: boolean }

export interface VuePersonnage {
  id: number; nom: string; joueur: { nom: string } | null;
  fiche: FichePersonnage; non_apprises: Competence[]; options: Options | null; erreurs: string[]; problemes: string[] | null; perime: boolean;
  /** What the route would refuse: the passing of a level, and the level's dice with the reason. */
  gestes_niveau: { passer: boolean; refus_pv: string | null };
  version_jeu: number; etat_jeu: Jeu;
  /** The catalogue has no level progression: `fiche` is empty, the page says why (AD-personnages-progression-3). */
  manque?: 'progression';
  /** The version of the catalogue of now: the page reads the catalogue again when it moved. */
  version_catalogue: string;
  credits: number;
  droits: DroitsPersonnage; version: number; xp: number; libre: boolean; notes: string;
  ficheDeLaBase: { id: number; titre: string; illustration: Image | null } | null; portrait: Portrait | null;
}

export interface LigneJournal {
  id: number; date: string;
  auteur: { nom: string } | { jeton: string } | 'assistant' | 'import';
  geste: string | null;
  /** The state before a `jeu` line (kept 30 days); absent after. */
  valeurAvant?: unknown;
  /** What a level gesture named: its level, the element bought, undone or taken. */
  detail?: { niveau?: number; nom?: string };
  /** The words of an equipment line (AD-personnages-equiper-5). */
  resume?: string;
}
