// Geometry of the system map (AD-carte-3): pure, no DOM. World units are pixels at the fitted view (zoom 1); the plan
// position of an orbit and an hour is the core's (`orbite_heure_vers_plan`, AD-143), injected as `plan`.
import type { AstreSysteme, FormationSysteme, InterieurSysteme } from './types';
import type { GenreCorps, Obstacle } from './etiquettes';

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
  /** The place of the zone's star (the origin when absent: the main one), and whether that star is a companion, whose orbits are
   * on the linear scale (carte-allure, as the reference's `centreDe` and `rOrb(o, k)`). */
  centre?: [number, number]; compagne?: boolean;
}

/** Radius of an orbit of a zone round its star: the main star's stretched scale, a companion's linear one (carte-allure). */
export const rayonDeZone = (z: { compagne?: boolean }, o: number): number => (z.compagne ? rayonAutourCompagne(o) : rayonOrbite(o));

/** The hours a belt covers, `[start, span]`: its `arc` (the reference's `heure_de`, `heure_a`), else the whole ring `[0, 12]`. */
export function arcDeCeinture(f: FormationSysteme): [number, number] {
  const arc = f.parametres.arc;
  if (!Array.isArray(arc) || arc.length !== 2) return [0, 12];
  const [h0, h1] = arc as unknown[];
  if (typeof h0 !== 'number' || typeof h1 !== 'number' || !Number.isFinite(h0) || !Number.isFinite(h1)) return [0, 12];
  return [h0, ((((h1 - h0) % 12) + 12) % 12) || 12];
}

export interface Disposition { corps: CorpsPlace[]; zones: ZonePlacee[]; etendue: number; transition: number }

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function aspectDe(a: AstreSysteme): string {
  return JSON.stringify({ type: a.type, taille: a.taille, aspect: a.aspect ?? {} });
}

const genreDe = (a: AstreSysteme): GenreCorps =>
  a.genre === 'etoile' ? (a.etoile_rang > 0 ? 'compagne' : 'etoile') : a.genre === 'lune' ? 'lune'
    : a.genre === 'comete' ? 'comete' : a.type === 'anomalie' ? 'anomalie' : 'planete';

/** The centre of the bodies of a star rank, from `centresDesRangs` (or a map of the stars' places): the origin when the rank has none. */
export function centreDe(rang: number, etoiles: ReadonlyMap<number, { x: number; y: number }>): { x: number; y: number } {
  return etoiles.get(rang) ?? { x: 0, y: 0 };
}

/** Whether a star is a tight companion: it turns with the main star round their common centre of gravity (`aspect.serree`). */
const serree = (a: AstreSysteme): boolean => a.genre === 'etoile' && a.etoile_rang > 0 && a.aspect?.serree === true;

/**
 * The centre of the bodies of each star rank, as the reference's `centreDe` (carte-allure): a companion's place; for the main rank
 * the origin — the centre of gravity of a tight couple — unless a tight companion has bodies of its own, when each star of the
 * couple carries its own (the main star's place).
 */
export function centresDesRangs(corps: readonly CorpsPlace[]): Map<number, { x: number; y: number }> {
  const m = new Map<number, { x: number; y: number }>();
  let principale: CorpsPlace | undefined;
  for (const c of corps) if (c.astre.genre === 'etoile') { if (c.astre.etoile_rang === 0) principale = c; else m.set(c.astre.etoile_rang, { x: c.x, y: c.y }); }
  const serrees = new Set(corps.filter((c) => serree(c.astre)).map((c) => c.astre.etoile_rang));
  const chacune = corps.some((c) => c.astre.genre !== 'etoile' && c.astre.genre !== 'lune' && serrees.has(c.astre.etoile_rang));
  m.set(0, chacune && principale ? { x: principale.x, y: principale.y } : { x: 0, y: 0 });
  return m;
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
  // A tight couple (the main star and its `serree` companions) turns round its centre of gravity, weighted by the stars' sizes:
  // the couple is moved so that centre is the origin (carte-allure, the reference's `preparer`).
  const couple = corps.filter((c) => c.astre.genre === 'etoile' && (c.astre.etoile_rang === 0 || serree(c.astre)));
  if (couple.length > 1) {
    const poids = (c: CorpsPlace) => Math.max(1e-3, num(c.astre.taille, 0.5));
    const M = couple.reduce((t, c) => t + poids(c), 0);
    const bx = couple.reduce((t, c) => t + poids(c) * c.x, 0) / M, by = couple.reduce((t, c) => t + poids(c) * c.y, 0) / M;
    for (const c of couple) { c.x -= bx; c.y -= by; }
  }
  // The centre of a planet (or a comet) is its own star: the companion of its `etoile_rang`, else the main rank's centre
  // (`centresDesRangs`). A companion keeps the place it took above; the bodies hung on it are moved by it, in a second pass.
  const etoiles = new Map<number, CorpsPlace>();
  for (const c of corps) if (c.astre.genre === 'etoile') etoiles.set(c.astre.etoile_rang, c);
  const centresRangs = centresDesRangs(corps);
  for (const c of corps) {
    if (c.astre.genre === 'etoile' || c.astre.genre === 'lune') continue;
    const e = centreDe(etoiles.has(c.astre.etoile_rang) ? c.astre.etoile_rang : 0, centresRangs);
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

  // A zone turns round its own star: a companion's place and linear scale when its `etoile_rang` names one (carte-allure).
  const zones: ZonePlacee[] = s.formations.map((f) => {
    const p = f.parametres;
    const e = f.etoile_rang > 0 ? etoiles.get(f.etoile_rang) : undefined, c0 = centreDe(0, centresRangs);
    const ou = { centre: (e ? [e.x, e.y] : [c0.x, c0.y]) as [number, number], compagne: e !== undefined };
    const autour = (o: number, h: number): [number, number] => { const [x, y] = plan(rayonDeZone(ou, o), h); return [x + ou.centre[0], y + ou.centre[1]]; };
    if (f.forme === 'anneau') {
      const [h0, span] = arcDeCeinture(f);
      return { cle: f.cle, forme: f.forme, nom: f.nom, formation: f, ancre: autour((num(p.de) + num(p.a)) / 2, span < 12 ? h0 + span / 2 : 6), ...ou };
    }
    const centres = centresNuage(f);
    const c = centres[0];
    return { cle: f.cle, forme: f.forme, nom: f.nom, formation: f, ancre: c ? autour(c[0], c[1]) : autour(num(p.orbite), num(p.heure)), ...ou };
  });

  const transition = rayonOrbite(Math.max(0, num(s.transition, 0)));
  let etendue = Math.max(transition, 3 * U);
  for (const c of corps) etendue = Math.max(etendue, Math.hypot(c.x, c.y));
  // An element by orbit and hour extends the system as a body does; one on a body is already inside it.
  for (const e of s.elements ?? []) if (e.sur === null) etendue = Math.max(etendue, rayonOrbite(Math.max(0, num(e.orbite))) + 14);
  for (const z of zones) {
    const [ox, oy] = z.centre ?? [0, 0], loin = Math.hypot(ox, oy);
    if (z.forme === 'anneau') etendue = Math.max(etendue, loin + rayonDeZone(z, num(z.formation.parametres.a)) + 8);
    else for (const [o, h, t] of centresNuage(z.formation)) { const [x, y] = plan(rayonDeZone(z, o), h); etendue = Math.max(etendue, Math.hypot(x + ox, y + oy) + t * U); }
  }
  return { corps, zones, etendue, transition };
}

/** The zone under a point of the world (pixels at the fitted view, the star at the origin), the one drawn last when several answer:
 *  a ring answers between its two orbits, a cloud within the radius (`taille` orbit units) of one of its centres, else `null` (B-119). */
export function formationAuPoint(zones: readonly ZonePlacee[], point: readonly [number, number], plan: Plan): ZonePlacee | null {
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i]!;
    // Round the zone's own star, on its scale (a companion's is linear); the reference ignores a belt's arc here.
    const [ox, oy] = z.centre ?? [0, 0], px = point[0] - ox, py = point[1] - oy, d = Math.hypot(px, py);
    // As the reference (systeme.html, its zones' targets): a belt within 0.08 orbit of its two edges, a cloud within 0.8 of a
    // centre's size (carte-allure).
    if (z.forme === 'anneau') {
      const o = z.compagne ? d / U : orbiteDepuisRayon(d);
      if (o > num(z.formation.parametres.de) - 0.08 && o < num(z.formation.parametres.a) + 0.08) return z;
    } else {
      for (const [o, h, t] of centresNuage(z.formation)) {
        const [cx, cy] = plan(rayonDeZone(z, o), h);
        if (Math.hypot(px - cx, py - cy) < 0.8 * t * U) return z;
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
/** The twelve hour marks as the reference map draws them (systeme.html, its hours round the transition zone; carte-allure): for
 *  each hour from 1 to 12 (12 at the top, clockwise) a tick from orbit `T + 0.55` out to `T + 0.68` and its number at `T + 0.85`,
 *  `T` the transition in orbit units, on the main star's scale (`rayonOrbite`); in pixels from the centre at `echelle`. */
export function reperesReference(transitionU: number, echelle: number): RepereHeure[] {
  const T = Number.isFinite(transitionU) ? Math.max(0, transitionU) : 0;
  const [r1, r2, rl] = [0.55, 0.68, 0.85].map((d) => rayonOrbite(T + d) * echelle) as [number, number, number];
  return Array.from({ length: 12 }, (_, i) => {
    const h = i + 1, s = Math.sin((h * Math.PI) / 6), c = -Math.cos((h * Math.PI) / 6);
    return { h, x1: net(r1 * s), y1: net(r1 * c), x2: net(r2 * s), y2: net(r2 * c), lx: net(rl * s), ly: net(rl * c) };
  });
}

/** Part of a star sprite's half-side its glow reaches (the renderer's corona fades out between 0.85 and 1): labels stay outside it. */
export const PORTEE_COURONNE = 0.9;

// Comet trajectory (AD-cometes-2, amended by carte-allure): pure, in world pixels; `x`, `y` are world places.
export interface Place { x: number; y: number }
/** A comet as the geometry reads it: its world place, its place on the plan (orbit units, hour) and its aspect. */
export interface CometeGeo extends Place { orbite?: number; heure?: number; aspect?: Record<string, unknown> }

const sensDe = (aspect?: Record<string, unknown>): 1 | -1 => (typeof aspect?.sens === 'number' && aspect.sens < 0 ? -1 : 1);


/** A comet's orbit as the reference map draws it (systeme.html `ellipseComete`), in orbit units: an ellipse with the star at a focus,
 *  its perihelion at the comet's `perihelie` (at most its own orbit), its aphelion at four times the transition; the comet sits on it
 *  at its orbit and hour, on the side `sens` says. `om` is the bearing (radians, 12 at the top, clockwise) of the perihelion. */
function ellipseComete(comete: CometeGeo, transitionU: number): { ex: number; pp: number; nu: number; om: number } {
  const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  const orbite = Math.max(nombre(comete.orbite) ?? 0, 0.01);
  const q = Math.max(0.01, Math.min(nombre(comete.aspect?.perihelie) ?? Math.min(1, orbite), orbite));
  const Q = Math.max(4 * transitionU, q * 1.01);
  const ex = (Q - q) / (Q + q), pp = q * (1 + ex);
  const nu = Math.acos(Math.max(-1, Math.min(1, (pp / orbite - 1) / ex))) * sensDe(comete.aspect);
  return { ex, pp, nu, om: ((nombre(comete.heure) ?? 0) * Math.PI) / 6 - nu };
}

/** The world place of the point of anomaly `v` on that ellipse: its distance mapped as a body's (`rayonOrbite`, linear round a companion). */
function pointDEllipse(el: ReturnType<typeof ellipseComete>, v: number, etoile: Place, autourCompagne: boolean): [number, number] {
  const o = el.pp / (1 + el.ex * Math.cos(v)), r = autourCompagne ? rayonAutourCompagne(o) : rayonOrbite(o), b = el.om + v;
  return [etoile.x + r * Math.sin(b), etoile.y - r * Math.cos(b)];
}

/** The trajectory of a comet (systeme.html `orbiteComete`): 121 points of its ellipse, from one side of the perihelion to the other,
 *  out to 1.2 orbit units past the transition. `transitionU` is the system's transition, in orbit units. */
export function trajectoireDeComete(comete: CometeGeo, etoile: Place, transitionU: number, autourCompagne = false): { points: [number, number][] } {
  const el = ellipseComete(comete, transitionU);
  const max = Math.acos(Math.max(-1, Math.min(1, (el.pp / (transitionU + 1.2) - 1) / el.ex)));
  const points: [number, number][] = [];
  for (let i = 0; i <= 120; i++) points.push(pointDEllipse(el, -max + (2 * max * i) / 120, etoile, autourCompagne));
  return { points };
}

/** The side its dust tail bends to (systeme.html `traine`): the comet runs clockwise, and its heavier dust lags behind, on the side of
 *  the orbit already run. +1 or -1 along n = (-uy, ux), `ux`, `uy` the unit direction star → comet. Without a perihelion, +1. */
export function sensDeTraine(comete: CometeGeo, etoile: Place, transitionU: number, autourCompagne: boolean, ux: number, uy: number): 1 | -1 {
  if (typeof comete.aspect?.perihelie !== 'number') return 1;
  const el = ellipseComete(comete, transitionU);
  const [a, b] = pointDEllipse(el, el.nu, etoile, autourCompagne), [a2, b2] = pointDEllipse(el, el.nu + 0.002, etoile, autourCompagne);
  return (a2 - a) * -uy + (b2 - b) * ux > 0 ? -1 : 1;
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
export interface AnneauOrbite { cle: string; cx: number; cy: number; rayon: number; sorte: 'corps' | 'lune' | 'compagne' | 'serree' | 'point' }

/** One ring per body that has an orbit: at its own radius around the centre; a moon round its planet, through the moon's place
 *  (`disposer`'s, or the reference's at this view, `placerLunesReference`). A comet has none when it has a perihelion (its ellipse,
 *  `trajectoireDeComete`, is its orbit), else a faint `point` ring, as the reference draws a point's orbit. */
export function orbitesAstres(d: Disposition): AnneauOrbite[] {
  const parCle = new Map(d.corps.map((c) => [c.cle, c]));
  const out: AnneauOrbite[] = [];
  const etoiles = new Map<number, CorpsPlace>();
  for (const c of d.corps) if (c.astre.genre === 'etoile') etoiles.set(c.astre.etoile_rang, c);
  const centres = centresDesRangs(d.corps), rang = (c: CorpsPlace) => (etoiles.has(c.astre.etoile_rang) ? c.astre.etoile_rang : 0);
  for (const c of d.corps) {
    if (c.astre.genre === 'lune') {
      const mere = parCle.get(c.astre.parent_cle ?? '');
      const [mx, my] = [mere?.x ?? 0, mere?.y ?? 0];
      out.push({ cle: c.cle, cx: mx, cy: my, rayon: Math.hypot(c.x - mx, c.y - my), sorte: 'lune' });
    } else if (c.genre === 'comete') {
      if (typeof c.astre.aspect?.perihelie === 'number') continue;
      const e = centreDe(rang(c), centres);
      out.push({ cle: c.cle, cx: e.x, cy: e.y, rayon: rayonAutourEtoile(c.astre, etoiles), sorte: 'point' });
    } else if (c.genre !== 'etoile') {
      // A companion star is itself an `etoile` astre: its ring stays around the main star, never around itself.
      // A tight companion's ring passes through it round the couple's centre of gravity (carte-allure).
      const compagne = c.astre.genre === 'etoile';
      const e = compagne ? { x: 0, y: 0 } : centreDe(rang(c), centres);
      out.push({ cle: c.cle, cx: e.x, cy: e.y, rayon: serree(c.astre) ? Math.hypot(c.x, c.y) : rayonAutourEtoile(c.astre, etoiles),
        sorte: !compagne ? 'corps' : serree(c.astre) ? 'serree' : 'compagne' });
    }
  }
  // As the reference, the main star of a tight couple has its dotted ring too.
  const principale = etoiles.get(0);
  if (principale && d.corps.some((c) => serree(c.astre))) out.push({ cle: principale.cle, cx: 0, cy: 0, rayon: Math.hypot(principale.x, principale.y), sorte: 'serree' });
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
