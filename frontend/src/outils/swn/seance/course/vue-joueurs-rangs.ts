// What the players' screen writes of a race, line by line, from the view the module makes. Pure.
import type { VueCourse } from '../../../../../../src/outils/swn/seance/course';

/** One line of what is shown: the place, who, and the number at the right. */
export interface RangPublic { cle: string; place: number; nom: string; aNous: boolean; points: number; gain: number | null }

/** The ranking, or, once every roll is made, the arrival of the stage with what each place gives. */
export function rangsDe(v: VueCourse): { titre: string; rangs: RangPublic[] } {
  const par = new Map(v.classement.map((x) => [x.cle, x]));
  if (v.arrivee !== null) {
    return { titre: 'Arrivée', rangs: v.arrivee.flatMap(({ cle, gain }, i) => { const x = par.get(cle); return x ? [{ cle, place: i + 1, nom: x.nom, aNous: x.a_nous, points: x.points, gain }] : []; }) };
  }
  return { titre: v.chauffe ? 'Tour de chauffe' : 'Classement', rangs: v.classement.map((x, i) => ({ cle: x.cle, place: i + 1, nom: x.nom, aNous: x.a_nous, points: x.points, gain: null })) };
}
