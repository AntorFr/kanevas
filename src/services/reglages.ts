import type { Db } from '../db/db.js';
import { ErreurService } from './erreurs.js';

/** The only reader and writer of `reglages_instance` (AD-143): settings of the whole instance. */

/** Default of `fichiers_max_mo`, in MB. */
export const FOND_CARTE_MAX_MO_DEFAUT = 75;
export const FOND_CARTE_MAX_MO_MIN = 1;
export const FOND_CARTE_MAX_MO_MAX = 500;

export function lireReglage(db: Db, cle: string): string | null {
  const r = db.prepare('SELECT valeur FROM reglages_instance WHERE cle = ?').get(cle) as { valeur: string } | undefined;
  return r?.valeur ?? null;
}

export function poserReglage(db: Db, cle: string, valeur: string, compteId: number | null): void {
  db.prepare(
    `INSERT INTO reglages_instance (cle, valeur, modifie_le, modifie_par) VALUES (?, ?, ?, ?)
     ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur, modifie_le = excluded.modifie_le,
       modifie_par = excluded.modifie_par`,
  ).run(cle, valeur, new Date().toISOString(), compteId);
}

/** The largest file, in MB, for sounds, the media library and map backgrounds (AD-sons-2): the setting, else 75. A stored value out of range is ignored. */
export function fichiersMaxMo(db: Db): number {
  const n = Number(lireReglage(db, 'fichiers_max_mo'));
  return Number.isInteger(n) && n >= FOND_CARTE_MAX_MO_MIN && n <= FOND_CARTE_MAX_MO_MAX
    ? n
    : FOND_CARTE_MAX_MO_DEFAUT;
}

/** A file over the instance limit (B-135): the limit rides with the refusal, in MB. */
export class ErreurFichierTropLourd extends ErreurService {
  constructor(readonly limiteMo: number) {
    super('invalide', `Fichier trop lourd : ${limiteMo} Mo au plus.`, 'fichier_trop_lourd');
    this.name = 'ErreurFichierTropLourd';
  }
}

/** Limits a stream to `limiteMo`, failing with `erreur` as soon as it is exceeded. */
export async function* limiterFlux(
  flux: AsyncIterable<Buffer | Uint8Array>,
  limiteMo: number,
  erreur: (limiteMo: number) => Error = (mo) => new ErreurFichierTropLourd(mo),
): AsyncGenerator<Buffer | Uint8Array> {
  let n = 0;
  for await (const morceau of flux) {
    n += morceau.length;
    if (n > limiteMo * 1024 * 1024) throw erreur(limiteMo);
    yield morceau;
  }
}
