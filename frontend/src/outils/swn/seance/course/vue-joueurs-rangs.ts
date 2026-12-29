// What the players' screen writes of a race, line by line, from the view the module makes. Pure.
import type { VueCourse } from '../../../../../../src/outils/swn/seance/course';

/** One line of what is shown: the place, who, and the number at the right. `couleur`: which of the colours is the one of its ship. */
export interface RangPublic { cle: string; place: number; nom: string; aNous: boolean; points: number; gain: number | null; couleur: number }

/** How many colours there are (`--j-coque-0`… of the palette): as many as a race holds competitors. */
export const COULEURS = 10;

/** The ranking, or, once every roll is made, the arrival of the stage with what each place gives. */
export function rangsDe(v: VueCourse): { titre: string; rangs: RangPublic[] } {
  const rang = (x: VueCourse['classement'][number], i: number, gain: number | null): RangPublic =>
    ({ cle: x.cle, place: i + 1, nom: x.nom, aNous: x.a_nous, points: x.points, gain, couleur: x.couleur % COULEURS });
  const par = new Map(v.classement.map((x) => [x.cle, x]));
  if (v.arrivee !== null) return { titre: 'Arrivée', rangs: v.arrivee.flatMap(({ cle, gain }, i) => { const x = par.get(cle); return x ? [rang(x, i, gain)] : []; }) };
  return { titre: v.chauffe ? 'Tour de chauffe' : 'Classement', rangs: v.classement.map((x, i) => rang(x, i, null)) };
}

/** From this length on, a name is long: the ranking takes more room, and what a stage gave goes beside the name. */
const NOM_LONG = 12;
export const nomsLongs = (rangs: readonly RangPublic[]): boolean => rangs.some((x) => x.nom.length > NOM_LONG);

/** The box the track is drawn in. */
export const BOITE_TRACE = { l: 920, h: 200 } as const;
/** A point of the arc, from 0 (its left end) to 1. */
const surLArc = (t: number): { x: number; y: number } => ({ x: 30 + t * 860, y: 170 - Math.sin(t * Math.PI) * 92 });
const chemin = (a: number, b: number): string =>
  Array.from({ length: 41 }, (_, k) => { const { x, y } = surLArc(a + ((b - a) * k) / 40); return `${k ? 'L' : 'M'}${x.toFixed(0)} ${y.toFixed(0)}`; }).join('');

/** The track of the race: one mark a stage along an arc, what was run, what is left. `etape` is 0 before the start. */
export function traceDe(etape: number, sur: number): { marques: { n: number; x: number; y: number; ou: 'courue' | 'ici' | 'devant' }[]; couru: string | null; reste: string } {
  const marques = Array.from({ length: sur }, (_, i) => ({ n: i + 1, ...surLArc((i + 0.5) / sur), ou: i + 1 < etape ? 'courue' as const : i + 1 === etape ? 'ici' as const : 'devant' as const }));
  const c = etape === 0 ? 0 : (etape - 0.5) / sur;
  return { marques, couru: c === 0 ? null : chemin(0, c), reste: chemin(c, 1) };
}
