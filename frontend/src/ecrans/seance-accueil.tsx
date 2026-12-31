import { lazy, Suspense } from 'react';

import { CHEMIN_ACCUEIL_APP } from '../outils/table/seance/modes';
import type { Ecran } from '../registre';

// The home, its palette and its font are requested only where the app opens.
const Accueil = lazy(() => import('../outils/table/seance/regie/ecran-accueil'));

/**
 * The home of the app (`/table`): the sessions the device holds, outside the frame, on the model of `seance-affichage.tsx`.
 * It reads the device only, over the bridge of the app; in a browser it answers « Page introuvable. » and reads nothing.
 */
function SeanceAccueilEcran() {
  return (
    <div className="seance-accueil" data-ecran="seance-accueil">
      <Suspense fallback={null}>
        <Accueil />
      </Suspense>
    </div>
  );
}

export default { chemin: CHEMIN_ACCUEIL_APP, composant: SeanceAccueilEcran, nature: 'diffuser' } satisfies Ecran;
