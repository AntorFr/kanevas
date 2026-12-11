// Pure tables of the galaxy's zones and routes (AD-zonesroutes-3): names of tokens, never a value; the component
// reads the tokens. No DOM, no clock.
import type { FamilleRoute } from './type-route';

export interface StyleZone { fond: string; contour: string }

/** The six palette names of `COULEURS` (ecriture.ts) → the tokens of the fill and the outline. */
export const STYLE_ZONE: Readonly<Record<'accent' | 'table' | 'ambre' | 'danger' | 'neutre' | 'clair', StyleZone>> = {
  accent: { fond: 'var(--accent-fond)', contour: 'var(--accent)' },
  table: { fond: 'var(--table-fond)', contour: 'var(--table)' },
  ambre: { fond: 'var(--mj-fond)', contour: 'var(--mj)' },
  danger: { fond: 'var(--danger-fond)', contour: 'var(--danger)' },
  neutre: { fond: 'var(--neutre-fond)', contour: 'var(--texte-3)' },
  clair: { fond: 'var(--clair-fond)', contour: 'var(--texte)' },
};

/** The tint of a zone from its `couleur`; any text that is not one of the six names gives `neutre`. */
export function styleDeZone(couleur: string | null | undefined): StyleZone {
  return couleur != null && Object.prototype.hasOwnProperty.call(STYLE_ZONE, couleur)
    ? STYLE_ZONE[couleur as keyof typeof STYLE_ZONE]
    : STYLE_ZONE.neutre;
}

export interface StyleRoute { couleur: string; trait: string; epaisseur: 'normale' | 'fine' }

/** The four families of `typeDeRoute` → colour token and dash pattern (`''` = solid). */
export const STYLE_ROUTE: Readonly<Record<FamilleRoute, StyleRoute>> = {
  public: { couleur: 'var(--route-public)', trait: '', epaisseur: 'normale' },
  private: { couleur: 'var(--route-private)', trait: '2 5', epaisseur: 'normale' },
  pirate: { couleur: 'var(--route-pirate)', trait: '10 6', epaisseur: 'normale' },
  autre: { couleur: 'var(--route-autre)', trait: '', epaisseur: 'fine' },
};

/** The mark of a route that is not public (GM only): dash-dot and its word, distinct from the four types. */
export const MARQUE_NON_PUBLIQUE = { trait: '10 4 2 4', mot: 'MJ seul' } as const;

/** The stroke of a route: the family's, or the mark of a non-public route (`publique === false`) over it. */
export function traitDeRoute(famille: FamilleRoute, publique: boolean | undefined): StyleRoute & { mot?: string } {
  const s = STYLE_ROUTE[famille];
  return publique === false ? { ...s, trait: MARQUE_NON_PUBLIQUE.trait, mot: MARQUE_NON_PUBLIQUE.mot } : s;
}
