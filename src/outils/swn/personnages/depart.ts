// The starting equipment of a creation (B-180, AD-personnages-creer-6): the lines and the credits of the kit chosen, or the two
// dice × 100. An imported base starts without objects nor credits. Pure, like the whole folder.
import type { ChoixCreation, Paquetage } from './creation.js'
import { indexer } from './indexation.js'
import type { Catalogue, LigneEquipement } from './types.js'

export interface Depart { equipement: LigneEquipement[]; ligne_suivante: number; credits: number }

const refus = (raison: string) => ({ refus: { code: 'action_refusee' as const, raison } })
const entier = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min

export function departDe(choix: ChoixCreation, catalogue: Catalogue): Depart | ReturnType<typeof refus> {
  const vide: Depart = { equipement: [], ligne_suivante: 1, credits: 0 }
  if (choix.creation.methode === 'import') return vide
  const p = choix.creation.paquetage as Paquetage | undefined
  if (!p) return refus('Équipement à choisir.')
  if (p.type === 'credits') {
    const des = p.des
    if (!des || des.length !== 2 || des.some((d) => !entier(d, 1) || d > 6)) return refus('Les dés des crédits sont à lancer.')
    return { ...vide, credits: (des[0]! + des[1]!) * 100 }
  }
  const objets = indexer(catalogue).objets
  const kit = objets[p.cle]
  if (kit?.donnees?.categorie !== 'paquetage') return refus(`Paquetage inconnu « ${p.cle} » : absent du catalogue`)
  const credits = kit.donnees.credits ?? 0
  const contenu: unknown = kit.donnees.contenu ?? []
  if (!entier(credits, 0) || !Array.isArray(contenu)) return refus(`Paquetage « ${kit.nom} » illisible.`)
  const equipement: LigneEquipement[] = []
  for (const o of contenu as { cle?: unknown; quantite?: unknown; nom?: unknown }[]) {
    const cle = String(o?.cle ?? '')
    const objet = objets[cle]
    if (!objet) return refus(`Paquetage « ${kit.nom} » : « ${cle} » n'est pas au catalogue.`)
    const qte = o.quantite ?? 1
    // A kit is never an object of another one
    if (objet.donnees?.categorie === 'paquetage' || !entier(qte, 1)) return refus(`Paquetage « ${kit.nom} » illisible.`)
    equipement.push({ ligne: equipement.length + 1, id: cle, qte, ...(typeof o.nom === 'string' && o.nom ? { nom: o.nom } : {}) })
  }
  return { equipement, ligne_suivante: equipement.length + 1, credits }
}
