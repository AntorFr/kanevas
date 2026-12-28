import { useContext } from 'react';

import { ContexteCoquille } from '../../../table/seance/coquille/etat';
import type { PropsPanneau } from '../../../table/seance/modules';
import { MondeDeLaSeance } from '../entites/monde';
import { CourseMontrable, EcranCourse } from './course';

/** The panel of the module `swn/course`: the race of one episode, wherever the core shows it. */
export default function PanneauDeCourse({ espace }: PropsPanneau) {
  const episode = espace.slice('episode:'.length);
  const montrable = useContext(ContexteCoquille)?.montrable ?? false;
  return <MondeDeLaSeance>{montrable ? <CourseMontrable episode={episode} /> : <EcranCourse episode={episode} />}</MondeDeLaSeance>;
}
