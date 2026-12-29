import { useState } from 'react';

import { ErreurApi } from '../../../api';

/** What a dialog of E-45 shows when its write failed (docs/ecrans.md « E-45 managed », States). */
export interface Echec {
  texte: string;
  /** The field the text belongs under (`invalide`), else the text is the dialog's `Alerte`. */
  champ?: string;
  /** « Recharger » (the character changed meanwhile) or « Réessayer » (offline). */
  action?: 'recharger' | 'reessayer';
}

const SOUS_CHAMP: Record<string, string> = {
  nom: 'Entre 1 et 80 caractères.',
  notes: '10 000 caractères au plus.',
};

/** The refusal of any gesture that recalculates while the catalogue has no level progression (AD-personnages-progression-3). */
export const sansProgression = (e: unknown): boolean => e instanceof ErreurApi && e.code === 'progression_absente';

/** The words of a refused or failed write, by status and code. A 404 (`introuvable`) and a missing progression are reported apart: the page says so. */
export function echecDe(e: unknown): Echec | 'introuvable' | 'progression' {
  if (!(e instanceof ErreurApi)) return { texte: 'Impossible d’enregistrer.' };
  if (sansProgression(e)) return 'progression';
  if (e.statut === 404) return 'introuvable';
  if (e.statut === 0) return { texte: 'Connexion perdue — rien n’a été enregistré.', action: 'reessayer' };
  if (e.statut === 403) return { texte: 'Vous ne pouvez pas modifier ce personnage.' };
  if (e.statut === 409 && e.code === 'fiche_deja_liee') return { texte: 'Cette fiche est déjà reliée à un autre personnage.' };
  if (e.statut === 409) return { texte: 'Cette fiche a changé', action: 'recharger' };
  if (e.statut === 413) return { texte: e.message, champ: 'portrait' };
  const champ = typeof e.details?.champ === 'string' ? e.details.champ : undefined;
  if (e.code === 'pas_une_image') return { texte: 'Ce fichier n’est pas une image.', champ: 'portrait' };
  if (champ && SOUS_CHAMP[champ]) return { texte: SOUS_CHAMP[champ]!, champ };
  if (champ === 'ajout') return { texte: e.message, champ };
  return { texte: 'Impossible d’enregistrer.' };
}

/** One dialog's write: busy while in flight, the failure kept for the dialog to show. */
export function useSoumission(surIntrouvable: () => void, onRelire: () => void) {
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<Echec | null>(null);
  async function lancer(fn: () => Promise<void>): Promise<boolean> {
    setEnCours(true);
    setEchec(null);
    try {
      await fn();
      return true;
    } catch (e) {
      const r = echecDe(e);
      if (r === 'introuvable') surIntrouvable();
      else if (r === 'progression') onRelire();
      else setEchec(r);
      return false;
    } finally {
      setEnCours(false);
    }
  }
  return { enCours, echec, setEchec, lancer };
}
