import type { ComponentType } from 'react';

import type { Evenement, TypeEvenement } from '../fil';
import { BlocCarte, BlocDirection, BlocLot } from './battlemap';
import { Ecriture } from './ecriture';
import { ImageAttachee } from './image-attachee';
import { Proposition } from './proposition';

export interface PropsBloc {
  evenement: Evenement;
  universId: number;
  /** Called before a link is followed (the panel closes on a phone). */
  surOuverture: () => void;
}

/**
 * The blocks under an answer, one line per event `type` (AD-76). Later slices (propositions,
 * images) add their line here without touching an existing block.
 */
export const blocs: Partial<Record<TypeEvenement, ComponentType<PropsBloc>>> = {
  fiche_creee: Ecriture,
  section_modifiee: Ecriture,
  section_completee: Ecriture,
  image_attachee: ImageAttachee,
  proposition_creee: Proposition,
  direction_ecrite: BlocDirection,
  lot_prepare: BlocLot,
  carte_composee: BlocCarte,
  son_ecrit: Ecriture,
  seance_ecrite: Ecriture,
};
