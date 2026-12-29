// The block of the race in the right-hand column, under the players' screen: what they see of it, and what is announced to them. It
// is on the tab « Course » only, while a race is shown there; nothing it does leaves without a touch.
import { Megaphone } from 'lucide-react';

import { aDesResultats, montreDe, type VoirCourse } from '../../../../../../src/outils/swn/seance/course-regles';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { commandeFil } from '../../../table/seance/gestes';
import { SectionRegie, SegmentsTable, ToucheTable } from '../../../table/seance/ui';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { FournisseurCourse, useCourse } from './contexte';
import { surCourse } from './gestes';
import { courseMontree, coursesDe } from './lecture';
import { useMemoire } from './memoire';

/** The stage or its results; at the end the podium or the ranking. Nothing is chosen while the players see something else: a touch shows them the race. */
function Choix() {
  const { cle, etat, montree, monde: { fil }, journal, libre, memoire: { tenue, panneau } } = useCourse();
  const { calques } = fil.ecran;
  const fin = etat.phase === 'fin';
  const posee = Object.values(calques).some((x) => x.genre === 'annonce');
  const voir = (quoi: VoirCourse) => void journal.tenue.jouer([
    ...(montreDe(etat) === quoi ? [] : [surCourse(cle, { nom: 'voir', donnees: { quoi } })]),
    ...(montree ? [] : [commandeFil('montrer', { vue: { genre: 'episode', episode: cle } })]),
  ]);
  return (
    <SectionRegie nom="La course à l’écran des joueurs">
      <SegmentsTable<VoirCourse | ''> large ton="table" nom="À l’écran des joueurs" valeur={montree ? montreDe(etat) : ''} disabled={!libre} onChange={(quoi) => { if (quoi !== '') voir(quoi); }}
        options={[{ valeur: 'etape', libelle: fin ? 'Le podium' : 'L’étape' }, { valeur: 'resultats', libelle: fin ? 'Le classement' : 'Les résultats', desactive: !aDesResultats(etat) }]} />
      {(!fin || posee) && <ToucheTable variante="table" large icone={Megaphone} choisie={posee} ouverte={panneau?.t === 'annoncer'} onClick={() => tenue.changer({ panneau: panneau?.t === 'annoncer' ? null : { t: 'annoncer' } })}>Annoncer…</ToucheTable>}
    </SectionRegie>
  );
}

function Bloc() {
  const monde = useMonde();
  const memoire = useMemoire();
  const { onglet, montrable } = useCoquille();
  const montree = montrable || onglet !== 'course' ? null : courseMontree(coursesDe(monde), memoire);
  return montree?.episode ? <FournisseurCourse episode={montree.episode}><Choix /></FournisseurCourse> : null;
}

export default function BlocDeCourse() {
  return <MondeDeLaSeance><Bloc /></MondeDeLaSeance>;
}
