// The 3D view of a planet or a moon (carte-allure): what the projector reads from the core's maps (`dessiner_cartes`) and the
// orbiting camera round the body. Pure: no WebGL here (`vue-3d-gl.ts` draws), so it is tested in Node.

/** What the core says about a body's maps: how to light them as its pictures are lit (`corps::cartes_sous`). Directions and
 *  colours are in the frame of the photograph's view, where the camera starts (+z toward the viewer, +y up). */
export interface Parametres3D {
  cote: number;
  /** The body's turn, rows of the matrix that takes the body's frame to the view's. */
  r: [number[], number[], number[]];
  lumiere: { dir: number[]; couleur: number[] };
  ambiant: number;
  enveloppe: number;
  /** The clouds' colour. */
  ciel: number[];
  brume: number[] | null;
  halo: { force: number; couleur: number[]; epaisseur: number; bord: number } | null;
  anneau: { ri: number; ro: number; opacite: number } | null;
  /** The plumes of its geysers (at most eight), in the body's frame: vent, direction of the jet, height and width in radii,
   *  density. */
  panaches?: { base: number[]; dir: number[]; haut: number; larg: number; force: number }[];
}

/** The maps of one body: the four cube maps (ground and shine; slope and clouds; light given and crystals; night light), six faces each in
 *  WebGL's order, and the ring's samples. Views into the core's bytes, nothing copied. */
export interface Cartes3D {
  parametres: Parametres3D;
  cote: number;
  /** `cubes[carte][face]`: `cote² × 4` bytes. */
  cubes: Uint8Array[][];
  anneau: Uint8Array;
}

/** How many samples of the ring the core gives (`corps::ECHANTILLONS_ANNEAU`). */
export const ECHANTILLONS_ANNEAU = 1024;

/** Reads the core's answer: a JSON header (its length on four little-endian bytes), then the maps. Throws on a truncated answer. */
export function lireCartes(octets: Uint8Array): Cartes3D {
  if (octets.byteLength < 4) throw new Error('cartes tronquées');
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const lg = vue.getUint32(0, true);
  const parametres = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + lg))) as Parametres3D;
  const n = parametres.cote;
  const face = n * n * 4;
  const debut = 4 + lg;
  if (octets.byteLength !== debut + 4 * 6 * face + ECHANTILLONS_ANNEAU * 4) throw new Error('cartes tronquées');
  const cubes = [0, 1, 2, 3].map((k) => [0, 1, 2, 3, 4, 5].map((f) => octets.subarray(debut + (k * 6 + f) * face, debut + (k * 6 + f + 1) * face)));
  const anneau = octets.subarray(debut + 24 * face);
  return { parametres, cote: n, cubes, anneau };
}

export type V3 = [number, number, number];

/** The core's turn (three rows) as the nine floats WebGL's `mat3` reads, column by column: the matrix takes the body's frame to the view's. */
export function colonnes(r: readonly (readonly number[])[]): number[] {
  return [r[0]![0]!, r[1]![0]!, r[2]![0]!, r[0]![1]!, r[1]![1]!, r[2]![1]!, r[0]![2]!, r[1]![2]!, r[2]![2]!];
}

/** Where the camera is: turned by `lacet` about the vertical and `tangage` above the equator of the view, at `distance`
 *  (radii of the body) from its centre, looking at it. */
export interface Orbite {
  lacet: number;
  tangage: number;
  distance: number;
  /** What the camera looks at, in the scene's frame (the origin when absent), and the unit of `distance`: the radius of the
   *  body looked at (1 when absent). A moon's view looks at the moon, in its planet's scene. */
  centre?: V3;
  echelle?: number;
  /** The farthest `distance` of this orbit, when the scene sets it (a planet with many moons, `distanceMaxPlanete`). */
  max?: number;
}

/** The camera's place and frame in the view's frame: `avant` toward the body's centre, `droite` and `haut` the screen's axes. */
export interface Camera { position: V3; avant: V3; droite: V3; haut: V3 }

/** The vertical field of view (radians). */
export const CHAMP = (35 * Math.PI) / 180;
/** The nearest the camera comes, in radii of the body looked at. */
export const DISTANCE_MIN = 1.35;
/** The moons, in the planet's radii (settled on the before / after board, `docs/maquettes/e23-vue3d-planche.html`): the size
 *  against the planet's is kept between `RAYON_LUNE_MIN` (a small visible disc) and `RAYON_LUNE_MAX`; the first one sits at
 *  `LUNE_PREMIERE` (beyond the ring's edge by 1.5 at least), each gap to the next `LUNE_CROISSANCE` times the one before,
 *  the first being `LUNE_ECART`. */
export const RAYON_LUNE_MIN = 0.04;
export const RAYON_LUNE_MAX = 0.1;
export const LUNE_PREMIERE = 4;
export const LUNE_ECART = 2;
export const LUNE_CROISSANCE = 1.6;
/** The most light a planet's shadow takes from its ring, the width of its penumbra (pixels) and the glow the ring's night
 *  side keeps of its lit side. Written into the shader's source by `vue-3d-gl.ts`. */
export const OMBRE_ANNEAU = 0.78;
export const PENOMBRE_ANNEAU = 3;
export const LUEUR_ANNEAU = 0.05;
/** The most moons the view holds at once: the atlas's bound (`MAX_LUNES` of `src/services/swn/atlas.ts`, a test reads both). Their
 *  maps ride in two texture arrays, so no texture unit limits them (AD-vue3d-lunes-1). */
export const LUNES_MAX = 24;
/** The side of a moon's maps in the view: small on the screen, it needs no more. */
export const COTE_LUNE_3D = 128;
/** The most moons the shader composes at one pixel: those the ray meets, the nearest. */
export const COUCHES_LUNES = 4;
/** A ring's outer edge is at most 3.5 radii (the core's bound). */
const RO_MAX = 3.5;

/** The distance of the moon of place `i` (0 the nearest) from the planet's centre, past `depart`. */
function distanceLune(i: number, depart: number): number {
  return depart + (LUNE_ECART * (Math.pow(LUNE_CROISSANCE, i) - 1)) / (LUNE_CROISSANCE - 1);
}
/** Where the first moon sits: `LUNE_PREMIERE`, or 1.5 radii beyond the ring's outer edge. */
function departLunes(anneau: { ro: number } | null | undefined): number {
  return Math.max(LUNE_PREMIERE, anneau ? anneau.ro + 1.5 : 0);
}

/** The farthest distance: the fourth moon of the widest ring still within the frame (a fixed rank, whatever `LUNES_MAX`). */
export const DISTANCE_MAX = (distanceLune(3, departLunes({ ro: RO_MAX })) + RAYON_LUNE_MAX) / (0.9 * Math.tan(CHAMP / 2));
/** The pitch stops short of the poles of the view, where the frame would turn over. */
export const TANGAGE_MAX = (85 * Math.PI) / 180;

/** The camera of an orbit: its place on the sphere of radius `distance × echelle` round `centre`, looking at `centre`, the screen's
 *  up kept toward +y (`tangage` stops short of the poles, `TANGAGE_MAX`). */
export function camera({ lacet, tangage, distance, centre, echelle }: Orbite): Camera {
  const c: V3 = centre ?? [0, 0, 0];
  const k = distance * (echelle ?? 1);
  const position: V3 = [c[0] + k * Math.cos(tangage) * Math.sin(lacet), c[1] + k * Math.sin(tangage), c[2] + k * Math.cos(tangage) * Math.cos(lacet)];
  const avant = norme([c[0] - position[0], c[1] - position[1], c[2] - position[2]]);
  const droite = norme(croix(avant, [0, 1, 0]));
  const haut = croix(droite, avant);
  return { position, avant, droite, haut };
}

/** The first distance: the body as large as in its photograph (0.33 of the height, 0.165 with a ring, the reference's radii). */
export function distanceInitiale(anneau: boolean): number {
  const part = anneau ? 0.165 : 0.33;
  const angle = Math.atan(2 * part * Math.tan(CHAMP / 2));
  return borner(1 / Math.sin(angle), DISTANCE_MIN, DISTANCE_MAX);
}

/** The orbit after a drag of `dx`, `dy` CSS pixels on a view `hauteur` high: a drag across the whole height turns half a turn. */
export function tourner(o: Orbite, dx: number, dy: number, hauteur: number): Orbite {
  const k = Math.PI / Math.max(1, hauteur);
  return { ...o, lacet: o.lacet - dx * k, tangage: borner(o.tangage + dy * k, -TANGAGE_MAX, TANGAGE_MAX) };
}

/** The orbit after a zoom by `facteur` (> 1 comes closer), its distance kept in [DISTANCE_MIN, DISTANCE_MAX]. */
export function approcher(o: Orbite, facteur: number): Orbite {
  return { ...o, distance: borner(o.distance / facteur, DISTANCE_MIN, o.max ?? distanceMax(o)) };
}

/** The farthest a moon's view goes, in moon radii: 30, or 1.5 planet radii short of the planet (`(a − 1.5) / r`, `a` the moon's
 *  distance to the planet's centre), or half way to the planet (`a / 2r`, so the camera is always nearer the moon than the planet). */
export function distanceMaxLune(centre: V3, rayon: number): number {
  const a = Math.hypot(centre[0], centre[1], centre[2]);
  return Math.max(DISTANCE_MIN, Math.min(30, (a - 1.5) / rayon, (0.999 * a) / (2 * rayon)));
}
/** The farthest a planet's view goes: `DISTANCE_MAX`, or what frames the farthest moon placed (centre `a`, radius `r`). */
export function distanceMaxPlanete(places: readonly { centre: V3; rayon: number }[]): number {
  let m = DISTANCE_MAX;
  for (const l of places) m = Math.max(m, (Math.hypot(l.centre[0], l.centre[1], l.centre[2]) + l.rayon) / (0.9 * Math.tan(CHAMP / 2)));
  return m;
}
/** The farthest distance of an orbit: a moon's own bound when it looks at a moon, else the planet view's. */
function distanceMax(o: Orbite): number {
  return o.centre && o.echelle ? distanceMaxLune(o.centre, o.echelle) : DISTANCE_MAX;
}

/** Where `p` falls on the screen of `cam` (−1 to 1, x in half widths, y up), or null behind the camera. */
function projeter(cam: Camera, p: V3, aspect: number): [number, number] | null {
  const m: V3 = [p[0] - cam.position[0], p[1] - cam.position[1], p[2] - cam.position[2]];
  const z = m[0] * cam.avant[0] + m[1] * cam.avant[1] + m[2] * cam.avant[2];
  if (z <= 1e-9) return null;
  const t = Math.tan(CHAMP / 2);
  return [(m[0] * cam.droite[0] + m[1] * cam.droite[1] + m[2] * cam.droite[2]) / (z * t * aspect), (m[0] * cam.haut[0] + m[1] * cam.haut[1] + m[2] * cam.haut[2]) / (z * t)];
}

/** The first pose of a moon's view (AD-vue3d-lunes-3): the camera `distanceInitiale(false)` moon radii from the moon (kept within
 *  `distanceMaxLune`), as a body alone is first seen, so the moon is as large as any body at its start and its planet as small as
 *  its orbit is far. Only the lacet and the tangage are searched (a few steps of Newton) to put the planet's centre near (0.5, −0.5)
 *  of the frame, in half widths and half heights. Farther than 0.05 from it after the search, the camera goes on the outer side of
 *  the moon: the lacet and the tangage of the moon's direction seen from the planet. */
export function poseLune(centre: V3, rayon: number, aspect = 4 / 3): Orbite {
  const a = Math.hypot(centre[0], centre[1], centre[2]);
  const distance = borner(distanceInitiale(false), DISTANCE_MIN, distanceMaxLune(centre, rayon));
  const pose = (lacet: number, tangage: number): Orbite => ({ lacet, tangage: borner(tangage, -TANGAGE_MAX, TANGAGE_MAX), distance, centre, echelle: rayon });
  const u: V3 = a > 0 ? [centre[0] / a, centre[1] / a, centre[2] / a] : [0, 0, 1];
  const exterieur = pose(Math.atan2(u[0], u[2]), Math.asin(borner(u[1], -1, 1)));
  let { lacet, tangage } = exterieur;
  const ecart = (l: number, t: number): [number, number] => {
    const q = projeter(camera(pose(l, t)), [0, 0, 0], aspect);
    return q ? [q[0] - 0.5, q[1] + 0.5] : [10, 10];
  };
  for (let i = 0; i < 24; i++) {
    const [ex, ey] = ecart(lacet, tangage);
    const h = 1e-4;
    const [lx, ly] = ecart(lacet + h, tangage);
    const [tx, ty] = ecart(lacet, tangage + h);
    const j = [[(lx - ex) / h, (tx - ex) / h], [(ly - ey) / h, (ty - ey) / h]] as const;
    const det = j[0][0] * j[1][1] - j[0][1] * j[1][0];
    if (Math.abs(det) > 1e-12) {
      const dl = (j[1][1] * ex - j[0][1] * ey) / det;
      const dt = (-j[1][0] * ex + j[0][0] * ey) / det;
      const pas = Math.min(1, 0.3 / (Math.hypot(dl, dt) || 1));
      lacet -= dl * pas;
      tangage = borner(tangage - dt * pas, -TANGAGE_MAX, TANGAGE_MAX);
    }
  }
  const [rx, ry] = ecart(lacet, tangage);
  return Math.hypot(rx, ry) > 0.05 ? exterieur : pose(lacet, tangage);
}

/** The seed of the sky round a body: its input, hashed (FNV-1a), so one body always shows the same sky. */
export function graineCiel(entree: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < entree.length; i++) {
    h ^= entree.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** A moon of the planet shown in 3D: its maps' input, its rank round the planet (its `orbite` when positive, else its rank
 *  among the planet's moons), its bearing (`heure`) and its size on the map. */
export interface Lune3D { entree: string; rang: number; heure: number; taille: number }

/** Where the moons sit round the planet, in its radii: in the plane of its equator (the ring's), at their bearing, from
 *  `LUNE_PREMIERE` out with gaps growing (`LUNE_ECART`, `LUNE_CROISSANCE`); each its size against the planet's, between
 *  `RAYON_LUNE_MIN` and `RAYON_LUNE_MAX`. All of them, nearest first. */
export function placerLunes(p: Parametres3D, tailleMere: number, lunes: readonly Lune3D[]): { centre: V3; rayon: number }[] {
  const axe = norme([p.r[0]![1]!, p.r[1]![1]!, p.r[2]![1]!]);
  const e1 = norme(Math.abs(axe[2]) < 0.9 ? croix(axe, [0, 0, 1]) : croix(axe, [1, 0, 0]));
  const e2 = croix(axe, e1);
  const depart = departLunes(p.anneau);
  return [...lunes].sort((a, b) => a.rang - b.rang).map((l, i) => {
    const rayon = borner(tailleMere > 0 ? l.taille / tailleMere : RAYON_LUNE_MAX, RAYON_LUNE_MIN, RAYON_LUNE_MAX);
    const a = distanceLune(i, depart);
    const t = (l.heure / 12) * 2 * Math.PI;
    const centre: V3 = [0, 1, 2].map((k) => a * (Math.cos(t) * e1[k]! + Math.sin(t) * e2[k]!)) as V3;
    return { centre, rayon };
  });
}

/** A moon's view (AD-vue3d-lunes-2): the moon seen (`corps`, the place at `indice` of the sorted places) and the other moons
 *  drawn with it, nearest the planet first, at most `LUNES_MAX` − 1. */
export function lunesDeScene<T extends { centre: V3; rayon: number }>(places: readonly T[], indice: number): { corps: T; autres: T[] } {
  const corps = places[indice]!;
  const d = (l: T) => Math.hypot(l.centre[0], l.centre[1], l.centre[2]);
  const autres = places.filter((_, i) => i !== indice).sort((a, b) => d(a) - d(b)).slice(0, LUNES_MAX - 1);
  return { corps, autres };
}

/** The first distance: `distanceInitiale`, backed off so that the nearest moon's edge is at 0.9 of the half height. */
export function distanceDepart(anneau: boolean, lunes: readonly { centre: V3; rayon: number }[]): number {
  const base = distanceInitiale(anneau);
  const l = lunes[0];
  if (!l) return base;
  const a = Math.hypot(l.centre[0], l.centre[1], l.centre[2]);
  return borner(Math.max(base, (a + l.rayon) / (0.9 * Math.tan(CHAMP / 2))), DISTANCE_MIN, DISTANCE_MAX);
}

/** The input of a body's maps: a planet or a moon, by its type, its size on the map (which scales its craters, AD-crateres-1) and
 *  its aspect (its mother has no place in the 3D view). */
export function entreeCartes(type: string, taille: number | undefined, aspect: Record<string, unknown> | undefined): string {
  return JSON.stringify({ type, taille, aspect: aspect ?? {} });
}

function borner(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}
function norme(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function croix(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
