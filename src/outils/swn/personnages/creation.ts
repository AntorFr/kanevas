// The creation of a character (AD-personnages-creer-1, 2, 3, 10): a pure edit of the choices, which drops the later choices it
// breaks and is refused by what remains; the steps, and the offers, judged by that same edit. Pure, like the whole folder.
import { verifierBase, type BaseImportee } from './base.js'
import { calculerEtat, classesEffectives, REPARTITION, type Classes } from './calcul.js'
import { ATTRS, compBonusDe, estPsy, indexer, SANS_PROGRESSION, type Index } from './indexation.js'
import { fautes } from './problemes.js'
import type { Catalogue, Creation, Entree, EtapeCreation, Histoire, NoteCreation, Reglages } from './types.js'

/** The part of a history a creation writes. */
export interface ChoixCreation { identite: { nom?: string }; classe: string; partielles: string[]; creation: Creation }

export const ETAPES_CREATION: readonly EtapeCreation[] = ['attributs', 'historique', 'classe', 'talents', 'finitions']

/** The closed list of the editions of a creation (AD-personnages-creer-1). */
export const EDITIONS_CREATION = [
  'methode', 'attribut', 'des_attributs', 'remplace14', 'espece', 'historique', 'de_historique', 'choix_gratuite',
  'mode_historique', 'gain', 'retirer_gain', 'classe', 'partielles', 'discipline', 'talent', 'retirer_talent', 'technique',
  'retirer_technique', 'loisir', 'de_pv', 'pv', 'paquetage', 'nom', 'base',
] as const

export type PlaceTalent = 'libre' | 'expert' | 'guerrier'
export type Paquetage = { type: 'paquetage'; cle: string } | { type: 'credits'; des?: number[] }

export type EditionCreation =
  | { type: 'methode'; methode: string }
  | { type: 'attribut'; attribut: string; valeur: number }
  | { type: 'des_attributs'; des: Record<string, number[]> }
  | { type: 'remplace14'; attribut: string | null }
  | { type: 'espece'; espece: string }
  | { type: 'historique'; historique: string; nom?: string; competences?: string[] }
  | { type: 'de_historique'; de: number }
  | { type: 'choix_gratuite'; competence: string }
  | { type: 'mode_historique'; mode: string }
  /** `de`: the die on the table, which gives the entry; else `code`, the entry itself. */
  | { type: 'gain'; rang: number; table?: string; de?: number; code?: string; choix?: string; attributs?: Record<string, number>; report?: string[]; remplacement?: string }
  | { type: 'retirer_gain'; rang: number }
  | { type: 'classe'; classe: string }
  | { type: 'partielles'; partielles: string[] }
  /** `rang` 0 or 1 for a full psychic. */
  | { type: 'discipline'; rang?: number; discipline: string }
  | { type: 'talent'; place: PlaceTalent; id: string; competence?: string; competence_bonus?: string; remplacement?: string }
  | { type: 'retirer_talent'; place: PlaceTalent }
  | { type: 'technique'; id: string }
  | { type: 'retirer_technique'; id: string }
  | { type: 'loisir'; competence: string }
  | { type: 'de_pv'; de: number | null }
  | { type: 'pv'; pv: number | null }
  | { type: 'paquetage'; paquetage: Paquetage | null }
  | { type: 'nom'; nom: string }
  /** The whole creation becomes an imported base (B-183). */
  | { type: 'base'; base: BaseImportee }

export interface ContexteCreation { catalogue: Catalogue; reglages?: Reglages | null }
export type IssueCreation = { choix: ChoixCreation; efface: string[] } | { refus: { code: 'action_refusee'; raison: string } }
/** A creation that is a base has the one step `base`. */
export interface Etat { etape: EtapeCreation | 'base'; fait: boolean; manque: string[] }
export interface OffreCreation { edition: EditionCreation; ok: boolean; raison?: string }

export const choixVides = (): ChoixCreation => ({ identite: {}, classe: '', partielles: [], creation: {} })

const copie = <T>(o: T): T => JSON.parse(JSON.stringify(o))
const non = (raison: string): IssueCreation => ({ refus: { code: 'action_refusee', raison } })
const entier = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const desDe = (des: unknown, n: number): des is number[] => Array.isArray(des) && des.length === n && des.every((d) => entier(d, 1, 6))
const attributConnu = (a: unknown): a is string => (ATTRS as readonly string[]).includes(a as string)
const UN_DE = 'Un dé va de 1 à 6.'

const histoireDe = (c: ChoixCreation): Histoire => ({ identite: c.identite, classe: c.classe, partielles: c.partielles, creation: c.creation })
const classesDe = (c: ChoixCreation, ix: Index): Classes => classesEffectives(histoireDe(c), ix)
const codeDe = (ix: Index, cle: string) => String(ix.classes[cle]?.donnees?.code ?? '')
const paquetages = (ix: Index): Entree[] => Object.values(ix.objets).filter((o) => o.donnees?.categorie === 'paquetage')
/** The backgrounds in the order of the die: their `rang`, else their names. */
const historiques = (ix: Index): Entree[] =>
  Object.values(ix.hist).sort((a, b) => (Number(a.donnees?.rang) || Infinity) - (Number(b.donnees?.rang) || Infinity) || a.nom.localeCompare(b.nom, 'fr'))

/** The background of the catalogue the choices name, if any. */
export const historiqueDe = (ix: Index, c: ChoixCreation): Entree | undefined => ix.hist[c.creation.historique ?? '']

/** The notes of the replay of a creation, and what the replay does not read: the kit. */
function notesDe(c: ChoixCreation, ix: Index, reglages: Reglages | null | undefined): NoteCreation[] {
  const notes: NoteCreation[] = calculerEtat(histoireDe(c), ix, reglages).notes
  const p = c.creation.paquetage as Paquetage | undefined
  if (p?.type === 'paquetage' && !paquetages(ix).some((o) => o.cle === p.cle)) {
    notes.push({ i: -1, sur: 'paquetage', etape: 'finitions', a_faire: false, raison: `Paquetage inconnu « ${p.cle} » : absent du catalogue` })
  }
  return notes
}

// -- Where a choice stands in the replay, and how it is taken off ------------------------------------------------------

const ORDRE = ['methode', 'attributs', 'remplace14', 'espece', 'historique', 'gratuite', 'mode', 'gain', 'classe', 'partielles', 'discipline', 'partielle',
  'talent', 'loisir', 'technique', 'pv', 'paquetage', 'nom']

/** `gain:2` and `report:2` stand at the same place; `remplacement:talent:0` at its talent's. */
function decoupe(sur: string): { sorte: string; i: number; remplacement: boolean } {
  const remplacement = sur.startsWith('remplacement:')
  const [sorte, i] = (remplacement ? sur.slice('remplacement:'.length) : sur).split(':')
  return { sorte: sorte!, i: Number(i) || 0, remplacement }
}
function position(sur: string): number {
  const { sorte, i } = decoupe(sur)
  return ORDRE.indexOf(sorte === 'report' || sorte === 'gainchoix' ? 'gain' : sorte) * 1000 + i
}

const NOMS_TABLE: Record<string, string> = { croissance: 'Croissance', apprentissage: 'Apprentissage' }
const NOMS_BONUS: Record<string, string> = { '+1 ATTR': '+1 attribut', '+2 PHYS': '+2 physique', '+2 MENT': '+2 mental', 'any-skill': 'n\'importe quelle compétence', 'any-combat': 'une compétence de combat' }
const nomComp = (ix: Index, cle: string) => ix.comp[cle]?.nom ?? cle
export const nomCode = (ix: Index, code: string) => NOMS_BONUS[code] ?? code.split('|').map((c) => nomComp(ix, c)).join(' ou ')

/** The words of the gain of rank `i`. */
export function motsGain(c: ChoixCreation, ix: Index, i: number): string {
  const g: any = c.creation.gains_historique![i]
  const quoi = g.choix ? nomComp(ix, g.choix) : nomCode(ix, String(g.code ?? ''))
  if (c.creation.historique === 'personnalise') return `Compétence ${i + 1} : ${quoi}`
  if (c.creation.mode_historique === 'rapide') return `Compétence rapide : ${quoi}`
  if (c.creation.mode_historique === 'choix') return `Apprentissage ${i + 1} : ${quoi}`
  return `Tirage ${i + 1} : ${NOMS_TABLE[g.table] ?? g.table}, ${g.de ? `${g.de} : ` : ''}${quoi}`
}
const motsGains = (c: ChoixCreation, ix: Index) => (c.creation.gains_historique ?? []).map((_, i) => motsGain(c, ix, i))

export const PLACES: Record<string, string> = { libre: 'Talent libre', expert: 'Talent d\'Expert', guerrier: 'Talent de Guerrier' }
export const placeDe = (t: { source?: string }): PlaceTalent => (t.source === 'expert' || t.source === 'guerrier' ? t.source : 'libre')
const motsTalent = (ix: Index, t: any) => `${PLACES[placeDe(t)]} : ${ix.tal[t.id]?.nom ?? t.id}`

function retirerScores(c: ChoixCreation): string[] {
  const C = c.creation, scores = ATTRS.filter((a) => C.attributs?.[a] !== undefined).map((a) => `${a} ${C.attributs![a]}`)
  delete C.attributs; delete C.des_attributs; delete C.remplace14
  return scores.length ? [`Attributs : ${scores.join(', ')}`] : []
}

/** The gains of the background, and the skill chosen as its free one. */
function retirerGains(c: ChoixCreation, ix: Index): string[] {
  const mots = motsGains(c, ix)
  delete c.creation.gains_historique
  return mots
}

/** Takes the choice `sur` off `c`, and says its words. */
function retirer(c: ChoixCreation, ix: Index, sur: string): string[] {
  const C: any = c.creation
  const { sorte, i, remplacement } = decoupe(sur)
  if (remplacement) {
    const cible = sorte === 'gain' ? C.gains_historique?.[i] : C.talents?.[i]
    if (!cible?.remplacement) return []
    const mots = `Compétence de remplacement : ${nomComp(ix, cible.remplacement)}`
    delete cible.remplacement
    return [mots]
  }
  switch (sorte) {
    case 'methode': { const mots = retirerScores(c); delete C.methode; return mots }
    case 'attributs': return retirerScores(c)
    case 'remplace14': { const a = C.remplace14; delete C.remplace14; return a ? [`Mettre à 14 : ${a}`] : [] }
    case 'espece': { const e = C.espece; delete C.espece; return e ? [`Espèce : ${ix.especes[e]?.nom ?? e}`] : [] }
    case 'historique': {
      if (!C.historique) return []
      const mots = [`Historique : ${ix.hist[C.historique]?.nom ?? C.historique_nom ?? C.historique}`, ...retirerGains(c, ix)]
      delete C.historique; delete C.historique_nom; delete C.mode_historique; delete C.choix_gratuite
      return mots
    }
    case 'gratuite': { const g = C.choix_gratuite; delete C.choix_gratuite; return g ? [`Compétence gratuite : ${nomComp(ix, g)}`] : [] }
    case 'mode': { const mots = retirerGains(c, ix); delete C.mode_historique; return mots }
    case 'gain': {
      if (!C.gains_historique?.[i]) return []
      const mots = motsGain(c, ix, i)
      C.gains_historique.splice(i, 1)
      return [mots]
    }
    case 'report': {
      // The carry-over alone leaves: the gain, and its die, stay
      const g = C.gains_historique?.[i]
      if (!g?.report?.length) return []
      const mots = g.report.map((a: string) => `Report sur ${a} : +${g.attributs?.[a] ?? 0}`)
      for (const a of g.report) delete g.attributs?.[a]
      delete g.report
      return mots
    }
    case 'gainchoix': {
      const g = C.gains_historique?.[i]
      if (!g?.choix) return []
      const mots = `Compétence choisie : ${nomComp(ix, g.choix)}`
      delete g.choix
      return [mots]
    }
    case 'classe': {
      const cle = c.classe
      c.classe = ''
      return cle ? [`Classe : ${ix.classes[cle]?.nom ?? cle}`] : []
    }
    case 'partielles': {
      // A partial class gone from the catalogue leaves alone; the other one still holds
      const inconnues = c.partielles.filter((p) => !ix.classes[p])
      if (inconnues.length) {
        c.partielles = c.partielles.filter((p) => ix.classes[p])
        return inconnues.map((p) => `Classe partielle : ${p}`)
      }
      const liste = c.partielles
      c.partielles = []
      return liste.length ? [`Classes partielles : ${liste.map((p) => ix.classes[p]?.nom ?? p).join(', ')}`] : []
    }
    case 'discipline': {
      const [d] = C.competences_psy?.splice(i, 1) ?? []
      return d ? [`Discipline : ${nomComp(ix, d)}`] : []
    }
    case 'partielle': { const d = C.discipline_partielle; delete C.discipline_partielle; return d ? [`Discipline : ${nomComp(ix, d)}`] : [] }
    case 'talent': {
      const [t] = C.talents?.splice(i, 1) ?? []
      return t ? [motsTalent(ix, t)] : []
    }
    case 'loisir': { const l = C.loisir; delete C.loisir; return l ? [`Passe-temps : ${nomComp(ix, l)}`] : [] }
    case 'technique': {
      const [t] = C.techniques?.splice(i, 1) ?? []
      return t ? [`Technique : ${ix.tech[t]?.nom ?? t}`] : []
    }
    case 'pv': {
      const mots = C.pv !== undefined && C.pv !== null ? [`Points de vie : ${C.pv}`] : C.de_pv ? [`Dé de points de vie : ${C.de_pv}`] : []
      delete C.pv; delete C.de_pv
      return mots
    }
    case 'paquetage': {
      const p = C.paquetage
      delete C.paquetage
      return p ? [`Équipement : ${p.cle ?? '2d6 × 100 crédits'}`] : []
    }
    default: return []
  }
}

/** What the class no longer has a place for: its partial classes, its psychic powers, the talents of its places. */
function retirerSansPlace(c: ChoixCreation, ix: Index): string[] {
  const mots: string[] = []
  if (c.partielles.length && codeDe(ix, c.classe) !== 'aventurier') mots.push(...retirer(c, ix, 'partielles'))
  const K = classesDe(c, ix)
  if (!K.psychique) while (c.creation.competences_psy?.length) mots.push(...retirer(c, ix, 'discipline:0'))
  if (!K.psyPartiel) mots.push(...retirer(c, ix, 'partielle'))
  for (let i = (c.creation.talents?.length ?? 0) - 1; i >= 0; i--) {
    const place = placeDe(c.creation.talents![i] as { source?: string })
    if ((place === 'expert' && !K.expert) || (place === 'guerrier' && !K.guerrier)) mots.push(...retirer(c, ix, `talent:${i}`))
  }
  return mots
}

/** Takes off, one by one in the replay's order, the choices standing after `apres` that carry a fault. */
function retirerFautifs(c: ChoixCreation, ix: Index, reglages: Reglages | null | undefined, apres: number): { efface: string[]; reste: NoteCreation[] } {
  const efface: string[] = []
  for (;;) {
    const fautes = notesDe(c, ix, reglages).filter((n) => !n.a_faire).sort((a, b) => position(a.sur) - position(b.sur))
    const fautive = fautes.find((n) => position(n.sur) > apres)
    if (!fautive) return { efface, reste: fautes }
    const avant = JSON.stringify(c)
    efface.push(...retirer(c, ix, fautive.sur))
    if (fautive.sur === 'classe' || fautive.sur === 'partielles') efface.push(...retirerSansPlace(c, ix))
    if (JSON.stringify(c) === avant) return { efface, reste: fautes }
  }
}

// -- The edit ----------------------------------------------------------------------------------------------------------

/** What an edit did to `c`: where it stands in the replay and what it took with it, or why it cannot be made. */
type Pose = { sur: string; decalage?: number; efface?: string[] } | string

function poser(c: ChoixCreation, ix: Index, e: EditionCreation): Pose {
  const C: any = c.creation
  switch (e.type) {
    case 'methode': {
      if (e.methode !== 'repartition' && e.methode !== 'tirage') return 'Méthode inconnue.'
      const efface = C.methode === e.methode ? [] : retirerScores(c)
      C.methode = e.methode
      return { sur: 'methode', efface }
    }
    case 'attribut': {
      if (C.methode !== 'repartition') return 'Une valeur se place avec la méthode de répartition.'
      if (!attributConnu(e.attribut) || !REPARTITION.includes(e.valeur)) return `Les valeurs à répartir sont ${REPARTITION.join(', ')}.`
      const scores = { ...(C.attributs ?? {}) }, ancien = scores[e.attribut]
      // A value given elsewhere: the two attributes swap
      const porteur = ATTRS.find((a) => a !== e.attribut && scores[a] === e.valeur)
      if (porteur) { if (ancien === undefined) delete scores[porteur]; else scores[porteur] = ancien }
      scores[e.attribut] = e.valeur
      C.attributs = scores
      return { sur: 'attributs' }
    }
    case 'des_attributs': {
      if (C.methode !== 'tirage') return 'Les dés se lancent avec la méthode 3d6.'
      const lus = Object.entries(e.des ?? {})
      if (!lus.length || lus.some(([a, d]) => !attributConnu(a) || !desDe(d, 3))) return UN_DE
      for (const [a, d] of lus) {
        C.des_attributs = { ...C.des_attributs, [a]: [...d] }
        C.attributs = { ...C.attributs, [a]: d.reduce((s, x) => s + x, 0) }
      }
      return { sur: 'attributs' }
    }
    case 'remplace14': {
      if (e.attribut === null) delete C.remplace14
      else if (!attributConnu(e.attribut)) return 'Attribut inconnu.'
      else C.remplace14 = e.attribut
      return { sur: 'remplace14' }
    }
    case 'espece': {
      C.espece = e.espece
      return { sur: 'espece' }
    }
    case 'de_historique': {
      const liste = historiques(ix)
      if (!entier(e.de, 1, liste.length)) return `Un dé va de 1 à ${liste.length}.`
      return poser(c, ix, { type: 'historique', historique: liste[e.de - 1]!.cle })
    }
    case 'historique': {
      let change: number | null = null
      if (typeof e.historique !== 'string' || !e.historique) return 'Historique inconnu.'
      let efface: string[] = []
      if (C.historique !== e.historique) {
        efface = retirerGains(c, ix)
        delete C.historique_nom
        delete C.choix_gratuite
        C.historique = e.historique
      }
      if (e.historique === 'personnalise') {
        delete C.mode_historique
        if (e.nom !== undefined) {
          if (typeof e.nom !== 'string' || e.nom.length > 80) return 'Le nom doit faire de 1 à 80 caractères.'
          C.historique_nom = e.nom
        }
        if (e.competences !== undefined) {
          if (!Array.isArray(e.competences) || e.competences.length > 3 || e.competences.some((x) => typeof x !== 'string' || !x)) return 'Choisir trois compétences.'
          const avant: any[] = C.gains_historique ?? []
          C.gains_historique = e.competences.map((code, i) => (avant[i]?.code === code ? avant[i] : { code }))
          const premier = e.competences.findIndex((code, i) => avant[i]?.code !== code)
          if (premier >= 0) change = premier
        }
      } else rapides(c, ix)
      // A custom skill is the edited choice itself: its fault refuses the edit
      return { sur: change === null ? 'historique' : `gain:${change}`, efface }
    }
    case 'choix_gratuite': {
      C.choix_gratuite = e.competence
      return { sur: 'gratuite' }
    }
    case 'mode_historique': {
      if (!['choix', 'tirage', 'rapide'].includes(e.mode)) return 'Mode d\'historique inconnu.'
      if (C.historique === 'personnalise') return 'Un historique personnalisé se compose de trois compétences.'
      let efface: string[] = []
      if (C.mode_historique !== e.mode) {
        efface = retirerGains(c, ix)
        C.mode_historique = e.mode
      }
      rapides(c, ix)
      return { sur: 'mode', efface }
    }
    case 'gain': {
      const gains: any[] = [...(C.gains_historique ?? [])]
      if (!C.historique) return 'Choisir d\'abord l\'historique.'
      if (C.historique !== 'personnalise' && !C.mode_historique) return 'Choisir d\'abord comment recevoir les gains.'
      if (!entier(e.rang, 0, gains.length)) return 'Les gains se choisissent dans l\'ordre.'
      let code = e.code
      if (e.de !== undefined) {
        const hd = ix.hist[C.historique]?.donnees ?? {}
        const table: string[] = (e.table === 'croissance' ? hd.codes_croissance : e.table === 'apprentissage' ? hd.codes_apprentissage : undefined) ?? []
        if (!table.length) return 'Table inconnue.'
        if (!entier(e.de, 1, table.length)) return `Un dé va de 1 à ${table.length}.`
        code = table[e.de - 1]
      }
      if (typeof code !== 'string' || !code) return 'Choisir une entrée de la table.'
      if (e.attributs !== undefined && (e.attributs === null || typeof e.attributs !== 'object' || Array.isArray(e.attributs))) return 'Des points entiers et positifs.'
      if (e.report !== undefined && !Array.isArray(e.report)) return 'Report illisible.'
      const { type: _type, rang: _rang, code: _code, ...reste } = e
      gains[e.rang] = copie({ ...reste, code })
      C.gains_historique = gains
      return { sur: `gain:${e.rang}` }
    }
    case 'retirer_gain': {
      if (!entier(e.rang, 0, (C.gains_historique?.length ?? 0) - 1)) return 'Ce gain n\'a pas été pris.'
      C.gains_historique.splice(e.rang, 1)
      return { sur: `gain:${e.rang}`, decalage: -0.5 }
    }
    case 'classe': {
      if (typeof e.classe !== 'string' || !e.classe) return 'Classe inconnue.'
      c.classe = e.classe
      return { sur: 'classe', efface: retirerSansPlace(c, ix) }
    }
    case 'partielles': {
      if (!Array.isArray(e.partielles) || e.partielles.some((p) => typeof p !== 'string')) return 'Classe inconnue.'
      c.partielles = [...e.partielles]
      // Partial classes under a class that has none are refused by the replay, never dropped in silence
      return { sur: 'partielles', efface: codeDe(ix, c.classe) === 'aventurier' ? retirerSansPlace(c, ix) : [] }
    }
    case 'discipline': {
      const K = classesDe(c, ix)
      if (typeof e.discipline !== 'string' || !e.discipline) return 'Discipline inconnue.'
      if (K.psychique) {
        const liste: string[] = [...(C.competences_psy ?? [])]
        const rang = e.rang ?? Math.min(liste.length, 1)
        if (!entier(rang, 0, Math.min(liste.length, 1))) return 'Le Psychique choisit deux disciplines, dans l\'ordre.'
        liste[rang] = e.discipline
        C.competences_psy = liste
        return { sur: `discipline:${rang}` }
      }
      if (!K.psyPartiel) return 'Pas de pouvoir psychique pour cette classe.'
      C.discipline_partielle = e.discipline
      return { sur: 'partielle' }
    }
    case 'talent':
    case 'retirer_talent': {
      if (!(e.place in PLACES)) return 'Place de talent inconnue.'
      const K = classesDe(c, ix)
      const liste: any[] = [...(C.talents ?? [])]
      let i = liste.findIndex((t) => placeDe(t) === e.place)
      if (e.type === 'retirer_talent') {
        if (i < 0) return 'Aucun talent à cette place.'
        liste.splice(i, 1)
        C.talents = liste
        return { sur: `talent:${i}`, decalage: -0.5 }
      }
      if ((e.place === 'expert' && !K.expert) || (e.place === 'guerrier' && !K.guerrier)) return `Pas de ${PLACES[e.place]!.toLowerCase().replace('expert', 'Expert').replace('guerrier', 'Guerrier')} pour cette classe.`
      if (i < 0) i = liste.length
      const { type: _type, place, ...talent } = e
      liste[i] = copie({ ...talent, ...(place === 'libre' ? {} : { source: place }) })
      C.talents = liste
      return { sur: `talent:${i}` }
    }
    case 'technique': {
      C.techniques = [...(C.techniques ?? []), e.id]
      return { sur: `technique:${C.techniques.length - 1}` }
    }
    case 'retirer_technique': {
      const i = (C.techniques ?? []).lastIndexOf(e.id)
      if (i < 0) return 'Cette technique n\'a pas été prise.'
      C.techniques.splice(i, 1)
      return { sur: `technique:${i}`, decalage: -0.5 }
    }
    case 'loisir': {
      C.loisir = e.competence
      return { sur: 'loisir' }
    }
    case 'de_pv': {
      if (e.de !== null && !entier(e.de, 1, 6)) return UN_DE
      delete C.pv
      if (e.de === null) delete C.de_pv; else C.de_pv = e.de
      return { sur: 'pv' }
    }
    case 'pv': {
      if (e.pv !== null && !entier(e.pv, 1, Number.MAX_SAFE_INTEGER)) return 'Saisissez un nombre entier.'
      delete C.de_pv
      if (e.pv === null) delete C.pv; else C.pv = e.pv
      return { sur: 'pv' }
    }
    case 'paquetage': {
      const p = e.paquetage
      if (p === null) delete C.paquetage
      else if (p.type === 'paquetage' && typeof p.cle === 'string') C.paquetage = { type: 'paquetage', cle: p.cle }
      else if (p.type === 'credits') {
        if (p.des !== undefined && !desDe(p.des, 2)) return UN_DE
        C.paquetage = { type: 'credits', ...(p.des ? { des: [...p.des] } : {}) }
      } else return 'Équipement inconnu.'
      return { sur: 'paquetage' }
    }
    case 'nom': {
      if (typeof e.nom !== 'string' || e.nom.length > 80) return 'Le nom doit faire de 1 à 80 caractères.'
      if (e.nom.trim()) c.identite.nom = e.nom.trim(); else delete c.identite.nom
      return { sur: 'nom' }
    }
    default: return 'Choix inconnu.'
  }
}

/** The quick skills are the background's, the free one apart: nothing to choose, so they are written with the mode. */
function rapides(c: ChoixCreation, ix: Index): void {
  const C = c.creation, hd = ix.hist[C.historique ?? '']?.donnees
  if (C.mode_historique !== 'rapide' || !hd) return
  // A gain already there keeps what was chosen with it (a replacement, a skill): only the missing ones are added
  const avant: any[] = [...(C.gains_historique ?? [])]
  C.gains_historique = ((hd.codes_competences_rapides ?? []) as string[]).filter((x) => x !== hd.code_competence_gratuite).map((code) => {
    const i = avant.findIndex((g) => g.table === 'rapide' && g.code === code)
    return i < 0 ? { table: 'rapide', code } : avant.splice(i, 1)[0]
  })
}

const lus = (choix: ChoixCreation): ChoixCreation => {
  const c = copie(choix)
  return { identite: c.identite ?? {}, classe: c.classe ?? '', partielles: c.partielles ?? [], creation: c.creation ?? {} }
}

const BASE_SEULE = 'Ce personnage vient d\'une base importée : seule la base se change.'

/**
 * Edits a copy of the choices and replays it: while a fault stands on a choice later than the edited one, that choice is taken
 * off and named in `efface`; a fault left on the edited choice or before it is the refusal.
 */
export function appliquerCreation(choix: ChoixCreation, edition: EditionCreation, { catalogue, reglages }: ContexteCreation): IssueCreation {
  try {
    const ix = indexer(catalogue)
    if (!ix.progression) return non(SANS_PROGRESSION)
    const c = lus(choix)
    if (edition.type === 'base') {
      const r = verifierBase(edition.base, catalogue)
      if ('refus' in r) return non(r.refus.raison)
      const { classe, partielles = [], instantane } = r.base
      return { choix: { identite: c.identite, classe, partielles, creation: { methode: 'import', instantane } }, efface: [] }
    }
    if (c.creation.methode === 'import' && edition.type !== 'nom') return non(BASE_SEULE)
    const pose = poser(c, ix, edition)
    if (typeof pose === 'string') return non(pose)
    const apres = position(pose.sur) + (pose.decalage ?? 0)
    const { efface, reste } = retirerFautifs(c, ix, reglages, apres)
    // The refusal is the edited choice's own fault first, else the one before it
    const faute = reste.find((n) => position(n.sur) === apres) ?? reste[0]
    return faute ? non(faute.raison) : { choix: c, efface: [...(pose.efface ?? []), ...efface] }
  } catch (e) {
    return non(`Choix illisibles : ${e instanceof Error ? e.message : String(e)}`)
  }
}

/** A stored draft without what no longer holds; unchanged without a progression (AD-personnages-creer-10). */
export function relireCreation(choix: ChoixCreation, { catalogue, reglages }: ContexteCreation): { choix: ChoixCreation; efface: string[] } {
  const ix = indexer(catalogue)
  if (!ix.progression) return { choix, efface: [] }
  const c = lus(choix)
  // A base is taken whole: nothing of it is dropped, its step says what no longer holds
  if (c.creation.methode === 'import') return { choix: c, efface: [] }
  const efface = !c.classe || ix.classes[c.classe] ? retirerSansPlace(c, ix) : []
  efface.push(...retirerFautifs(c, ix, reglages, -Infinity).efface)
  return { choix: c, efface }
}

/**
 * The words of what a stored draft holds that must change (a fault, never a thing left to do), in the replay's order: `[]` when it
 * may be saved (AD-personnages-creer-5, 6). An imported base is judged by its one check. Throws on choices that cannot be read.
 */
export function fautesCreation(choix: ChoixCreation, { catalogue, reglages }: ContexteCreation): string[] {
  const ix = indexer(catalogue)
  const c = lus(choix)
  if (c.creation.methode === 'import') {
    const r = verifierBase({ classe: c.classe, partielles: c.partielles, instantane: c.creation.instantane }, catalogue)
    return 'refus' in r ? [r.refus.raison] : []
  }
  // The kit is not read by the replay: its note is the one `notesDe` adds
  const paquetage = notesDe(c, ix, reglages).filter((n) => n.sur === 'paquetage').map((n) => n.raison)
  return [...fautes(calculerEtat(histoireDe(c), ix, reglages)), ...paquetage]
}

/** What each step lacks; a step that holds a fault is not done either. */
export function etapesCreation(choix: ChoixCreation, { catalogue, reglages }: ContexteCreation): Etat[] {
  const ix = indexer(catalogue)
  const c = lus(choix)
  const base = c.creation.methode === 'import'
  if (!ix.progression) return (base ? ['base' as const] : ETAPES_CREATION).map((etape) => ({ etape, fait: false, manque: [SANS_PROGRESSION] }))
  if (base) {
    const r = verifierBase({ classe: c.classe, partielles: c.partielles, instantane: c.creation.instantane }, catalogue)
    const manque = [...('refus' in r ? [r.refus.raison] : []), ...(c.identite.nom?.trim() ? [] : ['nom à donner'])]
    return [{ etape: 'base', fait: manque.length === 0, manque }]
  }
  const notes = notesDe(c, ix, reglages)
  // What the replay does not read, part of the last step
  const finitions: string[] = []
  if (!c.identite.nom?.trim()) finitions.push('nom à donner')
  const p = c.creation.paquetage as Paquetage | undefined
  if (!p) finitions.push('équipement à choisir')
  else if (p.type === 'credits' && !desDe(p.des, 2)) finitions.push('dés des crédits à lancer')
  return ETAPES_CREATION.map((etape) => {
    const manque = [...new Set([...notes.filter((n) => n.etape === etape).map((n) => n.raison), ...(etape === 'finitions' ? finitions : [])])]
    return { etape, fait: manque.length === 0, manque }
  })
}

// -- The offers --------------------------------------------------------------------------------------------------------

/** The ways to give `total` points to the attributes `a`. */
function repartitions(total: number, a: readonly string[]): Record<string, number>[] {
  if (total === 1) return a.map((x) => ({ [x]: 1 }))
  return a.flatMap((x, i) => a.slice(i).map((y): Record<string, number> => (x === y ? { [x]: 2 } : { [x]: 1, [y]: 1 })))
}

export const PERMIS: Record<string, { total: number; permis: readonly string[] }> = {
  '+1 ATTR': { total: 1, permis: ATTRS }, '+2 PHYS': { total: 2, permis: ['FOR', 'DEX', 'CON'] }, '+2 MENT': { total: 2, permis: ['INT', 'SAG', 'CHA'] },
}

/** What one gain may still be given, once its entry is known: its skill, its replacement, where its points go. */
function precisions(ix: Index, rang: number, g: any, remplacer: boolean): EditionCreation[] {
  const base = { type: 'gain' as const, rang, table: g.table, code: g.code as string, ...(g.de === undefined ? {} : { de: g.de }) }
  const toutes = Object.values(ix.comp).filter((x) => !x.donnees?.psychique).map((x) => x.cle)
  const bonus = PERMIS[base.code]
  if (bonus) {
    return repartitions(bonus.total, ATTRS).map((attributs) => {
      const report = Object.keys(attributs).filter((a) => !bonus.permis.includes(a))
      return { ...base, attributs, ...(report.length ? { report } : {}) }
    })
  }
  const code = base.code ?? ''
  const choisir = code === 'any-skill' ? toutes : code === 'any-combat' ? ix.combat : code.includes('|') ? code.split('|') : []
  return [
    ...choisir.map((choix) => ({ ...base, choix })),
    ...(remplacer ? toutes.map((remplacement) => ({ ...base, ...(g.choix ? { choix: g.choix } : {}), remplacement })) : []),
  ]
}

function candidats(c: ChoixCreation, ix: Index, etape: EtapeCreation, notes: NoteCreation[]): EditionCreation[] {
  const C: any = c.creation
  const comps = Object.values(ix.comp)
  const simples = comps.filter((x) => !x.donnees?.psychique).map((x) => x.cle)
  const psy = comps.filter((x) => x.donnees?.psychique).map((x) => x.cle)
  const K = classesDe(c, ix)
  /** A replacement is offered where a skill comes a third time, or where one already stands. */
  const aRemplacer = (sur: string, porteur: any) => !!porteur.remplacement || notes.some((n) => n.remplacer && n.sur === sur)
  switch (etape) {
    case 'attributs': return [
      { type: 'methode', methode: 'repartition' }, { type: 'methode', methode: 'tirage' },
      ...(C.methode === 'repartition' ? ATTRS.flatMap((attribut) => REPARTITION.map((valeur): EditionCreation => ({ type: 'attribut', attribut, valeur }))) : []),
      ...(C.methode === 'tirage' ? ATTRS.map((attribut): EditionCreation => ({ type: 'remplace14', attribut })) : []),
    ]
    case 'historique': {
      const hd = ix.hist[C.historique ?? '']?.donnees
      const gains: any[] = C.gains_historique ?? []
      const liste: EditionCreation[] = [
        ...Object.keys(ix.especes).map((espece): EditionCreation => ({ type: 'espece', espece })),
        ...historiques(ix).map((h): EditionCreation => ({ type: 'historique', historique: h.cle })),
        { type: 'historique', historique: 'personnalise' },
      ]
      if (C.historique === 'personnalise') {
        // The three skills are one choice each, on top of those already given
        const deja = gains.map((g) => g.code)
        for (let rang = 0; rang <= Math.min(gains.length, 2); rang++) {
          for (const code of simples) liste.push({ type: 'historique', historique: 'personnalise', competences: Object.assign([...deja], { [rang]: code }) })
        }
        gains.forEach((g, rang) => { if (aRemplacer(`gain:${rang}`, g)) liste.push(...precisions(ix, rang, g, true)) })
        return liste
      }
      if (!hd) return liste
      if (hd.code_competence_gratuite === 'any-combat') liste.push(...comps.map((x): EditionCreation => ({ type: 'choix_gratuite', competence: x.cle })))
      liste.push(...['choix', 'tirage', 'rapide'].map((mode): EditionCreation => ({ type: 'mode_historique', mode })))
      const dernier = Math.min(gains.length, C.mode_historique === 'choix' ? 1 : 2)
      for (let rang = 0; rang <= dernier; rang++) {
        if (C.mode_historique === 'choix') {
          for (const code of (hd.codes_apprentissage ?? []) as string[]) liste.push({ type: 'gain', rang, table: 'apprentissage', code })
        } else if (C.mode_historique === 'tirage') {
          for (const [table, codes] of [['croissance', hd.codes_croissance], ['apprentissage', hd.codes_apprentissage]] as const) {
            ((codes ?? []) as string[]).forEach((_, i) => liste.push({ type: 'gain', rang, table, de: i + 1 }))
          }
        }
      }
      gains.forEach((g, rang) => liste.push(...precisions(ix, rang, g, aRemplacer(`gain:${rang}`, g))))
      return liste
    }
    case 'classe': {
      const liste: EditionCreation[] = Object.keys(ix.classes).filter((k) => !codeDe(ix, k).endsWith('_partiel')).map((classe) => ({ type: 'classe', classe }))
      if (codeDe(ix, c.classe) === 'aventurier') {
        for (const p of Object.keys(ix.classes).filter((k) => codeDe(ix, k).endsWith('_partiel'))) {
          // Choosing a third one replaces the last
          liste.push({ type: 'partielles', partielles: c.partielles.includes(p) ? c.partielles : [...c.partielles.slice(0, 1), p] })
        }
      }
      if (K.psychique) for (const rang of [0, 1].slice(0, (C.competences_psy?.length ?? 0) + 1)) liste.push(...psy.map((discipline): EditionCreation => ({ type: 'discipline', rang, discipline })))
      if (K.psyPartiel) liste.push(...psy.map((discipline): EditionCreation => ({ type: 'discipline', discipline })))
      return liste
    }
    case 'talents': {
      const places: PlaceTalent[] = ['libre', ...(K.expert ? ['expert' as const] : []), ...(K.guerrier ? ['guerrier' as const] : [])]
      return [
        ...places.flatMap((place) => Object.values(ix.tal).flatMap((T): EditionCreation[] => {
          const bonus = compBonusDe(ix, T)
          if (T.donnees?.repetable) return bonus.map((competence) => ({ type: 'talent', place, id: T.cle, competence, competence_bonus: competence }))
          return bonus.length > 1 ? bonus.map((competence_bonus) => ({ type: 'talent', place, id: T.cle, competence_bonus })) : [{ type: 'talent', place, id: T.cle }]
        })),
        ...((C.talents ?? []) as any[]).flatMap((t, i): EditionCreation[] => (aRemplacer(`talent:${i}`, t)
          ? simples.map((remplacement) => ({ type: 'talent', place: placeDe(t), id: t.id, ...(t.competence ? { competence: t.competence } : {}), ...(t.competence_bonus ? { competence_bonus: t.competence_bonus } : {}), remplacement }))
          : [])),
        ...Object.values(ix.tech).filter((T) => !T.base).map((T): EditionCreation => ({ type: 'technique', id: T.cle })),
        ...((C.techniques ?? []) as string[]).map((id): EditionCreation => ({ type: 'retirer_technique', id })),
      ]
    }
    case 'finitions': return [
      ...comps.filter((x) => !estPsy(ix, x.cle)).map((x): EditionCreation => ({ type: 'loisir', competence: x.cle })),
      ...paquetages(ix).map((p): EditionCreation => ({ type: 'paquetage', paquetage: { type: 'paquetage', cle: p.cle } })),
      { type: 'paquetage', paquetage: { type: 'credits' } },
    ]
  }
}

/** Every candidate of the step through `appliquerCreation`: offered if and only if accepted, else its refusal's words. */
export function offresCreation(choix: ChoixCreation, etape: EtapeCreation, contexte: ContexteCreation): OffreCreation[] {
  const c = lus(choix)
  const ix = indexer(contexte.catalogue)
  const notes = ix.progression ? notesDe(c, ix, contexte.reglages) : []
  // A base has no card to offer
  if (c.creation.methode === 'import') return []
  return candidats(c, ix, etape, notes).map((edition) => {
    const r = appliquerCreation(c, edition, contexte)
    return 'refus' in r ? { edition, ok: false, raison: r.refus.raison } : { edition, ok: true }
  })
}
