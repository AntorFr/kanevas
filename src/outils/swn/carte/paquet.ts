// A whole galaxy as ONE document, for a map read without the server (the session table, on the tablet of the GM): the rows of
// the tables, what the pure files of this folder need to answer as the server does. It is the GM's: it carries the seed and
// the hidden rows with their flags, and never goes to a player. What a player reads is computed from it at his level
// (`lecteurCarte(coeur, paquet, 'joueur')`), never cut out of the GM's answer.
import type { AstreLu, ElementLu, FicheLiee, FormationLue } from './interieur.js';
import type { Objet, RouteLue, SystemeLu, ZoneLue } from './lignes.js';

/** Raised when a reader of the previous form would misread this one. */
export const FORMAT_CARTE = 1;

export interface PaquetGalaxie {
  universId: number;
  /** Of the tool: may the players open it, and its jump range by level of drive. */
  outil: { ouvert_joueurs: boolean; portee_saut: number };
  galaxie: { id: number; titre: string; visible: number; graine: string; densite_defaut: number; version: number };
  /** `valeurs`: the JSON the core takes as it is. */
  reglages: { versionGenerateur: number; valeurs: string };
  /** The overrides of the galaxy, `[type, parameters]`. */
  aspects: [string, Objet][];
  /** Every list is in order of id: the order settles the first route towards a neighbour, the ties of a journey, the reference. */
  systemes: (SystemeLu & { transition: number | null; voile: string | null })[];
  routes: RouteLue[];
  zones: ZoneLue[];
  astres: (AstreLu & { systeme_id: number })[];
  formations: (FormationLue & { systeme_id: number })[];
  /** `reserve`: 1 for the GM only. */
  elements: (ElementLu & { systeme_id: number })[];
  /** The linked sheets, resolved at both levels: whether one is read depends on its sections, which are not here. */
  fiches: { id: number; mj: Omit<FicheLiee, 'id'> | null; joueur: Omit<FicheLiee, 'id'> | null }[];
}

/** What the session carries of the map: the galaxies of the universe, by title. None: no galaxy, or the tool is off. */
export interface PaquetCarte { format: typeof FORMAT_CARTE; galaxies: PaquetGalaxie[] }

/** Reads what came from a package or from the site: `null` for anything this version does not understand. */
export function lirePaquetCarte(brut: unknown): PaquetCarte | null {
  const p = brut as Partial<PaquetCarte> | null | undefined;
  return typeof p === 'object' && p !== null && p.format === FORMAT_CARTE && Array.isArray(p.galaxies) ? (p as PaquetCarte) : null;
}
