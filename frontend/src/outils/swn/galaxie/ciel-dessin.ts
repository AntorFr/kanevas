// The sky's passes on a 2D canvas (AD-ciel-1 to 3): starfield and wash, belts, gas, rocks. Shared by the system's map and the sheet's compact map;
// every size here is in pixels and never follows the zoom (AD-rendu-1). The colours are the gardien's tokens or the data (`voile`, `brume`).
import { asteroidesDeNuage, gazDeNuage, grainsDeCeinture, materiauxDe, rayonOrbite, U, type Plan } from './carte-geometrie';
import { ETOILE_MAX_PX, ETOILE_MIN_PX, OPACITE_VOILE, PARALLAXE, TUILE_CIEL_PX, etoilesDeTuile, tuilesDuCiel } from './fond-systeme';
import type { FormationSysteme } from './types';

export interface JetonsCiel { etoile: string; gaz: string; roche: string; rocheSombre: string; metal: string; glace: string }
export type Ecran = (x: number, y: number) => [number, number];

/** The six sky tokens, read off an element (a canvas cannot take a CSS variable). */
export const lireJetonsCiel = (el: Element): JetonsCiel => {
  const s = getComputedStyle(el);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return { etoile: v('--ciel-etoile'), gaz: v('--ciel-gaz'), roche: v('--ciel-roche'), rocheSombre: v('--ciel-roche-sombre'), metal: v('--ciel-metal'), glace: v('--ciel-glace') };
};

const HEX = /^#[0-9a-f]{6}$/i;
/** A `#rrggbb` colour or nothing (a `voile` or a `brume` that is not one is treated as absent). */
export const couleurValide = (c: unknown): string | null => (typeof c === 'string' && HEX.test(c.trim()) ? c.trim() : null);
/** `#rrggbb` (or any 6-digit hex) with an alpha, for a gradient stop. */
const avecAlpha = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const couleurMateriau = (nom: string, j: JetonsCiel): string => (
  nom === 'roche_sombre' ? j.rocheSombre : nom === 'metal' ? j.metal : nom === 'glace' ? j.glace : j.roche
);

export interface BilanFond { etoiles: number; rayon: number; voile: string | null }
/** The starfield and the wash of the `voile`, under every other pass. `pan` is the view's offset (the sky follows it at a tenth). */
export function dessinerFond(g: CanvasRenderingContext2D, cle: string, largeur: number, hauteur: number, pan: readonly [number, number],
  centre: readonly [number, number], voile: string | null, j: JetonsCiel): BilanFond {
  const teinte = couleurValide(voile);
  if (teinte) {
    const rayon = Math.max(largeur, hauteur) * 0.8;
    const d = g.createRadialGradient(centre[0], centre[1], 0, centre[0], centre[1], rayon);
    d.addColorStop(0, avecAlpha(teinte, OPACITE_VOILE));
    d.addColorStop(1, avecAlpha(teinte, 0));
    g.globalAlpha = 1;
    g.fillStyle = d;
    g.fillRect(0, 0, largeur, hauteur);
  }
  const dec: [number, number] = [-pan[0] * PARALLAXE, -pan[1] * PARALLAXE];
  let n = 0, somme = 0;
  for (const { i, j: tj } of tuilesDuCiel(largeur, hauteur, dec)) {
    for (const e of etoilesDeTuile(cle, i, tj)) {
      const x = i * TUILE_CIEL_PX + e.x * TUILE_CIEL_PX - dec[0];
      const y = tj * TUILE_CIEL_PX + e.y * TUILE_CIEL_PX - dec[1];
      g.globalAlpha = e.l;
      g.fillStyle = e.teintee && teinte ? teinte : j.etoile;
      g.fillRect(x - e.r, y - e.r, 2 * e.r, 2 * e.r);
      n++; somme += e.r;
    }
  }
  g.globalAlpha = 1;
  return { etoiles: n, rayon: n > 0 ? somme / n : (ETOILE_MIN_PX + ETOILE_MAX_PX) / 2, voile: teinte };
}

export interface BilanCeinture { grains: number; rayon: number }
/** One belt: its grains in pixel squares, one colour change per material. */
export function dessinerCeinture(g: CanvasRenderingContext2D, f: FormationSysteme, plan: Plan, ecran: Ecran, j: JetonsCiel): BilanCeinture {
  const grains = grainsDeCeinture(f, plan);
  const mat = materiauxDe(f);
  let somme = 0;
  mat.forEach(([nom], k) => {
    g.fillStyle = couleurMateriau(nom, j);
    for (const gr of grains) {
      if (gr.m !== k) continue;
      const [x, y] = ecran(gr.x, gr.y);
      g.globalAlpha = gr.l;
      g.fillRect(x - gr.r, y - gr.r, 2 * gr.r, 2 * gr.r);
    }
  });
  for (const gr of grains) somme += gr.r;
  g.globalAlpha = 1;
  return { grains: grains.length, rayon: grains.length > 0 ? somme / grains.length : 0 };
}

/** The gas is drawn fuller than its raw puffs (e23-ciel mock-up: ample, frank halo where the rocks float). */
const GAZ_AMPLEUR = 1.5;
const GAZ_DENSITE = 2;

export interface BilanNuage { bouffees: number; asteroides: number; materiaux: string[] }
/** The gas of a cloud (soft puffs, no edge), over which its rocks are drawn as irregular polygons by material. */
export function dessinerNuage(g: CanvasRenderingContext2D, f: FormationSysteme, plan: Plan, ecran: Ecran, echelle: number, j: JetonsCiel,
  avecRochers = true): BilanNuage {
  const gaz = couleurValide(f.parametres.brume) ?? (couleurValide(j.gaz) ?? j.etoile);
  const bouffees = gazDeNuage(f);
  for (const b of bouffees) {
    const [wx, wy] = plan(rayonOrbite(b.o), b.h);
    const [x, y] = ecran(wx, wy);
    const r = Math.max(28, b.rayon * U * echelle * GAZ_AMPLEUR);
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, avecAlpha(gaz, Math.min(0.5, b.alpha * GAZ_DENSITE)));
    d.addColorStop(1, avecAlpha(gaz, 0));
    g.fillStyle = d;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const noms = new Set<string>();
  let nb = 0;
  if (avecRochers) {
    const mat = materiauxDe(f);
    const [sx, sy] = ecran(0, 0);
    for (const a of asteroidesDeNuage(f, plan)) {
      const [x, y] = ecran(a.x, a.y);
      const nom = mat[a.m]?.[0] ?? 'roche';
      noms.add(nom);
      const n = a.sommets.length;
      const pts = a.sommets.map((s, k) => [x + Math.cos((2 * Math.PI * k) / n) * a.r * s, y + Math.sin((2 * Math.PI * k) / n) * a.r * s] as const);
      g.globalAlpha = 0.9;
      g.fillStyle = couleurMateriau(nom, j);
      g.beginPath();
      pts.forEach(([px, py], k) => (k === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
      g.closePath(); g.fill();
      // A thin lit edge on the side that faces the star.
      const vers = Math.atan2(sy - y, sx - x);
      g.strokeStyle = j.etoile; g.lineWidth = 0.6; g.globalAlpha = 0.5;
      for (let k = 0; k < n; k++) {
        const milieu = (2 * Math.PI * (k + 0.5)) / n;
        if (Math.cos(milieu - vers) < 0.5) continue;
        const [ax, ay] = pts[k]!; const [bx, by] = pts[(k + 1) % n]!;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      }
      g.globalAlpha = 1;
      nb++;
    }
  }
  return { bouffees: bouffees.length, asteroides: nb, materiaux: [...noms].sort() };
}
