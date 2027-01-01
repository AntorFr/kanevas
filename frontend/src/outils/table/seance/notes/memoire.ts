// Where the GM is in the notes: the scene read, the place, the step, the answer unfolded, the last gesture. State of THIS SCREEN,
// never of the session: nothing of it is written, and another device has its own.
//
// It lives beside the access of the session, not in a component: the shell mounts apart the part « Notes », its panels and the
// scene of the bar, and unmounts a part when its tab goes. One memory per access, gone with it.
import { useCallback, useSyncExternalStore } from 'react';

import type { JetDemande } from '../../../../../../src/outils/table/seance/types-fil';
import { useSeance } from '../donnees/contexte';
import type { AccesSeance } from '../donnees/port';
import type { Adresse } from './modele';

/** What the last gesture made from the notes did, with what takes it back. */
export interface Avis {
  phrase: string;
  /** The entry that `table/socle:annuler` names; `null` when there is nothing to take back. */
  cible: string | null;
  /** What a list of effects had to skip, in the words of the core. */
  sautes: string[];
  /** Nothing was written: `phrase` says why. */
  echec?: boolean;
  /** It was refused because the session was closed (`refusDeClose`). */
  close?: true;
}

/**
 * The roll one is about to make. `attente` is the drawn name of a roll that waits for its total (`jets_attente`); `change`, a roll
 * already filed whose total is to be said anew: its drawn name, and who rolled.
 */
export interface JetVoulu { jet: JetDemande; attente?: string; change?: { nom: string; sujet: string } }

export interface MemoireNotes {
  /** A scene read without launching it; `null`: the one in play. */
  consultee: string | null;
  /** The place open in each scene. */
  lieux: Readonly<Record<string, string>>;
  /** The step open at each place, under `<scene>/<place>`. */
  postes: Readonly<Record<string, string>>;
  /** The way whose « Comment l'avoir ? » is open, `<element>/<way>`. */
  reponse: string | null;
  /** Where a link of an answer was touched: what « Revenir » gives back. */
  retour: { consultee: string | null; adresse: Adresse; reponse: string | null } | null;
  jet: JetVoulu | null;
  /** Who rolls the dice, as last chosen. */
  lance: 'app' | 'table';
  avis: Avis | null;
}

const DEPART: MemoireNotes = { consultee: null, lieux: {}, postes: {}, reponse: null, retour: null, jet: null, lance: 'app', avis: null };

export interface TenueNotes {
  lire(): MemoireNotes;
  changer(plus: Partial<MemoireNotes>): void;
  abonner(f: () => void): () => void;
}

const memoires = new WeakMap<AccesSeance, TenueNotes>();

/** The memory of the notes of this access; made at the first call. */
export function memoireDe(acces: AccesSeance): TenueNotes {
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

/** Opens a place of a scene; reading a scene that is not in play changes nothing in the session. */
export function allerA(tenue: TenueNotes, adresse: Adresse, courante: string | null, plus: Partial<MemoireNotes> = {}): void {
  const m = tenue.lire();
  tenue.changer({
    consultee: adresse.scene === courante ? null : adresse.scene,
    lieux: { ...m.lieux, [adresse.scene]: adresse.lieu },
    ...(adresse.poste === null ? {} : { postes: { ...m.postes, [`${adresse.scene}/${adresse.lieu}`]: adresse.poste } }),
    retour: null, reponse: null, ...plus,
  });
}

/** The memory of the notes, and what moves in it. */
export function useMemoireNotes(): MemoireNotes & { tenue: TenueNotes; aller(adresse: Adresse, plus?: Partial<MemoireNotes>): void } {
  const { acces, fil } = useSeance();
  const tenue = memoireDe(acces);
  const courante = fil.etat.scene;
  const m = useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire);
  const aller = useCallback((adresse: Adresse, plus?: Partial<MemoireNotes>) => allerA(tenue, adresse, courante, plus), [tenue, courante]);
  return { ...m, tenue, aller };
}
