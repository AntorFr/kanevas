import { flux } from './carte-geometrie';
import type { AstreSysteme, ElementSysteme, FormationSysteme } from './types';

/** E-23, the drawn picture of a formation (B-119, AD-zones-illustrations-1): pure, the same formation gives the same list. */
export type Famille = 'ceinture' | 'nebuleuse' | 'anomalie';

export type Primitive =
  | { k: 'grain'; x: number; y: number; r: number; couleur: string; opacite: number }
  | { k: 'nappe'; x: number; y: number; r: number; couleur: string; opacite: number }
  | { k: 'etoile'; x: number; y: number; r: number; couleur: string; opacite: number }
  | { k: 'anneau'; x: number; y: number; r: number; couleur: string; opacite: number; epaisseur: number }
  | { k: 'disque'; x: number; y: number; r: number; couleur: string; opacite: number };

/** The neutral haze of a cloud with no `voile`: a fixed grey-blue, close to but not read from the map's gas token (`--ciel-gaz`), which a pure module cannot resolve. */
export const COULEUR_VOILE_NEUTRE = '#8899aa';
/** Defaults of the « Atlas format » table (`docs/donnees.md`): read, never defined nor clamped here. */
export const VOILE_FORCE_DEFAUT = 0.5;
export const LENTILLE_FORCE_DEFAUT = 1;
export const LENTILLE_COULEUR_DEFAUT = '#ffffff';
/** Lens: displacement of a background star = `K_LENTILLE × force × rayon² ÷ (distance + rayon)` (pixels), growing with the strength. */
export const K_LENTILLE = 0.5;
/** The picture's ratio is 4/3: its height is `cote × RATIO_HAUTEUR`. */
export const RATIO_HAUTEUR = 3 / 4;
export const GRAINS_ILLUSTRATION = 90;
export const NAPPES_ILLUSTRATION = 14;
export const ETOILES_ILLUSTRATION = 40;
export const COULEUR_GRAIN = '#8a7a66';
export const COULEUR_ETOILE_PARTIELLE = '#ffcf6e';
export const COULEUR_CENTRE_ANOMALIE = '#02030a';
export const COULEUR_ETOILE_FOND = '#ffffff';

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nombre = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const couleur = (v: unknown, d: string): string => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);

export interface Reglages { voile: { couleur: string; force: number }; lentille: { force: number; couleur: string } | null }

/** A ring with a `lentille` is read as a belt; a cloud whose `lentille` is an object is an anomaly. */
export function familleDe(f: FormationSysteme): Famille {
  if (f.forme === 'anneau') return 'ceinture';
  if (estObjet(f.parametres?.lentille)) return 'anomalie';
  // The atlas may say a cloud is an anomaly with no lens on the map (a veil of iridescent curtains, carte-allure).
  const photo = f.parametres?.photo;
  return estObjet(photo) && photo.genre === 'anomalie' ? 'anomalie' : 'nebuleuse';
}

/** What a formation's photograph shows (the core's `genre`, carte-allure): `parametres.photo.genre` when the atlas says it,
 *  else a belt is a field of stones, a nebula and an anomaly themselves. */
export type GenrePhoto = 'asteroides' | 'nebuleuse' | 'anomalie';

export function genrePhoto(f: FormationSysteme): GenrePhoto {
  const photo = f.parametres?.photo;
  const g = estObjet(photo) ? photo.genre : undefined;
  if (g === 'asteroides' || g === 'nebuleuse' || g === 'anomalie') return g;
  const fam = familleDe(f);
  return fam === 'ceinture' ? 'asteroides' : fam;
}

/** The core's entry for a formation's photograph (`dessiner_formation`): its key (the seed), its genre, its `parametres`. */
export function entreePhoto(f: FormationSysteme): string {
  return JSON.stringify({ cle: f.cle, genre: genrePhoto(f), parametres: f.parametres ?? {} });
}

/** The planet kinds of the core: a field round one of them shows it behind its stones. */
const PLANETES = new Set(['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse']);

/** The core's entry for the photograph of a field of asteroids (an `amas` element): a belt's, from its rocks and its `photo`;
 *  `sur`, the body it sits on, goes with it as `mere` when it is a planet (the reference's `mere_visible`). */
export function entreePhotoElement(e: ElementSysteme, sur?: AstreSysteme): string {
  const { materiaux, photo } = e.aspect;
  const mere = sur && sur.genre !== 'etoile' && PLANETES.has(sur.type) ? { type: sur.type, aspect: sur.aspect ?? {} } : undefined;
  return JSON.stringify({
    cle: e.cle, genre: 'asteroides', parametres: { ...(materiaux ? { materiaux } : {}), ...(photo ? { photo } : {}) }, ...(mere ? { mere } : {}),
  });
}

/** `voile` and `lentille` of the `parametres`, a missing or non-finite key taking the table's default; nothing is bounded. */
export function reglagesDe(f: FormationSysteme): Reglages {
  const p = f.parametres ?? {};
  const v = estObjet(p.voile) ? p.voile : {};
  const l = estObjet(p.lentille) ? p.lentille : null;
  return {
    voile: { couleur: couleur(v.couleur, COULEUR_VOILE_NEUTRE), force: nombre(v.force, VOILE_FORCE_DEFAUT) },
    lentille: l ? { force: nombre(l.force, LENTILLE_FORCE_DEFAUT), couleur: couleur(l.couleur, LENTILLE_COULEUR_DEFAUT) } : null,
  };
}

/** How far (px) the lens pushes a star seen at `distance` from the centre, `rayon` being the lens's edge. */
export function deplacementLentille(force: number, distance: number, rayon: number): number {
  return (K_LENTILLE * force * rayon * rayon) / (Math.max(0, distance) + rayon);
}

/** The list of primitives of a formation in a frame `cote` px wide (4/3), seeded by its `cle`. */
export function primitivesDe(f: FormationSysteme, cote: number): Primitive[] {
  const fam = familleDe(f);
  const g = flux(`${f.cle}:illustration`);
  const h = cote * RATIO_HAUTEUR;
  const cx = cote / 2, cy = h / 2;
  const out: Primitive[] = [];
  const { voile, lentille } = reglagesDe(f);

  if (fam === 'ceinture') {
    const sx = cx, sy = h * 0.8, rs = h * 0.05;
    out.push({ k: 'disque', x: sx, y: sy, r: rs, couleur: COULEUR_ETOILE_PARTIELLE, opacite: 1 });
    const interieur = h * 0.45, exterieur = h * 0.6;
    for (let i = 0; i < GRAINS_ILLUSTRATION; i++) {
      const a = Math.PI * (1.15 + g() * 0.7); // an arc above the star
      const d = interieur + (exterieur - interieur) * ((g() + g()) / 2);
      out.push({ k: 'grain', x: sx + d * Math.cos(a) * 1.4, y: sy + d * Math.sin(a), r: 0.8 + g() * 1.4, couleur: COULEUR_GRAIN, opacite: 0.5 + g() * 0.5 });
    }
    return out;
  }

  const rayonNappe = h * 0.3;
  const rayonLentille = h * 0.28;
  const anomalie = fam === 'anomalie' && lentille;
  // The veil's haze: a nebula's own picture; under an anomaly it stays inside the lens's dark centre (bare background, stars and edge stay readable).
  const etalement = anomalie ? rayonLentille * 0.3 : h * 0.25;
  const tailleNappe = anomalie ? rayonLentille * 0.35 : rayonNappe;
  for (let i = 0; i < NAPPES_ILLUSTRATION; i++) {
    const a = g() * 2 * Math.PI, d = Math.sqrt(g()) * etalement;
    out.push({ k: 'nappe', x: cx + d * Math.cos(a), y: cy + d * Math.sin(a), r: tailleNappe * (0.6 + g() * 0.6), couleur: voile.couleur, opacite: voile.force * (0.15 + g() * 0.2) });
  }
  if (anomalie && lentille) {
    for (let i = 0; i < ETOILES_ILLUSTRATION; i++) {
      const a = g() * 2 * Math.PI;
      const d = rayonLentille * 1.1 + g() * (h * 0.5 - rayonLentille * 1.1);
      const dep = deplacementLentille(lentille.force, d, rayonLentille);
      out.push({ k: 'etoile', x: cx + (d + dep) * Math.cos(a), y: cy + (d + dep) * Math.sin(a), r: 0.7 + g() * 1, couleur: COULEUR_ETOILE_FOND, opacite: 0.6 + g() * 0.4 });
    }
  }
  if (fam === 'nebuleuse') {
    for (let i = 0; i < 12; i++) {
      out.push({ k: 'etoile', x: g() * cote, y: g() * h, r: 0.6 + g() * 1, couleur: COULEUR_ETOILE_FOND, opacite: 0.5 + g() * 0.5 });
    }
  } else if (lentille) {
    out.push({ k: 'disque', x: cx, y: cy, r: rayonLentille * 0.85, couleur: COULEUR_CENTRE_ANOMALIE, opacite: 1 });
    out.push({ k: 'anneau', x: cx, y: cy, r: rayonLentille, couleur: lentille.couleur, opacite: 0.8, epaisseur: 2 });
  }
  return out;
}
