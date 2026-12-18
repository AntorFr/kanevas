import type { Db } from '../../db/db.js';
import { TAILLE_BLOC } from '../../outils/swn/regles/generation.js';
import { boiteDePlages, compterPlages, lirePlages, type Plage } from '../../outils/swn/regles/forme.js';
import type { Point } from '../../outils/swn/regles/hex.js';
import { estMasque, hexagonesMasques } from './lisibilite.js';
import { introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { lireBlocsGeneres, validerRectangle, type BlocGenere, type CoordonneesBloc } from './cache-blocs.js';
import {
  galaxieLisible, routesLisibles, systemesLisibles, zonesLisibles,
  type LigneSysteme, type NiveauLecture,
} from './galaxies.js';

export interface SystemeVue {
  id: number; cle: string; nom: string; q: number; r: number; taille: number; couleur: string | null; classe?: string; secret?: boolean;
  version?: number;
  /** The main star's aspect carries `disparue: true` (B-122): the map draws the reference's vanished star (`carte-allure`). */
  disparue?: true;
}
export interface BoutRoute { cle: string; q: number; r: number }
export interface RouteVue { id: number; depuis: BoutRoute; vers: BoutRoute; longueur: number; publique?: boolean; version?: number; type_lien?: string }
/** A set zone has `contour: []`, its ranges `[r, q0, q1]` in `plages` and the `hexagones` count (Z-3); a polygon zone has neither. */
export interface ZoneVue { id: number; nom: string; contour: Point[]; plages?: Plage[]; hexagones?: number; couleur: string; affichage_defaut: boolean; secret?: boolean; cle?: string; version?: number; densite?: number | null }
export interface VueBlocs { blocs: BlocGenere[]; systemes: SystemeVue[]; routes: RouteVue[]; zones: ZoneVue[] }

/** The systems among `ids` whose main star (rank 0, no parent) carries `disparue: true` in its aspect. */
function disparues(db: Db, ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const lignes = db.prepare(`SELECT DISTINCT systeme_id FROM swn_astres WHERE genre = 'etoile' AND etoile_rang = 0 AND parent_id IS NULL
    AND json_extract(aspect, '$.disparue') = 1 AND systeme_id IN (${ids.map(() => '?').join(',')})`).all(...ids) as { systeme_id: number }[];
  return new Set(lignes.map((l) => l.systeme_id));
}

function systemeVue(s: LigneSysteme, niveau: NiveauLecture, eteintes?: Set<number>): SystemeVue {
  const vue: SystemeVue = { id: s.id, cle: s.cle, nom: s.nom, q: s.q, r: s.r, taille: s.taille, couleur: s.couleur };
  if (s.classe !== null) vue.classe = s.classe;
  if (eteintes?.has(s.id)) vue.disparue = true;
  if (niveau === 'mj') { vue.secret = estMasque(s); vue.version = s.version; }
  return vue;
}

/** Only the requested rectangle; routes may extend out of it when one end is inside (G-6). */
export function lireBlocs(
  db: Db, acteur: Acteur, universId: number, galaxieId: number,
  de: CoordonneesBloc, a: CoordonneesBloc,
): VueBlocs {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  validerRectangle(de, a);
  const qMin = de.bx * TAILLE_BLOC, qMax = (a.bx + 1) * TAILLE_BLOC - 1;
  const rMin = de.by * TAILLE_BLOC, rMax = (a.by + 1) * TAILLE_BLOC - 1;
  const dedans = (s: { q: number; r: number }) => s.q >= qMin && s.q <= qMax && s.r >= rMin && s.r <= rMax;
  const lisibles = systemesLisibles(db, galaxie.id, niveau);
  const parId = new Map(lisibles.map((s) => [s.id, s]));
  const dansVue = lisibles.filter(dedans);
  const definis = new Set(dansVue.map((s) => `${s.q},${s.r}`));
  // A hidden system is an empty hexagon: its anchored row is not read, so its drawn star must not show either (B-97).
  const masques = hexagonesMasques(db, galaxie.id, niveau);
  const blocs = lireBlocsGeneres(db, acteur, universId, galaxie.id, de, a).map((b) => ({
    ...b, generes: b.generes.filter(([q, r]) => !definis.has(`${q},${r}`) && !masques.has(`${q},${r}`)),
  }));
  const routes: RouteVue[] = [];
  for (const ro of routesLisibles(db, galaxie.id, niveau)) {
    const d = parId.get(ro.depuis_id), v = parId.get(ro.vers_id);
    if (!d || !v || (!dedans(d) && !dedans(v))) continue;
    const route: RouteVue = { id: ro.id, depuis: { cle: d.cle, q: d.q, r: d.r },
      vers: { cle: v.cle, q: v.q, r: v.r }, longueur: ro.longueur };
    if (ro.type_lien !== null) route.type_lien = ro.type_lien;
    if (niveau === 'mj') { route.publique = ro.publique === 1; route.version = ro.version; }
    routes.push(route);
  }
  const zones: ZoneVue[] = [];
  for (const z of zonesLisibles(db, galaxie.id, niveau)) {
    const contour = JSON.parse(z.contour) as Point[];
    const plages = z.plages === null ? null : lirePlages(z.plages);
    if (plages === null && contour.length === 0) continue;
    let boite: [number, number, number, number];
    if (plages) boite = boiteDePlages(plages);
    else {
      const qs = contour.map((p) => p[0]), rs = contour.map((p) => p[1]);
      boite = [Math.min(...qs), Math.max(...qs), Math.min(...rs), Math.max(...rs)];
    }
    if (boite[1] < qMin || boite[0] > qMax || boite[3] < rMin || boite[2] > rMax) continue;
    const zone: ZoneVue = { id: z.id, nom: z.nom, contour, couleur: z.couleur, affichage_defaut: z.affichage_defaut === 1 };
    if (plages) { zone.plages = plages; zone.hexagones = compterPlages(plages); }
    if (niveau === 'mj') { zone.secret = z.secret === 1; zone.cle = z.cle; zone.version = z.version; }
    zones.push(zone);
  }
  const eteintes = disparues(db, dansVue.map((s) => s.id));
  return { blocs, systemes: dansVue.map((s) => systemeVue(s, niveau, eteintes)), routes, zones };
}

export interface PanneauSysteme {
  nom: string; q: number; r: number; taille: number; couleur: string | null; classe?: string; notes: string;
  routes: { avec: { cle: string; nom: string }; longueur: number; type_lien?: string }[];
  lien: string;
  /** Level `mj` only. */
  id?: number; secret?: boolean; promu?: boolean; version?: number;
}

/** The stable key is resolved among readable systems, including both ends of every route. */
export function lireSysteme(db: Db, acteur: Acteur, universId: number, galaxieId: number, cle: string): PanneauSysteme {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const systemes = systemesLisibles(db, galaxie.id, niveau);
  const s = systemes.find((c) => c.cle === cle);
  if (!s) throw introuvable();
  const parId = new Map(systemes.map((c) => [c.id, c]));
  const routes: PanneauSysteme['routes'] = [];
  for (const ro of routesLisibles(db, galaxie.id, niveau)) {
    const voisin = ro.depuis_id === s.id ? ro.vers_id : ro.vers_id === s.id ? ro.depuis_id : null;
    const avec = voisin === null ? undefined : parId.get(voisin);
    if (avec) routes.push({ avec: { cle: avec.cle, nom: avec.nom }, longueur: ro.longueur, ...(ro.type_lien !== null ? { type_lien: ro.type_lien } : {}) });
  }
  const panneau: PanneauSysteme = { nom: s.nom, q: s.q, r: s.r, taille: s.taille, couleur: s.couleur, notes: s.notes, routes,
    lien: `/univers/${universId}/outils/swn/galaxie/${galaxie.id}?systeme=${encodeURIComponent(s.cle)}` };
  if (s.classe !== null) panneau.classe = s.classe;
  if (niveau === 'mj') Object.assign(panneau, { id: s.id, secret: estMasque(s), promu: s.promu === 1, version: s.version });
  return panneau;
}

export interface ResultatRecherche { cle: string; nom: string; q: number; r: number }
const plier = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Search on readable names only; short queries still go through the galaxy guard. */
export function rechercherSystemes(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, recherche: string,
): ResultatRecherche[] {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const texte = plier(recherche.trim());
  if ([...texte].length < 2) return [];
  return systemesLisibles(db, galaxie.id, niveau)
    .filter((s) => plier(s.nom).includes(texte))
    .sort((x, y) => {
      const nx = plier(x.nom), ny = plier(y.nom);
      return nx < ny ? -1 : nx > ny ? 1 : x.cle < y.cle ? -1 : x.cle > y.cle ? 1 : 0;
    })
    .slice(0, 20).map(({ cle, nom, q, r }) => ({ cle, nom, q, r }));
}

/** One route of a galaxy as the blocks give it (level `mj` carries `publique` and `version`), by its id. */
export function lireRoute(db: Db, acteur: Acteur, universId: number, galaxieId: number, id: number): RouteVue {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const parId = new Map(systemesLisibles(db, galaxie.id, niveau).map((s) => [s.id, s]));
  const ro = routesLisibles(db, galaxie.id, niveau).find((r) => r.id === id);
  const d = ro && parId.get(ro.depuis_id), v = ro && parId.get(ro.vers_id);
  if (!ro || !d || !v) throw introuvable();
  const route: RouteVue = { id: ro.id, depuis: { cle: d.cle, q: d.q, r: d.r }, vers: { cle: v.cle, q: v.q, r: v.r }, longueur: ro.longueur };
  if (ro.type_lien !== null) route.type_lien = ro.type_lien;
  if (niveau === 'mj') { route.publique = ro.publique === 1; route.version = ro.version; }
  return route;
}

/** One zone of a galaxy as the blocks give it, by its key. */
export function lireZone(db: Db, acteur: Acteur, universId: number, galaxieId: number, cle: string): ZoneVue {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  const z = zonesLisibles(db, galaxie.id, niveau).find((c) => c.cle === cle);
  if (!z) throw introuvable();
  const zone: ZoneVue = { id: z.id, nom: z.nom, contour: JSON.parse(z.contour) as Point[], couleur: z.couleur, affichage_defaut: z.affichage_defaut === 1 };
  if (z.plages !== null) { zone.plages = lirePlages(z.plages); zone.hexagones = compterPlages(zone.plages); }
  if (niveau === 'mj') { zone.secret = z.secret === 1; zone.cle = z.cle; zone.version = z.version; zone.densite = z.densite; }
  return zone;
}
