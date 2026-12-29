// What this screen remembers of the races: which one is open, who is looked at, the panel over the centre. State of THIS SCREEN,
// never of the session: one memory per access, gone with it. The shell unmounts the part when its tab goes; the memory stays.
import { useSyncExternalStore } from 'react';

import { useSeance } from '../../../table/seance/donnees/contexte';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { GesteCourse } from './modele';

/** The panel over the race, one at a time. */
export type PanneauCourse =
  | { t: 'etapes'; etape: number }
  /** Whom a gesture is against, before it is played. */
  | { t: 'contre'; titre: string; geste: GesteCourse; champ: 'contre' | 'cible'; cibles: readonly string[]; autre?: { cle: string; nom: string } }
  /** Who a settled shot was given to: `remplace` is the entry the new answer takes the place of. */
  | { t: 'tir'; tir: string; remplace: string }
  | { t: 'regler'; concurrent: string }
  /** What is written over the players' screen. */
  | { t: 'annoncer' };

export interface MemoireCourse {
  /** The list was asked for: it stays until a race is chosen. */
  liste: boolean;
  /** The episode the GM opened. */
  ouverte: string | null;
  /** The ship looked at, as long as the turn does not pass (`pas`). */
  regarde: { cle: string; pas: number } | null;
  /** Who acts aboard each ship. */
  equipier: Readonly<Record<string, string>>;
  panneau: PanneauCourse | null;
  /** Why a gesture made of several calls stopped on its way. */
  echec: string | null;
}
const DEPART: MemoireCourse = { liste: false, ouverte: null, regarde: null, equipier: {}, panneau: null, echec: null };

export interface TenueCourse {
  lire(): MemoireCourse;
  changer(plus: Partial<MemoireCourse>): void;
  abonner(f: () => void): () => void;
}
const memoires = new WeakMap<AccesSeance, TenueCourse>();
export function memoireDe(acces: AccesSeance): TenueCourse {
  let tenue = memoires.get(acces);
  if (!tenue) {
    let etat = DEPART;
    const abonnes = new Set<() => void>();
    tenue = {
      lire: () => etat,
      changer: (plus) => { etat = { ...etat, ...plus }; for (const f of [...abonnes]) f(); },
      abonner: (f) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
    };
    memoires.set(acces, tenue);
  }
  return tenue;
}
/** Opens a race from another part of the screen; the caller then shows the tab. */
export const ouvrirCourse = (acces: AccesSeance, episode: string): void => memoireDe(acces).changer({ ouverte: episode, liste: false, panneau: null });

export function useMemoire(): MemoireCourse & { tenue: TenueCourse } {
  const tenue = memoireDe(useSeance().acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
