// The race in play, as every piece of its screen reads it: what the rules read, and the gestures.
import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { courseDe, etapeDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { useJournal, type JournalUtilise } from '../../../table/seance/journal/crochets';
import { useMedia, useMonde, type MondeLu } from '../entites/monde';
import { duSocle, lancerPuis, surCourse } from './gestes';
import { etatCourse, imageDe, lectureDe } from './lecture';
import { useMemoire, type MemoireCourse, type TenueCourse } from './memoire';
import type { Course, GesteCourse } from './modele';

export interface CourseOuverte extends Course {
  /** The key of the episode. */
  cle: string;
  monde: MondeLu;
  journal: JournalUtilise;
  memoire: MemoireCourse & { tenue: TenueCourse };
  /** The race is closed: it is only read, and undoing its closing opens it again. */
  fini: boolean;
  /** The players' screen shows this race now. */
  montree: boolean;
  /** A gesture can be made now. */
  libre: boolean;
  /** Plays gestures, all or none. */
  jouer(gestes: GesteCourse | readonly GesteCourse[], plus?: { remplace?: string }): Promise<boolean>;
  /** Rolls in the place of a player, then says the total (`lancerPuis`). */
  lancer(formule: string, suite: (total: number) => GesteCourse, suit?: boolean): Promise<void>;
  /** Closes the race: the core does it, and undoing it opens it again. */
  finir(): Promise<boolean>;
  /** The address of the picture of a competitor, `null` when there is none. */
  image(concurrent: string): string | null;
}

const Contexte = createContext<CourseOuverte | null>(null);
export function useCourse(): CourseOuverte {
  const c = useContext(Contexte);
  if (!c) throw new Error('useCourse: outside FournisseurCourse.');
  return c;
}

/** Lays the race of an episode for what is under it; nothing when the episode has no state here. */
export function FournisseurCourse({ episode, children }: { episode: string; children: ReactNode }) {
  const { acces } = useSeance();
  const monde = useMonde();
  const journal = useJournal();
  const memoire = useMemoire();
  const media = useMedia();
  const etat = etatCourse(monde, episode);
  const lu = useMemo(() => {
    if (!etat) return null;
    const l = lectureDe(monde);
    const d = courseDe(l, etat.element);
    return { l, etat, d, e: etapeDe(d, etat.etape) };
  }, [monde, etat]);
  if (!lu) return null;
  const { tenue } = journal;
  const fini = monde.fil.episodes[episode]?.statut === 'fini';
  const effacer = () => { if (memoire.echec !== null) memoire.tenue.changer({ echec: null }); };
  const { vue } = monde.fil.ecran;
  const valeur: CourseOuverte = {
    ...lu, cle: episode, monde, journal, memoire, fini, montree: vue.genre === 'episode' && vue.episode === episode, libre: !fini && journal.fermee === null && !journal.occupe,
    jouer: (gestes, plus) => { effacer(); return tenue.jouer((Array.isArray(gestes) ? gestes as readonly GesteCourse[] : [gestes as GesteCourse]).map((x) => surCourse(episode, x, plus))); },
    lancer: async (formule, suite, suit) => { effacer(); memoire.tenue.changer({ echec: await lancerPuis(acces, tenue, episode, formule, suite, suit) }); },
    finir: () => { effacer(); return tenue.jouer([duSocle('episode_clore', { cle: episode })]); },
    image: (concurrent) => { const v = lu.etat.v[concurrent]; return v ? media(imageDe(monde, { ...v, cle: concurrent }, lu.d)) : null; },
  };
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}
