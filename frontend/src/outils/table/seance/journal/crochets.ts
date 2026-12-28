// The journal as a part, a panel or the column of the game screen reads it: the store of its access, and why its keys are off.
import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { useEtatAcces, useSeance } from '../donnees/contexte';
import { raisonFermee } from './echecs';
import { aAnnuler, lieuDeScene, type LigneDite } from './lecture';
import { journalDe, type JournalTenu, type TenueJournal } from './tenue';

export interface JournalUtilise extends JournalTenu {
  tenue: TenueJournal;
  /** Why nothing can be written now; `null` when it can. */
  fermee: string | null;
  /** What the one key « Annuler » aims at. */
  dernier: ReturnType<typeof aAnnuler>;
  /** The title of the place of a line: its evening and its scene. */
  lieu: (l: LigneDite) => string;
}

/** Follows the journal of the open session while the caller is shown. */
export function useJournal(): JournalUtilise {
  const { acces, seance, preparation } = useSeance();
  const etat = useEtatAcces();
  const tenue = journalDe(acces);
  const tenu = useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire);
  const enLigne = etat.mode === 'serveur';
  const dernier = useMemo(() => aAnnuler(tenu.journal, { enLigne }), [tenu.journal, enLigne]);
  const lieu = useMemo(() => lieuDeScene(Object.fromEntries(preparation.scenes.map((s) => [s.cle, s.titre]))), [preparation.scenes]);
  return { ...tenu, tenue, fermee: raisonFermee(etat, seance), dernier, lieu };
}

/** Says that a journal is on the screen while the caller is: the brief message then leaves the way back to its key « Annuler ». */
export function useJournalVisible({ tenue }: Pick<JournalUtilise, 'tenue'>): void {
  useEffect(() => tenue.montrer(), [tenue]);
}
