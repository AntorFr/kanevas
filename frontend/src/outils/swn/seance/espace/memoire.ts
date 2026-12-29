// What the ships remember: the sheet the tab « Vaisseaux » shows, and who is looked at in a fight. State of THIS SCREEN, never of the session: one memory per
// access, so that a round trip by another tab comes back to the same place.
import { useSyncExternalStore } from 'react';

import { useSeance } from '../../../table/seance/donnees/contexte';
import type { AccesSeance } from '../../../table/seance/donnees/port';

export interface MemoireEspace {
  /** The ship whose sheet the tab « Vaisseaux » shows: a participant, or a combat sheet of the catalogue; `null`: the gallery. */
  fiche: { vaisseau: string } | { catalogue: string } | null;
  /** The fight that sheet was opened from: its way back leads there. */
  retour: string | null;
  recherche: string;
  /** The ship looked at in a fight, when it is not the one whose turn it is. */
  regardee: { episode: string; v: string } | null;
  /** The member chosen on each ship. */
  membres: Readonly<Record<string, string>>;
}
const DEPART: MemoireEspace = { fiche: null, retour: null, recherche: '', regardee: null, membres: {} };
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

/** Opens the sheet of a ship from another part of the screen; from a fight, `retour` names it. The caller then shows the tab « Vaisseaux ». */
export const ouvrirVaisseau = (acces: AccesSeance, vaisseau: string, retour: string | null = null): void => memoireEspace(acces).changer({ fiche: { vaisseau }, retour });

export function useMemoireEspace(): MemoireEspace & { tenue: TenueEspace } {
  const tenue = memoireEspace(useSeance().acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
