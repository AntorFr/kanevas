// The rows the compositions of this folder take: what the tables hold, JSON columns already read. The server reads them with
// SQL, already filtered at the level of the reader; a package carries them all, and its reader filters them (`filtre.ts`).
import type { Plage } from '../regles/forme.js';
import { lirePlages } from '../regles/forme.js';
import type { Point } from '../regles/hex.js';

export type Objet = Record<string, unknown>;

export interface SystemeLu {
  id: number; cle: string; nom: string; q: number; r: number; taille: number; couleur: string | null; classe: string | null;
  notes: string; secret: number; promu: number; version: number;
}
export interface RouteLue {
  id: number; depuis_id: number; vers_id: number; publique: number; longueur: number; version: number; type_lien: string | null;
}
export interface ZoneLue {
  id: number; cle: string; nom: string; contour: Point[]; plages: Plage[] | null; couleur: string;
  densite: number | null; secret: number; version: number; affichage_defaut: number;
}

/** A zone as its table holds it, its two shapes read: ONCE per reading, never per block (`contient` keeps an index by array). */
export function lireZoneStockee(z: Omit<ZoneLue, 'contour' | 'plages'> & { contour: string; plages: string | null }): ZoneLue {
  return {
    id: z.id, cle: z.cle, nom: z.nom, contour: JSON.parse(z.contour) as Point[], plages: z.plages === null ? null : lirePlages(z.plages),
    couleur: z.couleur, densite: z.densite, secret: z.secret, version: z.version, affichage_defaut: z.affichage_defaut,
  };
}
