import type { GenreElementPage } from '../../../table/seance/modules';

/**
 * The genres of element the game system brings to the preparation, each with its form (session model § 7.5): the ground fight, the
 * space fight, the race. The schemas come with the form, on demand: the page of the sessions does not load them to list a genre.
 */
export const GENRES_ELEMENT: readonly GenreElementPage[] = [
  { genre: 'swn/rencontre', libelle: 'Combat au sol', forme: 1, charger: () => import('./rencontre').then((m) => m.RENCONTRE) },
  { genre: 'swn/engagement', libelle: 'Combat spatial', forme: 1, charger: () => import('./engagement').then((m) => m.ENGAGEMENT) },
  { genre: 'swn/course', libelle: 'Course', forme: 1, charger: () => import('./course').then((m) => m.COURSE) },
];

/** The rolls a text may cite: the skills of the characters' catalogue. */
export const jetsCitables = (univers: number): Promise<{ cle: string; nom: string }[]> => import('../catalogues/acces').then((m) => m.lireCompetences(univers));
