import { useCoquille } from '../../../table/seance/coquille/etat';
import { course } from '../../../../../../src/outils/swn/seance/course';
import { Portrait } from '../../../table/seance/ui';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { Actions } from './actions';
import { Caisses } from './caisses';
import { Classement, Podium } from './classement';
import { MotEchec } from './commun';
import { FournisseurCourse, useCourse } from './contexte';
import { Jets } from './jets';
import { JournalDeCourse } from './journal';
import { courseMontree, coursesDe } from './lecture';
import { Liste } from './liste';
import { useMemoire } from './memoire';
import { Ordre } from './ordre';
import { Panneaux } from './panneaux';
import { Preparation } from './preparation';
import { Moments, Tete } from './tete';
import { ClassementPublic } from './vue-joueurs';
import './course.css';

/** What the moment of the race shows, beside the journal; before the start and at the end it takes the whole place. The order is there while the turn passes: the other moments have their own list, in the same order. */
function Corps() {
  const { etat: { phase } } = useCourse();
  if (phase === 'preparation') return <Preparation />;
  if (phase === 'fin') return <Podium />;
  return (
    <>
      {phase === 'actions' && <Ordre />}
      <div className="ts-crs-corps">
        <div className="ts-crs-moment">{phase === 'caisses' ? <Caisses /> : phase === 'actions' ? <Actions /> : phase === 'jets' ? <Jets /> : <Classement />}</div>
        <JournalDeCourse />
      </div>
    </>
  );
}
function Echec() {
  const { memoire: { echec, tenue } } = useCourse();
  return <MotEchec texte={echec} onFermer={() => tenue.changer({ echec: null })} />;
}

/** The screen of ONE race. `onListe`: how to see the others; absent when it is shown by itself. */
export function EcranCourse({ episode, onListe }: { episode: string; onListe?: () => void }) {
  return (
    <FournisseurCourse episode={episode}>
      <div className="ts-crs">
        <Tete onListe={onListe} />
        <Echec />
        <Moments />
        <Corps />
      </div>
      <Panneaux />
    </FournisseurCourse>
  );
}

/** The race while the tablet is turned to the players: what the view of the players says, and nothing else. No key. */
export function CourseMontrable({ episode }: { episode: string }) {
  return <FournisseurCourse episode={episode}><Montrable /></FournisseurCourse>;
}
function Montrable() {
  const { etat, l, image } = useCourse();
  const vue = course.vue(etat, l) as Parameters<typeof ClassementPublic>[0]['vue'];
  return (
    <div className="ts-crs ts-crs-montrable">
      <h1>{vue.titre ?? 'Avant le départ'}</h1>
      <ClassementPublic vue={vue} image={(x) => <Portrait nom={x.nom} src={image(x.cle)} taille="plein" />} />
    </div>
  );
}

function Ecran() {
  const monde = useMonde();
  const { montrable } = useCoquille();
  const memoire = useMemoire();
  const montree = courseMontree(coursesDe(monde), memoire);
  if (montrable) return montree?.episode ? <CourseMontrable episode={montree.episode} /> : <div className="ts-crs" />;
  if (!montree?.episode) return <Liste />;
  return <EcranCourse key={montree.episode} episode={montree.episode} onListe={() => memoire.tenue.changer({ liste: true, ouverte: null, panneau: null })} />;
}

/** The part « Course » of the game screen: the races of the scene, then the one that is run. */
export default function Course() {
  return <MondeDeLaSeance><Ecran /></MondeDeLaSeance>;
}
