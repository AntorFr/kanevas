// What a fault is, and the rules mark of a character (AD-personnages-monter-1, 7; B-197). Pure, like the whole folder.
import { calculerEtat, niveauDe, niveauDeBase } from './calcul.js'
import { indexer, type Index } from './indexation.js'
import type { Achat, Catalogue, Histoire, Niveau, Reglages } from './types.js'

/** What is not a fault: what is left to do (a step), and what one gesture alone checks. */
const PAS_UNE_FAUTE = [
  // left to do in a level (AD-personnages-12, rule 6)
  /PV maximum du niveau non indiqués/, /un niveau de talent est à choisir/, /techniques? gratuites? à choisir/,
  // experience short of a level already passed: checked by the passing of a level alone, lifting « libre » locks nobody out
  /XP ne suffisent pas pour le niveau/,
  // a typed maximum out of its bounds: checked by the typing alone
  /^Niveau \d+ : PV -?\d+ impossibles/,
  // the load follows the state of play (ready, stowed, left aboard), which the history does not carry
  /^Encombrement : /,
  // an object or a mod gone from the catalogue is no choice of a level and locks none (AD-personnages-equiper-1)
  /^Équipement : (objet inconnu|modification inconnue) /,
]

/** The one function that says what a fault is, among the errors of a replayed state (AD-personnages-monter-1). */
export const fautes = (etat: { erreurs: string[] }): string[] => etat.erreurs.filter((e) => !PAS_UNE_FAUTE.some((r) => r.test(e)))

const ATTRIBUTS: Record<string, string> = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' }

/**
 * The skill keys a history names in places where the replay words an absent one as something else (a bonus not among the
 * talent's, a background skill that « is not non-psychic »): they are looked up here.
 */
function competencesNommees(P: Histoire): string[] {
  const C = P.creation ?? {}
  const I: any = C.instantane ?? {}
  const talents = [...(C.talents ?? []), ...(I.talents ?? []), ...(P.niveaux ?? []).map((n) => n.talent)]
  const gains: any[] = C.historique === 'personnalise' ? (C.gains_historique ?? []) : []
  return [
    ...talents.flatMap((t: any) => [t?.competence, t?.competence_bonus, t?.remplacement]),
    ...gains.flatMap((g) => [g?.code, g?.remplacement]),
    ...(C.competences_psy ?? []), C.discipline_partielle, I.discipline_partielle, C.loisir,
  ].filter((c): c is string => typeof c === 'string' && c !== '')
}

const entreeAbsente = (P: Histoire, ix: Index, erreurs: string[]): boolean =>
  // The equipment aside: the levels are judged as if an unknown line were not there.
  erreurs.some((e) => /: absente? du catalogue/.test(e) && !e.startsWith('Équipement : ')) || competencesNommees(P).some((c) => !ix.comp[c])

/**
 * One choice of a level: how to put it back, and how its line names it, from the skills of the replay so far and the
 * purchases of each skill already refused at this level. `competence` is the skill a purchase raises.
 */
interface Choix { competence?: string; remettre: (n: Niveau) => Niveau; phrase: (competences: Record<string, number>, refuses: Record<string, number>) => string | null }

/** The choices of a level in the module's order: the talent, the purchases, then the free techniques. */
function choixDe(N: Niveau, ix: Index): Choix[] {
  const choix: Choix[] = []
  const talent = N.talent
  if (talent) choix.push({ remettre: (n) => ({ ...n, talent }), phrase: () => `prend le talent ${ix.tal[talent.id]?.nom ?? talent.id}` })
  for (const a of N.achats ?? []) {
    choix.push({
      ...(a.type === 'competence' ? { competence: a.id } : {}),
      remettre: (n) => ({ ...n, achats: [...(n.achats ?? []), a] }),
      phrase: (c, refuses) => phraseAchat(a, c, refuses, ix),
    })
  }
  for (const id of N.techniques_gratuites ?? []) {
    choix.push({
      remettre: (n) => ({ ...n, techniques_gratuites: [...(n.techniques_gratuites ?? []), id] }),
      phrase: () => `prend la technique gratuite ${ix.tech[id]?.nom ?? id}`,
    })
  }
  return choix
}

function phraseAchat(a: Achat, competences: Record<string, number>, refuses: Record<string, number>, ix: Index): string | null {
  if (a.type === 'competence') {
    // The rank the history bought: a refused purchase stays out of the replay but still counts in the next one's name.
    return `achète ${ix.comp[a.id]?.nom ?? a.id}-${(competences[a.id] ?? -1) + 1 + (refuses[a.id] ?? 0)}`
  }
  if (a.type === 'attribut') return `augmente ${ATTRIBUTS[a.id] ?? a.id}`
  if (a.type === 'technique') return `achète la technique ${ix.tech[a.id]?.nom ?? a.id}`
  return null
}

/**
 * The problems of a history against the catalogue and the settings of now: `[]` when it holds, `null` when it names an entry
 * the catalogue no longer has (it cannot be judged). Else the creation is replayed, then each level in order, and only the
 * first one with a fault is told: the level bare, then its choices put back one by one, each one that adds a fault being a
 * line and staying out of the next replay. A fault no level carries is said in the module's words.
 */
export function problemesDe(histoire: Histoire, catalogue: Catalogue, reglages?: Reglages | null): string[] | null {
  try {
    const ix = indexer(catalogue)
    const entier = calculerEtat(histoire, ix, reglages)
    if (entreeAbsente(histoire, ix, entier.erreurs)) return null
    const toutes = fautes(entier)
    if (!toutes.length) return []

    const rejouer = (niveaux: Niveau[]) => calculerEtat({ ...histoire, niveaux }, ix, reglages)
    const creation = fautes(rejouer([]))
    if (creation.length) return creation

    const base = niveauDeBase(histoire), dernier = niveauDe(histoire)
    const tenus: Niveau[] = []
    for (let L = base + 1; L <= dernier; L++) {
      const N = (histoire.niveaux ?? []).find((n) => n.niveau === L)
      if (!N) return fautes(rejouer([...tenus, { niveau: -1 }]))
      let courant: Niveau = { niveau: L, ...(N.des === undefined ? {} : { des: N.des }), ...(N.pv === undefined ? {} : { pv: N.pv }) }
      let etat = rejouer([...tenus, courant])
      const nu = fautes(etat)
      if (nu.length) return nu
      const lignes: string[] = []
      const refuses: Record<string, number> = {}
      for (const choix of choixDe(N, ix)) {
        const candidat = choix.remettre(courant)
        const apres = rejouer([...tenus, candidat])
        const ajoutees = fautes(apres)
        if (ajoutees.length) {
          const phrase = choix.phrase(etat.competences, refuses)
          if (choix.competence !== undefined) refuses[choix.competence] = (refuses[choix.competence] ?? 0) + 1
          lignes.push(phrase === null ? ajoutees[0]! : `Le niveau ${L} ${phrase}, qui n'est plus possible.`)
        } else {
          courant = candidat
          etat = apres
        }
      }
      if (lignes.length) return lignes
      tenus.push(courant)
    }
    return toutes
  } catch {
    return null
  }
}
