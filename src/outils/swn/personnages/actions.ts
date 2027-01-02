// The level actions of a character (AD-personnages-monter-1): a pure edit of a copy of the history, accepted only if no fault
// is left on the replay. The offers of `options.ts` are judged by this same function, so an option offered and refused cannot
// exist. Pure, like the whole folder.
import { calculerEtat, classesEffectives, niveauDe, niveauDeBase, pluriel, type Acquis } from './calcul.js'
import { ATTRS, compBonusDe, estPsy, indexer, niveauPourXp, progressionDe, SANS_PROGRESSION, xpPourNiveau, type Index } from './indexation.js'
import { fautes, problemesDe } from './problemes.js'
import { MAX_NIVEAUX } from './lecture.js'
import { agirEquipement, estEquipement, type ActionEquipement, type CodeRefusEquipement } from './inventaire.js'
import type { Achat, Catalogue, Histoire, Niveau, Reglages } from './types.js'

/** The closed list of the level actions (AD-personnages-11). `geste` names the action, as the journal does. */
export type ActionNiveau =
  | { geste: 'passer_niveau' }
  | { geste: 'annuler_niveau' }
  | { geste: 'acheter'; type: 'attribut' | 'competence' | 'technique'; id: string }
  | { geste: 'annuler_achat'; type: 'attribut' | 'competence' | 'technique'; id: string }
  | { geste: 'choisir_talent'; id: string; niveau?: number; competence?: string; competence_bonus?: string }
  | { geste: 'poser_des_pv'; niveau: number; des: number[] }
  | { geste: 'poser_pv'; niveau: number; pv: number }
  | { geste: 'prendre_technique_gratuite'; id: string }
  | { geste: 'retirer_technique_gratuite'; id: string }
  | { geste: 'relancer'; jet: { type: 'pv_niveau'; niveau: number }; des: number[] }

/** Every action of the one `appliquerAction`: the level's and the equipment's. */
export type Action = ActionNiveau | ActionEquipement

export interface Contexte {
  catalogue: Catalogue
  reglages?: Reglages | null
  /** Experience of the character (read by `passer_niveau` alone). */
  xp: number
  /** « Modification libre ». */
  libre: boolean
  /** Credits of the character (0 when not given): what a purchase debits. */
  credits?: number
}

export interface Refus { code: 'action_refusee' | 'action_inconnue' | 'xp_insuffisante' | 'niveau_max' | 'rien_a_annuler' | CodeRefusEquipement; raison: string }
export type Issue = { histoire: Histoire; credits: number } | { refus: Refus }
/** A judged action: `credits` only when it moves them. */
export type Jugement = { histoire: Histoire; credits?: number } | { refus: Refus }

/** A history judged once, to try several actions on it. */
export interface Situation {
  histoire: Histoire
  ix: Index
  reglages: Reglages | null | undefined
  /** The replayed state of `histoire`. */
  etat: any
  /** The first line of `problemes` of a broken history, else `null`. */
  rompu: string | null
  /** The replay before the level in progress, shared by every action judged on it. */
  acquis: Acquis
  /** Read by the equipment actions alone. */
  credits?: number
}

const copie = <T>(o: T): T => JSON.parse(JSON.stringify(o))
/** A history to edit: its own levels, the rest shared with the original. The edits below assign a level's fields, never change
 *  their contents, so judging an action costs no deep copy; `appliquerAction` hands out a deep one. */
const aEditer = (P: Histoire): Histoire => ({ ...P, ...(P.niveaux ? { niveaux: P.niveaux.map((n) => ({ ...n })) } : {}) })
const non = (raison: string, code: Refus['code'] = 'action_refusee'): { refus: Refus } => ({ refus: { code, raison } })
const sansPrefixe = (e: string) => e.replace(/^Niveau \d+ : /, '')
const niveauEnCours = (P: Histoire): Niveau | undefined => {
  const L = niveauDe(P)
  return L > niveauDeBase(P) ? (P.niveaux ?? []).find((n) => n.niveau === L) : undefined
}

/** The gestures that add something: none is offered nor accepted on a broken history. */
const AJOUTS = ['passer_niveau', 'acheter', 'choisir_talent', 'prendre_technique_gratuite']

export function appliquerAction(histoire: Histoire, action: Action, contexte: Contexte): Issue {
  const { catalogue, reglages, xp, libre, credits = 0 } = contexte
  try {
    const P: Histoire = { ...histoire, xp, libre }
    const ix = indexer(catalogue)
    if (!ix.progression) return non(SANS_PROGRESSION)
    const etat = calculerEtat(P, ix, reglages)
    // A replay without a fault has no problem: the level by level search is spared
    const rompu = fautes(etat).length ? problemesDe(P, catalogue, reglages)?.[0] ?? null : null
    const s: Situation = { histoire: P, ix, reglages, etat, rompu, acquis: {}, credits }
    const r = juger(s, action)
    if ('refus' in r) return r
    // The context's columns are not part of the history: it comes back with its own.
    const { xp: _x, libre: _l, ...rendue } = copie(r.histoire)
    return { histoire: { ...rendue, ...('xp' in histoire ? { xp: histoire.xp } : {}), ...('libre' in histoire ? { libre: histoire.libre } : {}) }, credits: r.credits ?? credits }
  } catch (e) {
    return non(`Histoire illisible : ${e instanceof Error ? e.message : String(e)}`)
  }
}

/** Words a purchase that cannot be paid or taken before any replay; `null` when the replay is to decide. */
function empechement(s: Situation, a: Achat): string | null {
  const { ix, etat: E } = s
  const prog = progressionDe(ix), K = classesEffectives(s.histoire, ix), L = niveauDe(s.histoire), pts = E.points
  if (a.type === 'competence') {
    const c = ix.comp[a.id]
    if (!c) return null
    const cur = E.competences[a.id], vers = cur === undefined ? 0 : cur + 1
    const ligne = prog.cout_competence.find((x) => x.vers_niveau === vers)
    if (!ligne) return 'déjà au maximum'
    const reserve = E.reserves[a.id] || 0
    const formation = pts.formation?.competence === a.id ? Math.min(pts.formation.reste, Math.max(0, ligne.cout - reserve)) : 0
    const aPayer = Math.max(0, ligne.cout - reserve - formation)
    const expert = K.expert && !ix.combat.includes(a.id) && !estPsy(ix, a.id)
    const dispo = pts.reste + (pts.reste_comp || 0) + (expert ? pts.reste_expert : 0)
    if (aPayer <= dispo) return null
    return verrou(s, a.id) ?? `il faut ${pluriel(aPayer, 'point')}, il en reste ${dispo}`
  }
  if (a.type === 'attribut') {
    if (!(ATTRS as readonly string[]).includes(a.id)) return null
    const rang = E.ameliorations + 1
    const la = prog.cout_attribut_table.find((x) => x.amelioration === rang)
    if (!la) return `${prog.cout_attribut_table.length} améliorations déjà faites : c'est le maximum`
    if (E.attributs[a.id] >= 18) return 'déjà à 18 : c\'est le maximum'
    if (L < la.niveau_perso_min) return `la ${rang}e amélioration s'ouvre au niveau ${la.niveau_perso_min}`
    return la.cout > pts.reste ? `il faut ${pluriel(la.cout, 'point')}, il en reste ${pts.reste}` : null
  }
  const T = ix.tech[a.id]
  if (!T || T.base) return null
  if (E.techniques.includes(a.id) && !T.repetable) return 'déjà connue'
  if (E.competences[T.discipline] === undefined || E.competences[T.discipline] < T.niveau) return `demande ${ix.comp[T.discipline]?.nom ?? T.discipline}-${T.niveau}`
  const aPayer = T.niveau - (pts.formation?.competence === T.discipline ? Math.min(pts.formation.reste, T.niveau) : 0)
  return aPayer > pts.reste ? `il faut ${pluriel(aPayer, 'point')}, il en reste ${pts.reste}` : null
}

/** The character level a skill's next rank asks, when it is not reached. */
function verrou(s: Situation, id: string): string | null {
  const cur = s.etat.competences[id], vers = cur === undefined ? 0 : cur + 1
  const ligne = progressionDe(s.ix).cout_competence.find((x) => x.vers_niveau === vers)
  return ligne && niveauDe(s.histoire) < ligne.niveau_perso_min ? `le niveau ${vers} s'ouvre au niveau ${ligne.niveau_perso_min} du personnage` : null
}

/** The replay of an edit of the level in progress alone. */
const rejouer = (s: Situation, Q: Histoire) => calculerEtat(Q, s.ix, s.reglages, undefined, s.acquis)

/** Removes the level's free techniques it no longer gives: those of the discipline `disc` (a purchase of it was undone), or of
 *  any discipline without it (the talent changed). */
function retirerGratuitesSansDroit(s: Situation, Q: Histoire, disc?: string): void {
  const N = niveauEnCours(Q)
  if (!N?.techniques_gratuites?.length) return
  const sans = aEditer(Q)
  delete niveauEnCours(sans)!.techniques_gratuites
  const F = rejouer(s, sans)
  const dues: Record<string, number> = F.techniques_dues?.par_discipline ?? {}
  if (dues['*'] !== undefined) return
  const gardees: Record<string, number> = {}
  N.techniques_gratuites = N.techniques_gratuites.filter((id) => {
    const T = s.ix.tech[id]
    if (!T || (disc !== undefined && T.discipline !== disc)) return true
    const d: string = T.discipline, n = gardees[d] ?? 0
    if (n >= (dues[d] ?? 0) || T.niveau > F.competences[d]) return false
    gardees[d] = n + 1
    return true
  })
}

/** Takes the purchase at `i` out of the level in progress, with what it alone gave. */
function sansAchat(s: Situation, P: Histoire, i: number): Histoire {
  const Q = aEditer(P), N = niveauEnCours(Q)!
  const a = N.achats![i]!
  N.achats = N.achats!.filter((_, k) => k !== i)
  if (a.type === 'competence' && estPsy(s.ix, a.id)) retirerGratuitesSansDroit(s, Q, a.id)
  return Q
}

const ATTRIBUTS: Record<string, string> = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' }
const nomAchat = (ix: Index, a: Achat) => (a.type === 'attribut' ? ATTRIBUTS[a.id] : a.type === 'technique' ? ix.tech[a.id]?.nom : ix.comp[a.id]?.nom) ?? a.id

/** The purchases of the level to undo first: one alone when one is enough, else the latest ones until the level holds. */
function dependants(s: Situation, Q: Histoire): string[] {
  const tient = (H: Histoire) => fautes(rejouer(s, H)).length === 0
  const achats = niveauEnCours(Q)!.achats ?? []
  for (let i = achats.length - 1; i >= 0; i--) if (tient(sansAchat(s, Q, i))) return [nomAchat(s.ix, achats[i]!)]
  const noms: string[] = []
  let H = Q
  for (let i = achats.length - 1; i >= 0; i--) {
    noms.push(nomAchat(s.ix, achats[i]!))
    H = sansAchat(s, H, i)
    if (tient(H)) return noms
  }
  return []
}

const desValides = (des: unknown, L: number): des is number[] => Array.isArray(des) && des.length === L && des.every((x) => Number.isInteger(x) && x >= 1 && x <= 6)

/** Applies `action` to a copy of the judged history: the edited history, or why it is refused. */
export function juger(s: Situation, action: Action): Jugement {
  const { histoire: P, ix, rompu } = s
  if (estEquipement(action)) return agirEquipement({ histoire: P, ix, credits: s.credits ?? 0, rompu }, action)
  const geste = action?.geste
  if (rompu !== null && AJOUTS.includes(geste)) return non(rompu)
  const Q = aEditer(P)
  const L = niveauDe(P)
  const N = niveauEnCours(Q)
  /** Words of a friendlier refusal than the replay's first fault. */
  let mots: ((fautesApres: string[]) => string | null) | null = null

  if (geste === 'passer_niveau') {
    if (L >= MAX_NIVEAUX) return non(`Le niveau ${MAX_NIVEAUX} est le dernier.`, 'niveau_max')
    const xp = P.xp ?? 0
    const prog = progressionDe(ix)
    if (!P.libre && niveauPourXp(xp, prog) < L + 1) return non(`Il manque ${xpPourNiveau(L + 1, prog) - xp} XP pour le niveau ${L + 1}.`, 'xp_insuffisante')
    Q.niveaux = [...(Q.niveaux ?? []), { niveau: L + 1 }]
  } else if (geste === 'annuler_niveau') {
    if (!N) return non('Aucun niveau à annuler.', 'rien_a_annuler')
    Q.niveaux = Q.niveaux!.filter((n) => n.niveau !== L)
    return { histoire: Q }   // always accepted: the way out of a broken history
  } else if (['acheter', 'annuler_achat', 'choisir_talent', 'poser_des_pv', 'poser_pv', 'prendre_technique_gratuite', 'retirer_technique_gratuite', 'relancer'].includes(geste)) {
    if (!N) return non('Aucun niveau en cours.', geste === 'annuler_achat' ? 'rien_a_annuler' : 'action_refusee')
    if (action.geste === 'acheter') {
      const a: Achat = { type: action.type, id: action.id }
      if (!['attribut', 'competence', 'technique'].includes(a.type) || typeof a.id !== 'string') return non('Achat inconnu.')
      const avant = empechement(s, a)
      if (avant !== null) return non(avant)
      N.achats = [...(N.achats ?? []), a]
      const v = a.type === 'competence' ? verrou(s, a.id) : null
      if (v) mots = (f) => (f.some((x) => x.includes('demande le niveau de personnage')) ? v : null)
    } else if (action.geste === 'annuler_achat') {
      const achats = N.achats ?? []
      let i = achats.length - 1
      while (i >= 0 && !(achats[i]!.type === action.type && achats[i]!.id === action.id)) i--
      if (i < 0) return non('Cet achat n\'a pas été fait à ce niveau.', 'rien_a_annuler')
      const R = sansAchat(s, Q, i)
      if (fautes(rejouer(s, R)).length === 0) return { histoire: R }
      if (rompu !== null) return non(rompu)
      const noms = dependants(s, R)
      if (noms.length) return non(`d'abord annuler ${noms.join(', ')}`)
      return non(sansPrefixe(fautes(rejouer(s, R))[0]!))
    } else if (action.geste === 'choisir_talent') {
      const { id, niveau, competence, competence_bonus } = action
      if (typeof id !== 'string') return non('Talent inconnu.')
      const T = ix.tal[id]
      if (T) {
        const bonus = compBonusDe(ix, T)
        const c = T.donnees?.repetable ? competence : competence_bonus ?? (bonus.length === 1 ? bonus[0] : undefined)
        const K = classesEffectives(P, ix)
        if (c && ix.comp[c] && estPsy(ix, c) && !(K.psychique || K.psyPartiel)) return non(`${ix.comp[c]!.nom} est psychique : interdit ici`)
      }
      N.talent = { id, ...(niveau === undefined ? {} : { niveau }), ...(competence === undefined ? {} : { competence }), ...(competence_bonus === undefined ? {} : { competence_bonus }) }
      retirerGratuitesSansDroit(s, Q)   // what only the former talent gave goes with it
    } else if (action.geste === 'poser_des_pv' || action.geste === 'relancer') {
      const vise = action.geste === 'relancer' ? (action.jet?.type === 'pv_niveau' ? action.jet.niveau : null) : action.niveau
      if (vise !== L) return non('Ce niveau n\'est pas en cours.')
      if (action.geste === 'relancer' && !N.des && (N.pv === undefined || N.pv === null)) return non('Aucun dé à relancer.')
      if (!desValides(action.des, L)) return non(`dés de PV : ${L} dés de 1 à 6 attendus`)
      N.des = [...action.des]
      delete N.pv
    } else if (action.geste === 'poser_pv') {
      if (action.niveau !== L) return non('Ce niveau n\'est pas en cours.')
      if (!Number.isInteger(action.pv) || action.pv < 1) return non('Saisissez un nombre entier.')
      N.pv = action.pv
      delete N.des
    } else if (action.geste === 'prendre_technique_gratuite') {
      if (typeof action.id !== 'string') return non('Technique inconnue.')
      N.techniques_gratuites = [...(N.techniques_gratuites ?? []), action.id]
    } else if (action.geste === 'retirer_technique_gratuite') {
      const liste = N.techniques_gratuites ?? []
      const i = liste.lastIndexOf(action.id)
      if (i < 0) return non('Cette technique n\'a pas été prise à ce niveau.', 'rien_a_annuler')
      N.techniques_gratuites = liste.filter((_, k) => k !== i)
    }
  } else return non('Action inconnue.', 'action_inconnue')

  // A new level moves what comes before it: it alone is replayed whole.
  const apres = geste === 'passer_niveau' ? calculerEtat(Q, ix, s.reglages) : rejouer(s, Q)
  const restantes = fautes(apres)
  // A typed maximum out of its bounds is no fault of a stored history: the typing alone checks it.
  if (geste === 'poser_pv') restantes.push(...apres.erreurs.filter((e: string) => new RegExp(`^Niveau ${L} : PV -?\\d+ impossibles`).test(e)))
  if (restantes.length) return non(rompu ?? mots?.(restantes) ?? sansPrefixe(restantes[0]!))
  return { histoire: Q }
}
