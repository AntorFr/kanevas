// Dice of play (AD-personnages-jouer-1) and normalisation of the state of play (AD-personnages-jouer-3).
// Pure: no import outside this folder, no clock, no hidden randomness — `hasard: () => number` (in [0, 1)) is always handed in:
// `Math.random` in the screen, a seeded generator in the tests. Talents and classes are read by the effect codes of the
// catalogue entry carried by the sheet (`effets` of a talent, `codes` of a class), never by the id of an entry.
import { ATTRS } from './indexation.js'
import type { Fiche, Jeu } from './types.js'

export type Hasard = () => number

/** One die of a roll; `garde` is false for a die set aside (only the best are kept). */
export interface De { valeur: number; garde: boolean }
/** A named part of a total (« Pilotage », « DEX », « armure »). */
export interface Bonus { nom: string; valeur: number }
/** A reminder printed with an attack that missed (the table applies it; nothing counts it). */
export interface Rappel { code: 'rate_degats' | 'rate_touche'; source: string; formule?: string }

export interface JetCompetence {
  type: 'competence'; competence: string; nom: string; attribut: string
  des: De[]; faces: 6; bonus: Bonus[]; total: number
  /** The options applied, by talent key. */
  options: string[]
  /** The class offers to roll again (Expert's code); the screen never offers it on an entry already rolled again. */
  relancable: boolean
}
export interface JetAttaque {
  type: 'attaque'; arme: string; des: De[]; faces: 20; bonus: Bonus[]; total: number | null
  /** `null`: the weapon has no damage to roll (a stun grenade, smoke): the attack alone counts, when there is one. */
  degats: JetDegats | null; choc: string | null; si_rate: Rappel[]
}
export interface JetDegats { formule: string; des: De[]; faces: number; bonus: number; total: number }
export interface JetSauvegarde {
  type: 'sauvegarde'; cle: string; des: De[]; faces: 20; score: number; naturel: boolean; reussi: boolean; total: number
}
export interface JetInitiative { type: 'initiative'; des: De[]; faces: 8; bonus: Bonus[]; total: number }

export class ErreurDes extends Error {}

/** `n` dice of `faces` faces. */
export function lancer(n: number, faces: number, hasard: Hasard): number[] {
  if (!Number.isInteger(n) || n < 0 || n > 100) throw new ErreurDes(`Nombre de dés invalide : ${n}`)
  if (!Number.isInteger(faces) || faces < 2) throw new ErreurDes(`Nombre de faces invalide : ${faces}`)
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(Math.min(faces, Math.floor(hasard() * faces) + 1))
  return out
}

/** `'2d8+4'` → `{n: 2, faces: 8, bonus: 4}`; `null` when the text is not a dice formula. */
export function analyserDes(formule: string): { n: number; faces: number; bonus: number } | null {
  const m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(String(formule).replace(/\s+/g, '').toLowerCase())
  if (!m) return null
  const n = m[1] === '' ? 1 : Number(m[1]), faces = Number(m[2])
  if (n < 1 || n > 100 || faces < 2) return null
  return { n, faces, bonus: m[3] ? Number(m[3]) : 0 }
}

/** The best `garder` dice marked as kept (ties: the first rolled). */
function garder(valeurs: number[], garder: number): De[] {
  const rang = valeurs.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i)
  const gardes = new Set(rang.slice(0, garder).map(r => r.i))
  return valeurs.map((valeur, i) => ({ valeur, garde: gardes.has(i) }))
}
const somme = (des: De[]) => des.filter(d => d.garde).reduce((s, d) => s + d.valeur, 0)
const total = (des: De[], bonus: Bonus[]) => somme(des) + bonus.reduce((s, b) => s + b.valeur, 0)

/** Rolls a damage formula (`'1d8+2'`). A text that is no formula is an error, never a silent zero. */
export function degats(formule: string, hasard: Hasard): JetDegats {
  const a = analyserDes(formule)
  if (!a) throw new ErreurDes(`Formule de dégâts illisible : ${formule}`)
  const des = lancer(a.n, a.faces, hasard).map(valeur => ({ valeur, garde: true }))
  return { formule, des, faces: a.faces, bonus: a.bonus, total: somme(des) + a.bonus }
}

// -- Codes of the catalogue, as the sheet carries them ------------------------------------------------------------------

interface OptionDes { cle: string; nom: string; des: number; situation: string | null }
const talents = (fiche: Fiche): any[] => (Array.isArray(fiche.talents) ? fiche.talents : [])
const classesDe = (fiche: Fiche): any[] => [fiche.classe, ...(Array.isArray(fiche.partielles) ? fiche.partielles : [])].filter(Boolean)
const codeClasse = (fiche: Fiche, code: string): any[] => classesDe(fiche).filter(c => c.codes?.[code])

/** The dice a talent gives to a skill test of `competence`, or null. */
function desDuTalent(t: any, competence: string): OptionDes | null {
  const d = t.effets?.des_test
  if (!d || typeof d !== 'object') return null
  if (!(d.competence === competence || (d.competence === 'choisie' && t.competence === competence))) return null
  const des = Number(t.niveau) >= 2 && Number.isInteger(d.des_niveau_2) ? d.des_niveau_2 : d.des
  if (!Number.isInteger(des) || des < 3 || des > 6) return null
  return { cle: t.cle, nom: t.nom, des, situation: typeof d.situation === 'string' && d.situation ? d.situation : null }
}

/**
 * What the roll dialog offers for a skill: `toujours` the dice always applied (no situation), `situation` the ones the person
 * ticks (« Hacker : pour pirater un système »), and whether the class offers a re-roll.
 */
export function optionsCompetence(fiche: Fiche, competence: string): { toujours: OptionDes[]; situation: OptionDes[]; relance: boolean } {
  const tous = talents(fiche).map(t => desDuTalent(t, competence)).filter((o): o is OptionDes => !!o)
  return { toujours: tous.filter(o => !o.situation), situation: tous.filter(o => o.situation), relance: codeClasse(fiche, 'relance_competence').length > 0 }
}

/** Skill test: 2d6, or 3 / 4 dice when a talent's option applies, the 2 best kept; skill level (−1 without it), attribute, armour. */
export function testCompetence(fiche: Fiche, competence: string, attribut: string, optionsActives: string[], hasard: Hasard): JetCompetence {
  if (!(ATTRS as readonly string[]).includes(attribut)) throw new ErreurDes(`Caractéristique inconnue : ${attribut}`)
  const comp = (Array.isArray(fiche.competences) ? fiche.competences : []).find((c: any) => c.cle === competence)
  const opts = optionsCompetence(fiche, competence)
  const actives = [...opts.toujours, ...opts.situation.filter(o => optionsActives.includes(o.cle))]
  const nb = Math.max(2, ...actives.map(o => o.des))
  const des = garder(lancer(nb, 6, hasard), 2)
  const bonus: Bonus[] = [{ nom: comp?.nom ?? competence, valeur: typeof comp?.niveau === 'number' ? comp.niveau : -1 }]
  bonus.push({ nom: attribut, valeur: Number(fiche.mods?.[attribut]) || 0 })
  // The armour's penalty is on the chosen attribute only
  const malus = Number(fiche.malus_tests?.[attribut]) || 0
  if (malus) bonus.push({ nom: 'armure', valeur: malus })
  return {
    type: 'competence', competence, nom: comp?.nom ?? competence, attribut, des, faces: 6, bonus, total: total(des, bonus),
    options: actives.map(o => o.cle), relancable: opts.relance,
  }
}

/** The « si c'est raté » reminders that apply to an attack with `arme`. */
function rappelsRate(fiche: Fiche, arme: any): Rappel[] {
  const out: Rappel[] = []
  for (const t of talents(fiche)) {
    const r = t.effets?.rate_degats
    if (!r || typeof r.formule !== 'string' || !analyserDes(r.formule)) continue
    if (r.competence !== undefined && r.competence !== arme.competence) continue
    if (Number(t.niveau) < Number(r.niveau_min ?? 1)) continue
    out.push({ code: 'rate_degats', source: t.nom, formule: r.formule })
  }
  for (const c of codeClasse(fiche, 'rate_touche')) out.push({ code: 'rate_touche', source: c.nom })
  return out
}

/** Whether a click on the weapon has something to roll: an attack, damage, or both. Smoke has neither. */
export const seLance = (arme: { toucher?: unknown; degats?: unknown }): boolean => typeof arme.toucher === 'number' || analyserDes(String(arme.degats ?? '')) !== null

/**
 * Attack: 1d20 + the weapon's `toucher`, its damage rolled with it; a weapon with no roll to hit only rolls its damage, and one
 * whose damage is not dice only rolls its attack.
 */
export function attaque(fiche: Fiche, arme: any, hasard: Hasard): JetAttaque {
  const aTouche = typeof arme.toucher === 'number'
  const des = aTouche ? garder(lancer(1, 20, hasard), 1) : []
  const bonus: Bonus[] = aTouche ? [{ nom: 'toucher', valeur: arme.toucher }] : []
  const dg = analyserDes(arme.degats) ? degats(arme.degats, hasard) : null
  return {
    type: 'attaque', arme: arme.nom, des, faces: 20, bonus, total: aTouche ? total(des, bonus) : null,
    degats: dg, choc: arme.choc ?? null, si_rate: rappelsRate(fiche, arme),
  }
}

/** Saving throw `cle` (`physique`, `evasion`, `mentale`): 1d20 ≥ the score; a natural 20 succeeds, a natural 1 fails. */
export function sauvegarde(fiche: Fiche, cle: string, hasard: Hasard): JetSauvegarde {
  const score = fiche.sauvegardes?.[cle]
  if (typeof score !== 'number') throw new ErreurDes(`Sauvegarde inconnue : ${cle}`)
  const des = garder(lancer(1, 20, hasard), 1)
  const d = des[0]!.valeur
  return { type: 'sauvegarde', cle, des, faces: 20, score, naturel: d === 20 || d === 1, reussi: d === 20 || (d !== 1 && d >= score), total: d }
}

/** Initiative: 1d8 + the sheet's figure; two dice, the best kept, with `initiative_garde_meilleur`. */
export function initiative(fiche: Fiche, hasard: Hasard): JetInitiative {
  const double = talents(fiche).some(t => t.effets?.initiative_garde_meilleur)
  const des = garder(lancer(double ? 2 : 1, 8, hasard), 1)
  const bonus: Bonus[] = [{ nom: 'initiative', valeur: Number(fiche.initiative) || 0 }]
  return { type: 'initiative', des, faces: 8, bonus, total: total(des, bonus) }
}

// -- State of play ----------------------------------------------------------------------------------------------------

const entier = (v: unknown, min: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : min)

/**
 * The state of play as it is stored: a value equal to its default is removed (hit points at the maximum, strain 0, no Effort
 * committed, charges full), values are bounded by their current maximum, an entry of a line the sheet no longer has is dropped.
 * A line's `etat` has no default the sheet can name (it depends on the place left): it is kept as read.
 */
export function normaliserJeu(fiche: Fiche, etat: Jeu): Jeu {
  const out: Jeu = {}
  const pvMax = Number(fiche.pv?.max) || 0
  if (etat.pv_actuels !== undefined) {
    const pv = entier(etat.pv_actuels, 0, pvMax)
    if (pv < pvMax) out.pv_actuels = pv
  }
  if (etat.tension !== undefined) {
    const t = entier(etat.tension, 0, Number(fiche.tension?.max) || 0)
    if (t > 0) out.tension = t
  }
  if (etat.effort_engage !== undefined) {
    const max = Number(fiche.effort?.max) || 0
    const scene = entier(etat.effort_engage.scene, 0, max)
    const jour = entier(etat.effort_engage.jour, 0, max - scene)
    if (scene > 0 || jour > 0) out.effort_engage = { ...(scene > 0 ? { scene } : {}), ...(jour > 0 ? { jour } : {}) }
  }
  if (etat.lignes !== undefined) {
    const lignes: NonNullable<Jeu['lignes']> = {}
    const presentes = new Map<string, any>((Array.isArray(fiche.equipement) ? fiche.equipement : []).map((l: any) => [String(l.ligne), l]))
    for (const [num, v] of Object.entries(etat.lignes)) {
      const l = presentes.get(num)
      if (!l) continue
      const e: { etat?: string; charges_restantes?: number } = {}
      if (v.etat !== undefined) e.etat = v.etat
      const max = Number(l.charges?.max)
      if (v.charges_restantes !== undefined && l.charges && Number.isInteger(max) && max > 0) {
        const c = entier(v.charges_restantes, 0, max)
        if (c < max) e.charges_restantes = c
      }
      if (Object.keys(e).length) lignes[num] = e
    }
    if (Object.keys(lignes).length) out.lignes = lignes
  }
  if (etat.versions_enregistrees !== undefined) out.versions_enregistrees = etat.versions_enregistrees
  return out
}
