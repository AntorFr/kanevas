import { lazy, Suspense } from 'react';
import { useParams } from 'react-router-dom';

import { CHEMIN_SEANCE_AFFICHAGE } from '../outils/table/seance/modes';
import type { Ecran } from '../registre';

// The drawing, its palette and its font are requested only when a session is shown.
const Affichage = lazy(() => import('../outils/table/seance/joueurs/affichage'));

/**
 * The players' screen of a session (`…/outils/table/seance/:cible/affichage`): outside the frame, on the model of E-30
 * (`battlemap-affichage.tsx`). It has no provider of the frame: everything it shows is the view BUILT for the players
 * (`schemaVueTable`), received through the access of `outils/table/seance/donnees/port.ts`.
 */
function SeanceAffichageEcran() {
  const { id, cible } = useParams();
  return (
    <div className="seance-affichage" data-ecran="seance-affichage" data-seance={cible}>
      <Suspense fallback={null}>
        <Affichage univers={id ?? ''} cible={cible ?? ''} />
      </Suspense>
    </div>
  );
}

export default { chemin: CHEMIN_SEANCE_AFFICHAGE, composant: SeanceAffichageEcran, nature: 'diffuser' } satisfies Ecran;
