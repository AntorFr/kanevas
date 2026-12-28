import { useParams } from 'react-router-dom';

import { CHEMIN_SEANCE_JEU, MODES_SEANCE } from '../outils/table/seance/modes';
import type { Ecran } from '../registre';

/**
 * The game screen of a session (`…/outils/table/seance/:cible/jeu`): a surface, on the model of E-29 (`battlemap-jeu.tsx`).
 *
 * EMPTY for now: the shell of the game screen fills it. It reads nothing from the server by itself: in the app the page
 * plays without a connection, so the role, the universe and every datum of the session come through the access of
 * `outils/table/seance/donnees/port.ts`, never through `useCharge`.
 */
function SeanceJeuEcran() {
  const { cible } = useParams();
  return <div className="seance-jeu" data-ecran="seance-jeu" data-seance={cible} />;
}

export default { chemin: CHEMIN_SEANCE_JEU, composant: SeanceJeuEcran, nature: 'surface', outil: 'table/seance', modes: MODES_SEANCE } satisfies Ecran;
