// The gestures of the column and of its panels. Each is ONE command, written through the store of the journal
// (`journal/tenue.ts`): what was done is then said once, by the banner of the journal, with the one key that takes it back;
// what was not written is said there too, wherever the GM is on the screen.
import { useMemo } from 'react';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { MiseEnPlace } from '../../../../../../src/outils/table/seance/types-fil';
import type { AccesSeance, SceneJouee } from '../donnees/port';
import { commandeFil } from '../gestes';
import { useJournal } from '../journal/crochets';
import { journalDe } from '../journal/tenue';
import type { ImageOfferte, SonOffert } from './modele';
import { regieDe } from './memoire';

/** Starts or stops a background or a music (the session asks for it or no longer does); plays a one-shot sound once. */
export const commandeSon = (s: Pick<SonOffert, 'cle' | 'lecture' | 'gain_db' | 'joue'>): CommandeEnvoyee =>
  commandeFil('son', { lecture: s.lecture, son: s.cle, ...(s.joue ? { actif: false } : { gain_db: s.gain_db }) });

/** Shows a picture to the players. */
export const commandeImage = (i: Pick<ImageOfferte, 'fichier' | 'titre'>): CommandeEnvoyee =>
  commandeFil('montrer', { vue: { genre: 'image', image: i.fichier, titre: i.titre } });

/**
 * Launches a scene from the column: ONE command, whose entry carries its whole setting, so that one undo takes all of it back.
 * The way back of THIS gesture is the block « Ensuite » of the column, for a few seconds: the banner of the journal says
 * nothing of it. Whether it was written; a failure is said by the banner.
 */
export async function enchainer(acces: AccesSeance, scene: Pick<SceneJouee, 'cle'>, mode: MiseEnPlace): Promise<boolean> {
  const memoire = regieDe(acces);
  memoire.demander(null);
  const ecrit = await journalDe(acces).ecrire([commandeFil('lancer', { scene: scene.cle, mise_en_place: mode })], { tu: true });
  const entree = ecrit?.entrees[0]?.entree;
  if (!entree) return false;
  if (entree.annulable !== 'jamais') memoire.noterEnchainee(entree.id, scene.cle);
  return true;
}

export interface GestesRegie {
  /** Plays commands as one gesture. Whether they were written. */
  jouer(commandes: readonly CommandeEnvoyee[]): Promise<boolean>;
  annuler(entree: string): Promise<boolean>;
  /** Why nothing can be written now (`null`: it can), and whether a gesture sent from here is on its way. */
  fermee: string | null;
  occupe: boolean;
}

/** The gestures of the column on the open session. */
export function useGestesRegie(): GestesRegie {
  const { tenue, fermee, occupe } = useJournal();
  return useMemo(() => ({ jouer: (c) => tenue.jouer(c), annuler: (id) => tenue.annuler(id), fermee, occupe }), [tenue, fermee, occupe]);
}
