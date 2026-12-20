// Pure choices of the galaxy's zones (AD-zonesroutes-2 and -4): which zones are drawn, where a name is anchored,
// whether its rectangle lies inside the zone. No DOM, no clock.

export type ChoixZones = 'toutes' | 'aucune' | 'defaut';
export interface ZoneChoix { id: number; cle?: string; affichage_defaut?: boolean }

/** Key of a zone: its `cle`, or its id for a zone not yet keyed (being drawn). */
export const cleDeZone = (z: Pick<ZoneChoix, 'id' | 'cle'>): string => z.cle ?? String(z.id);

/**
 * Keys of the zones to draw, in the order of `zones`. `toutes` all, `aucune` none, `defaut` those whose
 * `affichage_defaut` is not false; a zone ticked or unticked by itself in the zones' menu (`exceptions`, by key; carte-allure, the
 * reference's one box per zone) follows its box; in every case the zones named by `selection` (the selected one, the one being
 * drawn or edited: a key or a list of keys) stay.
 */
export function zonesAffichees(
  zones: readonly ZoneChoix[], choix: ChoixZones, selection?: string | null | readonly (string | null | undefined)[],
  exceptions: Readonly<Record<string, boolean>> = {},
): string[] {
  const gardees = new Set<string>(typeof selection === 'string' ? [selection] : (selection ?? []).filter((s): s is string => typeof s === 'string'));
  const parDefaut = (z: ZoneChoix) => choix === 'toutes' || (choix === 'defaut' && z.affichage_defaut !== false);
  return zones
    .filter((z) => { const k = cleDeZone(z); return gardees.has(k) || (Object.hasOwn(exceptions, k) ? exceptions[k] === true : parDefaut(z)); })
    .map(cleDeZone);
}

/** Reads the boxes ticked by hand in the zones' menu, as remembered by the browser: a missing or unreadable text gives none. */
export function lireExceptionsZones(texte: string | null | undefined): Record<string, boolean> {
  if (typeof texte !== 'string') return {};
  try {
    const v: unknown = JSON.parse(texte);
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'));
  } catch { return {}; }
}

export type Point = readonly [number, number];
export type Plage = readonly [number, number, number];
export interface Rect { x: number; y: number; largeur: number; hauteur: number }
/**
 * A zone: a polygon (points in the plane of the rectangles) or a set of ranges `[r, q0, q1]` of hexagons. The ranges
 * live on the unit plane (hexagon radius 1, as `ZoneHexagones`); `plan` maps it to the plane of the rectangles
 * (`x = x0 + rayon · u`, default identity).
 */
export type FormeZone =
  | { contour: readonly Point[] }
  | { plages: readonly Plage[]; plan?: { x0: number; y0: number; rayon: number } };

const DEMI = Math.sqrt(3) / 2;
const EPS = 1e-9;
const NUL = { x0: 0, y0: 0, rayon: 1 };
const centreUnite = (q: number, r: number): Point => [(2 * q + r) * DEMI, 1.5 * r];
const en = <T,>(t: readonly T[], i: number): T => t[i] as T;
const cleHex = (q: number, r: number) => `${q},${r}`;

function hexagones(plages: readonly Plage[]): Map<string, [number, number]> {
  const m = new Map<string, [number, number]>();
  for (const [r, q0, q1] of plages) for (let q = q0; q <= q1; q++) m.set(cleHex(q, r), [q, r]);
  return m;
}

/** Hexagon (q, r) holding a point of the unit plane (cube rounding). */
function hexDe(x: number, y: number): [number, number] {
  const r = y / 1.5, q = x / (2 * DEMI) - r / 2;
  let rq = Math.round(q), rr = Math.round(r), rs = Math.round(-q - r);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}

function surSegment(p: Point, a: Point, b: Point): boolean {
  const cx = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (Math.abs(cx) > EPS * (1 + Math.hypot(b[0] - a[0], b[1] - a[1]))) return false;
  return p[0] >= Math.min(a[0], b[0]) - EPS && p[0] <= Math.max(a[0], b[0]) + EPS && p[1] >= Math.min(a[1], b[1]) - EPS && p[1] <= Math.max(a[1], b[1]) + EPS;
}

/** Inside a polygon, its edge included. */
export function dansPolygone(p: Point, poly: readonly Point[]): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = en(poly, i), b = en(poly, j);
    if (surSegment(p, a, b)) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) dedans = !dedans;
  }
  return dedans;
}

function distanceSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

const distanceBord = (p: Point, poly: readonly Point[]): number => {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, distanceSegment(p, en(poly, j), en(poly, i)));
  return d;
};

/** Pole of inaccessibility of a polygon: a coarse grid, then refined around the best cell. Ties: smaller x, then y. */
function ancrePolygone(poly: readonly Point[]): { x: number; y: number } | null {
  if (poly.length === 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let meilleur: { p: Point; d: number } | null = null;
  const meilleurQue = (p: Point, d: number) => meilleur === null || d > meilleur.d + EPS || (Math.abs(d - meilleur.d) <= EPS && (p[0] < meilleur.p[0] || (p[0] === meilleur.p[0] && p[1] < meilleur.p[1])));
  const balayer = (ax: number, ay: number, bx: number, by: number, n: number) => {
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const p: Point = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * j) / n];
      if (!dansPolygone(p, poly)) continue;
      const d = distanceBord(p, poly);
      if (meilleurQue(p, d)) meilleur = { p, d };
    }
  };
  balayer(x0, y0, x1, y1, 40);
  if (meilleur === null) return { x: en(poly, 0)[0], y: en(poly, 0)[1] };
  let demi = Math.max(x1 - x0, y1 - y0) / 40;
  for (let k = 0; k < 12; k++) {
    const c = (meilleur as { p: Point }).p;
    balayer(c[0] - demi, c[1] - demi, c[0] + demi, c[1] + demi, 8);
    demi /= 2;
  }
  const f = (meilleur as { p: Point; d: number }).p;
  const dmax = (meilleur as { d: number }).d;
  // A plateau (a rectangle's middle band) ties many points: the first by x hugs a neighbour's edge, so take the
  // middle of the tied points when it is itself as far from the edge.
  let sx = 0, sy = 0, n = 0;
  const N = 200;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const p: Point = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N];
    if (distanceBord(p, poly) >= dmax * (1 - 1e-6) && dansPolygone(p, poly)) { sx += p[0]; sy += p[1]; n++; }
  }
  if (n > 1) {
    const c: Point = [sx / n, sy / n];
    if (dansPolygone(c, poly) && distanceBord(c, poly) >= dmax * (1 - 1e-6)) return { x: c[0], y: c[1] };
  }
  return { x: f[0], y: f[1] };
}

/** Centre of the hexagon farthest (in hexagon steps) from a hexagon outside the set; ties: smaller `(q, r)`. */
function ancreHexagones(plages: readonly Plage[], plan: { x0: number; y0: number; rayon: number }): { x: number; y: number } | null {
  const m = hexagones(plages);
  if (m.size === 0) return null;
  const VOISINS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
  const dist = new Map<string, number>();
  let file: [number, number][] = [];
  for (const [k, [q, r]] of m) if (VOISINS.some(([dq, dr]) => !m.has(cleHex(q + dq, r + dr)))) { dist.set(k, 1); file.push([q, r]); }
  for (let d = 1; file.length > 0; d++) {
    const suite: [number, number][] = [];
    for (const [q, r] of file) for (const [dq, dr] of VOISINS) {
      const k = cleHex(q + dq, r + dr);
      if (m.has(k) && !dist.has(k)) { dist.set(k, d + 1); suite.push([q + dq, r + dr]); }
    }
    file = suite;
  }
  let best: [number, number] | null = null, bd = -1;
  for (const [k, [q, r]] of m) {
    const d = dist.get(k) ?? 1;
    if (d > bd || (d === bd && best !== null && (q < best[0] || (q === best[0] && r < best[1])))) { best = [q, r]; bd = d; }
  }
  const [ux, uy] = centreUnite(best![0], best![1]);
  return { x: plan.x0 + plan.rayon * ux, y: plan.y0 + plan.rayon * uy };
}

/** The point of the zone farthest from its edge (never the mean of the vertices); `null` for an empty zone. Deterministic. */
export function ancreDeZone(zone: FormeZone): { x: number; y: number } | null {
  return 'contour' in zone ? ancrePolygone(zone.contour) : ancreHexagones(zone.plages, zone.plan ?? NUL);
}

/** Whether two segments cross at a point interior to both. */
function seCroisent(a: Point, b: Point, c: Point, d: Point): boolean {
  const o = (p: Point, q: Point, s: Point) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
  const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
}

function rectDansPolygone(rect: Rect, poly: readonly Point[]): boolean {
  if (poly.length < 3) return false;
  const { x, y, largeur: w, hauteur: h } = rect;
  const coins: Point[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  if (!coins.every((c) => dansPolygone(c, poly))) return false;
  for (const v of poly) if (v[0] > x + EPS && v[0] < x + w - EPS && v[1] > y + EPS && v[1] < y + h - EPS) return false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    for (let k = 0; k < 4; k++) if (seCroisent(en(poly, j), en(poly, i), en(coins, k), en(coins, (k + 1) % 4))) return false;
  }
  return true;
}

function rectDansHexagones(rect: Rect, plages: readonly Plage[], plan: { x0: number; y0: number; rayon: number }): boolean {
  const m = hexagones(plages);
  if (m.size === 0 || plan.rayon <= 0) return false;
  const ux0 = (rect.x - plan.x0) / plan.rayon, uy0 = (rect.y - plan.y0) / plan.rayon;
  const uw = rect.largeur / plan.rayon, uh = rect.hauteur / plan.rayon;
  // Sampled every quarter of a hexagon radius, the four sides included: a gap narrower than that is not seen.
  const nx = Math.max(1, Math.ceil(uw / 0.25)), ny = Math.max(1, Math.ceil(uh / 0.25));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const [q, r] = hexDe(ux0 + (uw * i) / nx, uy0 + (uh * j) / ny);
    if (!m.has(cleHex(q, r))) return false;
  }
  return true;
}

/** True when the whole rectangle lies inside the zone (its edge counts as inside). */
export function rectDansZone(rect: Rect, zone: FormeZone): boolean {
  return 'contour' in zone ? rectDansPolygone(rect, zone.contour) : rectDansHexagones(rect, zone.plages, zone.plan ?? NUL);
}
