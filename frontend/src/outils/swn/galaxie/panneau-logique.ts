// Pure rules of the system panel (E-21, B-119, amended by carte-allure): zones of a hexagon, durations of a route at drives 1 to 3,
// lieux notables.
import type { FicheLiee, InterieurSysteme, ZoneCarte } from './types';
import { libelleGenreElement } from './systeme-libelles';
import { dansPolygone } from './zones-affichage';
import { typeDeRoute, type FamilleRoute } from './type-route';
import { distanceHex } from './geo';

/** Names of the loaded zones (readable ones only: the server gave nothing else) that hold the hexagon, in the order given. */
export function zonesDeHexagone(q: number, r: number, zones: readonly Pick<ZoneCarte, 'nom' | 'contour' | 'plages'>[]): string[] {
  return zones.filter((z) => z.plages !== undefined
    ? z.plages.some(([pr, q0, q1]) => pr === r && q >= q0 && q <= q1)
    : dansPolygone([q, r], z.contour)).map((z) => z.nom);
}

/** The word of a route's type is always written (« Sans type » without one); the family only decides the token of the swatch. */
export function typeDeRouteEnMots(typeLien: string | null | undefined): { famille: FamilleRoute; mot: string } {
  const famille = typeDeRoute(typeLien);
  const ecrit = (typeLien ?? '').replace(/\s+/g, ' ').trim();
  return { famille, mot: ecrit !== '' ? ecrit : 'Sans type' };
}

/** « 2,5 j » at drive `n`: a route of `cases` takes `cases ÷ n + 1` days, tenths shown; « × » past the drive's reach (`5 + 5n`). */
export function joursSpike(cases: number, n: number): string {
  if (cases > 5 + 5 * n) return '×';
  return `${(cases / n + 1).toFixed(1).replace('.0', '').replace('.', ',')} j`;
}

const GENRE_LIEU: Readonly<Record<string, string>> = { planete: 'Planète', lune: 'Lune', etoile: 'Étoile', comete: 'Comète' };

/** A place of the system that carries a sheet the reader reads (the server sends no other): its sheet and the word of its kind. */
export interface LieuNotable { cle: string; fiche: FicheLiee; type: string }

/** Every body, then every element, carrying a sheet, in the read's order: « Jupiter · Planète », « Ganymède-7 · Station ». */
export function lieuxDuSysteme(interieur: Pick<InterieurSysteme, 'astres' | 'elements'> | null | undefined): LieuNotable[] {
  const out: LieuNotable[] = [];
  for (const a of interieur?.astres ?? []) if (a.fiche) out.push({ cle: a.cle, fiche: a.fiche, type: GENRE_LIEU[a.genre] ?? 'Astre' });
  for (const e of interieur?.elements ?? []) if (e.fiche) out.push({ cle: e.cle, fiche: e.fiche, type: libelleGenreElement(e.genre) });
  return out;
}

/** As the reference's panel of a drawn star (`proches … slice(0, 4)`). */
export const VOISINS_MAX = 4;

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
