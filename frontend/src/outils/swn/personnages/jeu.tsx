import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import { ErreurApi, appeler, lire } from '../../../api';
import { appliquer, etatAEnvoyer, type Geste } from './gestes-jeu';
import { texteErreur } from './format';
import { sansProgression } from './soumission';
import type { Jeu, VuePersonnage } from './types';

/** What the page says of a failed write or reload (E-45 « States of play »). */
export type Alea =
  | { k: 'conflit' }
  | { k: 'refus' }
  | { k: 'hors_ligne' }
  | { k: 'lecture'; texte: string };

export interface ContexteJeu {
  vue: VuePersonnage;
  /** The state of play shown: the last saved one plus the gestures still queued. */
  jeu: Jeu;
  /** False once a write was refused (404): the controls of play disappear. */
  jouable: boolean;
  alea: Alea | null;
  geste: (g: Geste) => void;
  recharger: () => void;
  reessayer: () => void;
  /** The view a gesture of the header's menus answered (kanevas-personnages-gerer): the page shows it at once. */
  adopter: (v: VuePersonnage) => void;
  /** A write of the level met a conflict or a refusal: the page says it where the writes of play do. */
  signaler: (a: Alea) => void;
}

const Ctx = createContext<ContexteJeu | null>(null);
export const useJeu = () => useContext(Ctx);
export const FournisseurJeu = ({ valeur, children }: { valeur: ContexteJeu; children: ReactNode }) => <Ctx.Provider value={valeur}>{children}</Ctx.Provider>;

/**
 * The gestures of play, one request at a time (AD-personnages-jouer-4): each computes the new whole state from the last one
 * shown, shows it at once and is sent in order with the `version_jeu` the previous answer returned. On a failure every queued
 * gesture is dropped and the values go back to the last saved state. Nothing is kept for later, nothing is stored in the browser.
 * A view without a sheet (`manque`), or a gesture refused for want of a level progression, is the page's to show.
 */
export function useGestes(universId: number, initiale: VuePersonnage, suffixe: string, page: { onManque: (v: VuePersonnage) => void; onRelire: () => void }) {
  const [vue, setVue] = useState(initiale);
  const [jeu, setJeu] = useState<Jeu>(initiale.etat_jeu);
  const [jouable, setJouable] = useState(true);
  const [alea, setAlea] = useState<Alea | null>(null);
  const sauve = useRef(initiale);
  const montre = useRef<Jeu>(initiale.etat_jeu);
  const file = useRef<Jeu[]>([]);
  const dernier = useRef<Jeu | null>(null);
  const enVol = useRef(false);
  const base = `/api/univers/${universId}/outils/swn/personnages/${initiale.id}`;
  const mode = suffixe;

  const montrer = (j: Jeu) => {
    montre.current = j;
    setJeu(j);
  };
  const versPage = useRef(page);
  versPage.current = page;
  // Play and level writes are answered in any order: an older answer never takes back what a newer one wrote.
  /** False when the view has no sheet to show: the page has taken it. */
  const prendre = (brute: VuePersonnage): boolean => {
    if (brute.manque) {
      versPage.current.onManque(brute);
      return false;
    }
    const s = sauve.current;
    const v = brute.version < s.version ? { ...s, version_jeu: brute.version_jeu, etat_jeu: brute.etat_jeu }
      : brute.version_jeu < s.version_jeu ? { ...brute, version_jeu: s.version_jeu, etat_jeu: s.etat_jeu } : brute;
    sauve.current = v;
    setVue(v);
    return true;
  };

  const pomper = useCallback(async () => {
    if (enVol.current) return;
    enVol.current = true;
    try {
      while (file.current.length > 0) {
        const etat = file.current[0]!;
        try {
          const v = await appeler<VuePersonnage>('PUT', `${base}/jeu${mode}`, { version_jeu: sauve.current.version_jeu, etat_jeu: etatAEnvoyer(etat) });
          file.current.shift();
          if (!prendre(v)) file.current = [];
          else if (file.current.length === 0) montrer(v.etat_jeu);
        } catch (e) {
          file.current = [];
          montrer(sauve.current.etat_jeu);
          if (sansProgression(e)) versPage.current.onRelire();
          else if (e instanceof ErreurApi && e.statut === 409) setAlea({ k: 'conflit' });
          else if (e instanceof ErreurApi && e.statut === 404) {
            setAlea({ k: 'refus' });
            setJouable(false);
          } else setAlea({ k: 'hors_ligne' });
        }
      }
    } finally {
      enVol.current = false;
    }
  }, [base, mode]);

  const envoyer = useCallback((etat: Jeu) => {
    dernier.current = etat;
    montrer(etat);
    file.current.push(etat);
    void pomper();
  }, [pomper]);

  const geste = useCallback((g: Geste) => {
    setAlea((a) => (a?.k === 'hors_ligne' || a?.k === 'conflit' ? a : null));
    envoyer(appliquer(sauve.current.fiche, montre.current, g));
  }, [envoyer]);

  /** « Réessayer »: the last gesture again, at the person's tap only. */
  const reessayer = useCallback(() => {
    const d = dernier.current;
    setAlea(null);
    if (d) envoyer(d);
  }, [envoyer]);

  /** « Recharger »: the page stays displayed until the answer; a failure shows the reading states in the alert's place. */
  const recharger = useCallback(() => {
    lire<VuePersonnage>(`${base}${mode}`).then(
      (v) => {
        if (!prendre(v)) return;
        montrer(v.etat_jeu);
        setAlea(null);
      },
      (e: unknown) => {
        if (e instanceof ErreurApi && e.statut === 404) {
          setAlea({ k: 'refus' });
          setJouable(false);
        } else setAlea({ k: 'lecture', texte: texteErreur(e, 'Impossible de calculer ce personnage.') });
      },
    );
  }, [base, mode]);

  /** The saved view is replaced; the state of play shown follows it unless gestures of play are still queued. */
  const adopter = useCallback((v: VuePersonnage) => {
    if (prendre(v) && file.current.length === 0) montrer(sauve.current.etat_jeu);
  }, []);

  const signaler = useCallback((a: Alea) => {
    setAlea(a);
    if (a.k === 'refus') setJouable(false);
  }, []);

  return useMemo<ContexteJeu>(() => ({ vue, jeu, jouable, alea, geste, recharger, reessayer, adopter, signaler }), [vue, jeu, jouable, alea, geste, recharger, reessayer, adopter, signaler]);
}
