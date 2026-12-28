import { Suspense, lazy, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { PageIntrouvable } from '../../../../ui';
import { accueilDeLaPage, type AccesAccueil } from '../donnees/accueil';
import type { SortieSon } from '../donnees/port';
import { CHEMIN_SEANCE_JEU } from '../modes';
import { Accueil, type PanneauAccueil } from './accueil';
import { Descendre } from './descendre';
import type { SeanceAccueil } from './seance';
import { PanneauVolume } from './volume';

/** The take-away, a page of its own weight: requested when it is opened. */
const Emporter = lazy(() => import('../emporter/ecran'));

const sansAbonnement = () => () => {};
const rien = () => null;

/** The home on an access of the caller, who closes it. It keeps nothing but which panel is open. */
export function AccueilBranche({ acces, sortie = null, onOuvrir, onEmporter }: { acces: AccesAccueil; sortie?: SortieSon | null; onOuvrir: (s: SeanceAccueil) => void; onEmporter?: () => void }) {
  const etat = useSyncExternalStore(acces.abonner, acces.etat, acces.etat);
  const son = useSyncExternalStore(sortie?.abonner ?? sansAbonnement, sortie?.etat ?? rien, sortie?.etat ?? rien);
  const [ouvert, setOuvert] = useState<PanneauAccueil | null>(null);
  const fermer = useCallback(() => setOuvert(null), []);
  return (
    <Accueil
      etat={etat} son={son} adresseMedia={acces.adresseMedia} onOuvrir={onOuvrir} onRelire={() => void acces.relire()} onOublierDescente={acces.oublierDescente} onEmporter={onEmporter}
      ouvert={ouvert} onPanneau={(p) => setOuvert((o) => (o === p ? null : p))}
    >
      {ouvert === 'volume' && sortie && son && <PanneauVolume etat={son} sortie={sortie} onFermer={fermer} />}
      {ouvert === 'descendre' && <Descendre acces={acces} descente={etat.descente} onFermer={fermer} />}
    </Accueil>
  );
}

/** The address of a session of the device: there the universe is named by its id, the only name of it the device holds. */
export const adresseDeJeu = (s: Pick<SeanceAccueil, 'univers' | 'seance'>): string =>
  CHEMIN_SEANCE_JEU.replace(':id', String(s.univers)).replace(':cible', encodeURIComponent(s.seance));

/** The home on its own access, for the time it is shown: what the take-away changed is read again when it comes back. */
function AccueilSeul({ sortie, onOuvrir, onEmporter }: { sortie: SortieSon | null; onOuvrir: (s: SeanceAccueil) => void; onEmporter: () => void }) {
  const [acces, setAcces] = useState<AccesAccueil | null | undefined>(undefined);
  useEffect(() => {
    const a = accueilDeLaPage();
    setAcces(a);
    return () => a?.fermer();
  }, []);
  if (acces === undefined) return null;
  if (acces === null) return <PageIntrouvable />;
  return <AccueilBranche acces={acces} sortie={sortie} onOuvrir={onOuvrir} onEmporter={onEmporter} />;
}

/** The parameter of the address that opens the take-away over the home: « back » leaves it. */
export const PARAMETRE_EMPORTER = 'emporter';

/** The home as a screen of the page: in the app only. `sortie` is the sound of the device, handed by whoever holds it for the whole page. */
export default function EcranAccueil({ sortie = null }: { sortie?: SortieSon | null }) {
  const navigate = useNavigate();
  const [requete, setRequete] = useSearchParams();
  const ouvrir = (s: Pick<SeanceAccueil, 'univers' | 'seance'>): void => { void navigate(adresseDeJeu(s)); };
  if (requete.has(PARAMETRE_EMPORTER)) {
    return <Suspense fallback={null}><Emporter onOuvrir={ouvrir} onRetour={() => setRequete({}, { replace: true })} /></Suspense>;
  }
  return <AccueilSeul sortie={sortie} onOuvrir={ouvrir} onEmporter={() => setRequete({ [PARAMETRE_EMPORTER]: '' })} />;
}
