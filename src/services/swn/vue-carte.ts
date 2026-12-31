import type { Db } from '../../db/db.js';
import type { CoeurCarte } from '../../outils/swn/carte/coeur.js';
import type { PaquetCarte } from '../../outils/swn/carte/paquet.js';
import { vueCarte } from '../../outils/swn/seance/carte-montree.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import { chargerModule } from '../../wasm/charger.js';
import type { Acteur } from '../types.js';
import { paquetCarte } from './paquet-carte.js';

/**
 * The star map on the players' screen, on the server (`src/outils/swn/seance/carte-montree.ts` for what it shows). The view is read
 * again at each move of the GM, several times a second and once for each screen: the package of the map is kept as long as NOTHING was
 * written in the base, by this connection or by another. A place hidden by the GM is then gone at the very next reading.
 */

// Loaded once at import, so that the services stay synchronous; without it the view says so and shows nothing.
let coeur: CoeurCarte | null;
try { coeur = await chargerModule<CoeurCarte>('coeur'); } catch { coeur = null; }

interface Gardee { ecrits: string; parLecteur: Map<string, PaquetCarte> }
const gardees = new WeakMap<Db, Gardee>();

/** The package of the map as this GM reads it now, the same object while the base did not move. */
export function carteTenue(db: Db, acteur: Acteur, universId: number): PaquetCarte {
  const { ici } = db.prepare('SELECT total_changes() AS ici').get() as { ici: number };
  const ecrits = `${ici}/${db.pragma('data_version', { simple: true }) as number}`;
  let g = gardees.get(db);
  if (g?.ecrits !== ecrits) gardees.set(db, (g = { ecrits, parLecteur: new Map() }));
  const cle = `${universId}/${acteur.compteId}`;
  let p = g.parLecteur.get(cle);
  if (!p) g.parLecteur.set(cle, (p = paquetCarte(db, acteur, universId)));
  return p;
}

/** The line of the tool's contribution (`vues` of `src/outils/swn/seance/index.ts`). */
export const vueCarteServeur: NonNullable<ContributionSeance['vues']>[number] = {
  ...vueCarte(() => coeur),
  lire: (db, acteur, universId) => ({ carte: carteTenue(db, acteur, universId) }),
};
