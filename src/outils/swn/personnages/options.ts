// Options of the level in progress: what the character may take, and why not (the oracle's `possibilites`).
// Every « permitted » is checked by replaying the history with the purchase added: the same function that lists an option
// is the one that validates it (AD-personnages-2), so an option offered and refused is impossible by construction.
import { AFAIRE, calculerEtat, classesEffectives, niveauDe, niveauDeBase, pluriel } from './calcul.js'
import { ATTRS, compBonusDe, estPsy, modif, progressionDe, type Index } from './indexation.js'
import type { Histoire, Options, Reglages } from './types.js'

const copie = <T>(o: T): T => JSON.parse(JSON.stringify(o))

export function possibilites(P: Histoire, ix: Index, reglages: Reglages | null | undefined, E: any): Options | null {
  const K = classesEffectives(P, ix), prog = progressionDe(reglages)
  const L = niveauDe(P)
  const i = (P.niveaux ?? []).findIndex(n => n.niveau === L)
  if (L <= niveauDeBase(P) || i < 0) return null
  const essai = (f: (n: any) => void) => { const Q = copie(P); f(Q.niveaux![i]); return calculerEtat(Q, ix, reglages) }
  const refus = (F: any): string[] => F.erreurs.filter((e: string) => !E.erreurs.includes(e) && !AFAIRE.some(x => e.includes(x))).map((e: string) => e.replace(/^Niveau \d+ : /, ''))
  const pts = E.points, psyOk = K.psychique || K.psyPartiel
  const discPartielle = P.creation?.discipline_partielle || P.creation?.instantane?.discipline_partielle
  const form = pts.formation
  const achat = (type: string, id: string) => (N: any) => { (N.achats = N.achats || []).push({ type, id }) }

  const competences = Object.values(ix.comp)
    .filter(c => !c.donnees?.psychique || K.psychique || (K.psyPartiel && c.cle === discPartielle))
    .map((c): any => {
      const cur = E.competences[c.cle], vers = cur === undefined ? 0 : cur + 1
      const combat = ix.combat.includes(c.cle), psy = !!c.donnees?.psychique, reserve = E.reserves[c.cle] || 0
      const o: any = { id: c.cle, nom: c.nom, actuel: cur, vers, combat, psy, reserve, resume: c.resume ?? null, description: c.description ?? null }
      const ligne = prog.cout_competence.find(x => x.vers_niveau === vers)
      if (!ligne) return { ...o, ok: false, raison: 'déjà au maximum' }
      const formation = form && form.competence === c.cle ? form.reste : 0
      o.cout = ligne.cout; o.formation = Math.min(formation, Math.max(0, ligne.cout - reserve))
      o.a_payer = Math.max(0, ligne.cout - reserve - o.formation)
      o.expert = K.expert && !combat && !psy
      const dispo = pts.reste + (pts.reste_comp || 0) + (o.expert ? pts.reste_expert : 0)
      // Required level: the replay decides (a talent's 3 points of this level may pay it, whatever the order of the clicks)
      const verrou = L < ligne.niveau_perso_min ? `le niveau ${vers} s'ouvre au niveau ${ligne.niveau_perso_min} du personnage` : null
      if (o.a_payer > dispo) return { ...o, ok: false, raison: verrou || `il faut ${pluriel(o.a_payer, 'point')}, il en reste ${dispo}` }
      const r = refus(essai(achat('competence', c.cle)))
      if (r.length) return { ...o, ok: false, raison: verrou && r.some(x => x.includes('demande le niveau de personnage')) ? verrou : r[0] }
      return verrou ? { ...o, ok: true, par_talent: true } : { ...o, ok: true }
    })

  const rang = E.ameliorations + 1
  const la = prog.cout_attribut_table.find(x => x.amelioration === rang)
  const attributs = ATTRS.map((a): any => {
    const s = E.attributs[a]
    const o: any = { id: a, score: s, mod: modif(s), mod_apres: modif(s + 1), rang, seuil: [4, 8, 14, 18].find(x => x > s) || null }
    if (!la) return { ...o, ok: false, raison: `${prog.cout_attribut_table.length} améliorations déjà faites : c'est le maximum` }
    o.cout = la.cout
    if (s >= 18) return { ...o, ok: false, raison: 'déjà à 18 : c\'est le maximum' }
    if (L < la.niveau_perso_min) return { ...o, ok: false, raison: `la ${rang}e amélioration s'ouvre au niveau ${la.niveau_perso_min}` }
    if (la.cout > pts.reste) return { ...o, ok: false, raison: `il faut ${pluriel(la.cout, 'point')}, il en reste ${pts.reste}` }
    const r = refus(essai(achat('attribut', a)))
    return r.length ? { ...o, ok: false, raison: r[0] } : { ...o, ok: true }
  })

  // Techniques to buy (psychics only; a partial psychic, in its discipline; never the basic powers)
  const techniques = !psyOk ? [] : Object.values(ix.tech).filter(T => !T.base && E.competences[T.discipline] !== undefined && (K.psychique || T.discipline === discPartielle)).map((T): any => {
    const d = ix.comp[T.discipline]
    const formation = form && form.competence === T.discipline ? Math.min(form.reste, T.niveau) : 0
    const o: any = { id: T.cle, nom: T.nom, discipline: d?.nom ?? T.discipline, id_discipline: T.discipline, niveau: T.niveau, cout: T.niveau, a_payer: T.niveau - formation, resume: T.resume ?? null, description: T.description ?? null }
    if (E.techniques.includes(T.cle) && !T.repetable) return { ...o, ok: false, connue: true, raison: 'déjà connue' }
    if (E.competences[T.discipline] < T.niveau) return { ...o, ok: false, raison: `demande ${d?.nom ?? T.discipline}-${T.niveau}` }
    if (o.a_payer > pts.reste) return { ...o, ok: false, raison: `il faut ${pluriel(o.a_payer, 'point')}, il en reste ${pts.reste}` }
    const r = refus(essai(achat('technique', T.cle)))
    return r.length ? { ...o, ok: false, raison: r[0] } : { ...o, ok: true }
  })

  // Free techniques due at this level: what may be chosen, per discipline (psychic) or freely (wild)
  let gratuites: any = null
  const td = E.techniques_dues
  if (td && td.dues) {
    const N = P.niveaux![i]!, deja = new Set<string>(E.techniques.filter((id: string) => !(N.techniques_gratuites || []).includes(id)))
    const sauvage = !psyOk
    const choix = Object.values(ix.tech)
      .filter(T => !deja.has(T.cle) && (sauvage ? T.niveau <= 1 : (!T.base && td.par_discipline[T.discipline] && T.niveau <= E.competences[T.discipline])))
      .map(T => ({ id: T.cle, nom: T.nom, discipline: ix.comp[T.discipline]?.nom ?? T.discipline, id_discipline: T.discipline, niveau: T.niveau, base: T.base, resume: T.resume ?? null }))
    gratuites = { dues: td.dues, par_discipline: td.par_discipline, choisies: N.techniques_gratuites || [], choix }
  }

  // Talents: only at the levels of the table. A talent is permitted if, taken with at least one of its bonus skills, it leaves
  // no error at this level (what is left to do aside): the whole state is judged, the level's purchases included.
  let talents: any = null
  if (prog.niveaux_talents.includes(L)) {
    // Without the talent nor the level's free techniques: the page erases them when the talent changes (they are chosen again)
    const Q = copie(P); delete Q.niveaux![i]!.talent; delete Q.niveaux![i]!.techniques_gratuites
    const S = calculerEtat(Q, ix, reglages)
    const fautesNiveau = (F: any): string[] => F.erreurs.filter((e: string) => e.startsWith(`Niveau ${L} :`) && !AFAIRE.some(x => e.includes(x)) && !e.includes(': PV ')).map((e: string) => e.replace(/^Niveau \d+ : /, ''))
    const permis: any[] = [], exclus: any[] = []
    for (const T of Object.values(ix.tal)) {
      const d = T.donnees ?? {}
      const bonus = compBonusDe(ix, T)
      const cles: [string | null, any][] = d.repetable ? bonus.map(c => [c, S.talents[`${T.cle}:${c}`]]) : [[null, S.talents[T.cle]]]
      for (const [comp, deja] of cles) {
        const niv = deja ? deja.niveau + 1 : 1
        if (niv > (d.niveau_2 ? 2 : 1)) continue   // already at the highest: nothing to offer
        const o: any = { id: T.cle, nom: T.nom, niveau: niv, type: d.type, competence: comp, texte: niv === 2 ? d.niveau_2 : d.niveau_1, resume: T.resume ?? null, description: T.description ?? null, nouveau: !deja }
        const variantes: (string | null)[] = comp ? [comp] : (niv === 1 && bonus.length ? bonus : [null])
        const bonnes: (string | null)[] = [], raisons: string[] = []
        for (const b of variantes) {
          const t: any = { id: T.cle, niveau: niv }
          if (comp) { t.competence = comp; t.competence_bonus = comp } else if (b) t.competence_bonus = b
          const Q2 = copie(Q); Q2.niveaux![i]!.talent = t
          const r = fautesNiveau(calculerEtat(Q2, ix, reglages))
          if (r.length) raisons.push(r[0]!); else bonnes.push(b)
        }
        o.bonus = niv === 1 && !comp ? bonnes.filter((c): c is string => !!c).filter(c => !estPsy(ix, c) || psyOk) : []
        if (bonnes.length) permis.push(o)
        else if (!exclus.some(x => x.id === T.cle)) exclus.push({ ...o, raison: raisons[0] || 'impossible' })
      }
    }
    talents = { permis, exclus, choisi: P.niveaux![i]!.talent || null }
  }
  return { niveau: L, index: i, points: pts, expert: K.expert, psychique: psyOk, competences, attributs, techniques, gratuites, talents }
}
