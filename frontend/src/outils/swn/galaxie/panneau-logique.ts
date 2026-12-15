// Pure rules of the system panel (E-21, B-119): zones of a hexagon, duration of a route, lieux notables.
import type { AstreSysteme, ZoneCarte } from './types';
import { dansPolygone } from './zones-affichage';
import { typeDeRoute, type FamilleRoute } from './type-route';
import { distanceHex } from './geo';

/** Names of the loaded zones (readable ones only: the server gave nothing else) that hold the hexagon, in the order given. */
export function zonesDeHexagone(q: number, r: number, zones: readonly Pick<ZoneCarte, 'nom' | 'contour' | 'plages'>[]): string[] {
  return zones.filter((z) => z.plages !== undefined
    ? z.plages.some(([pr, q0, q1]) => pr === r && q >= q0 && q <= q1)
    : dansPolygone([q, r], z.contour)).map((z) => z.nom);
}

/** « 4,5 jours »: the one-leg trip at engine 2, `longueur ÷ moteur + 1` (the rule of `Trajet`), tenths rounded half up. */
export function joursDeRoute(longueur: number, moteur = 2): string {
  const j = longueur / moteur + 1;
  const d = Math.floor(j * 10 + 0.5 + 1e-9);
  const ent = Math.trunc(d / 10), frac = d % 10;
  return `${frac === 0 ? ent : `${ent},${frac}`} ${j < 2 ? 'jour' : 'jours'}`;
}

/** The word of a route's type is always written (« Sans type » without one); the family only decides the token of the swatch. */
export function typeDeRouteEnMots(typeLien: string | null | undefined): { famille: FamilleRoute; mot: string } {
  const famille = typeDeRoute(typeLien);
  const ecrit = (typeLien ?? '').replace(/\s+/g, ' ').trim();
  return { famille, mot: ecrit !== '' ? ecrit : 'Sans type' };
}

export const LIEUX_MAX = 5;

/** The bodies carrying a sheet the reader reads (the server sends no other), 5 at most and how many are left. */
export function lieuxNotables(astres: readonly AstreSysteme[]): { lieux: AstreSysteme[]; reste: number } {
  const avecFiche = astres.filter((a) => a.fiche);
  return { lieux: avecFiche.slice(0, LIEUX_MAX), reste: Math.max(0, avecFiche.length - LIEUX_MAX) };
}

export const VOISINS_MAX = 5;

export interface VoisinDefini { cle: string; nom: string; distance: number }

/**
 * The defined systems nearest to a hexagon among those the map has loaded (E-21, B-119, AD-apercus-1): by distance
 * then name, 5 at most. The caller gives the systems the guard let through, so no hidden one is ever here.
 */
export function voisinsDefinis(
  depart: { q: number; r: number },
  systemes: Iterable<{ cle: string; nom: string; q: number; r: number }>,
  max = VOISINS_MAX,
): VoisinDefini[] {
  const liste: VoisinDefini[] = [];
  for (const s of systemes) liste.push({ cle: s.cle, nom: s.nom, distance: distanceHex(depart, s) });
  liste.sort((a, b) => a.distance - b.distance || a.nom.localeCompare(b.nom, 'fr') || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
  return liste.slice(0, max);
}
