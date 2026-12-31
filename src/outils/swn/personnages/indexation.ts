// Indexing of the resolved catalogue (the oracle's `indexer`), the level progression included: the module holds no figure of it.
import type { Catalogue, Entree, Nature, Progression } from './types.js'

export const ATTRS = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'] as const

/** The one key of the nature `progression` (AD-personnages-progression-1). */
export const CLE_PROGRESSION = 'progression'
/** What every function, route and screen says when the catalogue holds no progression (AD-personnages-progression-2). */
export const SANS_PROGRESSION = "La progression n'est pas au catalogue."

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
  /** The level progression of the catalogue, `null` when it has none: nothing is computed then (AD-personnages-progression-2). */
  progression: Progression | null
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
    progression: ((n('progression') ?? []).find(e => e.cle === CLE_PROGRESSION)?.donnees as Progression | undefined) ?? null,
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

/** The progression of an index that is known to hold one: `calculer` answers before any replay without it. */
export function progressionDe(ix: Index): Progression {
  if (!ix.progression) throw new Error(SANS_PROGRESSION)
  return ix.progression
}

/** Level reached by an experience total, on the table given. */
export function niveauPourXp(xp: number, P: Progression): number {
  const t = P.table_xp
  let n = 1
  for (const l of t) if (xp >= l.xp) n = l.niveau
  const der = t[t.length - 1]!
  if (n === der.niveau) {
    let seuil = der.xp
    while (xp >= seuil + P.xp_par_niveau_suivant) { seuil += P.xp_par_niveau_suivant; n++ }
  }
  return n
}

/** Experience a level asks for, on the table given. */
export function xpPourNiveau(niv: number, P: Progression): number {
  const t = P.table_xp
  const l = t.find(x => x.niveau === niv)
  if (l) return l.xp
  const der = t[t.length - 1]!
  return der.xp + P.xp_par_niveau_suivant * (niv - der.niveau)
}
