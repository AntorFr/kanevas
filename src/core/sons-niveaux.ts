/**
 * Playback levels of the sounds (AD-sons-3, AD-sons-mesures-1): the target loudness of each type and the bounds
 * of the correction. A target is a number of the core, never a column: changing it changes the gain of every
 * sound of its type at the next read, with no migration and no write.
 */

export type TypeNiveau = 'musique' | 'fond' | 'bruitage';

/** Target integrated loudness per type, in LUFS. */
export const CIBLES_LUFS: Readonly<Record<TypeNiveau, number>> = {
  musique: -18,
  fond: -24,
  bruitage: -20,
};

/** The playback gain never lowers by more than 12 dB nor raises by more than 6 dB. */
export const GAIN_MIN_DB = -12;
export const GAIN_MAX_DB = 6;

/**
 * Playback gain in dB: `clamp(target(type) − lufs, −12, +6)`. Null when the loudness is unknown (not measured,
 * or a file with no audio level): the player then plays at 0 dB.
 */
export function gainDe(type: TypeNiveau, lufs: number | null | undefined): number | null {
  if (lufs === null || lufs === undefined || !Number.isFinite(lufs)) return null;
  return Math.min(GAIN_MAX_DB, Math.max(GAIN_MIN_DB, CIBLES_LUFS[type] - lufs));
}
