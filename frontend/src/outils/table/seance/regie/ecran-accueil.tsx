import EcranAccueil from '../accueil/ecran';
import { sortieDeLaPage } from '../donnees/sortie-son';

/**
 * The home of the app as its address loads it (`ecrans/seance-accueil.tsx`): the home itself (`accueil/ecran.tsx`), handed the
 * ONE sound output of the page, so that it says what still plays after a session was left and sets the volumes of the device.
 * Outside the app there is no output and no home: the screen says « Page introuvable. » and reads nothing.
 */
export default function EcranAccueilDeLApp() {
  return <EcranAccueil sortie={sortieDeLaPage()} />;
}
