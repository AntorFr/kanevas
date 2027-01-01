import { useCoquille } from '../coquille/etat';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { PanneauTable } from '../ui';
import { AvisGeste } from './avis';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { numeroDe, scenesDe } from './modele';
import { PANNEAU_JET } from './panneau-jet';
import { TexteScene } from './texte';
import './notes.css';

/** The key of the panel of the whole text in the registry of the shell. */
export const PANNEAU_TEXTE = 'notes-texte';

/** The whole text of the scene that is read, as it was written: its rolls roll, its actions trigger. */
export default function PanneauTexte({ onFermer }: PropsPanneauSeance) {
  const { preparation, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const { consultee, tenue, avis } = useMemoireNotes();
  const { ouvert, faireUneFois } = useGestesNotes();
  const scenes = scenesDe(preparation);
  const scene = scenes.find((s) => s.cle === (consultee ?? fil.etat.scene)) ?? scenes[0];
  return (
    <PanneauTable titre={scene?.titre ?? 'Le texte entier'} sousTitre={scene && `Scène ${numeroDe(preparation, scene.cle)}, le texte entier`} largeur={760} onFermer={onFermer}>
      <TexteScene
        html={scene?.html ?? ''} ouvert={ouvert}
        onJet={(jet) => { tenue.changer({ jet: { jet } }); ouvrir(PANNEAU_JET); }}
        onAction={(cle, libelle) => void faireUneFois(`${libelle}.`, commandeFil('agir', { action: cle }))}
      />
      {avis && <AvisGeste />}
    </PanneauTable>
  );
}
