// The system map drawn as the reference map draws it (`carte-allure`): the starfield, the size of a body, the rocks and
// dust of a belt and of a cloud, the gas of a cloud. The reference counts in its own pixels (`U_REF` per orbit at its
// zoom 1); Kanevas's world has `U` per orbit, so the reference zoom of a view is `U · echelle / U_REF`. Pure but for the
// canvases it fills (`dessiner…`), which take a 2D context.
import { dimensionsCorps, fraction, rayonOrbite, U, type CorpsPlace, type Disposition, type Plan } from './carte-geometrie';
import { arcDeCeinture, centresNuage, materiauxDe, rayonDeZone } from './carte-geometrie';
import { FOND, hash32, rng } from './ciel-galaxie';
import type { Obstacle } from './etiquettes';
import type { AstreSysteme, FormationSysteme } from './types';

/** Reference pixels per unit of `taille` (a body's radius), and per orbit, at the reference zoom 1. */
export const UT = 130;
export const U_REF = 2 * UT;
/** The reference zoom of a Kanevas view (`echelle`: screen pixels per world unit). */
export const zoomReference = (echelle: number): number => (U * echelle) / U_REF;
/** A body's drawn size grows slower than the zoom. */
export const loupe = (k: number): number => Math.pow(Math.max(k, 1e-6), 0.7);
/** Smallest screen radius: a star, a planet, a moon. */
export const RAYON_MIN_ETOILE = 9;
export const RAYON_MIN_CORPS = 6;
export const RAYON_MIN_LUNE = 3;

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The fit of a system as the reference frames it (systeme.html `recentrer`): the transition and a little past it (its hour
 *  numbers), `R = rayonOrbite(T + 1.05)`, in the width less 160 px of the reference and the height less 150 px (its toolbar and
 *  the jump points' names); `T` the transition in orbit units. The scale in Kanevas's world (`echelle` at zoom 1). */
export function ajusteReference(transitionU: number, largeur: number, hauteur: number): number {
  const R = rayonOrbite((Number.isFinite(transitionU) ? Math.max(0, transitionU) : 0) + 1.05);
  const l = num(largeur), h = num(hauteur);
  return Math.max(1e-3, Math.min(l / (2 * R + (160 * U) / U_REF), Math.max(h - 150, h / 2) / (2 * R)));
}
/** The reference's zoom bounds (its camera between 0.12 and 6), and how far below the middle it puts the system's centre. */
export const ZOOM_REF_MIN = 0.12;
export const ZOOM_REF_MAX = 6;
export const DECALAGE_CENTRE_PX = 35;
/** The reference's zoom when an address names what to show. */
export const ZOOM_CIBLE_REF = 2.6;

/** Screen radius of a body of this `taille` at this view: `taille · UT · loupe`, never under `min`. */
export function rayonEcran(taille: number, min: number, echelle: number): number {
  const t = Number.isFinite(taille) && taille > 0 ? taille : 0;
  return Math.max(t * UT * loupe(zoomReference(echelle)), min);
}

/**
 * Screen radius and sprite side of each body: stars, planets and moons as the reference sizes them (they grow with the
 * zoom, slower than it); a comet the reference's hit radius round its head; anomalies and the rest keep Kanevas's sizes (`dimensionsCorps`).
 */
export function dimensionsReference(corps: readonly CorpsPlace[], ajuste: number, echelle: number, transition = 0): Map<string, { rayon: number; cote: number }> {
  const out = dimensionsCorps(corps, ajuste);
  for (const c of corps) {
    if (c.genre === 'comete') {
      // Traced, not a picture (`traceComete`): its size is the reference's hit radius round the head.
      out.set(c.cle, { rayon: CIBLE_COMETE, cote: 2 * CIBLE_COMETE });
      continue;
    }
    const min = c.genre === 'etoile' || c.genre === 'compagne' ? RAYON_MIN_ETOILE : c.genre === 'planete' ? RAYON_MIN_CORPS : c.genre === 'lune' ? RAYON_MIN_LUNE : 0;
    if (min === 0) continue;
    const rayon = rayonEcran(num(c.astre.taille), min, echelle);
    out.set(c.cle, { rayon, cote: (rayon * 2) / fraction(c.astre) });
  }
  return out;
}

/** The reference map's colour of a star by class (its star catalogue): the colour of the halo it draws round a star. */
export const COULEUR_CLASSE: Readonly<Record<string, string>> = {
  naine_rouge: '#ff5a2a', orange: '#ffa04a', jaune_orange: '#ffb347', jaune: '#ffc35a', jaune_vert: '#e6ff6a',
  blanche: '#fff2dc', naine_blanche: '#dfe8ff', geante_rouge: '#ff6a2a', geante_bleue: '#9cc0ff',
};

/** The halo the reference draws under a star on the system map, in screen pixels: a radial fade of the star's colour from
 *  `alpha` at `de = 0.6 R` to nothing at `a = 3.2 R`, `R` the disc's radius on screen. The colour is the one the star was
 *  given (`aspect.couleur`), else its class's, else `repli` (the star's light). */
export function haloEtoile(etoile: Pick<AstreSysteme, 'type' | 'aspect'>, rayon: number, repli: string): { couleur: string; de: number; a: number; alpha: number } {
  const hexa = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  const posee = etoile.aspect?.couleur;
  const couleur = hexa(posee) ? posee.toLowerCase() : COULEUR_CLASSE[String(etoile.type)] ?? repli;
  return { couleur, de: rayon * 0.6, a: rayon * 3.2, alpha: 0.38 };
}

/** One tail of a traced comet: its outline (screen pixels), its colour (`r,g,b`), its opacity at the head (it fades to nothing
 *  at `bout`). */
export interface QueueTracee { contour: [number, number][]; rgb: string; alpha: number; bout: [number, number]; axe: [number, number][] }
/** A comet as the reference map traces it when it has no picture (systeme.html `comete`, its last branch): a dust tail, curved
 *  toward the side of the orbit already run, a straight thin gas tail, and a head of its own colour. */
export interface CometeTracee { poussiere: QueueTracee; gaz: QueueTracee; tete: { rayon: number; rgb: string }; longueur: number }

const rgbDe = (v: unknown, repli: string): string => {
  const h = typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : repli;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
};

/** The traced comet at screen place (`x`, `y`), its tails away from its star along (`ux`, `uy`) (unit), its dust bending to side
 *  `traine` of n = (−uy, ux); `k` is its scale (`echelleComete`): 1 draws it at the reference's own world size. Its shape and colours are the comet's own (`aspect`: longueur, ouverture, courbure, tete, poussiere, gaz, couleur,
 *  force_poussiere, force_gaz), the reference's defaults otherwise. */
export function traceComete(x: number, y: number, ux: number, uy: number, traine: 1 | -1, aspect: Record<string, unknown> | undefined,
  k: number): CometeTracee {
  const nb = (c: string, d: number) => { const v = aspect?.[c]; return typeof v === 'number' && Number.isFinite(v) ? v : d; };
  const L = nb('longueur', 0.55) * 1.4 * UT * k, ouv = nb('ouverture', 0.2), cb = Math.abs(nb('courbure', 0.2)) * 0.35 * L * traine;
  const queue = (rgb: string, alpha: number, long: (s: number, l: number) => [number, number], large: (s: number) => number): QueueTracee => {
    const contour: [number, number][] = [], axe: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { contour.push(long(i / 16, large(i / 16))); axe.push(long(i / 16, 0)); }
    for (let i = 16; i >= 0; i--) contour.push(long(i / 16, -large(i / 16)));
    return { contour, rgb, alpha, bout: long(1, 0), axe };
  };
  const pt = (s: number, l: number): [number, number] => [x + ux * L * s - uy * (cb * s * s + l), y + uy * L * s + ux * (cb * s * s + l)];
  const ion = (s: number, l: number): [number, number] => [x + ux * L * 1.25 * s - uy * l, y + uy * L * 1.25 * s + ux * l];
  return {
    poussiere: queue(rgbDe(aspect?.poussiere, '#f2e3c0'), 0.55 * nb('force_poussiere', 0.7), pt, (s) => 1.5 * k + ouv * 0.5 * L * s),
    gaz: queue(rgbDe(aspect?.gaz, '#7fb8ff'), 0.5 * nb('force_gaz', 0.7), ion, (s) => k + 0.035 * L * s),
    tete: { rayon: (3 + 3 * nb('tete', 1)) * k, rgb: rgbDe(aspect?.couleur, '#bfe8ff') },
    longueur: L,
  };
}
/** What a traced comet's tails cover, as label obstacles: each tail's straight chord from the head (`x`, `y`) to its end, 2 px
 *  wide at the head and as wide as the tail at its end. A tail under a pixel long covers nothing. */
export function obstaclesDeTrace(x: number, y: number, trace: CometeTracee): Extract<Obstacle, { type: 'queue' }>[] {
  const out: Extract<Obstacle, { type: 'queue' }>[] = [];
  for (const q of [trace.poussiere, trace.gaz]) {
    const [bx, by] = q.bout, longueur = Math.hypot(bx - x, by - y);
    if (longueur < 1) continue;
    const bord = q.contour[16]!;
    out.push({ type: 'queue', x, y, dx: (bx - x) / longueur, dy: (by - y) / longueur, longueur, r0: 2, r1: Math.max(2, Math.hypot(bord[0] - bx, bord[1] - by)) });
  }
  return out;
}
/** The scale a comet is traced at: the size the reference gives its comet's picture (systeme.html `comete`, its picture branch),
 *  `UT · loupe` and never under 64 px, larger near its star (× 1.35 at the centre down to × 0.55 from about the transition circle
 *  on), over `UT`. The traced branch alone would follow the bare zoom, and shrink to a few pixels on a phone. `orbite` and
 *  `transition` in orbit units; without a transition the factor is 1. */
export function echelleComete(orbite: number, transition: number, echelle: number): number {
  return vignetteComete(orbite, transition, echelle).largeur / UT;
}
/** Where the head sits in a comet's top view: a share of its width, at mid-height (the core's `TETE_COMETE`, astres.py's). */
export const TETE_COMETE = 0.1;
/** The size of a comet's top view on screen, as the reference draws its picture (systeme.html `comete`): `hauteur` is
 *  `UT · loupe`, never under 64 px; `largeur`, its length, is that × 1.35 near its star down to × 0.55 from about the transition
 *  circle on (× 1 without a transition). `orbite` and `transition` in orbit units. */
export function vignetteComete(orbite: number, transition: number, echelle: number): { hauteur: number; largeur: number } {
  const f = transition > 0 && Number.isFinite(orbite) ? Math.min(1.35, Math.max(0.55, 1.35 - (0.75 * orbite) / transition)) : 1;
  const hauteur = Math.max(UT * loupe(zoomReference(echelle)), 64);
  return { hauteur, largeur: hauteur * f };
}
/** The aspect the core draws a comet's top view from: its own, seen from above (`vue: "dessus"`, a view the editor does not offer). */
export function aspectDessus(a: Pick<AstreSysteme, 'type' | 'taille' | 'aspect'>): string {
  return JSON.stringify({ type: a.type, taille: a.taille, aspect: { ...(a.aspect ?? {}), vue: 'dessus' } });
}
/** The sprite key of a comet's top view: apart from any picture of the body itself. */
export const cleDessus = (cle: string): string => `dessus|${cle}`;
/** Whether the top view is drawn mirrored: the core bends its dust toward −y for a positive `courbure` (toward −n once turned
 *  along the tails), and the map wants it on side `traine` of n, as the reference's `cote === sign(courbure)`. */
export function retourneVignette(traine: 1 | -1, courbure: unknown): boolean {
  return traine === Math.sign(typeof courbure === 'number' && Number.isFinite(courbure) ? courbure : 1);
}
/** The reference's selection ring and hit radius round a comet's head, in screen pixels. */
export const ANNEAU_COMETE = 11;
export const CIBLE_COMETE = 12;

// ---- moons ------------------------------------------------------------------------------------------------------
/** The reference's step between two ranks of moons (`0.12 × UT × 0.8` of its world), in Kanevas's world. */
export const PAS_LUNE_REF = (0.12 * UT * 0.8 * U) / U_REF;
/** Moon names show from this reference zoom on, moon orbits from `ZOOM_ORBITES_LUNES` on. */
export const ZOOM_NOMS_LUNES = 0.7;
export const ZOOM_ORBITES_LUNES = 0.55;

/**
 * The moons as the reference places them at this view: from its planet, the planet's drawn radius × 1.45, one step per rank
 * (its `orbite` when positive, else its rank among the planet's moons, 1 for the first), then its own drawn radius. The drawn
 * radii are screen ones, so a moon keeps clear of its planet at every zoom; the step is in the world, so the ranks open up as
 * the zoom goes in. Nothing else moves.
 */
export function placerLunesReference(d: Disposition, dims: ReadonlyMap<string, { rayon: number }>, echelle: number, plan: Plan): Disposition {
  const parCle = new Map(d.corps.map((c) => [c.cle, c]));
  const rangs = new Map<string, number>();
  const corps = d.corps.map((c) => {
    if (c.astre.genre !== 'lune' || !c.astre.parent_cle) return c;
    const mere = parCle.get(c.astre.parent_cle);
    if (!mere || !(echelle > 0)) return c;
    const j = (rangs.get(mere.cle) ?? 0) + 1;
    rangs.set(mere.cle, j);
    const rang = num(c.astre.orbite) > 0 ? num(c.astre.orbite) : j;
    const distance = ((dims.get(mere.cle)?.rayon ?? 0) * 1.45 + (dims.get(c.cle)?.rayon ?? 0)) / echelle + PAS_LUNE_REF * rang;
    const [dx, dy] = plan(distance, num(c.astre.heure));
    return { ...c, x: mere.x + dx, y: mere.y + dy };
  });
  return { ...d, corps };
}

// ---- starfield: one 1024 px tile, the classes and shares of the galaxy (M 30 %, K 25 %, G 20 %, F 13 %, A 8 %, B 4 %)
export const TUILE_FOND = 1024;
export const ETOILES_FOND = 900;
/** The tile follows the pan at this part. */
export const PARALLAXE_FOND = 0.15;
const COULEURS_FOND = ['255,110,60', '255,170,80', '255,215,110', '255,238,175', '185,210,255', '120,160,255'];
const SEUILS_FOND = [0.3, 0.55, 0.75, 0.88, 0.96];

export interface EtoileFond { x: number; y: number; r: number; couleur: string; a: number }
/** The stars of the tile, in tile pixels: 12 % large and coloured by class, the rest small and pale. */
export function etoilesDuFond(): EtoileFond[] {
  const r = rng(7);
  const out: EtoileFond[] = [];
  for (let i = 0; i < ETOILES_FOND; i++) {
    const x = r() * TUILE_FOND, y = r() * TUILE_FOND, gros = r() < 0.12, a = gros ? 0.55 + r() * 0.45 : 0.15 + r() * 0.45;
    const v = r(), j = SEUILS_FOND.findIndex((s) => v < s), col = COULEURS_FOND[j === -1 ? 5 : j]!;
    out.push({ x, y, r: gros ? 1.1 + r() * 0.7 : 0.6, couleur: gros ? col : '230,230,240', a });
  }
  return out;
}

let tuileFond: HTMLCanvasElement | null = null;
function tuile(): HTMLCanvasElement {
  if (tuileFond) return tuileFond;
  const c = document.createElement('canvas');
  c.width = c.height = TUILE_FOND;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = FOND; g.fillRect(0, 0, TUILE_FOND, TUILE_FOND);
    for (const e of etoilesDuFond()) {
      g.fillStyle = `rgba(${e.couleur},${e.a})`;
      g.beginPath(); g.arc(e.x, e.y, e.r, 0, 7); g.fill();
    }
  }
  return (tuileFond = c);
}

/** The offset of the tile for a pan of `pan` screen pixels (the view's offset of the centre). */
export const decalageFond = (pan: readonly [number, number]): [number, number] =>
  [(pan[0] * PARALLAXE_FOND) % TUILE_FOND, (pan[1] * PARALLAXE_FOND) % TUILE_FOND];

export interface BilanFondSysteme { etoiles: number; rayon: number; voile: string | null }
/**
 * The ground and the starfield, repeated and following the pan at `PARALLAXE_FOND`; a `voile` (the GM's tint of the system,
 * absent from the reference) is a faint wash over it.
 */
export function dessinerFondSysteme(g: CanvasRenderingContext2D, largeur: number, hauteur: number, pan: readonly [number, number],
  centre: readonly [number, number], voile: string | null): BilanFondSysteme {
  g.fillStyle = FOND; g.fillRect(0, 0, largeur, hauteur);
  const motif = g.createPattern(tuile(), 'repeat');
  const [dx, dy] = decalageFond(pan);
  if (motif) {
    g.save(); g.translate(dx, dy); g.fillStyle = motif; g.fillRect(-TUILE_FOND - dx, -TUILE_FOND - dy, largeur + 2 * TUILE_FOND, hauteur + 2 * TUILE_FOND); g.restore();
  }
  const teinte = typeof voile === 'string' && /^#[0-9a-f]{6}$/i.test(voile.trim()) ? voile.trim() : null;
  if (teinte) {
    const n = parseInt(teinte.slice(1), 16), rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    const d = g.createRadialGradient(centre[0], centre[1], 0, centre[0], centre[1], Math.max(largeur, hauteur) * 0.8);
    d.addColorStop(0, `rgba(${rgb},.14)`); d.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = d; g.fillRect(0, 0, largeur, hauteur);
  }
  const etoiles = Math.round(ETOILES_FOND * Math.ceil(largeur / TUILE_FOND + 1) * Math.ceil(hauteur / TUILE_FOND + 1));
  return { etoiles, rayon: 0.6 * 0.88 + 1.45 * 0.12, voile: teinte };
}

// ---- rocks and dust ---------------------------------------------------------------------------------------------
/** The mean colour of a rock of each material (the grains too small for a drawn rock). */
export const GRAIN: Readonly<Record<string, readonly [number, number, number]>> = {
  roche: [120, 108, 94], roche_sombre: [80, 77, 72], metal: [125, 125, 128], fer: [118, 92, 74], glace: [190, 202, 212], silicate: [140, 124, 98],
};
const grainDe = (m: string) => GRAIN[m] ?? GRAIN.roche!;

/** A Gaussian stream over a uniform one (the reference's `gauss`). */
export const gauss = (r: () => number) => (): number => {
  let u = 0;
  while (!u) u = r();
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

/** A rock: its world place, its size `s` (reference units), its material, its variant and whether it is mirrored. */
export interface Roc { x: number; y: number; s: number; mat: string; i: number; flip: boolean }
function matiere(r: () => number, liste: readonly (readonly [string, number])[]): string {
  const tot = liste.reduce((a, [, p]) => a + p, 0);
  let v = r() * tot;
  for (const [m, p] of liste) { if ((v -= p) <= 0) return m; }
  return liste[0]?.[0] ?? 'roche';
}
const rocherTire = (r: () => number, x: number, y: number, s: number, liste: readonly (readonly [string, number])[]): Roc =>
  ({ x, y, s, mat: matiere(r, liste), i: (r() * 16) | 0, flip: r() < 0.5 });

/** The rocks of a field of asteroids (an `amas` element), as the reference draws one round its place (`x`, `y`, screen): 30
 *  rocks of size `0.8 + u⁴ × 4`, each moved by a gaussian of 12 px divided by `max(k, 0.5)` then scaled by `k` (the
 *  reference's zoom: the field opens a little as one zooms in), seeded by the element's key. Screen places. */
export function rochersDAmas(cle: string, x: number, y: number, k: number, materiaux: readonly (readonly [string, number])[]): Roc[] {
  const r = rng(hash32(cle)), gs = gauss(r), f = k / Math.max(k, 0.5);
  const liste = materiaux.length > 0 ? materiaux : [['roche', 1] as const];
  return Array.from({ length: 30 }, () => rocherTire(r, 0, 0, 0.8 + r() ** 4 * 4, liste))
    .map((o) => ({ ...o, x: x + gs() * 12 * f, y: y + gs() * 12 * f }));
}

const A12 = Math.PI / 6;
/** Where a zone turns: its star's place (the origin by default) and whether that star is a companion (linear scale). */
export interface RepereZone { centre?: readonly [number, number]; compagne?: boolean }

/**
 * The rocks of a belt, between its two orbits: not a uniform ring — along it the density (clumps, gaps) and the width vary,
 * its middle waves; one belt in three has two strands. Only over its `arc` when it has one (carte-allure). World places of
 * `plan`, around its star (`ou`).
 */
export function rochersDeCeinture(f: FormationSysteme, plan: Plan, ou: RepereZone = {}): Roc[] {
  const p = f.parametres;
  const de = num(p.de), a = Math.max(de, num(p.a, de)), mid = (de + a) / 2, W = a - de;
  const liste = materiauxDe(f);
  const r = rng(hash32(f.cle || 'anneau')), gs = gauss(r);
  const [h0, span] = arcDeCeinture(f), [ox, oy] = ou.centre ?? [0, 0], rayon = (o: number) => rayonDeZone(ou, o);
  const ph = Array.from({ length: 6 }, () => r() * 2 * Math.PI), brins = r() < 0.35 ? 0.28 + r() * 0.12 : 0;
  const densite = (t: number) => Math.max(0.04, 1 + 0.6 * Math.sin(t + ph[0]!) + 0.4 * Math.sin(2 * t + ph[1]!) + 0.3 * Math.sin(5 * t + ph[2]!));
  const largeur = (t: number) => 1 + 0.4 * Math.sin(t + ph[3]!) + 0.2 * Math.sin(3 * t + ph[4]!);
  const n = W > 0 ? Math.round(600 * (rayon(mid) / U) * W / 0.3 * (span / 12) * num(p.rochers, 1)) : 0;
  const out: Roc[] = [];
  for (let i = 0, essais = 0; i < n && essais < n * 6; essais++) {
    const h = h0 + r() * span, t = h * A12;
    if (r() * 2.3 > densite(t)) continue;
    const brin = brins ? (r() < 0.5 ? -1 : 1) * brins * W : 0, sd = (W / 4) * largeur(t) * (brins ? 0.45 : 1);
    const o = mid + W * 0.15 * Math.sin(2 * t + ph[5]!) + brin + gs() * sd;
    const [x, y] = plan(rayon(Math.max(0, o)), h);
    out.push(rocherTire(r, x + ox, y + oy, 0.6 + Math.pow(r(), 6) * 6, liste));
    i++;
  }
  return out;
}

/** A cloud's gas, computed once (float sums written in one pass), its dust and its rocks. Places in world units. */
export interface NuageDessin { gaz: HTMLCanvasElement | null; x0: number; y0: number; w: number; h: number; bouffees: number; poussiere: [number, number, string, number][]; rocs: Roc[] }
const nuages = new Map<string, NuageDessin>();
/** World units → reference pixels: the gas is computed at the reference's resolution. */
const M = U_REF / U;
export function nuageDe(f: FormationSysteme, plan: Plan, ou: RepereZone = {}): NuageDessin {
  const [ox, oy] = ou.centre ?? [0, 0];
  const cle = `${f.cle}:${JSON.stringify(f.parametres)}:${ox},${oy},${ou.compagne === true}`;
  const deja = nuages.get(cle);
  if (deja) return deja;
  const cs = centresNuage(f).map(([o, h, t]) => { const [x, y] = plan(rayonDeZone(ou, o), h); return [x + ox, y + oy, t * U] as const; });
  const x0 = Math.min(...cs.map((c) => c[0] - c[2] * 1.6)), y0 = Math.min(...cs.map((c) => c[1] - c[2] * 1.6));
  const x1 = Math.max(...cs.map((c) => c[0] + c[2] * 1.6)), y1 = Math.max(...cs.map((c) => c[1] + c[2] * 1.6));
  const r = rng(hash32(f.cle || 'nuage')), gs = gauss(r);
  const poids = cs.map((c) => c[2] * c[2]), tot = poids.reduce((a, b) => a + b, 0);
  const tirer = () => { let v = r() * tot, i = 0; while (v > poids[i]! && i < poids.length - 1) v -= poids[i++]!; return cs[i]!; };
  const brume = typeof f.parametres.brume === 'string' && /^#[0-9a-f]{6}$/i.test(f.parametres.brume) ? f.parametres.brume : null;
  let gaz: HTMLCanvasElement | null = null, bouffees = 0;
  if (brume && typeof document !== 'undefined') {
    const w = Math.max(1, Math.ceil((x1 - x0) * M)), hh = Math.max(1, Math.ceil((y1 - y0) * M));
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(brume.slice(i, i + 2), 16)) as [number, number, number];
    const acc = new Float32Array(w * hh);
    for (let i = 0; i < 70 * cs.length; i++) {
      const [cx, cy, t] = tirer();
      const px = (cx + gs() * t * 0.45 - x0) * M, py = (cy + gs() * t * 0.45 - y0) * M, rr = t * (0.3 + r() * 0.5) * M, a = 0.055 * (0.5 + r());
      for (let y = Math.max(0, (py - rr) | 0); y < Math.min(hh, py + rr + 1); y++) for (let x = Math.max(0, (px - rr) | 0); x < Math.min(w, px + rr + 1); x++) {
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d < rr) acc[y * w + x]! += a * (1 - d / rr);
      }
      bouffees++;
    }
    gaz = document.createElement('canvas'); gaz.width = w; gaz.height = hh;
    const g = gaz.getContext('2d');
    if (g) {
      const im = g.createImageData(w, hh);
      for (let i = 0; i < acc.length; i++) { im.data[4 * i] = R; im.data[4 * i + 1] = G; im.data[4 * i + 2] = B; im.data[4 * i + 3] = Math.min(acc[i]!, 1) * 255; }
      g.putImageData(im, 0, 0);
    }
  }
  const liste = materiauxDe(f);
  const n = Math.round(num(f.parametres.rochers, 0) * (tot / (U * U)) * 260);
  const poussiere: [number, number, string, number][] = [];
  for (let i = 0; i < n * 5; i++) { const [cx, cy, t] = tirer(); poussiere.push([cx + gs() * t * 0.45, cy + gs() * t * 0.45, grainDe(matiere(r, liste)).join(','), 0.2 + r() * 0.35]); }
  const rocs: Roc[] = [];
  for (let i = 0; i < n; i++) { const [cx, cy, t] = tirer(); rocs.push(rocherTire(r, cx + gs() * t * 0.42, cy + gs() * t * 0.42, 1.2 + Math.pow(r(), 4) * 9, liste)); }
  rocs.sort((a, b) => a.s - b.s);
  const d: NuageDessin = { gaz, x0, y0, w: x1 - x0, h: y1 - y0, bouffees, poussiere, rocs };
  nuages.set(cle, d);
  return d;
}

export type Ecran = (x: number, y: number) => [number, number];
/** Drawn size of a rock on screen, in pixels: under 1.6 it is a grain. */
/** A cell of the core's stone sheets, and the margin round a stone in it (half the cell over the stone's radius: the core's 96 / 60,
 *  astres.py's `CASE_ROCHER / TAILLE_ROCHER`). */
export const CASE_ROCHER = 96;
export const MARGE_ROCHER = CASE_ROCHER / 60;
export const tailleRoc = (s: number, echelle: number): number => s * loupe(zoomReference(echelle)) * 0.8;

/**
 * Rocks on screen: a grain (a square of at least 0.8 px) when small, else an irregular stone lit on the side of its star
 * (`etoile`, screen). Returns the mean drawn size.
 */
export function dessinerRocs(g: CanvasRenderingContext2D, rocs: readonly Roc[], ecran: Ecran, echelle: number, etoile: readonly [number, number],
  largeur: number, hauteur: number, planche?: (materiau: string) => CanvasImageSource | undefined): number {
  let somme = 0;
  for (const o of rocs) {
    const e = tailleRoc(o.s, echelle), [x, y] = ecran(o.x, o.y);
    somme += e;
    if (x < -10 || y < -10 || x > largeur + 10 || y > hauteur + 10) continue;
    const [R, G, B] = grainDe(o.mat);
    if (e < 1.6) {
      const t = Math.max(e, 0.8);
      g.fillStyle = `rgb(${R},${G},${B})`; g.fillRect(x - t / 2, y - t / 2, t, t);
      continue;
    }
    const a = Math.atan2(etoile[1] - y, etoile[0] - x);
    // The core's stone, as the reference draws it: its cell of the sheet, lit side (the left) turned toward the star.
    const im = planche?.(o.mat);
    if (im) {
      const c = e * MARGE_ROCHER;
      g.save(); g.translate(x, y); g.rotate(a + Math.PI); if (o.flip) g.scale(1, -1);
      g.drawImage(im, (o.i % 4) * CASE_ROCHER, (o.i >> 2) * CASE_ROCHER, CASE_ROCHER, CASE_ROCHER, -c, -c, 2 * c, 2 * c);
      g.restore();
      continue;
    }
    // Until its sheet is there: a stand-in stone, an irregular polygon shaded across.
    const v = rng(o.i * 7919 + (o.flip ? 1 : 0)), nb = 6 + (o.i % 3);
    g.beginPath();
    for (let k = 0; k < nb; k++) {
      const t = (2 * Math.PI * k) / nb, rr = e * (0.7 + v() * 0.4);
      const px = x + Math.cos(t) * rr, py = y + Math.sin(t) * rr * (o.flip ? 0.8 : 0.9);
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    const l = g.createLinearGradient(x + Math.cos(a) * e, y + Math.sin(a) * e, x - Math.cos(a) * e, y - Math.sin(a) * e);
    l.addColorStop(0, `rgb(${Math.min(255, R + 70)},${Math.min(255, G + 66)},${Math.min(255, B + 60)})`);
    l.addColorStop(1, `rgb(${R >> 1},${G >> 1},${B >> 1})`);
    g.fillStyle = l; g.fill();
  }
  return rocs.length > 0 ? somme / rocs.length : 0;
}

/** A cloud on screen: its gas, its dust (one screen pixel a grain), its rocks. */
export function dessinerNuageReference(g: CanvasRenderingContext2D, n: NuageDessin, ecran: Ecran, echelle: number, etoile: readonly [number, number],
  largeur: number, hauteur: number, planche?: (materiau: string) => CanvasImageSource | undefined): void {
  if (n.gaz) { const [x, y] = ecran(n.x0, n.y0); g.drawImage(n.gaz, x, y, n.w * echelle, n.h * echelle); }
  for (const [px, py, c, a] of n.poussiere) {
    const [x, y] = ecran(px, py);
    if (x < 0 || y < 0 || x > largeur || y > hauteur) continue;
    g.fillStyle = `rgba(${c},${a})`; g.fillRect(x, y, 1, 1);
  }
  dessinerRocs(g, n.rocs, ecran, echelle, etoile, largeur, hauteur, planche);
}
