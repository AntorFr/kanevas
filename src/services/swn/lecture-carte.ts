// The reads of the galaxy (G-6): the rows the caller's level reads, composed by the pure files of `src/outils/swn/carte/`, which
// the reader of a package calls too. What stays here: the guards, the SQL, the cache of the blocks, the errors.
import type { Db } from '../../db/db.js';
import { composerBlocs, routeVue, zoneVue, type RouteVue, type VueBlocs, type ZoneVue } from '../../outils/swn/carte/blocs.js';
import { lireZoneStockee } from '../../outils/swn/carte/lignes.js';
import { composerPanneau, rechercher, type PanneauSysteme, type ResultatRecherche } from '../../outils/swn/carte/systeme.js';
import { hexagonesMasques } from './lisibilite.js';
import { introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { lireBlocsGeneres, validerRectangle, type CoordonneesBloc } from './cache-blocs.js';
import { galaxieLisible, routesLisibles, systemesLisibles, zonesLisibles } from './galaxies.js';

export type { BoutRoute, RouteVue, SystemeVue, VueBlocs, ZoneVue } from '../../outils/swn/carte/blocs.js';
export type { PanneauSysteme, ResultatRecherche } from '../../outils/swn/carte/systeme.js';

/** The systems among `ids` whose main star (rank 0, no parent) carries `disparue: true` in its aspect. */
function disparues(db: Db, ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const lignes = db.prepare(`SELECT DISTINCT systeme_id FROM swn_astres WHERE genre = 'etoile' AND etoile_rang = 0 AND parent_id IS NULL
    AND json_extract(aspect, '$.disparue') = 1 AND systeme_id IN (${ids.map(() => '?').join(',')})`).all(...ids) as { systeme_id: number }[];
  return new Set(lignes.map((l) => l.systeme_id));
}

/** Only the requested rectangle; routes may extend out of it when one end is inside (G-6). */
export function lireBlocs(
  db: Db, acteur: Acteur, universId: number, galaxieId: number,
  de: CoordonneesBloc, a: CoordonneesBloc,
): VueBlocs {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  validerRectangle(de, a);
  return composerBlocs({
    niveau,
    systemes: systemesLisibles(db, galaxie.id, niveau),
    routes: routesLisibles(db, galaxie.id, niveau),
    zones: zonesLisibles(db, galaxie.id, niveau).map(lireZoneStockee),
    // A hidden system is an empty hexagon: its anchored row is not read, so its drawn star must not show either (B-97).
    masques: hexagonesMasques(db, galaxie.id, niveau),
    eteintes: (ids) => disparues(db, ids),
    generes: () => lireBlocsGeneres(db, acteur, universId, galaxie.id, de, a),
  }, de, a);
}

/** The stable key is resolved among readable systems, including both ends of every route. */
export function lireSysteme(db: Db, acteur: Acteur, universId: number, galaxieId: number, cle: string): PanneauSysteme {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const panneau = composerPanneau(systemesLisibles(db, galaxie.id, niveau), routesLisibles(db, galaxie.id, niveau), niveau, cle, { universId, galaxieId: galaxie.id });
  if (!panneau) throw introuvable();
  return panneau;
}

/** Search on readable names only; short queries still go through the galaxy guard. */
export function rechercherSystemes(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, recherche: string,
): ResultatRecherche[] {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  return rechercher(systemesLisibles(db, galaxie.id, niveau), recherche);
}

/** One route of a galaxy as the blocks give it (level `mj` carries `publique` and `version`), by its id. */
export function lireRoute(db: Db, acteur: Acteur, universId: number, galaxieId: number, id: number): RouteVue {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const parId = new Map(systemesLisibles(db, galaxie.id, niveau).map((s) => [s.id, s]));
  const ro = routesLisibles(db, galaxie.id, niveau).find((r) => r.id === id);
  const d = ro && parId.get(ro.depuis_id), v = ro && parId.get(ro.vers_id);
  if (!ro || !d || !v) throw introuvable();
  return routeVue(ro, d, v, niveau);
}

/** One zone of a galaxy as the blocks give it, by its key. */
export function lireZone(db: Db, acteur: Acteur, universId: number, galaxieId: number, cle: string): ZoneVue {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const z = zonesLisibles(db, galaxie.id, niveau).find((c) => c.cle === cle);
  if (!z) throw introuvable();
  const zone = zoneVue(lireZoneStockee(z), niveau);
  if (niveau === 'mj') zone.densite = z.densite;
  return zone;
}
