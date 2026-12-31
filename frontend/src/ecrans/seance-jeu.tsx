import { lazy, Suspense } from 'react';
import { useParams } from 'react-router-dom';

import { CHEMIN_SEANCE_JEU, MODES_SEANCE } from '../outils/table/seance/modes';
import type { Ecran } from '../registre';

// The shell, its palette and its font are requested only when a session is played.
const EcranSeance = lazy(() => import('../outils/table/seance/coquille/ecran'));

/**
 * The game screen of a session (`…/outils/table/seance/:cible/jeu`): a surface, on the model of E-29 (`battlemap-jeu.tsx`).
 *
 * It reads nothing from the server by itself: in the app the page plays without a connection, so the role, the universe and
 * every datum of the session come through the access of `outils/table/seance/donnees/port.ts`, which the provider under the
 * shell opens (`coquille/ecran.tsx`). The root says which screen it is and which session the address names; the shell is
 * drawn under it, and fills the surface of the frame.
 */
function SeanceJeuEcran() {
  const { id, cible } = useParams();
  return (
    <div className="seance-jeu" data-ecran="seance-jeu" data-seance={cible}>
      <Suspense fallback={null}>
        <EcranSeance key={`${id}/${cible}`} univers={String(id)} cible={String(cible)} />
      </Suspense>
    </div>
  );
}

export default { chemin: CHEMIN_SEANCE_JEU, composant: SeanceJeuEcran, nature: 'surface', outil: 'table/seance', modes: MODES_SEANCE } satisfies Ecran;
