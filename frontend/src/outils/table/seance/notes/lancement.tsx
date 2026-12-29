import { useState, type ReactNode } from 'react';

import type { MiseEnPlace } from '../../../../../../src/outils/table/seance/types-fil';
import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import type { SceneJouee } from '../donnees/port';
import { QuestionTable, ToucheTable } from '../ui';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { direMiseEnPlace, imageMontree, imageDe, aConfirmer, type ImageNote } from './modele';

/**
 * Launches a scene: ONE command, whose entry carries its whole setting (picture, sounds, counters), so that one undo takes
 * all of it back. The scene is then read in the notes. A setting that would show a surprise asks first, and offers the
 * launch that leaves the players' screen alone. `question` is drawn by the caller, over the centre.
 */
export function useLancement(): { lancer: (scene: SceneJouee, mode?: MiseEnPlace) => void; question: ReactNode } {
  const { preparation, fil } = useSeance();
  const { allerA, fermer } = useCoquille();
  const { tenue } = useMemoireNotes();
  const { faireUneFois } = useGestesNotes();
  const [demande, setDemande] = useState<{ scene: SceneJouee; image: ImageNote } | null>(null);

  const partir = async (scene: SceneJouee, mode: MiseEnPlace) => {
    setDemande(null);
    const r = await faireUneFois(`Scène lancée : ${scene.titre}.`, commandeFil('lancer', { scene: scene.cle, mise_en_place: mode }));
    if (!r) return;
    tenue.changer({ consultee: null, retour: null, reponse: null });
    allerA('notes');
    fermer();
  };
  const lancer = (scene: SceneJouee, mode: MiseEnPlace = 'tout') => {
    const { surprise } = direMiseEnPlace(preparation, fil.etat, scene);
    if (mode === 'tout' && surprise) setDemande({ scene, image: surprise });
    else void partir(scene, mode);
  };
  return {
    lancer,
    question: demande && (
      <QuestionTable
        titre="Cette scène montre une image surprise" onFermer={() => setDemande(null)}
        actions={<>
          <ToucheTable onClick={() => void partir(demande.scene, 'sans_ecran')}>Lancer sans l’écran</ToucheTable>
          <ToucheTable variante="principal" onClick={() => void partir(demande.scene, 'tout')}>Lancer et montrer</ToucheTable>
        </>}
      >
        « {demande.image.titre} » apparaît tout de suite sur l’écran des joueurs.
      </QuestionTable>
    ),
  };
}

/** Shows a picture on the players' screen, or takes it off; a surprise nobody has seen asks first. */
export function useMontrer(): { montrer: (cle: string, depuis?: string) => void; question: ReactNode } {
  const { preparation, fil } = useSeance();
  const { faire } = useGestesNotes();
  const [demande, setDemande] = useState<ImageNote | null>(null);
  const partir = (image: ImageNote) => {
    setDemande(null);
    void faire(`Montré aux joueurs : ${image.titre}.`, commandeFil('montrer', { vue: { genre: 'image', image: image.fichier, titre: image.titre } }));
  };
  return {
    montrer: (cle, depuis) => {
      const image = imageDe(preparation, cle, depuis);
      if (imageMontree(image, fil.etat)) void faire('L’écran des joueurs est masqué.', commandeFil('masquer', {}));
      else if (aConfirmer(image, fil.etat)) setDemande(image);
      else partir(image);
    },
    question: demande && (
      <QuestionTable
        titre="Montrer cette image aux joueurs ?" onFermer={() => setDemande(null)}
        actions={<>
          <ToucheTable onClick={() => setDemande(null)}>Pas maintenant</ToucheTable>
          <ToucheTable variante="principal" onClick={() => partir(demande)}>Montrer</ToucheTable>
        </>}
      >
        « {demande.titre} » est gardée pour la surprise.
      </QuestionTable>
    ),
  };
}
