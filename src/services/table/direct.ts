import type { Db } from '../../db/db.js';
import { schemaDirect } from '../../outils/table/seance/portes.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { directDe, type EnDirect } from '../../outils/table/seance/vue.js';
import type { Acteur } from '../types.js';
import { lireDocuments } from './etats.js';
import { exigerNonEmportee, exigerPreparation, ligneSeance, lireCorps } from './gardes.js';

/**
 * What the GM moves live on the players' screen (session model § 8.1, view of genre `outil`): in memory, one process, one value a
 * session, the last one wins. It is no gesture of play: nothing is journalled nor filed, and a restart gives back the view of the thread.
 */
const enDirect = new WeakMap<Db, Map<number, EnDirect>>();

/** What moves on the screen of this session, `null` when nothing does. `construireVue` says whether it still holds. */
export const directDeSeance = (db: Db, seanceId: number): EnDirect | null => enDirect.get(db)?.get(seanceId) ?? null;

/** Keeps the last one, for a GM who may play the session. Of another view than the one shown, it is late: nothing is kept. */
export function poserDirect(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): void {
  exigerPreparation(db, acteur, universId);
  const seance = ligneSeance(db, universId, cle);
  exigerNonEmportee(db, seance);
  const { module, reglages } = lireCorps(schemaDirect, corps);
  const fil = lireDocuments(db, seance.id).fil?.etat as EtatFil | undefined;
  const direct = fil ? directDe(fil.ecran.vue, module, reglages) : null;
  if (!direct) return;
  let parSeance = enDirect.get(db);
  if (!parSeance) enDirect.set(db, (parSeance = new Map()));
  parSeance.set(seance.id, direct);
}
