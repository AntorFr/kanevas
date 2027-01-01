// Options of the level in progress: what the character may take, and why not (the oracle's `possibilites`).
// Every « permitted » is judged by `actions.ts`, the same function that validates the save (AD-personnages-2,
// AD-personnages-monter-1), so an option offered and refused is impossible by construction.
import { juger, type ActionNiveau, type Situation } from './actions.js'
import { calculerEtat, classesEffectives, niveauDe, niveauDeBase } from './calcul.js'
import { ATTRS, compBonusDe, modif, progressionDe, type Index } from './indexation.js'
import type { Histoire, Niveau, Options, Reglages } from './types.js'

const copie = <T>(o: T): T => JSON.parse(JSON.stringify(o))

/**
 * `rompu`: the first line of `problemes` of a broken history, on which nothing is offered. `bonusOffrables`: when given, the only
 * bonus skills a talent is judged with, so that no reason names a skill its reader may not see.
 */
export function possibilites(P: Histoire, ix: Index, reglages: Reglages | null | undefined, E: any, rompu: string | null = null,
  bonusOffrables?: ReadonlySet<string>): Options | null {
  const K = classesEffectives(P, ix), prog = progressionDe(ix)
  const L = niveauDe(P)
  const i = (P.niveaux ?? []).findIndex(n => n.niveau === L)
  if (L <= niveauDeBase(P) || i < 0) return null
  const N = P.niveaux![i]!
  const situation: Situation = { histoire: P, ix, reglages, etat: E, rompu, acquis: {} }
  const juge = (a: ActionNiveau): { ok: boolean; raison?: string } => {
    const r = juger(situation, a)
    return 'refus' in r ? { ok: false, raison: r.refus.raison } : { ok: true }
  }
  const pts = E.points, psyOk = K.psychique || K.psyPartiel
  const discPartielle = P.creation?.discipline_partielle || P.creation?.instantane?.discipline_partielle
  const form = pts.formation

  const competences = Object.values(ix.comp)
    .filter(c => !c.donnees?.psychique || K.psychique || (K.psyPartiel && c.cle === discPartielle))
    .map((c): any => {
      const cur = E.competences[c.cle], vers = cur === undefined ? 0 : cur + 1
      const combat = ix.combat.includes(c.cle), psy = !!c.donnees?.psychique, reserve = E.reserves[c.cle] || 0
      const o: any = { id: c.cle, nom: c.nom, actuel: cur, vers, combat, psy, reserve, resume: c.resume ?? null, description: c.description ?? null }
      const ligne = prog.cout_competence.find(x => x.vers_niveau === vers)
      const verdict = juge({ geste: 'acheter', type: 'competence', id: c.cle })
      if (!ligne) return { ...o, ...verdict }
      const formation = form && form.competence === c.cle ? form.reste : 0
      o.cout = ligne.cout; o.formation = Math.min(formation, Math.max(0, ligne.cout - reserve))
      o.a_payer = Math.max(0, ligne.cout - reserve - o.formation)
      o.expert = K.expert && !combat && !psy
      // Under the required level and yet permitted: the points of a talent pay it
      return verdict.ok && L < ligne.niveau_perso_min ? { ...o, ok: true, par_talent: true } : { ...o, ...verdict }
    })

  const rang = E.ameliorations + 1
  const la = prog.cout_attribut_table.find(x => x.amelioration === rang)
  const attributs = ATTRS.map((a): any => {
    const s = E.attributs[a]
    const o: any = { id: a, score: s, mod: modif(s), mod_apres: modif(s + 1), rang, seuil: [4, 8, 14, 18].find(x => x > s) || null }
    if (la) o.cout = la.cout
    return { ...o, ...juge({ geste: 'acheter', type: 'attribut', id: a }) }
  })

  // Techniques to buy (psychics only; a partial psychic, in its discipline; never the basic powers)
  const techniques = !psyOk ? [] : Object.values(ix.tech).filter(T => !T.base && E.competences[T.discipline] !== undefined && (K.psychique || T.discipline === discPartielle)).map((T): any => {
    const d = ix.comp[T.discipline]
    const formation = form && form.competence === T.discipline ? Math.min(form.reste, T.niveau) : 0
    const o: any = { id: T.cle, nom: T.nom, discipline: d?.nom ?? T.discipline, id_discipline: T.discipline, niveau: T.niveau, cout: T.niveau, a_payer: T.niveau - formation, resume: T.resume ?? null, description: T.description ?? null }
    if (E.techniques.includes(T.cle) && !T.repetable) o.connue = true
    return { ...o, ...juge({ geste: 'acheter', type: 'technique', id: T.cle }) }
  })

  // Free techniques due at this level: what may be chosen, per discipline (psychic) or freely (wild)
  let gratuites: any = null
  const td = E.techniques_dues
  if (td && td.dues) {
    const choisies = N.techniques_gratuites || []
    const deja = new Set<string>(E.techniques.filter((id: string) => !choisies.includes(id)))
    const sauvage = !psyOk
    const choix = Object.values(ix.tech)
      .filter(T => (T.repetable || !deja.has(T.cle)) && (sauvage ? T.niveau <= 1 : (!T.base && td.par_discipline[T.discipline] && T.niveau <= E.competences[T.discipline])))
      .map(T => ({ id: T.cle, nom: T.nom, discipline: ix.comp[T.discipline]?.nom ?? T.discipline, id_discipline: T.discipline, niveau: T.niveau, base: T.base, resume: T.resume ?? null,
        choisie: choisies.includes(T.cle), ...juge({ geste: 'prendre_technique_gratuite', id: T.cle }) }))
    const retraits = choisies.map(id => ({ id, ...juge({ geste: 'retirer_technique_gratuite', id }) }))
    gratuites = { dues: td.dues, par_discipline: td.par_discipline, choisies, choix, retraits }
  }

  // Talents: only at the levels of the table. A talent is offered if it is accepted with at least one of its bonus skills.
  let talents: any = null
  if (prog.niveaux_talents.includes(L)) {
    // What the character held before this level's talent, to say the rank each offer would give
    const Q = copie(P); delete (Q.niveaux![i] as Niveau).talent; delete (Q.niveaux![i] as Niveau).techniques_gratuites
    const S = calculerEtat(Q, ix, reglages, undefined, situation.acquis)
    const permis: any[] = [], exclus: any[] = []
    for (const T of Object.values(ix.tal)) {
      const d = T.donnees ?? {}
      const bonus = compBonusDe(ix, T).filter(c => !bonusOffrables || bonusOffrables.has(c))
      const cles: [string | null, any][] = d.repetable ? bonus.map(c => [c, S.talents[`${T.cle}:${c}`]]) : [[null, S.talents[T.cle]]]
      for (const [comp, deja] of cles) {
        const niv = deja ? deja.niveau + 1 : 1
        if (niv > (d.niveau_2 ? 2 : 1)) continue   // already at the highest: nothing to offer
        const o: any = { id: T.cle, nom: T.nom, niveau: niv, type: d.type, competence: comp, texte: niv === 2 ? d.niveau_2 : d.niveau_1, resume: T.resume ?? null, description: T.description ?? null, nouveau: !deja }
        const variantes: (string | null)[] = comp ? [comp] : (niv === 1 && bonus.length ? bonus : [null])
        const bonnes: (string | null)[] = [], raisons: string[] = []
        for (const b of variantes) {
          const r = juge({ geste: 'choisir_talent', id: T.cle, niveau: niv, ...(comp ? { competence: comp, competence_bonus: comp } : b ? { competence_bonus: b } : {}) })
          if (r.ok) bonnes.push(b); else raisons.push(r.raison!)
        }
        o.bonus = niv === 1 && !comp ? bonnes.filter((c): c is string => !!c) : []
        if (bonnes.length) permis.push(o)
        else if (!exclus.some(x => x.id === T.cle)) exclus.push({ ...o, raison: raisons[0] || 'impossible' })
      }
    }
    talents = { permis, exclus, choisi: N.talent || null }
  }
  // Purchases of the level: whether each may be undone
  const annulations = (N.achats || []).map(a => ({ type: a.type, id: a.id, ...juge({ geste: 'annuler_achat', type: a.type as 'competence', id: a.id }) }))
  return { niveau: L, index: i, points: pts, expert: K.expert, psychique: psyOk, competences, attributs, techniques, gratuites, talents, annulations }
}
