import { useCallback, useEffect, useRef, useState } from 'react';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../../../api';
import type { ContexteJeu } from './jeu';
import { sansProgression } from './soumission';
import type { VuePersonnage } from './types';

/** One level action as the route takes it (AD-personnages-monter-4). */
export type ActionNiveau =
  | { geste: 'passer_niveau' | 'annuler_niveau' }
  | { geste: 'acheter' | 'annuler_achat'; type: 'attribut' | 'competence' | 'technique'; id: string }
  | { geste: 'choisir_talent'; id: string; niveau: number; competence?: string; competence_bonus?: string }
  | { geste: 'prendre_technique_gratuite' | 'retirer_technique_gratuite'; id: string }
  | { geste: 'poser_des_pv'; niveau: number; des: number[] }
  | { geste: 'poser_pv'; niveau: number; pv: number }
  | { geste: 'relancer'; jet: { type: 'pv_niveau'; niveau: number }; des: number[] };

/** The name of an action in flight, to mark its own control busy. */
export const cleAction = (a: ActionNiveau): string => ('type' in a ? `${a.geste}:${a.type}:${a.id}` : 'id' in a ? `${a.geste}:${a.id}` : a.geste);

/** What the banner says first of a write that failed; a conflict and a refusal are the page's. */
export type EchecNiveau = { k: 'module'; texte: string } | { k: 'serveur'; action: ActionNiveau };

/**
 * The writes of a level, one at a time (E-45 « States »), and whether the banner is open — in the page's memory only. It opens
 * after « Passer au niveau » or « Changer les choix », and on arrival when the last level has a step left. Nothing is kept to
 * send later: after a lost connection the person reads the view again, or waits for `online`.
 */
export function useNiveau(universId: number, jeu: ContexteJeu, suffixe: string, onRelire: () => void) {
  const { vue, adopter, signaler } = jeu;
  const [ouvert, setOuvert] = useState(() => vue.droits.monter && vue.options !== null && (vue.fiche.etapes ?? []).some((e) => !e.fait));
  const [enCours, setEnCours] = useState<string | null>(null);
  const [echec, setEchec] = useState<EchecNiveau | null>(null);
  /**
   * A write of the level got no answer. Only the `online` event or a read of the view that succeeds lifts it: the application's
   * probe of /healthz says the server answers, not that the character can be read (E-45 « States »).
   */
  const [coupe, setCoupe] = useState(false);
  const reseau = useConnexionPerdue();
  const perdue = reseau || coupe;
  const occupe = useRef(false);
  const relire = useRef(onRelire);
  relire.current = onRelire;
  const version = useRef(vue.version);
  version.current = vue.version;
  const base = `/api/univers/${universId}/outils/swn/personnages/${vue.id}`;

  useEffect(() => {
    const rendre = () => setCoupe(false);
    window.addEventListener('online', rendre);
    return () => window.removeEventListener('online', rendre);
  }, []);

  const refuser = useCallback(() => {
    signaler({ k: 'refus' });
    setOuvert(false);
  }, [signaler]);

  const agir = useCallback(async (action: ActionNiveau) => {
    if (occupe.current) return;
    occupe.current = true;
    setEnCours(cleAction(action));
    setEchec(null);
    try {
      const v = await appeler<VuePersonnage>('POST', `${base}/actions${suffixe}`, { action, version: version.current });
      version.current = v.version;
      adopter(v);
      if (action.geste === 'passer_niveau') setOuvert(true);
      if (action.geste === 'annuler_niveau') setOuvert(v.options !== null);
    } catch (e) {
      const statut = e instanceof ErreurApi ? e.statut : -1;
      // The progression left the catalogue meanwhile: the page reads the view again and says so.
      if (sansProgression(e)) relire.current();
      else if (statut === 409) signaler({ k: 'conflit' });
      else if (statut === 403 || statut === 404) refuser();
      else if (statut === 0) setCoupe(true);
      else if (statut === 400) setEchec({ k: 'module', texte: (e as ErreurApi).message });
      else setEchec({ k: 'serveur', action });
    } finally {
      occupe.current = false;
      setEnCours(null);
    }
  }, [base, suffixe, adopter, signaler, refuser]);

  /** « Vérifier la connexion »: the view read again; a failure changes nothing, the messages stay. */
  const verifier = useCallback(() => {
    lire<VuePersonnage>(`${base}${suffixe}`).then(
      (v) => {
        setCoupe(false);
        adopter(v);
      },
      (e: unknown) => {
        if (e instanceof ErreurApi && e.statut === 404) refuser();
        else setCoupe(true);
      },
    );
  }, [base, suffixe, adopter, refuser]);

  return {
    ouvert,
    ouvrir: () => setOuvert(true),
    fermer: () => {
      setOuvert(false);
      setEchec(null);
    },
    enCours, echec, perdue,
    /** No other write of the level may leave: one is in flight, or the connection is lost. */
    inerte: enCours !== null || perdue,
    /** The level's own messages: always after a write with no answer, else with the banner open. */
    horsLigne: coupe || (reseau && ouvert),
    agir, verifier,
  };
}

export type Niveau = ReturnType<typeof useNiveau>;
