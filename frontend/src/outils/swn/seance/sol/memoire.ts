// What this screen remembers of the fights: which one is open, who is looked at, what the panel is about. State of THIS SCREEN,
// never of the session: another device has its own. One memory per access, gone with it.
import { useSyncExternalStore } from 'react';

import { useSeance } from '../../../table/seance/donnees/contexte';
import type { AccesSeance } from '../../../table/seance/donnees/port';

/** What the one panel of this part shows. Every one names its fight: a panel outlives the tab it was opened from. */
export type PanneauSol = { episode: string } & (
  /** Whom a shot goes to. `remplace`: the entry this settlement takes the place of (« Changer »). */
  | { genre: 'cibles'; tir: string; remplace?: string }
  /** `membre`: whom of a squad; the first standing one otherwise. */
  | { genre: 'pv'; qui: string; membre?: string }
  | { genre: 'zone'; attente: string }
  | { genre: 'reglages'; qui: string }
  /** The figures, weapons and objects of an NPC, as they are in play. */
  | { genre: 'fiche'; qui: string }
  | { genre: 'ajouter' }
  | { genre: 'finir' }
);
/** The panels of the list, of a fight of either kind. `cloture`: the entry that closed it, which taking back opens it again. */
export type PanneauListe = { genre: 'nouveau' } | { genre: 'gerer'; episode: string; titre: string; cloture: string | null } | { genre: 'remettre'; episode: string };
export type PanneauOuvert = PanneauSol | PanneauListe;

export interface MemoireSol {
  /** The fight on the screen; `null`: the list. `undefined`: nothing was chosen yet, the screen shows the one under way. */
  episode: string | null | undefined;
  /** Whose card is open when it is not the one who plays. */
  regarde: string | null;
  /** Whose initiative is being entered, in the preparation. */
  saisie: string | null;
  panneau: PanneauOuvert | null;
}
const DEPART: MemoireSol = { episode: undefined, regarde: null, saisie: null, panneau: null };

export interface TenueSol {
  lire(): MemoireSol;
  changer(plus: Partial<MemoireSol>): void;
  abonner(f: () => void): () => void;
}
const memoires = new WeakMap<AccesSeance, TenueSol>();

/** The memory of this access; made at the first call. */
export function memoireDe(acces: AccesSeance): TenueSol {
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

export function useMemoire(): MemoireSol & { tenue: TenueSol } {
  const tenue = memoireDe(useSeance().acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
/** Opens a fight, on the ground or between ships, from another part of the screen, on someone when one is named. `null`: the list. The caller then shows the tab. */
export const ouvrirCombat = (acces: AccesSeance, episode: string | null, regarde: string | null = null): void => memoireDe(acces).changer({ episode, regarde, panneau: null });
