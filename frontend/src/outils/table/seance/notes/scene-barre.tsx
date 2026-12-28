import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import { SelecteurScene } from '../ui';
import { numeroDe } from './modele';

/** The key of the panel of the scenes in the registry of the shell. */
export const PANNEAU_SCENES = 'notes-scenes';

/** The left of the bar: the scene in play. Its title may give something away: nothing is drawn while the tablet is shown to the players. */
export default function SceneDeLaBarre() {
  const { preparation, fil } = useSeance();
  const { panneau, ouvrir, fermer, montrable } = useCoquille();
  if (montrable) return null;
  const scene = preparation.scenes.find((s) => s.cle === fil.etat.scene);
  const ouvert = panneau === PANNEAU_SCENES;
  const numero = scene && numeroDe(preparation, scene.cle);
  return (
    <SelecteurScene
      sceau={numero} statut={numero ? `Scène ${numero} en cours` : 'Aucune scène lancée'} titre={scene?.titre ?? 'Choisir une scène'}
      ouvert={ouvert} onToucher={() => (ouvert ? fermer() : ouvrir(PANNEAU_SCENES))}
    />
  );
}
