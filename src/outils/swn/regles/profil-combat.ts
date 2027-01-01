// What a design is worth in a fight (session model § 6.6, § 7.5): the hull's figures, its weapons with their damage, its other
// systems, its drive rating. Pure, no database. The figures are those `calculer` gave (`resultat`): none is computed a second
// time here, and `ResultatVaisseau` is not widened — the stored ones would not have the field.
import { calculer, type CoqueResolue, type LigneResolue, type ResultatVaisseau } from './vaisseau.js'

/** The traits of a weapon the rules of a fight and of a race read, as closed codes; the values are their French names. */
export const TRAITS_ARME = { flak: 'Flak', peu_maniable: 'Peu maniable', nuage: 'Nuage' } as const
export type TraitArme = keyof typeof TRAITS_ARME

const reduire = (texte: string): string =>
  texte.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Every way a known trait has been written (« Encombrant » was the former word of the clumsy weapon). */
const MOTS_TRAIT = new Map<string, TraitArme>([
  ['flak', 'flak'], ['peu maniable', 'peu_maniable'], ['encombrant', 'peu_maniable'], ['encombrante', 'peu_maniable'], ['nuage', 'nuage'],
])

/** The traits as the rules read them: a known word becomes its code, any other stays as it is written, none twice. */
export function traitsLus(mots: readonly string[]): string[] {
  return [...new Set(mots.map(m => m.trim()).filter(Boolean).map(m => MOTS_TRAIT.get(reduire(m)) ?? m))]
}

/** One weapon of the ship; two identical weapons are two entries (each is disabled and repaired alone). */
export interface ArmeCombat { cle: string; nom: string; degats: string; perforant: number; traits: string[] }
/** Another system of the ship, one entry per line of the design; its name says how many when there are several. */
export interface SystemeCombat { cle: string; nom: string }
/**
 * What the profile could not give in full:
 * - `arme_retiree`: the weapon has left the catalogue, so its damage is unknown and it is NOT in `armes`;
 * - `arme_sans_degats`: the catalogue states no damage for it: it is in `armes` with an empty `degats`;
 * - `rang_moteur_inconnu`: an engine or a modification has left the catalogue.
 */
export interface AlerteProfil { code: 'arme_retiree' | 'arme_sans_degats' | 'rang_moteur_inconnu'; cle: string }

export interface ProfilCombat {
  /** Rank of the hull, 1 to 4. */
  classe: number
  /** The maximum of the hull. */
  pv: number
  ca: number
  armure: number
  /** `null`: the hull states no speed (a station). May be negative. */
  vitesse: number | null
  /** 0: no jump drive. `null`: unknown (`rang_moteur_inconnu`). */
  rangMoteur: number | null
  armes: ArmeCombat[]
  systemes: SystemeCombat[]
  alertes: AlerteProfil[]
}

/**
 * The combat profile of a design.
 *
 * `resultat` is the result the design carries, the one its sheet shows: the fight never contradicts the sheet, even when the
 * catalogue has moved since. `lignes` are its lines resolved against the catalogue, IN THE ORDER of `resultat.lignes`, `null`
 * for one that has been withdrawn; `coque` is `null` when the hull has been.
 */
export function profilCombat(resultat: ResultatVaisseau, lignes: readonly (LigneResolue | null)[], coque: CoqueResolue | null): ProfilCombat {
  const armes: ArmeCombat[] = []
  const systemes: SystemeCombat[] = []
  const alertes: AlerteProfil[] = []
  resultat.lignes.forEach((l, i) => {
    if (l.quantite <= 0) return
    if (l.nature === 'amenagements' || l.nature === 'defenses') {
      systemes.push({ cle: l.cle, nom: l.quantite > 1 ? `${l.nom} ×${l.quantite}` : l.nom })
    }
    if (l.nature !== 'armes') return
    const e = lignes[i]?.element
    if (!e) { alertes.push({ code: 'arme_retiree', cle: l.cle }); return }
    if (!e.degats) alertes.push({ code: 'arme_sans_degats', cle: l.cle })
    for (let n = 0; n < l.quantite; n++) {
      armes.push({ cle: l.cle, nom: l.nom, degats: e.degats ?? '', perforant: e.perforation ?? 0, traits: traitsLus((e.qualites ?? '').split(',')) })
    }
  })
  const perdue = resultat.lignes.find((l, i) => !lignes[i] && (l.nature === 'moteurs' || l.nature === 'modifications'))
  const rangMoteur = coque === null || perdue ? null : rangDe(coque, lignes.filter((l): l is LigneResolue => l !== null))
  if (rangMoteur === null) alertes.push({ code: 'rang_moteur_inconnu', cle: perdue?.cle ?? resultat.coque.cle })
  return {
    classe: resultat.coque.classe, pv: resultat.pv, ca: resultat.ca, armure: Math.max(0, resultat.armure ?? 0), vitesse: resultat.vitesse ?? null,
    rangMoteur, armes, systemes, alertes,
  }
}

/**
 * The drive rating, read out of the ONE calculation: the jump range is `portee × (rating + 1)`, so with a range of 1 it is the
 * rating plus one. No range (a station, a system engine, no engine) is a rating of 0.
 */
function rangDe(coque: CoqueResolue, lignes: LigneResolue[]): number {
  const portee = calculer(coque, lignes, { porteeSaut: 1 }).porteeSaut
  return portee === null ? 0 : portee - 1
}
