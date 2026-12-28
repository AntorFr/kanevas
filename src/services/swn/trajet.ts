import type { Db } from '../../db/db.js';
import { composerTrajet, type DemandeTrajet, type VueTrajet } from '../../outils/swn/carte/trajet.js';
import { introuvable, invalide } from '../erreurs.js';
import { resoudreOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { galaxieLisible, OUTIL_GALAXIE, routesLisibles, systemesLisibles } from './galaxies.js';

export type { DemandeTrajet, EtapeTrajet, TronconTrajet, VueTrajet } from '../../outils/swn/carte/trajet.js';

/**
 * G-5: shortest length on readable stored routes, then the pure rule's tie-breaks (`src/outils/swn/carte/trajet.ts`).
 * A player's `toutes` has exactly the same result as `publiques`, without a signal.
 */
export function calculerTrajet(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, demande: DemandeTrajet,
): VueTrajet {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const porteeSaut = () => Number(resoudreOutil(db, universId, OUTIL_GALAXIE).communs.reglages.portee_saut?.valeur ?? 5);
  const vue = composerTrajet(systemesLisibles(db, galaxie.id, niveau), routesLisibles(db, galaxie.id, niveau), porteeSaut, demande);
  if (!('refus' in vue)) return vue;
  throw vue.refus === 'invalide' ? invalide(vue.message) : introuvable();
}
