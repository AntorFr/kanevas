// Where the reader is on the map: which system is open, which place is chosen, what is drawn. State of THIS SCREEN, never of the
// session. One memory per access, gone with it: the shell unmounts a part when its tab goes, and the map is found again as left.
import { useSyncExternalStore } from 'react';

import type { Pointage } from '../../../../../../src/outils/swn/seance/carte-montree';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { CleLieu, Hexagone } from './lieux';

/** What is laid on the map. `zones`: those ticked or unticked by hand, by key; the others follow the map's own choice. */
export interface Calques { noms: boolean; routes: boolean; etoiles: boolean; zones: Readonly<Record<string, boolean>> }

/**
 * What the finger of the GM left on the map, by place (`lieuDe`): a region stays on its own while he goes elsewhere; the mark of a
 * place is one at a time. `n` counts the marks.
 */
export interface Doigts { regions: Readonly<Record<string, NonNullable<Pointage['region']>>>; repere: { lieu: string; x: number; y: number } | null; n: number }
const AUCUN_DOIGT: Doigts = { regions: {}, repere: null, n: 0 };
/** What is pointed at on this place; `null` when nothing is. */
export function pointageDe({ regions, repere, n }: Doigts, lieu: string): Pointage | null {
  const region = regions[lieu] ?? null, ici = repere?.lieu === lieu ? { n, x: repere.x, y: repere.y } : null;
  return region || ici ? { region, repere: ici } : null;
}

export interface MemoireCarte {
  /** The id of the galaxy shown; `null`: the first one. */
  galaxie: number | null;
  /** The system open; `null`: the galaxy. */
  systeme: Hexagone | null;
  choisi: CleLieu | null;
  calques: Calques;
  doigts: Doigts;
  /** The centre and the zoom of the galaxy, noted when it is left. */
  vue: { q: number; r: number; zoom: number } | null;
}
const DEPART: MemoireCarte = { galaxie: null, systeme: null, choisi: null, calques: { noms: true, routes: true, etoiles: true, zones: {} }, doigts: AUCUN_DOIGT, vue: null };

export interface TenueCarte {
  lire(): MemoireCarte;
  changer(plus: Partial<MemoireCarte>): void;
  abonner(f: () => void): () => void;
}
const memoires = new WeakMap<AccesSeance, TenueCarte>();

/** The memory of this access; made at the first call. */
export function memoireCarte(acces: AccesSeance): TenueCarte {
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

export function useMemoireCarte(acces: AccesSeance): MemoireCarte & { tenue: TenueCarte } {
  const tenue = memoireCarte(acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
