// Whether a session has a race: what makes the tab « Course » appear. Apart, and without a rule nor a schema: the shell reads it
// when it opens, whatever the tab.
import type { SeanceOuverte } from '../../../table/seance/donnees/contexte';

/** The genre of the prepared element and the module of the episode bear the same name (`GENRE_COURSE`, `MODULE_COURSE`). */
export const CLE_COURSE = 'swn/course';

/** A race is prepared, or one was opened: undoing the preparation never takes the tab of a race under way. */
export function aUneCourse({ preparation, fil }: Pick<SeanceOuverte, 'preparation' | 'fil'>): boolean {
  return preparation.elements.some((e) => e.genre === CLE_COURSE) || Object.values(fil.etat.episodes).some((e) => e.module === CLE_COURSE);
}
