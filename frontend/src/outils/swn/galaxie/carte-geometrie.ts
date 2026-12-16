// Geometry of the system map (AD-carte-3): pure, no DOM. World units are pixels at the fitted view (zoom 1); the plan
// position of an orbit and an hour is the core's (`orbite_heure_vers_plan`, AD-143), injected as `plan`.
import type { AstreSysteme, FormationSysteme, InterieurSysteme } from './types';
import type { GenreCorps, Obstacle } from './etiquettes';
import { FRACTION_DETAIL } from './geo';

/** `plan(rayon, heure)` → `[x, y]` (12 at the top, 3 at the right): the core's function. */
export type Plan = (rayon: number, heure: number) => [number, number];

/** World pixels per orbit unit. */
export const U = 44;
/** Radius of an orbit in world pixels: regularly spaced, the first ones tighter (the mockup's scale). */
export const rayonOrbite = (orbite: number): number => (orbite < 1 ? 1.5 * U * orbite : U * (orbite + 0.5));

/** Inverse of `rayonOrbite`: the orbit whose circle has this radius in world pixels. */
export const orbiteDepuisRayon = (rayon: number): number => (rayon < 1.5 * U ? rayon / (1.5 * U) : rayon / U - 0.5);

/** Radius of an orbit round a companion star: linear, `U` per orbit unit, as the reference map draws it (amended by carte-allure:
 *  the stretched first orbits of `rayonOrbite` are the main star's only). */
export const rayonAutourCompagne = (orbite: number): number => U * orbite;

/** Whether a body turns round a companion: a planet or a comet whose `etoile_rang` names a star of the system other than the main one. */
export const autourDUneCompagne = (a: AstreSysteme, rangs: { has(rang: number): boolean }): boolean =>
  a.genre !== 'etoile' && a.genre !== 'lune' && a.etoile_rang > 0 && rangs.has(a.etoile_rang);

/** Radius of a body's orbit round its own star (a companion, or the centre). */
export const rayonAutourEtoile = (a: AstreSysteme, rangs: { has(rang: number): boolean }): number => {
  const o = Math.max(0, num(a.orbite));
  return autourDUneCompagne(a, rangs) ? rayonAutourCompagne(o) : rayonOrbite(o);
};

const arrondi2 = (n: number) => Math.round(n * 100) / 100;
const ORBITE_MAX = 1000;

/** The stored place (orbit, hour) of a point of the plane relative to a centre, in world pixels: 12 at the top, 3 at the right (the core's convention, AD-143). */
export function placeDepuisPoint(x: number, y: number): { orbite: number; heure: number } {
  const heure = arrondi2((((Math.atan2(x, -y) * 180) / Math.PI / 30) % 12 + 12) % 12);
  return { orbite: Math.min(ORBITE_MAX, Math.max(0, arrondi2(orbiteDepuisRayon(Math.hypot(x, y))))), heure: heure >= 12 ? 0 : heure };
}

/** `placeDepuisPoint` round a companion: the same hour, the orbit linear (`rayonAutourCompagne`). */
export function placeDepuisPointCompagne(x: number, y: number): { orbite: number; heure: number } {
  return { ...placeDepuisPoint(x, y), orbite: Math.min(ORBITE_MAX, Math.max(0, arrondi2(Math.hypot(x, y) / U))) };
}

/** One arrow press on a place: the orbit stays within 0 to 1 000, the hour wraps around 12; a moon has no orbit to move. */
export function placeApresPas(orbite: number | null, heure: number, pas: { orbite: number; heure: number }, lune: boolean): { orbite: number | null; heure: number } {
  const h = arrondi2((((heure + pas.heure) % 12) + 12) % 12);
  return {
    orbite: lune || orbite === null ? orbite : Math.min(ORBITE_MAX, Math.max(0, arrondi2(orbite + pas.orbite))),
    heure: h >= 12 ? 0 : h,
  };
}

/** The system map never zooms beyond this factor, whatever the window and the gap (AD-pleinecran-1). */
export const ZOOM_ABSOLU_MAX = 400;

/** Highest zoom of a system: a body and the gap to its nearest orbit (`ecartMinPx`, in fitted-view pixels) fill the window.
 *  At least 1, at most `ZOOM_ABSOLU_MAX`; a gap that is not positive gives the maximum. */
export function zoomMaxSysteme(ecartMinPx: number, largeur: number, hauteur: number): number {
  const m = Math.min(largeur, hauteur);
  if (!(ecartMinPx > 0)) return ZOOM_ABSOLU_MAX;
  const z = (FRACTION_DETAIL * (Number.isFinite(m) ? m : 0) * 2) / ecartMinPx;
  return Math.max(1, Math.min(ZOOM_ABSOLU_MAX, z));
}

/** Smallest radius of a body on screen, in pixels (AD-echelle-1): it wins over the half-spacing. */
export const RAYON_MIN_PX = 3;
/** Radius of a body per unit of `taille × U × ajuste` (the factor the map used before the scale). */
export const K_CORPS = 4.5;
/** A star's disc is this part of the brute radius of a planet of the same size. */
export const ETOILE_FACTEUR = 0.35;
/** Distance of the first moon from its planet, and the step between two moons, in world units (AD-echelle-1). */
export const DISTANCE_LUNE_0 = 0.6 * U;
export const PAS_LUNE = 0.25 * U;

/** World distance of the moon of this rank (0, 1…) from its planet: it reads the rank only, never a radius. */
export const distanceLune = (rang: number): number => DISTANCE_LUNE_0 + PAS_LUNE * rang;

/** Radius in screen pixels of a body, the same at every zoom: `ecartOrbite` is the spacing in fitted-view pixels (`ecartMonde × ajuste`),
 *  `taille` the body's `taille` (an orbit-unit radius), `ajuste` the fit. The floor wins over half the spacing. */
export function rayonAstre(taille: number, ecartOrbite: number, genre: GenreCorps, ajuste = 1): number {
  const brute = (Number.isFinite(taille) ? taille : 0.1) * U * ajuste * K_CORPS;
  const voulu = genre === 'etoile' || genre === 'compagne' ? ETOILE_FACTEUR * brute : brute;
  return Math.max(RAYON_MIN_PX, Math.min(ecartOrbite / 2, voulu));
}

/** Part of the half-side of a sprite that the disc of its family takes (see the renderer): the rest is atmosphere or corona. */
export function fraction(a: AstreSysteme): number {
  if (a.genre === 'etoile') return 0.4;
  if (a.genre === 'comete') return 0.35;
  if (a.type === 'anomalie' || a.type === 'nebuleuse' || a.type === 'ceinture' || a.type === 'asteroides') return 0.8;
  return 0.78;
}

/** The head of a comet sits at (±0.3, −0.22) of its picture (the renderer): the sprite is shifted so the head is on the body. */
function decalageDe(a: AstreSysteme): [number, number] {
  if (a.genre !== 'comete') return [0, 0];
  const sens = typeof a.aspect?.sens === 'number' && a.aspect.sens < 0 ? -1 : 1;
  return [-sens * 0.3, 0.22];
}

/** A body placed in the world (positions only: the screen radius and the sprite side are computed from the fit, `dimensionsCorps`). */
export interface CorpsPlace {
  cle: string; genre: GenreCorps; nom: string | null; astre: AstreSysteme; x: number; y: number;
  /** The aspect JSON `dessiner` takes (the same object the illustration route draws, AD-carte-2). */
  aspect: string;
  /** Shift of the sprite from the body's centre, as a fraction of its side (a comet's head is not at the middle of its picture). */
  decalage: [number, number];
}

export interface ZonePlacee {
  cle: string; forme: 'anneau' | 'nuage'; nom: string | null; formation: FormationSysteme; ancre: [number, number];
}

export interface Disposition { corps: CorpsPlace[]; zones: ZonePlacee[]; etendue: number; transition: number }

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function aspectDe(a: AstreSysteme): string {
  return JSON.stringify({ type: a.type, taille: a.taille, aspect: a.aspect ?? {} });
}

const genreDe = (a: AstreSysteme): GenreCorps =>
  a.genre === 'etoile' ? (a.etoile_rang > 0 ? 'compagne' : 'etoile') : a.genre === 'lune' ? 'lune'
    : a.genre === 'comete' ? 'comete' : a.type === 'anomalie' ? 'anomalie' : 'planete';

/** The centre of the bodies of a star rank: the star's place, the origin when the rank has no star. */
export function centreDe(rang: number, etoiles: ReadonlyMap<number, { x: number; y: number }>): { x: number; y: number } {
  return etoiles.get(rang) ?? { x: 0, y: 0 };
}

/** Where every body and zone sits, and how far the system extends (a very high orbit extends it). */
export function disposer(s: InterieurSysteme, plan: Plan): Disposition {
  const corps: CorpsPlace[] = [];
  const parCle = new Map<string, CorpsPlace>();
  const place = (a: AstreSysteme, x: number, y: number) => {
    const c: CorpsPlace = { cle: a.cle, genre: genreDe(a), nom: a.nom, astre: a, x, y, aspect: aspectDe(a), decalage: decalageDe(a) };
    corps.push(c);
    parCle.set(a.cle, c);
  };
  // The central star, then everything that hangs on the centre; moons after their planet.
  for (const a of s.astres) {
    if (a.genre === 'lune') continue;
    if (a.genre === 'etoile' && a.etoile_rang === 0) { place(a, 0, 0); continue; }
    const [x, y] = plan(rayonOrbite(Math.max(0, num(a.orbite))), num(a.heure));
    place(a, x, y);
  }
  // The centre of a planet (or a comet) is its own star: the companion of its `etoile_rang` (the main star when none answers).
  // A companion keeps the place it took above; the bodies hung on it are moved by its place, in a second pass.
  const etoiles = new Map<number, CorpsPlace>();
  for (const c of corps) if (c.astre.genre === 'etoile') etoiles.set(c.astre.etoile_rang, c);
  for (const c of corps) {
    if (c.astre.genre === 'etoile' || c.astre.genre === 'lune') continue;
    const e = centreDe(c.astre.etoile_rang, etoiles);
    if (autourDUneCompagne(c.astre, etoiles)) [c.x, c.y] = plan(rayonAutourEtoile(c.astre, etoiles), num(c.astre.heure));
    c.x += e.x; c.y += e.y;
  }
  const rang = new Map<string, number>();
  for (const a of s.astres) {
    if (a.genre !== 'lune') continue;
    const mere = a.parent_cle === null ? undefined : parCle.get(a.parent_cle);
    const k = rang.get(a.parent_cle ?? '') ?? 0;
    rang.set(a.parent_cle ?? '', k + 1);
    const [dx, dy] = plan(distanceLune(k), num(a.heure));
    place(a, (mere?.x ?? 0) + dx, (mere?.y ?? 0) + dy);
  }
  // Keep the answer's order (the list's order, and the keyboard's).
  const ordre = new Map(s.astres.map((a, i) => [a.cle, i]));
  corps.sort((p, q) => (ordre.get(p.cle) ?? 0) - (ordre.get(q.cle) ?? 0));

  const zones: ZonePlacee[] = s.formations.map((f) => {
    const p = f.parametres;
    if (f.forme === 'anneau') {
      const mid = rayonOrbite((num(p.de) + num(p.a)) / 2);
      return { cle: f.cle, forme: f.forme, nom: f.nom, formation: f, ancre: plan(mid, 6) };
    }
    const centres = centresNuage(f);
    const c = centres[0];
    return { cle: f.cle, forme: f.forme, nom: f.nom, formation: f, ancre: c ? plan(rayonOrbite(c[0]), c[1]) : plan(rayonOrbite(num(p.orbite)), num(p.heure)) };
  });

  const transition = rayonOrbite(Math.max(0, num(s.transition, 0)));
  let etendue = Math.max(transition, 3 * U);
  for (const c of corps) etendue = Math.max(etendue, Math.hypot(c.x, c.y));
  // An element by orbit and hour extends the system as a body does; one on a body is already inside it.
  for (const e of s.elements ?? []) if (e.sur === null) etendue = Math.max(etendue, rayonOrbite(Math.max(0, num(e.orbite))) + 14);
  for (const z of zones) {
    if (z.forme === 'anneau') etendue = Math.max(etendue, rayonOrbite(num(z.formation.parametres.a)) + 8);
    else for (const c of centresNuage(z.formation)) etendue = Math.max(etendue, rayonOrbite(c[0]) + c[2] * U);
  }
  return { corps, zones, etendue, transition };
}

/** The zone under a point of the world (pixels at the fitted view, the star at the origin), the one drawn last when several answer:
 *  a ring answers between its two orbits, a cloud within the radius (`taille` orbit units) of one of its centres, else `null` (B-119). */
export function formationAuPoint(zones: readonly ZonePlacee[], point: readonly [number, number], plan: Plan): ZonePlacee | null {
  const [px, py] = point;
  const d = Math.hypot(px, py);
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i]!;
    if (z.forme === 'anneau') {
      const de = rayonOrbite(num(z.formation.parametres.de));
      const a = Math.max(de + 3, rayonOrbite(num(z.formation.parametres.a)));
      if (d >= de && d <= a) return z;
    } else {
      for (const [o, h, t] of centresNuage(z.formation)) {
        const [cx, cy] = plan(rayonOrbite(o), h);
        if (Math.hypot(px - cx, py - cy) <= t * U) return z;
      }
    }
  }
  return null;
}

/** The `[orbite, heure, taille]` centres of a cloud (its own parameters, else one centre at its orbit and hour). */
export function centresNuage(f: FormationSysteme): [number, number, number][] {
  const p = f.parametres;
  const liste = Array.isArray(p.centres) ? p.centres : [];
  const out: [number, number, number][] = [];
  for (const c of liste) {
    if (Array.isArray(c) && c.length >= 3) out.push([num(c[0]), num(c[1]), Math.max(0.1, num(c[2], 1))]);
  }
  return out.length > 0 ? out : [[num(p.orbite), num(p.heure), 1]];
}

/** The side, in pixels, the sprite of a body is asked at: the screen side rounded up to 32, 64, 96… (AD-carte-3). */
export function coteDemande(cotePx: number, dpr = 1, max = 512): number {
  const v = Math.ceil(Math.max(1, cotePx * dpr) / 32) * 32;
  return Math.min(max, Math.max(32, v));
}

/** Deterministic stream in [0, 1) for the grains of a zone (never `Math.random`: the same zone, the same grains). */
export function flux(graine: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < graine.length; i++) { h ^= graine.charCodeAt(i); h = Math.imul(h, 16777619); }
  let e = h >>> 0;
  return () => {
    e = (e + 0x6d2b79f5) >>> 0;
    let t = e;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Grain { x: number; y: number; r: number; l: number; m: number }
export const GRAINS_CEINTURE_MIN = 800;
export const GRAINS_CEINTURE_MAX = 4000;
export const ROCHERS_DEFAUT = 0.8;
export const PUFFS_PAR_CENTRE = 14;
export const ASTEROIDES_PAR_CENTRE_MAX = 60;
export const REPERE_LONGUEUR_PX = 8;
export const REPERE_LONGUEUR_QUART_PX = 14;
export const REPERE_ETIQUETTE_PX = 12;

export type Materiaux = readonly [string, number][];
/** The `[nom, poids]` list of a formation (absent or unusable: one `roche`). */
export function materiauxDe(f: FormationSysteme): Materiaux {
  const l = f.parametres.materiaux;
  const out: [string, number][] = [];
  if (Array.isArray(l)) {
    for (const e of l) if (Array.isArray(e) && typeof e[0] === 'string') out.push([e[0], Math.max(0, num(e[1], 1))]);
  }
  return out.length > 0 && out.some((e) => e[1] > 0) ? out : [['roche', 1]];
}
/** Index of a material drawn by weight. */
function tirerMateriau(mat: Materiaux, u: number): number {
  const total = mat.reduce((s, e) => s + e[1], 0);
  let reste = u * total;
  for (let i = 0; i < mat.length; i++) { reste -= mat[i]?.[1] ?? 0; if (reste < 0) return i; }
  return mat.length - 1;
}
const rochersDe = (f: FormationSysteme, max: number): number => Math.min(max, Math.max(0, num(f.parametres.rochers, ROCHERS_DEFAUT)));

/** The grains of a belt: thousands over its orbit range, denser in the middle, in world pixels (AD-ciel-2). */
export function grainsDeCeinture(f: FormationSysteme, plan: Plan): Grain[] {
  const de = rayonOrbite(num(f.parametres.de));
  const a = Math.max(de + 3, rayonOrbite(num(f.parametres.a)));
  const n = Math.round(GRAINS_CEINTURE_MIN + (rochersDe(f, 1.5) / 1.5) * (GRAINS_CEINTURE_MAX - GRAINS_CEINTURE_MIN));
  const mat = materiauxDe(f);
  const g = flux(f.cle);
  const out: Grain[] = [];
  for (let i = 0; i < n; i++) {
    const d = de + (a - de) * ((g() + g()) / 2);
    const [x, y] = plan(d, g() * 12);
    out.push({ x, y, r: 0.4 + g() * 1.2, l: 0.4 + g() * 0.6, m: tirerMateriau(mat, g()) });
  }
  return out;
}

export interface Bouffee { o: number; h: number; rayon: number; alpha: number }
/** The soft gas of a cloud: overlapping puffs around each centre (`o` orbit, `h` hour, `rayon` in orbit units). */
export function gazDeNuage(f: FormationSysteme): Bouffee[] {
  const g = flux(f.cle + ':gaz');
  const out: Bouffee[] = [];
  for (const [o, h, tn] of centresNuage(f)) {
    for (let i = 0; i < PUFFS_PAR_CENTRE; i++) {
      const dx = (g() - 0.5) * tn * 0.8;
      const dh = (g() - 0.5) * tn * 0.8 * 6 / Math.PI * U / Math.max(U, rayonOrbite(o));
      out.push({ o: Math.max(0, o + dx), h: h + dh, rayon: tn * (0.35 + g() * 0.35), alpha: 0.1 + g() * 0.12 });
    }
  }
  return out;
}

export interface Asteroide { x: number; y: number; r: number; sommets: number[]; m: number }
/** The rocks of a cloud: irregular polygons inside each centre's disc, in world pixels. */
export function asteroidesDeNuage(f: FormationSysteme, plan: Plan): Asteroide[] {
  const rochers = rochersDe(f, 1);
  const mat = materiauxDe(f);
  const g = flux(f.cle + ':rochers');
  const out: Asteroide[] = [];
  for (const [o, h, tn] of centresNuage(f)) {
    const [cx, cy] = plan(rayonOrbite(o), h);
    const n = Math.round(ASTEROIDES_PAR_CENTRE_MAX * rochers * tn);
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(g()) * tn * U;
      const ang = g() * 2 * Math.PI;
      const nb = 5 + Math.floor(g() * 3);
      const sommets: number[] = [];
      for (let k = 0; k < nb; k++) sommets.push(0.6 + g() * 0.5);
      out.push({ x: cx + d * Math.cos(ang), y: cy + d * Math.sin(ang), r: 1.5 + g() * 2.5, sommets, m: tirerMateriau(mat, g()) });
    }
  }
  return out;
}

export interface RepereHeure { h: number; x1: number; y1: number; x2: number; y2: number; lx: number; ly: number }
const net = (n: number): number => Math.round(n * 1e6) / 1e6 + 0;
/** The twelve hour marks on a circle of `rayon` pixels: 12 at the top, clockwise, ticks pointing outward (AD-ciel-3). */
export function reperesDHeure(rayon: number): RepereHeure[] {
  return Array.from({ length: 12 }, (_, h) => {
    const s = Math.sin((h * Math.PI) / 6), c = -Math.cos((h * Math.PI) / 6);
    const len = h % 3 === 0 ? REPERE_LONGUEUR_QUART_PX : REPERE_LONGUEUR_PX;
    return { h: h === 0 ? 12 : h, x1: net(rayon * s), y1: net(rayon * c), x2: net((rayon + len) * s), y2: net((rayon + len) * c), lx: net((rayon + len + REPERE_ETIQUETTE_PX) * s), ly: net((rayon + len + REPERE_ETIQUETTE_PX) * c) };
  });
}

/** Part of a star sprite's half-side its glow reaches (the renderer's corona fades out between 0.85 and 1): labels stay outside it. */
export const PORTEE_COURONNE = 0.9;

// Comet tail and trajectory (AD-cometes-1, AD-cometes-2): pure, in world pixels; `x`, `y` are world places.
/** Longest and shortest tail, in orbit units. */
export const QUEUE_MAX_U = 4;
export const QUEUE_MIN_U = 0.25;
/** Fixed eccentricity of a comet's trajectory, and the nearest perihelion allowed (orbit units). */
export const EXCENTRICITE_COMETE = 0.96;
export const PERIHELIE_MIN_U = 0.1;
/** Most points of a trajectory line. */
export const TRAJET_PAS_MAX = 192;
/** Smallest head radius and side of the corona square on screen, in pixels (read by the canvas). */
export const RAYON_TETE_MIN_PX = 4;
export const COTE_COURONNE_PX = 24;

export interface Place { x: number; y: number }
export interface QueueComete { dx: number; dy: number; longueur: number; rotation: number }
/** A comet as the geometry reads it: its world place, its place on the plan (orbit units, hour) and its aspect. */
export interface CometeGeo extends Place { orbite?: number; heure?: number; aspect?: Record<string, unknown> }

const sensDe = (aspect?: Record<string, unknown>): 1 | -1 => (typeof aspect?.sens === 'number' && aspect.sens < 0 ? -1 : 1);

/** Direction (star → comet, unit; straight up when the places coincide), length in world pixels and the rotation that turns the core's picture
 *  tail (`atan2(0.6, -sens * 0.8)`) onto that direction. `longueurAspect` is the aspect's `longueur`, bounded to [0.1, 1]. */
export function queueDeComete(comete: CometeGeo, etoile: Place, longueurAspect: number): QueueComete {
  const vx = comete.x - etoile.x, vy = comete.y - etoile.y;
  const d = Math.hypot(vx, vy);
  const [dx, dy] = d > 1e-9 ? [vx / d, vy / d] : [0, -1];
  const la = Math.min(1, Math.max(0.1, Number.isFinite(longueurAspect) ? longueurAspect : 0.55));
  const longueur = Math.max(QUEUE_MIN_U, (QUEUE_MAX_U * la) / (1 + d / (2 * U))) * U;
  return { dx, dy, longueur, rotation: Math.atan2(dy, dx) - Math.atan2(0.6, -sensDe(comete.aspect) * 0.8) };
}

/** The whole trajectory of a comet, a conic of eccentricity `EXCENTRICITE_COMETE` with the star at a focus, through the comet's own place.
 *  `rMaxU` is the outermost distance to draw, in orbit units. Distances are `U` per orbit unit, bearings are 12 at the top, clockwise. */
export function trajectoireDeComete(comete: CometeGeo, etoile: Place, rMaxU: number, autourCompagne = false): { points: [number, number][] } {
  const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  const e = EXCENTRICITE_COMETE;
  // the comet's own distance, in orbit units: where the map puts it (`rayonOrbite`, 0.5 U further than `orbite` from orbit 1 on;
  // round a companion, `orbite` itself)
  const o = Math.max(nombre(comete.orbite) ?? 0, 0);
  const orbite = autourCompagne ? rayonAutourCompagne(o) / U : rayonOrbite(o) / U;
  // the aphelion `q (1 + e) / (1 - e)` must reach the comet's own distance, so a too small perihelion is raised to `orbite (1 - e) / (1 + e)`
  const plancher = Math.max(Math.min(PERIHELIE_MIN_U, orbite), (orbite * (1 - e)) / (1 + e));
  const q = Math.min(orbite, Math.max(plancher, nombre(comete.aspect?.perihelie) ?? Math.min(1, orbite)));
  const p = q * (1 + e);
  const acos = (v: number) => Math.acos(Math.min(1, Math.max(-1, v)));
  const nu0 = orbite > q ? acos((p / orbite - 1) / e) : 0;
  const rMax = Math.max(nombre(rMaxU) ?? 0, orbite, q);
  const nuMax = Math.max(nu0, acos((p / rMax - 1) / e));
  const s = sensDe(comete.aspect);
  const omega = ((nombre(comete.heure) ?? 0) / 12) * 2 * Math.PI - s * nu0;
  const nus: number[] = [];
  const n = TRAJET_PAS_MAX - 2;
  for (let i = 0; i < n; i++) nus.push(-nuMax + (2 * nuMax * i) / (n - 1));
  for (const v of [0, nu0]) if (!nus.some((w) => Math.abs(w - v) < 1e-12)) nus.push(v);
  nus.sort((a, b) => a - b);
  const points = nus.map((nu): [number, number] => {
    const r = (p / (1 + e * Math.cos(nu))) * U;
    const b = omega + s * nu;
    return [etoile.x + r * Math.sin(b), etoile.y - r * Math.cos(b)];
  });
  return { points };
}

/** What a comet's two tails cover on screen, as `queue` obstacles (the renderer's geometry: the head on the body, tails fading out
 *  by ~3/4 of their length). `cote` is the sprite side in screen pixels. */
export function queuesComete(x: number, y: number, cote: number, aspect: Record<string, unknown> | undefined,
  queue?: Pick<QueueComete, 'longueur' | 'rotation'>): Extract<Obstacle, { type: 'queue' }>[] {
  const num = (k: string, d: number, lo: number, hi: number) => {
    const v = aspect?.[k];
    return Math.min(hi, Math.max(lo, typeof v === 'number' && Number.isFinite(v) ? v : d));
  };
  const sens = typeof aspect?.sens === 'number' && aspect.sens < 0 ? -1 : 1;
  const longueur = num('longueur', 0.55, 0.1, 1);
  const ouv = num('ouverture', 0.25, 0.02, 0.8);
  const tete = num('tete', 1.2, 0.3, 3);
  const courb = num('courbure', 0.45, 0, 1);
  const long = (0.3 + longueur) * cote * 0.95;
  const rn = Math.max(1.2, cote * 0.022 * tete);
  const angleGaz = Math.atan2(0.6, -sens * 0.8);
  const tournee = queue?.rotation ?? 0;
  const mord = (angle: number, longK: number, large: number, courbe: number) => {
    const l = queue ? Math.min(longK * 0.75, queue.longueur) : longK * 0.75;
    const a = angle + tournee;
    return { type: 'queue' as const, x, y, dx: Math.cos(a), dy: Math.sin(a), longueur: l,
      r0: 1.2 * rn * 1.1, r1: 1.2 * (rn * 1.1 + large * l) + 0.25 * courbe * l * l / longK };
  };
  return [
    mord(angleGaz, long * 1.05, ouv * 0.38, 0),
    mord(angleGaz - sens * courb * 0.3, long * 0.85, ouv * 1.1, courb * 0.9),
  ];
}

/** The spacing, in world units, a body has to its neighbours (AD-echelle-1): for a body hung on a star the smallest gap to another
 *  distinct orbit radius round the same star (two bodies on one radius are not neighbours; the star itself counts as radius 0, and a
 *  companion is on the main star's orbits like a planet); alone, its own orbit radius; a moon's is `PAS_LUNE`; a planet with moons is
 *  capped at `U` so its radius stays under the first moon. */
export function ecartsOrbites(corps: readonly CorpsPlace[]): Map<string, number> {
  const rangs = new Set(corps.filter((c) => c.astre.genre === 'etoile').map((c) => c.astre.etoile_rang));
  const rayonDe = (c: CorpsPlace) => (c.genre === 'etoile' ? 0 : rayonAutourEtoile(c.astre, rangs));
  const centre = corps.filter((c) => c.astre.genre !== 'lune');
  // the star a body turns round: a companion turns round the main one; a star's own radius is 0 for the bodies of its rank
  const groupeDe = (c: CorpsPlace) => (c.astre.genre === 'etoile' ? 0 : c.astre.etoile_rang);
  const avecLunes = new Set(corps.filter((c) => c.astre.genre === 'lune' && c.astre.parent_cle !== null).map((c) => c.astre.parent_cle));
  const out = new Map<string, number>();
  for (const c of centre) {
    const g = groupeDe(c);
    const rayons = centre.filter((o) => groupeDe(o) === g).map(rayonDe);
    if (g > 0) rayons.push(0);
    const r = rayonDe(c);
    let ecart = Infinity;
    for (const o of rayons) { const d = Math.abs(o - r); if (d > 1e-9 && d < ecart) ecart = d; }
    if (!Number.isFinite(ecart)) ecart = r;
    out.set(c.cle, avecLunes.has(c.cle) ? Math.min(ecart, U) : ecart);
  }
  for (const c of corps) if (c.astre.genre === 'lune') out.set(c.cle, PAS_LUNE);
  return out;
}

/** Radius (screen pixels, the same at every zoom) and sprite side of every body, from the fit `ajuste` of the whole system. */
export function dimensionsCorps(corps: readonly CorpsPlace[], ajuste: number): Map<string, { rayon: number; cote: number }> {
  const ecarts = ecartsOrbites(corps);
  const out = new Map<string, { rayon: number; cote: number }>();
  const mettre = (c: CorpsPlace, rayon: number) => out.set(c.cle, { rayon, cote: (rayon * 2) / fraction(c.astre) });
  for (const c of corps) if (c.astre.genre !== 'lune') mettre(c, rayonAstre(c.astre.taille, (ecarts.get(c.cle) ?? 0) * ajuste, c.genre, ajuste));
  // a body round a planet is a small mark: at most its own drawing, never over a quarter of its planet (B-122)
  for (const c of corps) {
    if (c.astre.genre !== 'lune') continue;
    const propre = rayonAstre(c.astre.taille, (ecarts.get(c.cle) ?? 0) * ajuste, c.genre, ajuste);
    const mere = out.get(c.astre.parent_cle ?? '');
    mettre(c, mere ? Math.min(propre, mere.rayon / 4) : propre);
  }
  return out;
}

/** An orbit ring, in world units: its centre (a moon's is its planet) and its radius. `sorte`: a planet's or a comet's (`corps`), a
 *  moon's, a far companion's (round the centre, drawn dashed) or a close companion's (`serree`: it turns with the main star). */
export interface AnneauOrbite { cle: string; cx: number; cy: number; rayon: number; sorte: 'corps' | 'lune' | 'compagne' | 'serree' }

/** One ring per body that has an orbit: at its own radius around the centre; a moon round its planet, through the moon's place
 *  (`disposer`'s, or the reference's at this view, `placerLunesReference`). */
export function orbitesAstres(d: Disposition): AnneauOrbite[] {
  const parCle = new Map(d.corps.map((c) => [c.cle, c]));
  const out: AnneauOrbite[] = [];
  const etoiles = new Map<number, CorpsPlace>();
  for (const c of d.corps) if (c.astre.genre === 'etoile') etoiles.set(c.astre.etoile_rang, c);
  for (const c of d.corps) {
    if (c.astre.genre === 'lune') {
      const mere = parCle.get(c.astre.parent_cle ?? '');
      const [mx, my] = [mere?.x ?? 0, mere?.y ?? 0];
      out.push({ cle: c.cle, cx: mx, cy: my, rayon: Math.hypot(c.x - mx, c.y - my), sorte: 'lune' });
    } else if (c.genre !== 'etoile') {
      // A companion star is itself an `etoile` astre: its ring stays around the main star, never around itself.
      const compagne = c.astre.genre === 'etoile';
      const e = compagne ? { x: 0, y: 0 } : centreDe(c.astre.etoile_rang, etoiles);
      out.push({ cle: c.cle, cx: e.x, cy: e.y, rayon: rayonAutourEtoile(c.astre, etoiles),
        sorte: !compagne ? 'corps' : c.astre.aspect?.serree === true ? 'serree' : 'compagne' });
    }
  }
  return out;
}

/** Radius (px) of the disc of a star of the galaxy map from its `taille` in [0, 1]: the same at every zoom (AD-galaxie-systemes-1, E-21). */
export const RAYON_ETOILE_MIN = 3;
export const RAYON_ETOILE_MAX = 12;
export function rayonEtoile(taille: number): number {
  const t = Number.isFinite(taille) ? Math.min(1, Math.max(0, taille)) : 0.5;
  return Math.round((RAYON_ETOILE_MIN + (RAYON_ETOILE_MAX - RAYON_ETOILE_MIN) * t) * 100) / 100;
}

/** Fill of a star: the free colour when set, else the colour of its class (a datum of the core), else `null` (the class is not known yet). */
export function couleurEtoile(libre: string | null | undefined, lettre: string | undefined, classes: ReadonlyMap<string, string>): string | null {
  if (libre) return libre;
  return (lettre && classes.get(lettre)) || null;
}
/** Minimum distance, in screen pixels along the circle, between two jump arrows (AD-sorties-2). */
export const ECART_FLECHE_PX = 16;

/** A jump point: the exit, its heading (radians, 12 at the top, clockwise: the exit's real hour) and the place of its arrow on the circle. */
export type PointDeSaut<S extends { q: number; r: number; heure: number }> = S & { cap: number; x: number; y: number };

/**
 * Where the arrows of a system's exits sit on a circle of `rayonPx` around the origin (AD-sorties-2). The heading is
 * `heure / 12 · 2π` and never moves; the place is the heading's, except that two places closer than `ecartPx` along the
 * circle are pushed apart symmetrically by the smallest angle that restores the gap (a chain of three or more as one group).
 * Pure; the result is ordered by `heure` then `(q, r)`, whatever the order of the input.
 */
export function pointsDeSaut<S extends { q: number; r: number; heure: number }>(sorties: readonly S[], rayonPx: number, ecartPx: number): PointDeSaut<S>[] {
  const tri = [...sorties].sort((a, b) => a.heure - b.heure || a.q - b.q || a.r - b.r);
  const n = tri.length;
  const TOUR = 2 * Math.PI;
  const caps = tri.map((s) => (s.heure / 12) * TOUR);
  const pas = rayonPx > 0 ? ecartPx / rayonPx : 0;
  const EPS = 1e-9;
  let angles = caps.map((c) => ((c % TOUR) + TOUR) % TOUR);
  if (n > 1 && pas > 0 && pas * n < TOUR) {
    // Start the walk after the widest gap, so that no group straddles the origin of the angles.
    const ordre = angles.map((_, i) => i).sort((i, j) => angles[i]! - angles[j]! || i - j);
    let debut = 0;
    let plus = -1;
    ordre.forEach((idx, k) => {
      const suivant = ordre[(k + 1) % n]!;
      const g = (angles[suivant]! - angles[idx]! + TOUR) % TOUR || (n === 1 ? TOUR : 0);
      if (g > plus + EPS) { plus = g; debut = (k + 1) % n; }
    });
    const lin = ordre.map((_, k) => ordre[(debut + k) % n]!);
    const base = angles[lin[0]!]!;
    const a = lin.map((i) => (angles[i]! - base + TOUR) % TOUR);
    let groupes: number[][] = [];
    a.forEach((v, k) => {
      const g = groupes[groupes.length - 1];
      if (g && v - a[g[g.length - 1]!]! < pas - EPS) g.push(k); else groupes.push([k]);
    });
    const poser = (g: number[]): number[] => {
      const m = g.reduce((s, k, j) => s + a[k]! - j * pas, 0) / g.length;
      return g.map((_, j) => m + j * pas);
    };
    for (;;) {
      const pos = groupes.map(poser);
      let fusion = -1;
      for (let k = 0; k + 1 < groupes.length; k++) {
        if (pos[k + 1]![0]! - pos[k]![pos[k]!.length - 1]! < pas - EPS) { fusion = k; break; }
      }
      if (fusion < 0) {
        const nouveaux = [...angles];
        groupes.forEach((g, k) => g.forEach((idx, j) => { nouveaux[lin[idx]!] = (((base + pos[k]![j]!) % TOUR) + TOUR) % TOUR; }));
        angles = nouveaux;
        break;
      }
      groupes = [...groupes.slice(0, fusion), [...groupes[fusion]!, ...groupes[fusion + 1]!], ...groupes.slice(fusion + 2)];
    }
  }
  return tri.map((s, i) => ({
    ...s,
    cap: caps[i]! % TOUR,
    x: Math.sin(angles[i]!) * rayonPx,
    y: -Math.cos(angles[i]!) * rayonPx,
  }));
}

/** « 1 case », « n cases ». */
export const libelleDistance = (n: number): string => (n === 1 ? '1 case' : `${n} cases`);
