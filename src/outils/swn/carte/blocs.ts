// The blocks of the galaxy as the map asks for them (G-6): the drawn stars, then the systems, routes and zones the level reads.
import { boiteDePlages, compterPlages, type Plage } from '../regles/forme.js';
import type { Point } from '../regles/hex.js';
import { estMasque, type NiveauLecture } from './filtre.js';
import type { RouteLue, SystemeLu, ZoneLue } from './lignes.js';
import { TAILLE_BLOC, type CoordonneesBloc, type EtoileGeneree } from './tirage.js';

export interface BlocGenere extends CoordonneesBloc { generes: EtoileGeneree[] }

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

/** The aspect of a main star that has vanished: `true`, or the 1 the database reads it as. */
export const aspectDisparu = (aspect: Record<string, unknown>): boolean => aspect.disparue === true || aspect.disparue === 1;

/** A system as the blocks give it. */
export function systemeVue(s: SystemeLu, niveau: NiveauLecture, eteintes: ReadonlySet<number>): SystemeVue {
  const vue: SystemeVue = { id: s.id, cle: s.cle, nom: s.nom, q: s.q, r: s.r, taille: s.taille, couleur: s.couleur };
  if (s.classe !== null) vue.classe = s.classe;
  if (eteintes.has(s.id)) vue.disparue = true;
  if (niveau === 'mj') { vue.secret = estMasque(s); vue.version = s.version; }
  return vue;
}

/** A route between two readable systems. */
export function routeVue(ro: RouteLue, d: BoutRoute, v: BoutRoute, niveau: NiveauLecture): RouteVue {
  const route: RouteVue = { id: ro.id, depuis: { cle: d.cle, q: d.q, r: d.r }, vers: { cle: v.cle, q: v.q, r: v.r }, longueur: ro.longueur };
  if (ro.type_lien !== null) route.type_lien = ro.type_lien;
  if (niveau === 'mj') { route.publique = ro.publique === 1; route.version = ro.version; }
  return route;
}

/** A zone as the blocks give it. */
export function zoneVue(z: ZoneLue, niveau: NiveauLecture): ZoneVue {
  const zone: ZoneVue = { id: z.id, nom: z.nom, contour: z.contour, couleur: z.couleur, affichage_defaut: z.affichage_defaut === 1 };
  if (z.plages) { zone.plages = z.plages; zone.hexagones = compterPlages(z.plages); }
  if (niveau === 'mj') { zone.secret = estMasque(z); zone.cle = z.cle; zone.version = z.version; }
  return zone;
}

export interface EntreesVueBlocs {
  niveau: NiveauLecture;
  /** What this level reads, in order of id. */
  systemes: readonly SystemeLu[]; routes: readonly RouteLue[]; zones: readonly ZoneLue[];
  /** `q,r` of the systems this level may NOT read: an empty hexagon, its drawn star taken out too (B-97). */
  masques: ReadonlySet<string>;
  /** Of the readable systems of the rectangle, those whose main star has vanished. */
  eteintes: (ids: number[]) => ReadonlySet<number>;
  /** The drawn stars of the rectangle, before the defined systems take their place. */
  generes: () => BlocGenere[];
}

/** Only the requested rectangle (already checked: `rectangleValide`); routes may extend out of it when one end is inside (G-6). */
export function composerBlocs(e: EntreesVueBlocs, de: CoordonneesBloc, a: CoordonneesBloc): VueBlocs {
  const qMin = de.bx * TAILLE_BLOC, qMax = (a.bx + 1) * TAILLE_BLOC - 1;
  const rMin = de.by * TAILLE_BLOC, rMax = (a.by + 1) * TAILLE_BLOC - 1;
  const dedans = (s: { q: number; r: number }) => s.q >= qMin && s.q <= qMax && s.r >= rMin && s.r <= rMax;
  const parId = new Map(e.systemes.map((s) => [s.id, s]));
  const dansVue = e.systemes.filter(dedans);
  const definis = new Set(dansVue.map((s) => `${s.q},${s.r}`));
  const blocs = e.generes().map((b) => ({
    ...b, generes: b.generes.filter(([q, r]) => !definis.has(`${q},${r}`) && !e.masques.has(`${q},${r}`)),
  }));
  const routes: RouteVue[] = [];
  for (const ro of e.routes) {
    const d = parId.get(ro.depuis_id), v = parId.get(ro.vers_id);
    if (!d || !v || (!dedans(d) && !dedans(v))) continue;
    routes.push(routeVue(ro, d, v, e.niveau));
  }
  const zones: ZoneVue[] = [];
  for (const z of e.zones) {
    if (z.plages === null && z.contour.length === 0) continue;
    let boite: [number, number, number, number];
    if (z.plages) boite = boiteDePlages(z.plages);
    else {
      const qs = z.contour.map((p) => p[0]), rs = z.contour.map((p) => p[1]);
      boite = [Math.min(...qs), Math.max(...qs), Math.min(...rs), Math.max(...rs)];
    }
    if (boite[1] < qMin || boite[0] > qMax || boite[3] < rMin || boite[2] > rMax) continue;
    zones.push(zoneVue(z, e.niveau));
  }
  const eteintes = e.eteintes(dansVue.map((s) => s.id));
  return { blocs, systemes: dansVue.map((s) => systemeVue(s, e.niveau, eteintes)), routes, zones };
}
