// The exits of a system towards its neighbours (AD-carte-3): a second read of the tool beside `lireInterieur`, which it
// does not change. The routes are those E-21 reads (`routesLisibles`, both ends in `systemesLisibles`): nothing is
// recomputed here, so a private route or a hidden neighbour yields no entry, no gap and no count.
import type { Db } from '../../db/db.js';
import { chargerModule } from '../../wasm/charger.js';
import { composerSorties, type SortieVue } from '../../outils/swn/carte/sorties.js';
import type { Acteur } from '../types.js';
import { galaxieLisible, routesLisibles, systemesLisibles } from './galaxies.js';
import { lireInterieur } from './interieur.js';

interface Coeur { heure_vers_voisin(q1: number, r1: number, q2: number, r2: number): number }

let coeur: Coeur | undefined;
try {
  coeur = await chargerModule<Coeur>('coeur');
} catch {
  coeur = undefined;
}

export type { SortieVue };

/**
 * The exits of the system at `(q, r)`. It opens with the guards of `lireInterieur` (the same `introuvable`), then lists
 * the readable routes that leave this system towards a readable neighbouring system, with the neighbour's hour.
 */
export function lireSorties(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, q: number, r: number,
): SortieVue[] {
  lireInterieur(db, acteur, universId, galaxieId, q, r);
  if (!coeur) throw new Error('Wasm module "coeur" is missing or unreadable.');
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  return composerSorties(coeur, systemesLisibles(db, galaxie.id, niveau), routesLisibles(db, galaxie.id, niveau), q, r);
}
