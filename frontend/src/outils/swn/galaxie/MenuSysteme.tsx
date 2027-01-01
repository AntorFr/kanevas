import { Anchor, CircleDashed, Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { useConnexionPerdue } from '../../../api';
import type { EntreeMenu } from '../../../ui';
import { DialogueRayon, useEdition } from './Edition';

/**
 * The lines of the system's writes (E-23), for the frame's « Commandes » in « Éditer » (AD-cartes-rendu-1): « Ajouter un astre… »,
 * « Ajouter une zone… », « Ajouter un élément… », « Rayon de transition… » and, for a drawn system, « Ancrer ce système ». None for a
 * reader who cannot write; `dialogue` is the radius dialog the page draws when its line was chosen.
 */
export function useEntreesSysteme({ onAjouterAstre, onAjouterZone, onAjouterElement }: { onAjouterAstre: () => void; onAjouterZone: () => void; onAjouterElement: () => void }): { entrees: EntreeMenu[]; dialogue: ReactNode } {
  const { peutEcrire, interieur, ancrer } = useEdition();
  const perdue = useConnexionPerdue();
  const [rayon, setRayon] = useState(false);
  if (!peutEcrire) return { entrees: [], dialogue: null };
  const entrees: EntreeMenu[] = [
    ...(interieur.etat === 'tire' ? [{ libelle: 'Ancrer ce système', icone: Anchor, impossible: perdue, onChoisir: () => void ancrer() }] : []),
    { libelle: 'Ajouter un astre…', icone: Plus, impossible: perdue, onChoisir: onAjouterAstre },
    { libelle: 'Ajouter une zone…', icone: Plus, impossible: perdue, onChoisir: onAjouterZone },
    { libelle: 'Ajouter un élément…', icone: Plus, impossible: perdue, onChoisir: onAjouterElement },
    { separateur: true },
    { libelle: 'Rayon de transition…', icone: CircleDashed, impossible: perdue, onChoisir: () => setRayon(true) },
  ];
  return { entrees, dialogue: rayon ? <DialogueRayon onFermer={() => setRayon(false)} /> : null };
}
