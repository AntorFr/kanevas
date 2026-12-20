// Indexing of the resolved catalogue (the oracle's `indexer`) and the tool's progression table.
import type { Catalogue, Entree, Nature, Progression, Reglages } from './types.js'

export const ATTRS = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'] as const

/** Defaults of the progression: invented round figures, a system or a universe overrides them in the settings. */
export const PROGRESSION_PAR_DEFAUT: Progression = {
  table_xp: [
    { niveau: 1, xp: 0 }, { niveau: 2, xp: 2 }, { niveau: 3, xp: 5 }, { niveau: 4, xp: 9 }, { niveau: 5, xp: 15 },
    { niveau: 6, xp: 22 }, { niveau: 7, xp: 30 }, { niveau: 8, xp: 40 }, { niveau: 9, xp: 52 }, { niveau: 10, xp: 66 },
  ],
  xp_par_niveau_suivant: 20,
  cout_competence: [
    { vers_niveau: 0, cout: 1, niveau_perso_min: 1 },
    { vers_niveau: 1, cout: 2, niveau_perso_min: 1 },
    { vers_niveau: 2, cout: 3, niveau_perso_min: 3 },
    { vers_niveau: 3, cout: 5, niveau_perso_min: 5 },
    { vers_niveau: 4, cout: 7, niveau_perso_min: 7 },
  ],
  cout_attribut_table: [
    { amelioration: 1, cout: 3, niveau_perso_min: 1 },
    { amelioration: 2, cout: 4, niveau_perso_min: 2 },
    { amelioration: 3, cout: 5, niveau_perso_min: 4 },
    { amelioration: 4, cout: 6, niveau_perso_min: 6 },
    { amelioration: 5, cout: 7, niveau_perso_min: 8 },
  ],
  niveaux_talents: [2, 4, 6, 9],
}

export function progressionDe(reglages?: Reglages | null): Progression {
  return { ...PROGRESSION_PAR_DEFAUT, ...(reglages?.progression ?? {}) } as Progression
}

export interface Index {
  comp: Record<string, Entree>
  compParNom: Record<string, string>
  tal: Record<string, Entree>
  hist: Record<string, Entree>
  classes: Record<string, Entree>
  disciplines: Record<string, Entree>
  /** Technique entries, each with its discipline and level resolved (`base`: the basic power, level 0). */
  tech: Record<string, Entree & { niveau: number; discipline: string; base: boolean; repetable: boolean }>
  objets: Record<string, Entree>
  especes: Record<string, Entree>
  /** Competence keys by flag. */
  combat: string[]
}

const parCle = (liste: Entree[] | undefined): Record<string, Entree> => Object.fromEntries((liste ?? []).map(e => [e.cle, e]))

export function indexer(catalogue: Catalogue): Index {
  const n = (nature: Nature) => catalogue.natures[nature]
  const comp = parCle(n('competences'))
  const compParNom: Record<string, string> = {}
  for (const c of n('competences') ?? []) compParNom[c.nom] = c.cle
  const disciplines = parCle(n('disciplines'))
  const tech: Index['tech'] = {}
  for (const t of n('techniques') ?? []) {
    const d = t.donnees ?? {}
    const disc = disciplines[String(d.discipline ?? '')]
    tech[t.cle] = { ...t, niveau: d.base ? 0 : Number(d.niveau) || 0, discipline: disc ? competenceDeDiscipline(disc) : String(d.discipline ?? ''), base: !!d.base, repetable: !!d.repetable }
  }
  return {
    comp, compParNom, tal: parCle(n('talents')), hist: parCle(n('origines')), classes: parCle(n('classes')),
    disciplines: Object.fromEntries(Object.values(disciplines).map(d => [competenceDeDiscipline(d), d])), tech, objets: parCle(n('equipement')), especes: parCle(n('especes')),
    combat: (n('competences') ?? []).filter(c => c.donnees?.combat).map(c => c.cle),
  }
}

export const estPsy = (ix: Index, id: string) => !!ix.comp[id]?.donnees?.psychique
export const idComp = (ix: Index, nom: string): string | null => ix.compParNom[nom] || (ix.comp[nom] ? nom : null)
export const compBonusDe = (ix: Index, T: Entree): string[] => {
  const cb = T.donnees?.competence_bonus
  return cb ? (Array.isArray(cb) ? cb : [cb]).map((x: string) => idComp(ix, x)).filter((x): x is string => !!x) : []
}
export const modif = (s: number) => (s <= 3 ? -2 : s <= 7 ? -1 : s <= 13 ? 0 : s <= 17 ? 1 : 2)

/** The technique of a discipline that comes with the skill (level 0). */
export const techniqueDeBase = (ix: Index, disc: string): string | null =>
  Object.values(ix.tech).find(t => t.base && t.discipline === disc)?.cle ?? null

/** Skill key of a discipline (its own key unless `donnees.competence` says otherwise). */
export const competenceDeDiscipline = (d: Entree) => String(d.donnees?.competence ?? d.cle)

export function niveauPourXp(xp: number, reglages?: Reglages | null): number {
  const P = progressionDe(reglages), t = P.table_xp
  let n = 1
  for (const l of t) if (xp >= l.xp) n = l.niveau
  const der = t[t.length - 1]!
  if (n === der.niveau) {
    let seuil = der.xp
    while (xp >= seuil + P.xp_par_niveau_suivant) { seuil += P.xp_par_niveau_suivant; n++ }
  }
  return n
}

export function xpPourNiveau(niv: number, reglages?: Reglages | null): number {
  const P = progressionDe(reglages), t = P.table_xp
  const l = t.find(x => x.niveau === niv)
  if (l) return l.xp
  const der = t[t.length - 1]!
  return der.xp + P.xp_par_niveau_suivant * (niv - der.niveau)
}
