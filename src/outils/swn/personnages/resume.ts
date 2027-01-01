// The words of a draft's line (B-192, « The drafts in E-24 »): what changed between two states of the choices. `avant` is `null`
// at the beginning of a draft, `apres` is `null` when it is abandoned. It reads no figure of the progression. Pure.
import { motsGain, placeDe, PLACES, type ChoixCreation, type Paquetage } from './creation.js'
import { ATTRS, indexer, type Index } from './indexation.js'
import type { Catalogue, ChoixTalent } from './types.js'

const METHODES: Record<string, string> = { repartition: '14, 12, 11, 10, 9, 7', tirage: '3d6 dans l\'ordre' }
const MODES: Record<string, string> = { choix: 'Deux apprentissages', tirage: 'Trois tirages', rapide: 'Compétences rapides' }

const meme = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const retire = (mots: string) => `Retiré : ${mots}`

/** The elements of `a` that `b` does not hold, each one counted once. */
function enPlus(a: string[] = [], b: string[] = []): string[] {
  const reste = [...b]
  return a.filter((x) => { const i = reste.indexOf(x); if (i < 0) return true; reste.splice(i, 1); return false })
}

/** A single choice: its words when set or changed, « Retiré : … » with its former words when taken off. */
function un(mots: string[], avant: unknown, apres: unknown, dire: (v: any) => string): void {
  if (meme(avant, apres)) return
  if (apres !== undefined && apres !== null && apres !== '') mots.push(dire(apres))
  else if (avant !== undefined && avant !== null && avant !== '') mots.push(retire(dire(avant)))
}

function equipement(ix: Index, p: Paquetage): string {
  if (p.type === 'paquetage') return `Équipement : ${ix.objets[p.cle]?.nom ?? p.cle}`
  return `Équipement : 2d6 × 100${p.des ? ` (${p.des.join(', ')})` : ''}`
}

/** A gain is the same entry at another rank when one before it leaves: it is told by its table, die and entry. */
function gains(mots: string[], ix: Index, avant: ChoixCreation, apres: ChoixCreation): void {
  const A: any[] = avant.creation.gains_historique ?? [], B: any[] = apres.creation.gains_historique ?? []
  const cle = (g: any) => JSON.stringify([g.table, g.de, g.code, g.choix])
  const pris = new Set<number>(), neufs = new Set<number>()
  B.forEach((g, i) => {
    const j = A[i] && !pris.has(i) && cle(A[i]) === cle(g) ? i : A.findIndex((x, k) => !pris.has(k) && cle(x) === cle(g))
    if (j < 0) { neufs.add(i); mots.push(motsGain(apres, ix, i)); return }
    pris.add(j)
    const rang = motsGain(apres, ix, i).split(' : ')[0]
    if (!meme(A[j].attributs, g.attributs)) {
      const points = ATTRS.filter((a) => g.attributs?.[a]).map((a) => `${a} +${g.attributs[a]}`)
      mots.push(`${rang}, points : ${points.join(', ') || 'à placer'}`)
    }
    if (g.remplacement && g.remplacement !== A[j].remplacement) mots.push(`Compétence de remplacement : ${ix.comp[g.remplacement]?.nom ?? g.remplacement}`)
  })
  A.forEach((_, i) => { if (!pris.has(i) && !neufs.has(i)) mots.push(retire(motsGain(avant, ix, i))) })
}

function talents(mots: string[], ix: Index, avant: ChoixTalent[] = [], apres: ChoixTalent[] = []): void {
  for (const place of Object.keys(PLACES)) {
    const dire = (t: ChoixTalent) => `${PLACES[place]} : ${ix.tal[t.id]?.nom ?? t.id}`
    un(mots, avant.find((t) => placeDe(t) === place), apres.find((t) => placeDe(t) === place), dire)
  }
}

function changements(ix: Index, avant: ChoixCreation, apres: ChoixCreation): string[] {
  const A: any = avant.creation, B: any = apres.creation
  const mots: string[] = []
  const nomComp = (c: string) => ix.comp[c]?.nom ?? c
  const nomClasse = (c: string) => ix.classes[c]?.nom ?? c
  const nom = () => un(mots, avant.identite.nom, apres.identite.nom, (v) => `Nom : ${v}`)

  if (B.methode === 'import') {
    if (!meme([A.instantane, avant.classe, avant.partielles], [B.instantane, apres.classe, apres.partielles])) mots.push(`Base importée : niveau ${B.instantane?.niveau}`)
    nom()
    return mots
  }

  un(mots, A.methode, B.methode, (v) => `Méthode : ${METHODES[v] ?? v}`)
  const des = ATTRS.filter((a) => B.des_attributs?.[a] && !meme(A.des_attributs?.[a], B.des_attributs[a]))
  if (des.length) mots.push(`Dés des attributs : ${des.map((a) => `${a} ${B.des_attributs[a].join(' ')}`).join(', ')}`)
  // Scores that follow new dice are not said twice
  const scores = ATTRS.filter((a) => !des.includes(a) && B.attributs?.[a] !== undefined && B.attributs[a] !== A.attributs?.[a])
  if (scores.length) mots.push(`Attributs : ${scores.map((a) => `${a} ${B.attributs[a]}`).join(', ')}`)
  const perdus = ATTRS.filter((a) => A.attributs?.[a] !== undefined && B.attributs?.[a] === undefined)
  if (perdus.length) mots.push(retire(`Attributs : ${perdus.map((a) => `${a} ${A.attributs[a]}`).join(', ')}`))
  un(mots, A.remplace14, B.remplace14, (v) => `Mettre à 14 : ${v}`)

  un(mots, A.espece, B.espece, (v) => `Espèce : ${ix.especes[v]?.nom ?? v}`)
  const historique = (C: any) => (!C.historique ? '' : C.historique === 'personnalise' ? C.historique_nom || 'Personnalisé' : ix.hist[C.historique]?.nom ?? C.historique)
  un(mots, historique(A), historique(B), (v) => `Historique : ${v}`)
  un(mots, A.choix_gratuite, B.choix_gratuite, (v) => `Compétence gratuite : ${nomComp(v)}`)
  un(mots, A.mode_historique, B.mode_historique, (v) => `Gains : ${MODES[v] ?? v}`)
  gains(mots, ix, avant, apres)

  un(mots, avant.classe, apres.classe, (v) => `Classe : ${nomClasse(v)}`)
  un(mots, avant.partielles.length ? avant.partielles : undefined, apres.partielles.length ? apres.partielles : undefined,
    (v: string[]) => `Classes partielles : ${v.map(nomClasse).join(', ')}`)
  const disciplines = (C: any): string[] => [...(C.competences_psy ?? []), ...(C.discipline_partielle ? [C.discipline_partielle] : [])]
  mots.push(...enPlus(disciplines(B), disciplines(A)).map((d) => `Discipline : ${nomComp(d)}`))
  mots.push(...enPlus(disciplines(A), disciplines(B)).map((d) => retire(`Discipline : ${nomComp(d)}`)))

  talents(mots, ix, A.talents, B.talents)
  const technique = (t: string) => `Technique : ${ix.tech[t]?.nom ?? t}`
  mots.push(...enPlus(B.techniques, A.techniques).map(technique))
  mots.push(...enPlus(A.techniques, B.techniques).map((t) => retire(technique(t))))

  un(mots, A.loisir, B.loisir, (v) => `Passe-temps : ${nomComp(v)}`)
  un(mots, A.de_pv, B.de_pv, (v) => `Dé de points de vie : ${v}`)
  un(mots, A.pv, B.pv, (v) => `Points de vie : ${v}`)
  un(mots, A.paquetage, B.paquetage, (v) => equipement(ix, v))
  nom()
  return mots
}

/** Several choices in one write join their words; nothing changed says nothing. */
export function resumerCreation(avant: ChoixCreation | null, apres: ChoixCreation | null, catalogue: Catalogue): string {
  if (!apres) return 'Brouillon abandonné'
  const vide: ChoixCreation = { identite: {}, classe: '', partielles: [], creation: {} }
  const mots = changements(indexer(catalogue), avant ?? vide, apres)
  return [...(avant ? [] : ['Brouillon commencé']), ...mots].join(' · ')
}
