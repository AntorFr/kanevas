// What this screen remembers about the characters: who is open, what is searched, the last roll, the last gesture. State of THIS
// SCREEN, never of the session. One memory per access, gone with it: the shell unmounts a part when its tab goes.
import { useSyncExternalStore } from 'react';

import type { FamilleTable } from '../../../table/seance/ui';
import { useSeance } from '../../../table/seance/donnees/contexte';
import type { AccesSeance } from '../../../table/seance/donnees/port';

/** What the last gesture did, with what takes it back. */
export interface Avis {
  phrase: string;
  /** The entry `table/socle:annuler` names; `null` when there is nothing to take back. */
  cible: string | null;
  /** Nothing was written: `phrase` says why. */
  echec?: boolean;
  /** It was refused because the session was closed. */
  close?: true;
  /** The document the gesture was about, when it was about one: the players only read what is about a character of theirs. */
  espace?: string;
}

/** One roll as the entry of the journal keeps it. */
export interface JetLu {
  cle: string;
  formule?: string;
  des: { faces: number; valeur: number; garde: boolean }[];
  total: number | null;
  seuil?: number;
}

/** The roll just made from a sheet. */
export interface JetMontre {
  /** The entry that carries it. */
  entree: string;
  participant: string;
  nom: string;
  famille: FamilleTable;
  jets: JetLu[];
  /** A skill rolled without its attribute: it is chosen once the dice are seen. */
  attribut?: AttributDuJet;
}
/** The attribute of a skill roll. */
export interface AttributDuJet {
  /** What each would add, to choose by. */
  valeurs: { id: string; mod: number }[];
  /** The name the roll drew: how the command that completes it says which roll. */
  jet: string;
  /** The one counted: its entry, which another choice replaces, and what that entry added. */
  choisi: { id: string; entree: string; bonus: number } | null;
}

export interface MemoireEntites {
  /** The key of the person whose sheet is open; `null`: the gallery. */
  ouverte: string | null;
  recherche: string;
  /** Whose long lists are unfolded. */
  depliees: Readonly<Record<string, true>>;
  jet: JetMontre | null;
  avis: Avis | null;
}
const DEPART: MemoireEntites = { ouverte: null, recherche: '', depliees: {}, jet: null, avis: null };

export interface TenueEntites {
  lire(): MemoireEntites;
  changer(plus: Partial<MemoireEntites>): void;
  abonner(f: () => void): () => void;
}
const memoires = new WeakMap<AccesSeance, TenueEntites>();

/** The memory of this access; made at the first call. */
export function memoireDe(acces: AccesSeance): TenueEntites {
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

/** Opens the sheet of a participant from another part of the screen (a head of the order of a fight). The caller then shows the tab. */
export const ouvrirPersonne = (acces: AccesSeance, participant: string): void => memoireDe(acces).changer({ ouverte: participant });

export function useMemoire(): MemoireEntites & { tenue: TenueEntites } {
  const tenue = memoireDe(useSeance().acces);
  return { ...useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire), tenue };
}
