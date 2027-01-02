// The journal's words for an equipment gesture (AD-personnages-equiper-5), from what changed between the value before and the
// value after. Pure, like the whole folder.
import type { ActionEquipement } from './inventaire.js'
import type { Catalogue, Histoire, LigneEquipement } from './types.js'

export interface EtatEquipement { histoire: Histoire; credits: number }

/** The gesture alone: what a line reads once its value before is purged. */
export const GESTES_EQUIPEMENT: Record<ActionEquipement['geste'], string> = {
  ajouter_objet: 'Objet ajouté', retirer_ligne: 'Objet retiré', changer_quantite: 'Quantité changée', renommer_objet: 'Objet renommé',
  ajouter_mod: 'Mod installé', retirer_mod: 'Mod retiré', changer_credits: 'Crédits changés',
}

/** The words of the line `geste` wrote; the gesture alone when the two values do not show what changed. */
export function resumerEquipement(geste: ActionEquipement['geste'], avant: EtatEquipement, apres: EtatEquipement, catalogue: Catalogue): string {
  const seul = GESTES_EQUIPEMENT[geste]
  if (geste === 'changer_credits') return `Crédits : ${avant.credits} → ${apres.credits}`

  const nomCatalogue = (cle: string) => (catalogue.natures.equipement ?? []).find((o) => o.cle === cle)?.nom ?? cle
  const nom = (l: LigneEquipement) => l.nom || nomCatalogue(l.id)
  const avecQte = (l: LigneEquipement) => ((l.qte || 1) > 1 ? `${nom(l)} ×${l.qte}` : nom(l))
  const A = avant.histoire.equipement ?? [], B = apres.histoire.equipement ?? []
  const ancienne = new Map(A.map((l) => [l.ligne, l])), nouvelle = new Map(B.map((l) => [l.ligne, l]))

  if (geste === 'ajouter_objet') {
    const l = B.find((x) => !ancienne.has(x.ligne))
    if (!l) return seul
    const paye = avant.credits - apres.credits
    return paye > 0 ? `Objet acheté : ${avecQte(l)} (−${paye} cr)` : `Objet ajouté : ${avecQte(l)}`
  }
  if (geste === 'retirer_ligne') {
    const l = A.find((x) => !nouvelle.has(x.ligne))
    return l ? `Objet retiré : ${avecQte(l)}` : seul
  }
  for (const l of B) {
    const a = ancienne.get(l.ligne)
    if (!a) continue
    if (geste === 'changer_quantite' && (a.qte || 1) !== (l.qte || 1)) return `Quantité : ${nom(l)} ${a.qte || 1} → ${l.qte || 1}`
    if (geste === 'renommer_objet' && (a.nom ?? '') !== (l.nom ?? '')) return `Objet renommé : ${nom(a)} → ${nom(l)}`
    if (geste === 'ajouter_mod' || geste === 'retirer_mod') {
      const [sans, avec] = geste === 'ajouter_mod' ? [a, l] : [l, a]
      const mod = (avec.mods ?? []).find((m) => !(sans.mods ?? []).includes(m))
      if (mod !== undefined) return `${seul} : ${nomCatalogue(mod)} sur ${nom(l)}`
    }
  }
  return seul
}
