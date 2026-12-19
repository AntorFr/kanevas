// The galaxy drawn on a canvas: dust, veils, the grid of the known hexagons, zones, routes and star glows. Every size is
// in world px (a hexagon is HEX px across at zoom 1) under the view's transform, so the look holds at every zoom: points
// and strokes stay thin, glows and labels grow slower than the map. No DOM but the canvas it is handed, no clock.
import { versHex } from './geo';
import type { FamilleRoute } from './type-route';

const SQ3 = Math.sqrt(3);
/** World px across a hexagon at zoom 1. */
export const HEX = 64;
/** Radius of a hexagon (pointy top), world px. */
export const S = HEX / SQ3;
/** Centre of a hexagon, world px. */
export const versMonde = (q: number, r: number): [number, number] => [S * SQ3 * (q + r / 2), S * 1.5 * r];
/** The view's zoom `k` (screen px per world px) from the map's scale (screen px per hexagon radius). */
export const zoomDe = (s: number) => s / S;
/** The reference map's highest zoom (`cam.k`) and its wheel: each wheel step multiplies the zoom by `exp(−deltaY × ROUE)`. */
export const ZOOM_GALAXIE_MAX = 3;
export const ROUE_GALAXIE = 0.0015;
/** The zoom at least at which the reference centres a system it was asked for (a search, a link). */
export const ZOOM_CENTRAGE = 0.8;
export const FOND = '#04050c';

/** Seeded hash of a text (same draws on every visit). */
export function hash32(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
/** Deterministic stream in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A star's two colours, `r,g,b`: its heart and its glow, by spectral class. */
export const CLASSES: Readonly<Record<string, readonly [string, string]>> = {
  M: ['255,205,160', '255,110,60'], K: ['255,228,180', '255,170,80'], G: ['255,248,210', '255,215,110'],
  F: ['255,252,235', '255,238,175'], A: ['238,243,255', '185,210,255'], B: ['215,230,255', '120,160,255'],
  V: ['245,255,190', '170,225,70'],
};
const SANS_CLASSE: readonly [string, string] = ['240,240,250', '180,185,210'];
/** The colours of a star: its free colour (`#rrggbb`, the heart paled toward white) wins over its class. */
export function couleursEtoile(lettre: string | null | undefined, libre?: string | null): readonly [string, string] {
  if (libre && /^#[0-9a-f]{6}$/i.test(libre)) {
    const n = parseInt(libre.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return [c.map((v) => Math.round(v + (255 - v) * 0.6)).join(','), c.join(',')];
  }
  return (lettre && CLASSES[lettre]) || SANS_CLASSE;
}
/** A star's size on the drawing scale (0.65 to 2.1, mostly small) from its stored size in [0, 1]. */
export const tailleDessin = (t: number) => 0.65 + 1.45 * Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0.25));

/** A zone's tint by its palette name: colour, fill opacity, and the hues of the veils under it. */
export const TEINTES_ZONE: Readonly<Record<string, { col: string; a: number; voiles: readonly string[] }>> = {
  accent: { col: '#4f6bff', a: 0.10, voiles: ['bleu', 'cyan', 'indigo', 'violet'] },
  danger: { col: '#ff5a4f', a: 0.11, voiles: ['rouge', 'orange', 'or', 'magenta'] },
  ambre: { col: '#e7c35a', a: 0.10, voiles: ['or', 'orange', 'rouge', 'magenta'] },
  table: { col: '#3fc79a', a: 0.10, voiles: ['cyan', 'bleu', 'indigo', 'or'] },
  neutre: { col: '#a46ad8', a: 0.10, voiles: ['magenta', 'violet', 'rouge', 'indigo'] },
  clair: { col: '#cdd3f0', a: 0.08, voiles: ['indigo', 'cyan', 'or', 'bleu'] },
};
export const teinteZone = (couleur: string) => TEINTES_ZONE[couleur] ?? TEINTES_ZONE.neutre!;

const VOILES: Readonly<Record<string, string>> = {
  bleu: '60,105,215', cyan: '45,160,175', violet: '125,70,205', magenta: '185,60,150', rouge: '205,60,75',
  orange: '220,115,50', or: '205,155,60', indigo: '75,70,190',
};
const TOUTES = Object.keys(VOILES);

interface Voile { x: number; y: number; r: number; c: string; rot: number; asp: number; a: number; chaud?: boolean }
interface TuileEtoiles { poussiere: { x: number; y: number; c: number }[]; voiles: Voile[] }
const TUILE = 700;
const GT = 3200;

/**
 * The sky of one galaxy: large coloured regions for the wide view and, per 700 px tile, three veils and 80 dust grains.
 * The large regions are the reference: a detail veil takes the hue and strength of the region around it, so what shows
 * zoomed in matches what showed zoomed out. `voilesDe` gives the hues allowed at a hexagon (a zone's ambience).
 */
export class Ciel {
  private etoiles = new Map<string, TuileEtoiles>();
  private grands = new Map<string, Voile[]>();
  constructor(private readonly graine: number, private readonly voilesDe: (q: number, r: number) => readonly string[] | null) {}

  private ambiance(x: number, y: number): readonly string[] {
    const h = versHex(x / S, y / S);
    return this.voilesDe(h.q, h.r) ?? TOUTES;
  }

  private tuileGrande(i: number, j: number): Voile[] {
    const cle = `${i},${j}`;
    let v = this.grands.get(cle);
    if (v) return v;
    const R = rng(((i * 83492791) ^ (j * 29765729) ^ 0x7f4a7c15 ^ this.graine) >>> 0);
    const teinte = hash32(`grand:${Math.floor(i / 2)}:${Math.floor(j / 2)}:${this.graine}`);
    v = [];
    for (let n = 0; n < 3; n++) {
      const x = R() * GT, y = R() * GT, amb = this.ambiance(i * GT + x, j * GT + y);
      const nom = R() < 0.8 ? amb[(teinte + n) % amb.length]! : TOUTES[Math.floor(R() * TOUTES.length)]!;
      v.push({ x, y, r: 900 + R() * 1100, c: VOILES[nom]!, rot: R() * Math.PI, asp: 0.5 + R() * 0.5, a: 0.10 + R() * 0.08, chaud: nom === 'rouge' || nom === 'orange' || nom === 'or' });
    }
    this.grands.set(cle, v);
    return v;
  }

  private champ(x: number, y: number): { c: string; i: number } {
    const gi = Math.floor(x / GT), gj = Math.floor(y / GT);
    let W = 0, I = 0, rr = 0, gg = 0, bb = 0;
    for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) {
      for (const n of this.tuileGrande(i, j)) {
        const dx = x - (i * GT + n.x), dy = y - (j * GT + n.y), ca = Math.cos(-n.rot), sa = Math.sin(-n.rot);
        const u = (dx * ca - dy * sa) / n.r, v = (dx * sa + dy * ca) / (n.r * n.asp), w = Math.exp(-(u * u + v * v) * 1.6);
        const [r, g, b] = n.c.split(',').map(Number) as [number, number, number];
        W += w; I += w * n.a; rr += w * r; gg += w * g; bb += w * b;
      }
    }
    return W > 1e-6 ? { c: `${Math.round(rr / W)},${Math.round(gg / W)},${Math.round(bb / W)}`, i: Math.min(1, I / 0.12) } : { c: VOILES.indigo!, i: 0 };
  }

  private tuile(i: number, j: number): TuileEtoiles {
    const cle = `${i},${j}`;
    let v = this.etoiles.get(cle);
    if (v) return v;
    const R = rng(((i * 73856093) ^ (j * 19349663) ^ 0x9e3779b9 ^ this.graine) >>> 0);
    v = { poussiere: [], voiles: [] };
    for (let n = 0; n < 3; n++) {
      const x = R() * TUILE, y = R() * TUILE, f = this.champ(i * TUILE + x, j * TUILE + y), jit = 1 + (R() - 0.5) * 0.25;
      const c = f.c.split(',').map((t) => Math.min(255, Math.round(+t * jit))).join(',');
      v.voiles.push({ x, y, r: 160 + R() * 330, c, rot: R() * Math.PI, asp: 0.45 + R() * 0.55, a: (0.04 + R() * 0.08) * (0.25 + 0.9 * f.i) });
    }
    for (let n = 0; n < 80; n++) v.poussiere.push({ x: R() * TUILE, y: R() * TUILE, c: R() });
    this.etoiles.set(cle, v);
    if (this.etoiles.size > 600) this.etoiles.delete(this.etoiles.keys().next().value!);
    return v;
  }

  /** Draws the sky of the view (world transform already set). */
  dessiner(cx: CanvasRenderingContext2D, cam: Camera): void {
    const { x0, y0, x1, y1 } = cam;
    const fc = Math.min(1, Math.max(0, (0.4 - cam.k) / 0.25)); // full under k ≈ 0.15, gone over 0.4
    if (fc > 0) {
      for (let i = Math.floor(x0 / GT) - 1; i <= Math.floor(x1 / GT) + 1; i++) {
        for (let j = Math.floor(y0 / GT) - 1; j <= Math.floor(y1 / GT) + 1; j++) {
          for (const n of this.tuileGrande(i, j)) voile(cx, i * GT + n.x, j * GT + n.y, n, n.a * (n.chaud ? 1.3 : 1) * fc, 0.6, 0.4);
        }
      }
    }
    const px = 1 / cam.k;
    const nb = cam.k < 0.15 ? 1 : cam.k < 0.3 ? 2 : 3, fz = 0.35 + 0.65 * Math.min(1, Math.max(0, (cam.k - 0.1) / 0.4));
    for (let i = Math.floor(x0 / TUILE); i <= Math.floor(x1 / TUILE); i++) {
      for (let j = Math.floor(y0 / TUILE); j <= Math.floor(y1 / TUILE); j++) {
        const t = this.tuile(i, j);
        t.voiles.forEach((n, ni) => { if (ni < nb) voile(cx, i * TUILE + n.x, j * TUILE + n.y, n, n.a * 1.2 * fz, 0.55, 0.45); });
        const w = Math.max(1.6, px * 1.1);
        for (const s of t.poussiere) {
          cx.fillStyle = s.c > 0.7 ? 'rgba(255,170,110,.38)' : 'rgba(235,235,255,.30)';
          cx.fillRect(i * TUILE + s.x - w / 2, j * TUILE + s.y - w / 2, w, w);
        }
      }
    }
  }
}

function voile(cx: CanvasRenderingContext2D, x: number, y: number, n: Voile, al: number, milieu: number, part: number) {
  cx.save(); cx.translate(x, y); cx.rotate(n.rot); cx.scale(1, n.asp);
  const g = cx.createRadialGradient(0, 0, 0, 0, 0, n.r);
  g.addColorStop(0, `rgba(${n.c},${al})`); g.addColorStop(milieu, `rgba(${n.c},${al * part})`); g.addColorStop(1, `rgba(${n.c},0)`);
  cx.fillStyle = g; cx.fillRect(-n.r, -n.r, n.r * 2, n.r * 2); cx.restore();
}

/** The view in world px: centre, zoom and visible rectangle. */
export interface Camera { x: number; y: number; k: number; x0: number; y0: number; x1: number; y1: number }
export function camera(vx: number, vy: number, s: number, w: number, h: number): Camera {
  const k = zoomDe(s), x = vx * S, y = vy * S;
  return { x, y, k, x0: x - w / 2 / k, y0: y - h / 2 / k, x1: x + w / 2 / k, y1: y + h / 2 / k };
}

/** Rings of hexagons drawn around the known ones: fixed, no setting (AD-halo-fixe-1). */
export const HALO = 2;
/** A drawn hexagon: the known ones (zones, systems) and `d` rings of halo around them. */
export interface Cellule { q: number; r: number; d: number; k: string }
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** The known hexagons and `halo` rings around them, each with its ring (0 = known). */
export function cellules(connues: Iterable<string>, halo: number): Cellule[] {
  const vus = new Map<string, number>();
  let front: string[] = [];
  for (const k of connues) if (!vus.has(k)) { vus.set(k, 0); front.push(k); }
  for (let d = 1; d <= halo; d++) {
    const suivant: string[] = [];
    for (const k of front) {
      const [q, r] = k.split(',').map(Number) as [number, number];
      for (const [a, b] of DIRS) { const n = `${q + a},${r + b}`; if (!vus.has(n)) { vus.set(n, d); suivant.push(n); } }
    }
    front = suivant;
  }
  return [...vus].map(([k, d]) => { const [q, r] = k.split(',').map(Number) as [number, number]; return { q, r, d, k }; });
}

export interface ZoneDessin { couleur: string; cases: ReadonlySet<string> }
export interface RouteDessin { a: readonly [number, number]; b: readonly [number, number]; famille: FamilleRoute; on: boolean }
export interface EtoileDessin { q: number; r: number; t: number; c: readonly [string, string];
  /** A vanished star: the reference's ghost (dashed ring, dead glow), whatever its size and colour. */
  fantome?: boolean }
export interface SceneGalaxie {
  cellules: readonly Cellule[];
  zones: readonly ZoneDessin[];
  grille: boolean;
  routes: readonly RouteDessin[];
  /** Something is selected: the routes that do not touch it fade. */
  selection: boolean;
  generes: readonly EtoileDessin[];
  systemes: readonly EtoileDessin[];
  /** The drawn hexagon under the pointer (`q,r`), lightened under the routes and stars, as the reference. */
  survol?: string | null;
}

/** The routes' colours by family; a private one is dashed, a pirate one thicker. */
export const COULEUR_ROUTE: Readonly<Record<FamilleRoute, string>> = { public: '#d9b04a', private: '#b08cf0', pirate: '#ff5a4f', autre: '#999999' };

export function hexagone(cx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  cx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); if (i) cx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else cx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
  cx.closePath();
}

const alphaHex = (a: number) => Math.round(a * 255).toString(16).padStart(2, '0');

/** Glow radius of a defined system's star (world px) and of a drawn star, at zoom `k`. */
export const rayonSysteme = (t: number, k: number) => Math.max(7 * t, (2.4 * t) / k) * Math.min(1, 0.6 + k * 1.6);
export const rayonGenere = (t: number, k: number) => Math.max(3.6 * t, (1.1 * t) / k) * Math.min(1, 0.5 + k * 2);

/** Draws the whole galaxy: sky, then hexagons and zones, routes, drawn stars, defined systems. */
export function dessinerGalaxie(cx: CanvasRenderingContext2D, ciel: Ciel, sc: SceneGalaxie, vue: { vx: number; vy: number; s: number; w: number; h: number }, dpr: number): void {
  const { w: W, h: H } = vue;
  const cam = camera(vue.vx, vue.vy, vue.s, W, H);
  const k = cam.k;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = FOND; cx.fillRect(0, 0, W, H);
  cx.save(); cx.translate(W / 2, H / 2); cx.scale(k, k); cx.translate(-cam.x, -cam.y);
  ciel.dessiner(cx, cam);
  const lw = 1 / k;
  const hors = (x: number, y: number) => Math.abs(x - cam.x) > W / 2 / k + HEX || Math.abs(y - cam.y) > H / 2 / k + HEX;

  for (const c of sc.cellules) {
    const [x, y] = versMonde(c.q, c.r);
    if (hors(x, y)) continue;
    hexagone(cx, x, y, S * 0.97);
    for (const z of sc.zones) if (z.cases.has(c.k)) { const t = teinteZone(z.couleur); cx.fillStyle = t.col + alphaHex(t.a); cx.fill(); }
    if (sc.survol === c.k) { cx.fillStyle = 'rgba(255,255,255,.10)'; cx.fill(); }
    if (sc.grille) { cx.strokeStyle = c.d ? `rgba(120,130,180,${Math.max(0, 0.16 - c.d * 0.03)})` : 'rgba(120,130,180,.22)'; cx.lineWidth = lw; cx.stroke(); }
  }
  for (const z of sc.zones) contour(cx, z, hors, k);

  for (const r of sc.routes) {
    const [x1, y1] = versMonde(r.a[0], r.a[1]), [x2, y2] = versMonde(r.b[0], r.b[1]);
    cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2);
    cx.setLineDash(r.famille === 'private' ? [(10 / k) * 0.8, (7 / k) * 0.8] : []);
    cx.strokeStyle = COULEUR_ROUTE[r.famille]; cx.globalAlpha = sc.selection ? (r.on ? 1 : 0.25) : 0.8;
    cx.lineWidth = Math.max((r.famille === 'pirate' ? 3.2 : 2.2) / Math.max(k, 0.5), 1.2 / k) * (r.on ? 1.5 : 1);
    cx.stroke();
    cx.setLineDash([]); cx.globalAlpha = 1;
  }
  for (const g of sc.generes) {
    const [x, y] = versMonde(g.q, g.r);
    if (hors(x, y)) continue;
    const r = rayonGenere(g.t, k), gr = cx.createRadialGradient(x, y, 0, x, y, r * 3);
    gr.addColorStop(0, `rgba(${g.c[0]},.95)`); gr.addColorStop(0.4, `rgba(${g.c[1]},.42)`); gr.addColorStop(1, `rgba(${g.c[1]},0)`);
    cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y, r * 3, 0, 7); cx.fill();
  }
  for (const s of sc.systemes) {
    const [x, y] = versMonde(s.q, s.r);
    if (hors(x, y)) continue;
    if (s.fantome) { fantome(cx, x, y, k); continue; }
    const r = rayonSysteme(s.t, k), g = cx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, `rgba(${s.c[0]},1)`); g.addColorStop(0.3, `rgba(${s.c[1]},.6)`); g.addColorStop(1, `rgba(${s.c[1]},0)`);
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r * 3.2, 0, 7); cx.fill();
  }
  cx.restore();
}

/** The reference's vanished star (Arkhan): a dead violet glow and a dashed ring, at the size of a small star. */
function fantome(cx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  const r = Math.max(9, 3.4 / k) * Math.min(1, 0.6 + k * 1.6), lw = 1 / k;
  const g = cx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, 'rgba(120,100,170,.22)'); g.addColorStop(1, 'rgba(120,100,170,0)');
  cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r * 3, 0, 7); cx.fill();
  cx.save(); cx.setLineDash([4 * lw * 1.6, 3 * lw * 1.6]); cx.strokeStyle = 'rgba(190,170,235,.85)'; cx.lineWidth = 1.6 * lw;
  cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.restore();
}

/** A zone's outline: the edges of its hexagons whose neighbour is outside it (neighbour DIRS[i] touches the edge from vertex (6-i)%6). */
function contour(cx: CanvasRenderingContext2D, z: ZoneDessin, hors: (x: number, y: number) => boolean, k: number) {
  cx.strokeStyle = teinteZone(z.couleur).col; cx.lineWidth = 2.4 / Math.max(k, 0.45); cx.beginPath();
  const v = (x: number, y: number, j: number) => [x + S * Math.cos((Math.PI / 180) * (60 * j - 30)), y + S * Math.sin((Math.PI / 180) * (60 * j - 30))] as const;
  for (const key of z.cases) {
    const [q, r] = key.split(',').map(Number) as [number, number];
    const [x, y] = versMonde(q, r);
    if (hors(x, y)) continue;
    DIRS.forEach(([a, b], i) => {
      if (z.cases.has(`${q + a},${r + b}`)) return;
      const j = (6 - i) % 6, p = v(x, y, j), p2 = v(x, y, (j + 1) % 6);
      cx.moveTo(p[0], p[1]); cx.lineTo(p2[0], p2[1]);
    });
  }
  cx.stroke();
}
