import '@fontsource/orbitron/700.css';
import { useCharge } from '../../../cadre-contexte';
import type { UniversListe } from '../../../types';
import type { PropsOutil } from '../../types';
import { Liste } from './Liste';
import { Page } from './Page';
import './personnages.css';
import './marque-regles.css';

/**
 * E-45 in reading (AD-personnages-socle-9): the list at `…/outils/swn/personnages`, a character at `…/personnages/:id`. Each reads
 * through the tool's routes; the guard of the routes decides, the screen filters nothing. The player's name on a row is shown to
 * a GM outside Player mode only.
 */
export default function Personnages({ universId, cible, suffixeMode }: PropsOutil) {
  const suffixe = suffixeMode ?? '';
  const [univers] = useCharge<UniversListe>(`/api/univers/${universId}`);
  const mj = univers.etat === 'ok' && univers.valeur.role === 'mj' && suffixe === '';
  if (cible !== undefined) return <Page key={cible} universId={universId} id={cible} suffixe={suffixe} mj={mj} />;
  return <Liste universId={universId} suffixe={suffixe} mj={mj} />;
}
