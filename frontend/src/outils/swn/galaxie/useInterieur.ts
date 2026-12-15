import { useEffect, useState } from 'react';

import { ErreurApi, lire } from '../../../api';
import type { InterieurSysteme } from './types';

export type LectureInterieur =
  | { etat: 'chargement'; interieur: null }
  | { etat: 'pret'; interieur: InterieurSysteme }
  /** 404: unknown, hidden or foreign hexagon: the same answer for all three (AD-rendu-4). */
  | { etat: 'introuvable'; interieur: null }
  | { etat: 'erreur'; interieur: null };

const CHARGEMENT: LectureInterieur = { etat: 'chargement', interieur: null };

/**
 * The browser's one read of `…/interieur/:q/:r` for a portrait, a panel or a card (AD-apercus-1): one request per hexagon,
 * the latest wins (a hexagon changed or a component unmounted drops the earlier answer). `base` is `…/galaxies/:gid`,
 * `suffixe` `?mode=joueur` or empty.
 */
export function useInterieur(base: string, q: number, r: number, suffixe: string): LectureInterieur {
  const cle = `${base}|${q}|${r}|${suffixe}`;
  const [lecture, setLecture] = useState<{ cle: string; valeur: LectureInterieur }>({ cle, valeur: CHARGEMENT });
  useEffect(() => {
    let courant = true;
    setLecture({ cle, valeur: CHARGEMENT });
    lire<InterieurSysteme>(`${base}/interieur/${q}/${r}${suffixe}`).then(
      (interieur) => { if (courant) setLecture({ cle, valeur: { etat: 'pret', interieur } }); },
      (e: unknown) => { if (courant) setLecture({ cle, valeur: { etat: e instanceof ErreurApi && e.statut === 404 ? 'introuvable' : 'erreur', interieur: null } }); },
    );
    return () => { courant = false; };
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  // An answer of another hexagon is never shown for this one while its own request is out.
  return lecture.cle === cle ? lecture.valeur : CHARGEMENT;
}
