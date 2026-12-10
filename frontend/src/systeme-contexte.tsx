import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

import { ErreurApi, lire } from './api';
import type { SystemeComplet } from './types';

export type EtatSysteme = 'chargement' | 'erreur' | 'introuvable' | 'ok';

export interface SystemeLu {
  etat: EtatSysteme;
  /** Present only when `etat` is `ok`, and always the system of the address. */
  systeme?: SystemeComplet;
  /** Reads again (a switch of a type, a lost right, « Réessayer »); the system already read stays on screen meanwhile. */
  recharger: () => void;
  /** The type of the element on screen (`/systemes/:sid/fiches/:fid`), so the bar keeps its type current; `undefined` elsewhere. */
  typeCourant?: string;
  poserTypeCourant: (type: string | undefined) => void;
}

const Contexte = createContext<SystemeLu>({ etat: 'chargement', recharger: () => {}, poserTypeCourant: () => {} });

interface Lecture {
  sid: string;
  etat: EtatSysteme;
  systeme?: SystemeComplet;
}

/** The identifier of the system in the address `/systemes/:sid…`, `null` anywhere else. */
export const sidDeLAdresse = (pathname: string): string | null => {
  const sid = matchPath({ path: '/systemes/:sid/*' }, pathname)?.params.sid;
  return sid !== undefined && /^\d+$/.test(sid) ? sid : null;
};

/**
 * The system of the address, read once (`GET /api/systemes/:sid`) and shared by the bar and the screens
 * (AD-espace-systeme-5). Leaving `/systemes/:sid…` empties it; another `:sid` never shows the previous one.
 */
export function FournisseurSysteme({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const cible = sidDeLAdresse(pathname);
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [essai, setEssai] = useState(0);
  const [typeCourant, poserTypeCourant] = useState<string>();

  useEffect(() => {
    if (cible === null) {
      setLecture(null);
      return;
    }
    let actif = true;
    lire<SystemeComplet>(`/api/systemes/${cible}`).then(
      (systeme) => actif && setLecture({ sid: cible, etat: 'ok', systeme }),
      (e: unknown) => {
        if (!actif) return;
        const perdu = e instanceof ErreurApi && e.statut === 404;
        // A system already read stays through a failed re-read (connection lost); a lost right is the refusal.
        setLecture((l) => (!perdu && l?.sid === cible && l.etat === 'ok' ? l : { sid: cible, etat: perdu ? 'introuvable' : 'erreur' }));
      },
    );
    return () => {
      actif = false;
    };
  }, [cible, essai]);

  const recharger = useCallback(() => {
    // A system already read stays while it is read again; a failure starts over from « chargement ».
    setLecture((l) => (l && l.etat === 'ok' ? l : null));
    setEssai((n) => n + 1);
  }, []);

  const valeur = useMemo<SystemeLu>(
    () => (cible !== null && lecture?.sid === cible ? { etat: lecture.etat, systeme: lecture.systeme, recharger, typeCourant, poserTypeCourant } : { etat: 'chargement', recharger, typeCourant, poserTypeCourant }),
    [cible, lecture, recharger, typeCourant],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useSysteme = () => useContext(Contexte);

/** Tells the bar the type of the element on screen; leaving the screen withdraws it. */
export function useTypeCourantSysteme(type: string | undefined): void {
  const { poserTypeCourant } = useSysteme();
  useEffect(() => {
    poserTypeCourant(type);
    return () => poserTypeCourant(undefined);
  }, [type, poserTypeCourant]);
}
