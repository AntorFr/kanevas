// What the tab « Vaisseaux » remembers: what it shows, who is looked at. State of THIS SCREEN, never of the session: one memory per
// access, so that a round trip by another tab comes back to the same place.
import { useSyncExternalStore } from 'react';

import { useSeance } from '../../../table/seance/donnees/contexte';
import type { AccesSeance } from '../../../table/seance/donnees/port';

export interface MemoireEspace {
  /** `null`: nothing was chosen yet, the tab opens on the fight under way. */
  lieu: null | { genre: 'tous' } | { genre: 'combat'; episode: string } | { genre: 'fiche'; vaisseau: string; retour: string | null };
  /** The ship looked at in the fight, when it is not the one whose turn it is. */
  regardee: string | null;
  /** The member chosen on each ship. */
  membres: Readonly<Record<string, string>>;
  recherche: string;
}
const DEPART: MemoireEspace = { lieu: null, regardee: null, membres: {}, recherche: '' };
export interface TenueEspace { lire(): MemoireEspace; changer(plus: Partial<MemoireEspace>): void; abonner(f: () => void): () => void }
const memoires = new WeakMap<AccesSeance, TenueEspace>();

export function memoireEspace(acces: AccesSeance): TenueEspace {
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

/** Opens a space fight, or the sheet of a ship, from another part of the screen. The caller then shows the tab « Vaisseaux ». */
export const ouvrirCombat = (acces: AccesSeance, episode: string): void => memoireEspace(acces).changer({ lieu: { genre: 'combat', episode }, regardee: null });
export const ouvrirVaisseau = (acces: AccesSeance, vaisseau: string): void => memoireEspace(acces).changer({ lieu: { genre: 'fiche', vaisseau, retour: null } });

export function useMemoireEspace(): MemoireEspace & { tenue: TenueEspace } {
  const tenue = memoireEspace(useSeance().acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
