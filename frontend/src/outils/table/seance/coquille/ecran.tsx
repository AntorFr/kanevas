import { useCallback } from 'react';

import { FournisseurSeance, ouvrirAcces } from '../donnees/contexte';
import { accesAvecEcho } from '../donnees/echo';
import { Coquille } from './coquille';

/**
 * The game screen of one session, as `ecrans/seance-jeu.tsx` loads it: the provider that opens the access of the session
 * the address names, and the shell under it. `univers` is the universe as the address writes it (its id or its key).
 */
export default function EcranSeance({ univers, cible }: { univers: string; cible: string }) {
  // With an echo: the column plays once the one-shot sounds of the gestures sent from this screen (`donnees/echo.ts`).
  const ouvrir = useCallback(() => accesAvecEcho(ouvrirAcces({ univers, seance: cible })), [univers, cible]);
  return (
    <FournisseurSeance ouvrir={ouvrir}>
      <Coquille univers={univers} cible={cible} />
    </FournisseurSeance>
  );
}
