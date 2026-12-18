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

/** Where the camera is: turned by `lacet` about the vertical and `tangage` above the equator of the view, at `distance`
 *  (radii of the body) from its centre, looking at it. */
export interface Orbite { lacet: number; tangage: number; distance: number }

/** The camera's place and frame in the view's frame: `avant` toward the body's centre, `droite` and `haut` the screen's axes. */
export interface Camera { position: V3; avant: V3; droite: V3; haut: V3 }

/** The vertical field of view (radians). */
export const CHAMP = (35 * Math.PI) / 180;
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
/** The most moons the view draws round a planet (two maps each, within WebGL2's sixteen texture units). */
export const LUNES_MAX = 4;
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

/** The farthest distance: the farthest moon of the widest ring still within the frame. */
export const DISTANCE_MAX = (distanceLune(LUNES_MAX - 1, departLunes({ ro: RO_MAX })) + RAYON_LUNE_MAX) / (0.9 * Math.tan(CHAMP / 2));
/** The pitch stops short of the poles of the view, where the frame would turn over. */
export const TANGAGE_MAX = (85 * Math.PI) / 180;

export function camera({ lacet, tangage, distance }: Orbite): Camera {
  const position: V3 = [distance * Math.cos(tangage) * Math.sin(lacet), distance * Math.sin(tangage), distance * Math.cos(tangage) * Math.cos(lacet)];
  const avant = norme([-position[0], -position[1], -position[2]]);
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
  return { ...o, distance: borner(o.distance / facteur, DISTANCE_MIN, DISTANCE_MAX) };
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
 *  `RAYON_LUNE_MIN` and `RAYON_LUNE_MAX`. The first `LUNES_MAX`, nearest first. */
export function placerLunes(p: Parametres3D, tailleMere: number, lunes: readonly Lune3D[]): { centre: V3; rayon: number }[] {
  const axe = norme([p.r[0]![1]!, p.r[1]![1]!, p.r[2]![1]!]);
  const e1 = norme(Math.abs(axe[2]) < 0.9 ? croix(axe, [0, 0, 1]) : croix(axe, [1, 0, 0]));
  const e2 = croix(axe, e1);
  const depart = departLunes(p.anneau);
  return [...lunes].sort((a, b) => a.rang - b.rang).slice(0, LUNES_MAX).map((l, i) => {
    const rayon = borner(tailleMere > 0 ? l.taille / tailleMere : RAYON_LUNE_MAX, RAYON_LUNE_MIN, RAYON_LUNE_MAX);
    const a = distanceLune(i, depart);
    const t = (l.heure / 12) * 2 * Math.PI;
    const centre: V3 = [0, 1, 2].map((k) => a * (Math.cos(t) * e1[k]! + Math.sin(t) * e2[k]!)) as V3;
    return { centre, rayon };
  });
}

/** The first distance: `distanceInitiale`, backed off so that the nearest moon's edge is at 0.9 of the half height. */
export function distanceDepart(anneau: boolean, lunes: readonly { centre: V3; rayon: number }[]): number {
  const base = distanceInitiale(anneau);
  const l = lunes[0];
  if (!l) return base;
  const a = Math.hypot(l.centre[0], l.centre[1], l.centre[2]);
  return borner(Math.max(base, (a + l.rayon) / (0.9 * Math.tan(CHAMP / 2))), DISTANCE_MIN, DISTANCE_MAX);
}

/** The input of a body's maps: a planet or a moon, by its type and aspect (its mother has no place in the 3D view). */
export function entreeCartes(type: string, aspect: Record<string, unknown> | undefined): string {
  return JSON.stringify({ type, aspect: aspect ?? {} });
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
