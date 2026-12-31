// A random walker over the level actions (AD-personnages-monter-3): a tool of the module, usable on any catalogue. It takes
// only what is offered, and records every offered option refused and every fault left after an accepted action: a correct
// module returns both empty. Creation choices are not walked.
import { appliquerAction, type ActionNiveau } from './actions.js'
import { calculerEtat, niveauDe } from './calcul.js'
import { ATTRS, indexer } from './indexation.js'
import { MAX_NIVEAUX } from './lecture.js'
import { possibilites } from './options.js'
import { fautes } from './problemes.js'
import type { Catalogue, Histoire, Reglages } from './types.js'

export interface Marche {
  etapes: { action: ActionNiveau; offerte: true }[]
  refus: { etape: number; action: ActionNiveau; raison: string }[]
  erreurs: string[]
}

/** mulberry32: the same seed gives the same walk. */
function generateur(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function marcheurAleatoire(catalogue: Catalogue, graine: number, { pas = 200, reglages }: { pas?: number; reglages?: Reglages | null } = {}): Marche {
  const hasard = generateur(graine)
  const entier = (n: number) => Math.floor(hasard() * n)
  const parmi = <T>(liste: T[]): T => liste[entier(liste.length)]!
  const ix = indexer(catalogue)
  let histoire: Histoire = {
    classe: catalogue.natures.classes?.[0]?.cle ?? '',
    creation: { methode: 'import', instantane: { niveau: 1, attributs: Object.fromEntries(ATTRS.map((a) => [a, 10])), competences: {}, talents: [], techniques: [], pv_max: 6 } },
    niveaux: [],
  }
  const contexte = { catalogue, reglages, xp: 0, libre: true }
  const marche: Marche = { etapes: [], refus: [], erreurs: [] }

  const situer = () => ({ ...histoire, xp: contexte.xp, libre: contexte.libre })
  // The replay of the current history: it moves only when an action is accepted
  let E = calculerEtat(situer(), ix, reglages)

  for (let etape = 0; etape < pas; etape++) {
    const P = situer()
    const o = possibilites(P, ix, reglages, E)
    const L = niveauDe(P)
    // The actions offered now, grouped by gesture so that a long list of skills does not crowd the others out.
    const groupes: ActionNiveau[][] = []
    const groupe = (liste: ActionNiveau[]) => { if (liste.length) groupes.push(liste) }
    if (L < MAX_NIVEAUX) groupe([{ geste: 'passer_niveau' }])
    if (o) {
      const des = Array.from({ length: L }, () => 1 + entier(6))
      groupe([{ geste: 'poser_des_pv', niveau: L, des }])
      const N = histoire.niveaux![o.index]!
      if (N.des || (N.pv !== undefined && N.pv !== null)) groupe([{ geste: 'relancer', jet: { type: 'pv_niveau', niveau: L }, des }])
      // Undoing a whole level is drawn less often, so that walks climb.
      if (hasard() < 0.15) groupe([{ geste: 'annuler_niveau' }])
      for (const [type, liste] of [['competence', o.competences], ['attribut', o.attributs], ['technique', o.techniques]] as const) {
        groupe(liste.filter((x: any) => x.ok).map((x: any) => ({ geste: 'acheter', type, id: x.id })))
      }
      groupe((o.talents?.permis ?? []).flatMap((t: any) => {
        const base = { geste: 'choisir_talent', id: t.id, niveau: t.niveau } as const
        if (t.competence) return [{ ...base, competence: t.competence, competence_bonus: t.competence }]
        return t.bonus.length ? t.bonus.map((c: string) => ({ ...base, competence_bonus: c })) : [base]
      }))
      groupe((o.gratuites?.choix ?? []).filter((x: any) => x.ok).map((x: any) => ({ geste: 'prendre_technique_gratuite', id: x.id })))
      groupe((o.gratuites?.retraits ?? []).filter((x: any) => x.ok).map((x: any) => ({ geste: 'retirer_technique_gratuite', id: x.id })))
      groupe(o.annulations.filter((x: any) => x.ok).map((x: any) => ({ geste: 'annuler_achat', type: x.type, id: x.id })))
    }
    if (!groupes.length) groupes.push([{ geste: 'annuler_niveau' }])
    const action = parmi(parmi(groupes))
    const r = appliquerAction(histoire, action, contexte)
    if ('refus' in r) { marche.refus.push({ etape, action, raison: r.refus.raison }); continue }
    histoire = r.histoire
    marche.etapes.push({ action, offerte: true })
    E = calculerEtat(situer(), ix, reglages)
    marche.erreurs.push(...fautes(E))
  }
  return marche
}
