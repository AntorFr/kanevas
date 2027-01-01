// Types of the character module (AD-personnages-socle-1, AD-personnages-socle-2).
// Pure: this folder imports nothing from outside itself (no database, clock, random, fs).

/** The nine natures of the tool's catalogue (AD-personnages-6, AD-personnages-17); `progression` stays last. */
export const NATURES = [
  'competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes', 'progression',
] as const
export type Nature = (typeof NATURES)[number]

/**
 * One resolved catalogue entry (the two levels already merged by `services/catalogues.ts`).
 * `donnees` carries the effect codes of its nature; the shapes are documented per nature below.
 */
export interface Entree {
  cle: string
  nom: string
  nom_en?: string | null
  description?: string | null
  resume?: string | null
  source?: string | null
  donnees?: Record<string, any>
}

/** What the server resolves and the browser reads (`GET …/catalogue`): the same object. */
export interface Catalogue {
  version: string | number
  natures: Partial<Record<Nature, Entree[]>>
}

/*
 * `donnees` per nature (all optional unless said):
 *  - competences : { psychique?, combat?, mains_nues?, entretien?, sans_formation?, attribut? }
 *      `attribut`: one of the six, preselected in the roll dialog (none otherwise).
 *      `sans_formation`: the level counted for an untrained weapon (default -2).
 *  - origines    : { code_competence_gratuite, codes_croissance[], codes_apprentissage[], codes_competences_rapides[] }
 *  - classes     : { relance_competence?, rate_touche? (dice codes: a re-roll offered after a skill test, an attack that hits anyway),
 *                  code: 'expert' | 'guerrier' | 'psychique' | 'aventurier' | 'expert_partiel' | 'guerrier_partiel'
 *                  | 'psychique_partiel', traits?: [{ nom, resume?, description? }], defense? }
 *  - talents     : { type: 'combat' | 'non_combat', repetable?, niveau_1?, niveau_2?, competence_bonus? (key | keys),
 *                  psychique?: 'requis' | 'interdit', effets_calc? }
 *      effets_calc: { pv_par_niveau?, ca_minimum?: { base, par_demi_niveau }, degats_competence?: 'distance' | 'melee',
 *                     mains_nues?: string[], initiative?, des_test?: { competence: key | 'choisie', des: 3 | 4, des_niveau_2?, situation? },
 *                     initiative_garde_meilleur?, rate_degats?: { formule, competence, niveau_min }, formation_psychique?, psychique_sauvage?, effort?, effort_sauvage?: [n1, n2], defense? }
 *  - disciplines : { competence?: key (default: its own key), effort_seuils?: number[] }
 *  - techniques  : { discipline, niveau, base?, repetable?, defense? }   (`base`: the discipline's basic power, level 0)
 *  - equipement  : { categorie, ca?, bouclier?, enc?, charges?, degats?, competence?, attribut?, proprietes?, bonus_toucher?,
 *                    sans_jet?, degats_fixes?, choc?, portee?, chargeur?, modes?, effet_calc?, reduction_degats?, notes_fiche? }
 *  - especes     : no effect (AD-personnages-6)
 *  - progression : one entry of key `progression`, its `donnees` a whole `Progression` (AD-personnages-17)
 * `defense`: what answers a blow in session, read by the fight on the ground (`schemaDefense`, `seance/sol.ts`); this tool ignores it.
 */

/** The level progression, a datum of the catalogue: the module holds no default of it (AD-personnages-17). */
export interface Progression {
  /** `[{ niveau, xp }]` ascending, the first is level 1. */
  table_xp: { niveau: number; xp: number }[]
  /** XP added per level beyond the last row of the table. */
  xp_par_niveau_suivant: number
  /** Cost of a skill's next level: `vers_niveau` is the level aimed (0 = learn it). */
  cout_competence: { vers_niveau: number; cout: number; niveau_perso_min: number }[]
  cout_attribut_table: { amelioration: number; cout: number; niveau_perso_min: number }[]
  niveaux_talents: number[]
}

export interface Reglages {
  version?: string | number
  /** House rule (B-185): where an attribute bonus that passes 18 may be carried; one of `REPORTS_AU_DELA_DE_18`, the first by default. */
  report_au_dela_de_18?: string
}

/** The two values of the house rule, as E-20 prints them (AD-personnages-creer-4). */
export const REPORTS_AU_DELA_DE_18 = ['Même catégorie d\'abord', 'N\'importe quel attribut'] as const

export type EtapeCreation = 'attributs' | 'historique' | 'classe' | 'talents' | 'finitions'

/**
 * What the replay of a creation says of one of its errors (AD-personnages-creer-2): `i` its place in `erreurs`, `sur` the
 * choice that carries it, `a_faire` when adding a choice is enough (else a choice made must change).
 */
export interface NoteCreation { i: number; sur: string; etape: EtapeCreation; a_faire: boolean; raison: string; /** A third time: another skill is to be named. */ remplacer?: boolean }

/** Equipment line of the history. */
export interface LigneEquipement {
  ligne: number
  id: string
  nom?: string
  qte?: number
  variante?: number
  mods?: string[]
}

export interface Achat { type: 'attribut' | 'competence' | 'technique' | string; id: string }
export interface ChoixTalent { id: string; niveau?: number; competence?: string; competence_bonus?: string; source?: string; remplacement?: string }

export interface Niveau {
  niveau: number
  achats?: Achat[]
  talent?: ChoixTalent
  /** The level's hit-point dice, or a maximum typed by hand: never both. */
  des?: number[]
  pv?: number | null
  techniques_gratuites?: string[]
}

export interface Creation {
  methode?: string
  attributs?: Record<string, number>
  des_attributs?: Record<string, number[]>
  remplace14?: string
  espece?: string
  historique?: string
  /** The name given to a custom background. */
  historique_nom?: string
  mode_historique?: string
  gains_historique?: any[]
  choix_gratuite?: string
  talents?: ChoixTalent[]
  techniques?: string[]
  competences_psy?: string[]
  discipline_partielle?: string
  loisir?: string
  de_pv?: number | null
  pv?: number | null
  paquetage?: unknown
  source?: string
  instantane?: Record<string, any>
}

export interface Histoire {
  version?: number
  identite?: { nom?: string; portrait?: unknown; notes?: string }
  classe: string
  partielles?: string[]
  creation?: Creation
  niveaux?: Niveau[]
  equipement?: LigneEquipement[]
  ligne_suivante?: number
  /** Columns of the character, handed in by the caller (they are not part of the history's JSON). */
  xp?: number
  credits?: number
  libre?: boolean
}

/** State of play (`etat_jeu`): every absent value is its default, every value is read bounded. */
export interface Jeu {
  pv_actuels?: number
  tension?: number
  effort_engage?: { scene?: number; jour?: number }
  lignes?: Record<string, { etat?: string; charges_restantes?: number }>
  /** Versions recorded at the last save, to tell a stale character (`perime`). */
  versions_enregistrees?: { catalogue?: string | number; reglages?: string | number }
}

export interface Resultat {
  fiche: Fiche
  options: Options | null
  erreurs: string[]
  avertissements: string[]
  /** The rules mark (B-197, `problemes.ts`): `null` when an entry of the catalogue is missing. */
  problemes: string[] | null
  perime?: boolean
  /** The catalogue has no level progression: nothing was computed, `fiche` is empty (AD-personnages-progression-2). */
  manque?: 'progression'
}

export type Fiche = Record<string, any>
export type Options = Record<string, any>
