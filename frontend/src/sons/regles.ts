// Playing rules by sound type (B-137, AD-sons-5). Pure: no audio, no DOM; the player executes the actions.

export type TypeSon = 'musique' | 'fond' | 'bruitage';

/** Linear fade of a start or a stop, in seconds (B-137). */
export const FONDU_S = 1.5;

/** What the player must do, in order. `fondu` is the length in seconds of the linear ramp (0 = at once). */
export type Action =
  | { action: 'arreter'; id: string; fondu: number }
  | { action: 'demarrer'; id: string; type: TypeSon; boucle: boolean; fondu: number };

export interface Demande {
  id: string;
  /** « boucle » of a music: it only matters for `musique` (a background always loops, an effect never). */
  boucle?: boolean;
}

/**
 * The actions a click asks for. `types` gives the type of every sound known to the player (the playing ones and the
 * asked one); `enCours` the ids playing. A second click on a playing sound stops it; a music replaces the music
 * playing in a crossfade; backgrounds pile up and loop; an effect plays once over everything, cutting nothing.
 */
export function decider(types: Readonly<Record<string, TypeSon>>, enCours: readonly string[], demande: Demande): Action[] {
  const type = types[demande.id];
  if (!type) return [];
  if (enCours.includes(demande.id)) return [{ action: 'arreter', id: demande.id, fondu: FONDU_S }];
  if (type === 'musique') {
    const autres = enCours.filter((id) => types[id] === 'musique');
    return [
      ...autres.map((id): Action => ({ action: 'arreter', id, fondu: FONDU_S })),
      { action: 'demarrer', id: demande.id, type, boucle: demande.boucle === true, fondu: FONDU_S },
    ];
  }
  if (type === 'fond') return [{ action: 'demarrer', id: demande.id, type, boucle: true, fondu: FONDU_S }];
  return [{ action: 'demarrer', id: demande.id, type, boucle: false, fondu: 0 }];
}
