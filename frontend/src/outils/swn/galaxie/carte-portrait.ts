// The portrait of a system (AD-apercus-1, AD-rendu-4, amended by carte-allure): the scene of the reference map's system picture,
// laid out here and painted with the core's sprites. A pure layout over the interior the guarded read gave: no DOM, no clock, no
// `Math.random` (the same interior always gives the same picture), and it places nothing the read did not carry.
//
// The scene is a square whose side is 1; the frame shows a 16:9 band of it, its top at `PORTRAIT_HAUT` (the reference crops its
// square picture with `object-position: 30% 45%`). The main star sits at the left edge, only its limb showing; the companions
// below and above it; the planets and belts in a row from left to right, alternating above and below the line when the system
// is crowded; every orbit is an arc centred on the main star.
import { flux } from './carte-geometrie';
import type { AstreSysteme, FormationSysteme, InterieurSysteme } from './types';

/** The frame is 16:9. */
export const PORTRAIT_RATIO = 16 / 9;
/** The top of the frame in the scene (whose side is 1): the band 9/16 high, placed at 45 % of what is left. */
export const PORTRAIT_HAUT = 0.45 * (1 - 1 / PORTRAIT_RATIO);
/** The line the bodies sit on. */
export const PORTRAIT_CENTRE_Y = 0.45;
/** First and last body of the row. */
export const PORTRAIT_X0 = 0.27;
export const PORTRAIT_X1 = 0.82;
/** From this many bodies on, they alternate above and below the line. */
export const PORTRAIT_SERRE = 6;

/** Relative size of a star by class (1 for a yellow star); an unknown class counts as 1. */
export const TAILLE_CLASSE: Readonly<Record<string, number>> = {
  naine_rouge: 0.55, orange: 0.85, jaune_orange: 1, jaune: 1, jaune_vert: 1, blanche: 0.85, naine_blanche: 0.45, geante_rouge: 1.5, geante_bleue: 1.5,
};
/** Radius of a body by type, in scene units, before the row's scale; any other drawn type counts as `TAILLE_AUTRE`. */
export const TAILLE_TYPE: Readonly<Record<string, number>> = { gazeuse: 0.075, tellurique: 0.042, verrouillee: 0.042, glace: 0.036, rocheux: 0.032, lave: 0.034 };
export const TAILLE_AUTRE = 0.03;
/** Types of a planet drawn as a sphere; `ceinture` and `asteroides` are drawn as a belt; the others (nebula, anomaly) not at all. */
const SPHERES = new Set(['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse']);
const CEINTURES = new Set(['ceinture', 'asteroides']);

export interface EtoilePortrait { cle: string; x: number; y: number; rayon: number }
export interface CorpsPortrait { cle: string; x: number; y: number; rayon: number; anneau: boolean }
export interface CeinturePortrait { cle: string; rho: number }
export interface Portrait {
  /** The main star; `null` when there is no read, or the star vanished (the frame is then only the sky and the row). A read
   *  with no star at all (a system defined without bodies) gets one all the same, `cle` empty: a disc of the system's colour. */
  etoile: EtoilePortrait | null;
  compagnes: EtoilePortrait[];
  corps: CorpsPortrait[];
  ceintures: CeinturePortrait[];
  /** Radius of every orbit arc (one per body and belt), centred on `centre`. */
  orbites: number[];
  /** Where the arcs are centred: the main star's place, or the left edge without a star. */
  centre: { x: number; y: number };
}

const fini = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const borne = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const avecAnneau = (a: Pick<AstreSysteme, 'aspect'>): boolean => { const v = a.aspect?.anneau; return v === true || (typeof v === 'object' && v !== null); };
const estDisparue = (a: AstreSysteme): boolean => a.aspect?.disparue === true;

/** One entry of the row: a sphere or a belt, with what orders it (star rank, then orbit, then hour, then key). */
interface Membre { cle: string; ceinture: boolean; type: string; anneau: boolean; rang: number; orbite: number; heure: number }

function membres(astres: readonly AstreSysteme[], formations: readonly FormationSysteme[]): Membre[] {
  const out: Membre[] = [];
  for (const a of astres) {
    if (a.genre !== 'planete') continue;
    const type = String(a.type ?? '');
    if (!SPHERES.has(type) && !CEINTURES.has(type)) continue;
    out.push({ cle: a.cle, ceinture: CEINTURES.has(type), type, anneau: SPHERES.has(type) && avecAnneau(a), rang: a.etoile_rang ?? 0,
      orbite: fini(a.orbite) ? a.orbite : Infinity, heure: fini(a.heure) ? a.heure : 0 });
  }
  for (const f of formations) {
    if (f.forme !== 'anneau') continue;
    const de = fini(f.parametres.de) ? f.parametres.de : 0;
    const a = fini(f.parametres.a) ? f.parametres.a : de;
    out.push({ cle: f.cle, ceinture: true, type: 'ceinture', anneau: false, rang: f.etoile_rang ?? 0, orbite: (de + a) / 2, heure: 0 });
  }
  return out.sort((a, b) => a.rang - b.rang || (a.orbite === b.orbite ? 0 : a.orbite < b.orbite ? -1 : 1) || a.heure - b.heure
    || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
}

/** The scene of `interieur`, in scene units (the side of the square is 1). */
export function composerPortrait(interieur: (Pick<InterieurSysteme, 'astres'> & Partial<Pick<InterieurSysteme, 'formations' | 'q' | 'r'>>) | null | undefined): Portrait {
  const astres = interieur?.astres ?? [];
  const etoiles = astres.filter((a) => a.genre === 'etoile' && a.parent_cle == null).sort((a, b) => (a.etoile_rang ?? 0) - (b.etoile_rang ?? 0));
  const principale = etoiles.find((a) => (a.etoile_rang ?? 0) === 0) ?? null;
  const rangee = membres(astres, interieur?.formations ?? []);
  const t0 = principale ? (TAILLE_CLASSE[String(principale.type)] ?? 1) : 1;
  const r0 = rangee.length > 0 ? borne(0.42 * t0, 0.06, 0.62) : borne(0.24 * t0, 0.1, 0.31);
  const sx = rangee.length > 0 ? 0.17 - r0 : 0.5;
  const sy = etoiles.length > 1 && rangee.length > 0 ? 0.3 : PORTRAIT_CENTRE_Y;
  // A system read with no star (defined without bodies, B-119) still shows its star: `cle` empty, painted in its colour.
  const sansEtoile = interieur != null && etoiles.length === 0;
  const etoile = principale && !estDisparue(principale) ? { cle: principale.cle, x: sx, y: sy, rayon: r0 }
    : sansEtoile ? { cle: '', x: sx, y: sy, rayon: r0 } : null;
  const compagnes = etoiles.filter((a) => a !== principale).map((a, i) => {
    const ri = borne(0.2 * (TAILLE_CLASSE[String(a.type)] ?? 1), 0.025, 0.3);
    const [x, y] = i === 0 ? [0.16 - ri, 0.78] : [0.12, 0.1];
    return { astre: a, place: { cle: a.cle, x, y, rayon: ri } };
  }).filter((c) => !estDisparue(c.astre)).map((c) => c.place);
  const centre = principale || sansEtoile ? { x: sx, y: sy } : { x: 0, y: PORTRAIT_CENTRE_Y };
  const k = rangee.length;
  const corps: CorpsPortrait[] = [];
  const ceintures: CeinturePortrait[] = [];
  const orbites: number[] = [];
  if (k > 0) {
    const xs = k === 1 ? [0.56] : rangee.map((_, i) => PORTRAIT_X0 + ((PORTRAIT_X1 - PORTRAIT_X0) * i) / (k - 1));
    const pas = k > 1 ? (PORTRAIT_X1 - PORTRAIT_X0) / (k - 1) : 0.5;
    const gros = k <= 2 ? 1.7 : k <= 4 ? 1.3 : 1;
    const tailles = rangee.map((m) => (TAILLE_TYPE[m.type] ?? TAILLE_AUTRE) * (m.anneau ? 0.75 : 1) * gros);
    const serre = k >= PORTRAIT_SERRE;
    const plusLarge = Math.max(...tailles.map((t, i) => t * (rangee[i]!.anneau ? 2.3 : 1)));
    const ech = Math.min(1, (pas * (serre ? 0.8 : 0.45)) / plusLarge);
    const hasard = flux(`portrait:${interieur?.q ?? ''},${interieur?.r ?? ''}`);
    rangee.forEach((m, i) => {
      const x = xs[i]!;
      const y = PORTRAIT_CENTRE_Y + (serre ? (i % 2 ? 0.1 : -0.1) : 0) + (hasard() * 2 - 1) * 0.04;
      const rho = Math.hypot(x - centre.x, y - centre.y);
      orbites.push(rho);
      if (m.ceinture) ceintures.push({ cle: m.cle, rho });
      else corps.push({ cle: m.cle, x, y, rayon: tailles[i]! * ech, anneau: m.anneau });
    });
  }
  return { etoile, compagnes, corps, ceintures, orbites, centre };
}

/** Part of a sprite's half-side the disc takes, as the renderer reads the aspect: the rest is atmosphere, rings or corona. */
export function partDisque(a: Pick<AstreSysteme, 'genre' | 'aspect'>): number {
  const e = a.aspect?.echelle;
  if (a.genre === 'etoile') return borne(fini(e) ? e : 0.4, 0.15, 0.7);
  if (avecAnneau(a)) return Math.min(fini(e) ? e : 0.62, 0.46);
  return borne(fini(e) ? e : 0.78, 0.2, 0.95);
}

/** The grains of a belt arc for a frame `n` device pixels wide: angles within ±0.75 rad of the star's right, radius spread around
 *  `rho`, each with its brightness. In scene units; the same belt always gives the same grains. */
export function grainsArc(cle: string, rho: number, centre: { x: number; y: number }, n: number): { x: number; y: number; l: number }[] {
  const r = flux(`arc:${cle}`);
  const nombre = Math.round(1400 * (n / 1024) ** 2);
  const out: { x: number; y: number; l: number }[] = [];
  for (let i = 0; i < nombre; i++) {
    const th = (r() * 2 - 1) * 0.75;
    // Box–Muller: the spread of the reference (σ = 0.012).
    const g = Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
    const rr = rho + g * 0.012;
    out.push({ x: centre.x + rr * Math.cos(th), y: centre.y + rr * Math.sin(th), l: 0.2 + r() * 0.7 });
  }
  return out;
}

/** A star of the sky, in scene units: `s` its radius in device pixels (0: a single pixel), `l` its brightness, `c` its colour. */
export interface EtoileCiel { x: number; y: number; s: number; l: number; c: string }
/** The galaxy's class colours and shares (M 30 %, K 25 %, G 20 %, F 13 %, A 8 %, B 4 %). */
const TEINTES = ['#ff6e3c', '#ffaa50', '#ffd76e', '#ffeeaf', '#b9d2ff', '#78a0ff'];
const SEUILS = [0.3, 0.55, 0.75, 0.88, 0.96];

/** The sky of a frame `n` device pixels wide: dust, small, medium and bright stars, grouped a little as on a photograph. */
export function cielPortrait(graine: string, n: number): EtoileCiel[] {
  const r = flux(`ciel:${graine}`);
  const e = n / 1024;
  // A coarse noise of 6×6 cells: the stars thin out where it is low.
  const grille = Array.from({ length: 49 }, () => r());
  const amas = (x: number, y: number): number => {
    const gx = borne(x, 0, 0.9999) * 6, gy = borne(y, 0, 0.9999) * 6, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const v = (a: number, b: number) => grille[b * 7 + a]!;
    const h = v(i, j) * (1 - fx) * (1 - fy) + v(i + 1, j) * fx * (1 - fy) + v(i, j + 1) * (1 - fx) * fy + v(i + 1, j + 1) * fx * fy;
    return 0.3 + 0.7 * borne((h - 0.2) / 0.6, 0, 1);
  };
  const pareto = (a: number) => Math.pow(1 - r(), -1 / a) - 1;
  const out: EtoileCiel[] = [];
  const semer = (k: number, lum: () => number, sigma: number, chaud = 0) => {
    const nb = Math.round(k * e * e);
    for (let i = 0; i < nb; i++) {
      const x = r(), y = r(), l = lum(), v = Math.min(0.999, r() + chaud);
      if (r() >= amas(x, y)) continue;
      const j = SEUILS.findIndex((s) => v < s);
      out.push({ x, y, s: sigma * e, l, c: TEINTES[j === -1 ? 5 : j]! });
    }
  };
  semer(1600, () => borne(0.04 + pareto(2.6) * 0.18, 0, 0.6), 0);
  semer(260, () => borne(0.22 + pareto(2.5) * 0.18, 0, 0.7), 0.9);
  semer(50, () => 0.45 + r() * 0.45, 1.5, 0.05);
  semer(7, () => 0.9 + r() * 0.3, 2.2, 0.12);
  return out;
}
