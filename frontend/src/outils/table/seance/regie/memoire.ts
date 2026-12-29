// What the column remembers of its own gestures: the scene it just launched, with the few seconds its way back stays in the
// block « Ensuite », and the scene whose launch waits for an answer (a surprise would be shown). State of THIS SCREEN, never
// of the session. One per access: the shell mounts the column and its panels apart.
import { useSyncExternalStore } from 'react';

import type { AccesSeance } from '../donnees/port';

/** How long « Annuler » stays in the block after « Enchaîner », in seconds. The journal keeps the way back afterwards. */
export const SECONDES_ENCHAINER = 6;

export interface MemoireRegie {
  /** The launch just made from the column: its entry (what « Annuler » names) and its scene. `null` once the seconds are over. */
  enchainee: { entree: string; scene: string } | null;
  /** The scene whose launch asks first; `null` when nothing is asked. */
  question: string | null;
}

export interface TenueRegie {
  lire(): MemoireRegie;
  abonner(f: () => void): () => void;
  /** Notes the launch and starts its seconds. */
  noterEnchainee(entree: string, scene: string): void;
  oublierEnchainee(): void;
  demander(scene: string | null): void;
}

/** Calls `f` once after `ms`; returns what cancels it. */
export type Minuteur = (f: () => void, ms: number) => () => void;
const minuteurReel: Minuteur = (f, ms) => { const t = setTimeout(f, ms); return () => clearTimeout(t); };

export function tenirRegie(minuteur: Minuteur = minuteurReel): TenueRegie {
  let etat: MemoireRegie = { enchainee: null, question: null };
  let arreter: (() => void) | null = null;
  const abonnes = new Set<() => void>();
  const poser = (plus: Partial<MemoireRegie>): void => { etat = { ...etat, ...plus }; for (const f of [...abonnes]) f(); };
  const oublierEnchainee = (): void => {
    arreter?.();
    arreter = null;
    if (etat.enchainee) poser({ enchainee: null });
  };
  return {
    lire: () => etat,
    abonner: (f) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
    noterEnchainee(entree, scene) {
      arreter?.();
      const enchainee = { entree, scene };
      arreter = minuteur(() => { arreter = null; if (etat.enchainee === enchainee) poser({ enchainee: null }); }, SECONDES_ENCHAINER * 1000);
      poser({ enchainee });
    },
    oublierEnchainee,
    demander: (scene) => poser({ question: scene }),
  };
}

const memoires = new WeakMap<AccesSeance, TenueRegie>();
/** The memory of the column for this access; made at the first call. */
export function regieDe(acces: AccesSeance): TenueRegie {
  let tenue = memoires.get(acces);
  if (!tenue) memoires.set(acces, (tenue = tenirRegie()));
  return tenue;
}

export function useMemoireRegie(acces: AccesSeance): MemoireRegie & { tenue: TenueRegie } {
  const tenue = regieDe(acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
