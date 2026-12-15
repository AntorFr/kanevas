// Background of the galaxy (AD-fond-1, AD-rendu-5): the dust grains and the veils of a zoom, pure (no DOM, no clock,
// no Math.random). The numbers are those of `docs/donnees.md` › « Background of the galaxy ». Nothing is stored:
// the same key, tile, zoom and readable zones give the same sky.
import { chargerModule } from '../../../wasm/charger';
import { versHex, versPlan } from './geo';
import type { ZoneCarte } from './types';

/** Side of a dust tile, world px. */
export const TUILE_POUSSIERE_PX = 700;
export const GRAINS_PAR_TUILE = 80;
/** Grains are drawn while `k ≥ SEUIL_POUSSIERE_K`. */
export const SEUIL_POUSSIERE_K = 0.15;
export const VOILES_DETAIL_PAR_TUILE = 3;
/** Under these zooms a tile keeps 2, then 1 detail veil. */
export const SEUIL_VOILES_DEUX_K = 0.3;
export const SEUIL_VOILES_UN_K = 0.15;
export const RAYON_VOILE_DETAIL_PX: readonly [number, number] = [160, 490];
/** Own opacity of a detail veil (before `OPACITE_VOILE_DETAIL(k)`). */
export const OPACITE_PROPRE_VOILE_DETAIL: readonly [number, number] = [0.08, 0.16];
export const TUILE_REGION_PX = 3200;
export const VOILES_REGION_PAR_TUILE = 3;
export const RAYON_VOILE_REGION_PX: readonly [number, number] = [900, 2000];
export const OPACITE_VOILE_REGION: readonly [number, number] = [0.1, 0.18];
/** Radius of the drawn hexagon at k = 1, world px. */
export const RAYON_HEX_PX = 28;
export const RAYON_GRAIN_PX: readonly [number, number] = [0.6, 1.8];
export const OPACITE_GRAIN: readonly [number, number] = [0.25, 0.85];

const borner = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Opacity factor of a detail veil: 0.35 at k ≤ 0.1, 1 at k ≥ 0.5. */
export const OPACITE_VOILE_DETAIL = (k: number) => 0.35 + 0.65 * borner((k - 0.1) / 0.4, 0, 1);
/** Fade-in of the large regions: 0 at k ≥ 0.4, 0.6 at 0.25, 1 at k ≤ 0.15. */
export const FONDU_REGION = (k: number) => borner((0.4 - k) / 0.25, 0, 1);

export const TEINTES_REGION = [
  { nom: 'indigo', couleur: '#6366f1' },
  { nom: 'cyan', couleur: '#22d3ee' },
  { nom: 'vert', couleur: '#34d399' },
  { nom: 'or', couleur: '#fbbf24' },
  { nom: 'rouge', couleur: '#ef4444' },
  { nom: 'violet', couleur: '#a855f7' },
  { nom: 'orange', couleur: '#fb923c' },
  { nom: 'rose', couleur: '#f472b6' },
] as const;

/** Hue of a zone by the palette name of its `couleur` (`orange` and `rose` are left to the hash). */
export const TEINTE_DE_ZONE: Readonly<Record<string, string>> = {
  accent: 'indigo', table: 'vert', ambre: 'or', danger: 'rouge', neutre: 'violet', clair: 'cyan',
};

/** The part of the core the draw uses: `hash32` and the first `n` reals of `mulberry32(graine)` (`rng_suite`). */
export interface NoyauFond {
  hash32(texte: string): number;
  rng_suite(graine: number, n: number): ArrayLike<number>;
}

let noyauCharge: NoyauFond | null = null;

/** Loads the core's Wasm once (browser); `fondDeLaGalaxie` then runs synchronously. */
export async function preparerFond(): Promise<void> {
  noyauCharge = await chargerModule('coeur');
}

/** The visible rectangle, in world px. */
export interface VueMonde { x0: number; y0: number; x1: number; y1: number }
export interface Tuile { tx: number; ty: number }
export type ZoneLue = Pick<ZoneCarte, 'contour' | 'couleur'> & { plages?: ZoneCarte['plages'] };

export interface Grain { x: number; y: number; rayon: number; opacite: number }
export interface Voile { x: number; y: number; rayon: number; couleur: string; opacite: number }
export interface FondGalaxie { grains: Grain[]; voiles: Voile[]; voilesRegion: Voile[] }

const tuilesDe = (vue: VueMonde, cote: number): Tuile[] => {
  const out: Tuile[] = [];
  const x1 = Math.floor(vue.x1 / cote);
  const y1 = Math.floor(vue.y1 / cote);
  for (let ty = Math.floor(vue.y0 / cote); ty <= y1; ty++) {
    for (let tx = Math.floor(vue.x0 / cote); tx <= x1; tx++) out.push({ tx, ty });
  }
  return out;
};

/** The tiles of the view: dust and detail tiles always, region tiles only while their fade is above 0. */
export function tuilesVisibles(vue: VueMonde, k: number): { poussiere: Tuile[]; region: Tuile[] } {
  return {
    poussiere: tuilesDe(vue, TUILE_POUSSIERE_PX),
    region: FONDU_REGION(k) > 0 ? tuilesDe(vue, TUILE_REGION_PX) : [],
  };
}

function dansPolygone(p: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dedans = !dedans;
  }
  return dedans;
}

/** Name of the hue of the first readable zone holding the world point, else null. */
function teinteDeZone(x: number, y: number, zones: readonly ZoneLue[]): string | null {
  const h = versHex(x / RAYON_HEX_PX, y / RAYON_HEX_PX);
  const centre = versPlan(h.q, h.r);
  for (const z of zones) {
    const dedans = z.plages
      ? z.plages.some(([r, q0, q1]) => r === h.r && h.q >= q0 && h.q <= q1)
      : z.contour.length >= 3 && dansPolygone(centre, z.contour.map(([q, r]) => versPlan(q, r)));
    if (!dedans) continue;
    const nom = TEINTE_DE_ZONE[z.couleur];
    if (nom) return nom;
  }
  return null;
}

function teinte(x: number, y: number, hash: number, zones: readonly ZoneLue[]): string {
  const nom = teinteDeZone(x, y, zones);
  const t = TEINTES_REGION.find((e) => e.nom === nom) ?? TEINTES_REGION[hash % 8]!;
  return t.couleur;
}

const entre = (u: number, [min, max]: readonly [number, number]) => min + u * (max - min);

function voilesDeTuile(
  noyau: NoyauFond, cle: string, nature: 'd' | 'r', t: Tuile, cote: number, nombre: number,
  rayon: readonly [number, number], opacite: readonly [number, number], facteur: number, zones: readonly ZoneLue[],
): Voile[] {
  const hash = noyau.hash32(`${cle}:${nature}:${t.tx}:${t.ty}`);
  const u = noyau.rng_suite(hash, nombre * 4);
  const couleur = teinte((t.tx + 0.5) * cote, (t.ty + 0.5) * cote, hash, zones);
  const out: Voile[] = [];
  for (let i = 0; i < nombre; i++) {
    out.push({
      x: (t.tx + u[4 * i]!) * cote,
      y: (t.ty + u[4 * i + 1]!) * cote,
      rayon: entre(u[4 * i + 2]!, rayon),
      couleur,
      opacite: entre(u[4 * i + 3]!, opacite) * facteur,
    });
  }
  return out;
}

/**
 * The dust grains and the veils of the view at zoom `k`. A veil is always drawn; `zonesLues` (the zones the reader
 * holds) only tints it. `noyau` is the core (`preparerFond()` loads the browser's).
 */
export function fondDeLaGalaxie(
  { cle, vue, k, zonesLues, noyau }: { cle: string; vue: VueMonde; k: number; zonesLues: readonly ZoneLue[]; noyau?: NoyauFond },
): FondGalaxie {
  const n = noyau ?? noyauCharge;
  if (!n) throw new Error('fondDeLaGalaxie: appeler preparerFond() avant, ou passer le noyau.');
  const { poussiere, region } = tuilesVisibles(vue, k);
  const nbDetail = k < SEUIL_VOILES_UN_K ? 1 : k < SEUIL_VOILES_DEUX_K ? 2 : VOILES_DETAIL_PAR_TUILE;
  const grains: Grain[] = [];
  const voiles: Voile[] = [];
  for (const t of poussiere) {
    if (k >= SEUIL_POUSSIERE_K) {
      const u = n.rng_suite(n.hash32(`${cle}:g:${t.tx}:${t.ty}`), GRAINS_PAR_TUILE * 4);
      for (let i = 0; i < GRAINS_PAR_TUILE; i++) {
        grains.push({
          x: (t.tx + u[4 * i]!) * TUILE_POUSSIERE_PX,
          y: (t.ty + u[4 * i + 1]!) * TUILE_POUSSIERE_PX,
          rayon: entre(u[4 * i + 2]!, RAYON_GRAIN_PX),
          opacite: entre(u[4 * i + 3]!, OPACITE_GRAIN),
        });
      }
    }
    voiles.push(...voilesDeTuile(n, cle, 'd', t, TUILE_POUSSIERE_PX, nbDetail, RAYON_VOILE_DETAIL_PX, OPACITE_PROPRE_VOILE_DETAIL, OPACITE_VOILE_DETAIL(k), zonesLues));
  }
  const fondu = FONDU_REGION(k);
  const voilesRegion = region.flatMap((t) =>
    voilesDeTuile(n, cle, 'r', t, TUILE_REGION_PX, VOILES_REGION_PAR_TUILE, RAYON_VOILE_REGION_PX, OPACITE_VOILE_REGION, fondu, zonesLues));
  return { grains, voiles, voilesRegion };
}
