import { useSeance } from '../donnees/contexte';
import { commandeFil } from '../gestes';
import { useVueDuMj } from '../joueurs/apercu';
import { RegieTour } from '../ui';
import { useGestesRegie } from './gestes';
import { VUE_VIDE, momentDe, type CalqueDuMoment } from './modele';

/**
 * The block of the moment: the order of the episode under way shown to the players or not, and the alert. Each key lays a
 * layer or takes it off: it is its own way back. With nothing to offer the block is not there.
 */
export function BlocMoment() {
  const { preparation, fil } = useSeance();
  const { vue } = useVueDuMj();
  const g = useGestesRegie();
  const { initiative, alerte } = momentDe(preparation, fil.etat, vue ?? VUE_VIDE);
  const basculer = (c: CalqueDuMoment) => () => void g.jouer([commandeFil('calque', { calque: c.cle, pose: c.pose ? null : c.calque })]);
  return (
    <RegieTour
      initiative={initiative && { montree: initiative.pose, onBasculer: basculer(initiative) }}
      alerte={alerte && { sonne: alerte.pose, onBasculer: basculer(alerte) }}
    />
  );
}
