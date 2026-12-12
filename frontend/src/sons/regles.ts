// Playing rules by mode (B-137, B-139, AD-sons-5, AD-table-2). Pure: no audio, no DOM; the player executes the actions.

export type TypeSon = 'musique' | 'fond' | 'bruitage';
/** How an entry plays: its own `lecture` when it has one, else the sound's type — the rules read the mode, never the type. */
export type Mode = TypeSon;

/** Linear fade of a start or a stop, in seconds (B-137). */
export const FONDU_S = 1.5;

/** What the player must do, in order. `fondu` is the length in seconds of the linear ramp. */
export type Action =
  | { action: 'arreter'; cle: string; fondu: number }
  | { action: 'demarrer'; cle: string; mode: Mode; boucle: boolean; gainDb: number; fondu: number };

/** A sound playing: its key and the mode it plays in. */
export interface EnCours {
  cle: string;
  mode: Mode;
}

export interface Demande {
  cle: string;
  /** `entree.lecture ?? son.type`. */
  mode: Mode;
  /** « boucle » of the entry: it only matters for `musique` (a background always loops, an effect never). */
  boucle: boolean;
  /** The entry's gain in dB, added to the measure's (see `gainEffectif`). */
  gainDb: number;
}

/**
 * The actions a click asks for. A second click on a playing sound (same `cle`, whatever its entry) stops it; a music
 * replaces each music playing in a crossfade; backgrounds pile up and loop; an effect plays once over everything.
 */
export function decider(enCours: readonly EnCours[], demande: Demande): Action[] {
  const { cle, mode, gainDb } = demande;
  if (enCours.some((e) => e.cle === cle)) return [{ action: 'arreter', cle, fondu: FONDU_S }];
  const demarrer = (boucle: boolean): Action => ({ action: 'demarrer', cle, mode, boucle, gainDb, fondu: FONDU_S });
  if (mode === 'musique') {
    return [
      ...enCours.filter((e) => e.mode === 'musique').map((e): Action => ({ action: 'arreter', cle: e.cle, fondu: FONDU_S })),
      demarrer(demande.boucle === true),
    ];
  }
  return [demarrer(mode === 'fond')];
}

/** Effective gain of a sound in dB: the measure's gain (0 while unmeasured) plus the entry's. */
export function gainEffectifDb(gainMesure: number | null | undefined, gainDb: number | null | undefined): number {
  const fini = (n: number | null | undefined) => (typeof n === 'number' && Number.isFinite(n) ? n : 0);
  return fini(gainMesure) + fini(gainDb);
}

/** The effective linear gain: (measure + entry) in dB, times the type's volume and the general volume (0..1). */
export function gainEffectif(p: { gainMesure?: number | null; gainDb?: number | null; volumeType: number; volumeGeneral: number }): number {
  return 10 ** (gainEffectifDb(p.gainMesure, p.gainDb) / 20) * p.volumeType * p.volumeGeneral;
}
