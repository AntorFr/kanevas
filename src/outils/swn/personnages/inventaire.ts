// The equipment actions (AD-personnages-equiper-1): a pure edit of the history and the credits, reached through the one
// `appliquerAction`. `verifierAjout` and `modPermis` are also what the offers are made with (AD-personnages-equiper-2), so an
// offer accepted is an action accepted. Pure, like the whole folder.
import { pluriel } from './calcul.js'
import type { Index } from './indexation.js'
import { MAX_LIGNES_EQUIPEMENT } from './lecture.js'
import type { Entree, Histoire, LigneEquipement } from './types.js'

export type ActionEquipement =
  | { geste: 'ajouter_objet'; id: string; payer: boolean; qte?: number }
  | { geste: 'retirer_ligne'; ligne: number }
  | { geste: 'changer_quantite'; ligne: number; qte: number }
  | { geste: 'renommer_objet'; ligne: number; nom: string }
  | { geste: 'ajouter_mod'; ligne: number; mod: string }
  | { geste: 'retirer_mod'; ligne: number; mod: string }
  | { geste: 'changer_credits'; credits: number }

export type CodeRefusEquipement = 'credits_insuffisants' | 'sans_prix' | 'trop_de_lignes' | 'ligne_inconnue' | 'mod_incompatible'
  | 'mod_deja_pose' | 'hors_bornes'

export interface RefusEquipement { code: 'action_refusee' | CodeRefusEquipement; raison: string }

export const MAX_QTE = 999
export const MAX_NOM_OBJET = 80
export const MAX_CREDITS = 10_000_000

const GESTES = ['ajouter_objet', 'retirer_ligne', 'changer_quantite', 'renommer_objet', 'ajouter_mod', 'retirer_mod', 'changer_credits']
export const estEquipement = (action: { geste: string } | null | undefined): action is ActionEquipement => GESTES.includes(action?.geste as string)

const refus = (code: RefusEquipement['code'], raison: string): RefusEquipement => ({ code, raison })
const HORS_CATALOGUE = () => refus('action_refusee', "Ce choix n'existe pas dans le catalogue.")
const entier = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max

const categorieDe = (o: Entree) => String(o.donnees?.categorie ?? '')
export const estMod = (o: Entree) => categorieDe(o) === 'mod'
/** An object that goes on a line: neither a mod nor a starting kit. */
export const estObjet = (o: Entree) => !estMod(o) && categorieDe(o) !== 'paquetage'
/** The price of an object for sale, else `null` (a text or nothing: it is not sold). */
export const prixDe = (o: Entree): number | null => {
  const p = o.donnees?.prix
  return Number.isInteger(p) && p >= 1 ? p : null
}

/** Whether `mod` goes on an object of this category. */
export function modPermis(objet: { categorie: string | null; sans_mod?: boolean }, mod: Entree): boolean {
  const c = objet.categorie ?? ''
  switch (mod.donnees?.cible) {
    case 'arme': return c.startsWith('arme')
    case 'arme_a_feu': return c === 'arme_distance'
    case 'armure': return c === 'armure'
    case 'arme_ou_armure': return c.startsWith('arme') || c === 'armure'
    case 'appareil': return c === 'materiel' && !objet.sans_mod
    default: return false
  }
}

/** What an addition is judged on. `probleme`: the first line of `problemes` of a broken history. */
export interface AvantAjout { credits: number; lignes: number; probleme: string | null }

/** Why `objet` cannot be added, paid or not; `null` when it can. */
export function verifierAjout(s: AvantAjout, objet: Entree | undefined, payer: boolean, qte: number): RefusEquipement | null {
  if (s.probleme !== null) return refus('action_refusee', s.probleme)
  if (!entier(qte, 1, MAX_QTE)) return refus('hors_bornes', `Entre 1 et ${MAX_QTE}.`)
  if (!objet || !estObjet(objet)) return HORS_CATALOGUE()
  if (s.lignes >= MAX_LIGNES_EQUIPEMENT) return refus('trop_de_lignes', `Au plus ${MAX_LIGNES_EQUIPEMENT} lignes d'équipement.`)
  if (!payer) return null
  const prix = prixDe(objet)
  if (prix === null) return refus('sans_prix', "Cet objet n'a pas de prix.")
  const manque = prix * qte - s.credits
  return manque > 0 ? refus('credits_insuffisants', `Il vous manque ${pluriel(manque, 'crédit')}.`) : null
}

export interface SituationEquipement { histoire: Histoire; ix: Index; credits: number; rompu: string | null }
export type IssueEquipement = { histoire: Histoire; credits?: number } | { refus: RefusEquipement }

/** Applies an equipment action: the edited history (its objects never changed in place), or why it is refused. */
export function agirEquipement(s: SituationEquipement, action: ActionEquipement): IssueEquipement {
  const { histoire: P, ix, credits, rompu } = s
  const non = (r: RefusEquipement) => ({ refus: r })

  // The credits are no part of the history: a broken one does not lock them.
  if (action.geste === 'changer_credits') {
    if (!entier(action.credits, 0, MAX_CREDITS)) return non(refus('hors_bornes', 'Entre 0 et 10 000 000.'))
    return { histoire: P, credits: action.credits }
  }
  if (rompu !== null) return non(refus('action_refusee', rompu))
  const lignes = P.equipement ?? []
  const suivante = Math.max(P.ligne_suivante ?? 1, ...lignes.map((l) => l.ligne + 1))

  if (action.geste === 'ajouter_objet') {
    const { id, payer, qte = 1 } = action
    if (typeof id !== 'string' || typeof payer !== 'boolean') return non(HORS_CATALOGUE())
    const objet = Object.hasOwn(ix.objets, id) ? ix.objets[id] : undefined
    const r = verifierAjout({ credits, lignes: lignes.length, probleme: rompu }, objet, payer, qte)
    if (r) return non(r)
    return {
      histoire: { ...P, equipement: [...lignes, { ligne: suivante, id, qte }], ligne_suivante: suivante + 1 },
      ...(payer ? { credits: credits - prixDe(objet!)! * qte } : {}),
    }
  }

  const ligne = lignes.find((l) => l.ligne === action.ligne)
  if (!ligne) return non(refus('ligne_inconnue', "Cette ligne n'existe plus."))
  const remplacer = (l: LigneEquipement) => ({ histoire: { ...P, equipement: lignes.map((x) => (x === ligne ? l : x)) } })

  // The two removals work on an entry gone from the catalogue.
  if (action.geste === 'retirer_ligne') {
    // The number is kept as passed: it is never taken again.
    return { histoire: { ...P, equipement: lignes.filter((x) => x !== ligne), ligne_suivante: suivante } }
  }
  if (action.geste === 'retirer_mod') {
    if (!ligne.mods?.includes(action.mod)) return { histoire: P }
    const { mods, ...nue } = ligne
    const reste = mods!.filter((m) => m !== action.mod)
    return remplacer(reste.length ? { ...ligne, mods: reste } : nue)
  }

  const objet = Object.hasOwn(ix.objets, ligne.id) ? ix.objets[ligne.id] : undefined
  if (!objet) return non(refus('action_refusee', "Cet objet n'est plus au catalogue."))

  if (action.geste === 'changer_quantite') {
    if (!entier(action.qte, 1, MAX_QTE)) return non(refus('hors_bornes', `Entre 1 et ${MAX_QTE}.`))
    // A line without a quantity is worth 1: saying 1 changes nothing.
    return action.qte === (ligne.qte || 1) ? { histoire: P } : remplacer({ ...ligne, qte: action.qte })
  }
  if (action.geste === 'renommer_objet') {
    if (typeof action.nom !== 'string') return non(refus('action_refusee', 'Saisissez un nom.'))
    const nom = action.nom.trim()
    if (nom.length > MAX_NOM_OBJET) return non(refus('hors_bornes', `Au plus ${MAX_NOM_OBJET} caractères.`))
    if (nom === (ligne.nom ?? '')) return { histoire: P }
    const { nom: _ancien, ...nue } = ligne
    return remplacer(nom ? { ...ligne, nom } : nue)
  }
  const mod = typeof action.mod === 'string' && Object.hasOwn(ix.objets, action.mod) ? ix.objets[action.mod] : undefined
  if (!mod || !estMod(mod)) return non(HORS_CATALOGUE())
  if (ligne.mods?.includes(action.mod)) return non(refus('mod_deja_pose', 'Ce mod est déjà installé.'))
  if (!modPermis({ categorie: categorieDe(objet), sans_mod: !!objet.donnees?.sans_mod }, mod)) {
    return non(refus('mod_incompatible', 'Ce mod ne va pas sur cet objet.'))
  }
  return remplacer({ ...ligne, mods: [...(ligne.mods ?? []), action.mod] })
}
