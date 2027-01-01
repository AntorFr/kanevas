import type { Db } from '../../db/db.js';
import { ErreurService } from '../erreurs.js';
import type { JetonRequete as Jeton } from '../jetons.js';
import { lireLot, noterDansLot, type EntreeRapport, type Issue } from '../lots.js';
import { importerPersonnages, type Compteurs, type RapportPersonnages } from './import-personnages.js';
import { OUTIL_PERSONNAGES } from './personnages.js';

const ISSUES: [keyof Compteurs, Issue][] = [
  ['creees', 'creees'], ['mises_a_jour', 'mises_a_jour'], ['inchangees', 'inchangees'], ['refusees', 'refusees'],
];

/**
 * Application of characters through the token (AD-personnages-import-6). With a batch, the counters of the `personnages` nature
 * the refusals and the warnings (capped by `noterDansLot`) enter it in the transaction of the writes; without one, nothing remains but the
 * answer. A request refused as a whole (guard, shape, size) throws before any write and counts nothing.
 */
export function importerPersonnagesParJeton(db: Db, jeton: Jeton, lotId: number | null, corps: unknown,
  maintenant: Date = new Date()): RapportPersonnages {
  if (lotId !== null) {
    const lot = lireLot(db, jeton, lotId, maintenant);
    if (lot.closLe !== null) throw new ErreurService('conflit', 'Le lot est clos.', 'lot_clos');
    if (lot.outil?.cle !== OUTIL_PERSONNAGES) throw new ErreurService('invalide', 'Ce lot ne reçoit pas de personnages.', undefined, 'lot');
  }
  return db.transaction(() => {
    const rapport = importerPersonnages(db, { compteId: jeton.compteId }, jeton.universId, corps, jeton, lotId);
    if (lotId !== null) {
      const c = rapport.natures.personnages;
      for (const [champ, issue] of ISSUES) if (c[champ] > 0) noterDansLot(db, lotId, 'personnages', issue, [], maintenant, c[champ]);
      const entrees: EntreeRapport[] = rapport.refus.map((r) => ({
        cle: r.cle, objet: 'personnages', raison: `champ \`${r.champ}\` : ${r.raison}`, gravite: 'refus',
      }));
      entrees.push(...rapport.avertissements.map((a): EntreeRapport => ({
        cle: a.cle, objet: 'personnages', raison: `champ \`${a.champ}\` : ${a.raison}`, gravite: 'avertissement',
      })));
      noterDansLot(db, lotId, 'personnages', null, entrees, maintenant);
    }
    return rapport;
  })();
}
