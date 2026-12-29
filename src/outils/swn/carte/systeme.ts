// What is read of ONE system, by its key or by its name, and the reference of the distances. `systemes` and `routes` are those
// the level reads, in order of id: the order settles which route comes first.
import { estMasque, type NiveauLecture } from './filtre.js';
import type { RouteLue, SystemeLu } from './lignes.js';

export interface PanneauSysteme {
  nom: string; q: number; r: number; taille: number; couleur: string | null; classe?: string; notes: string;
  routes: { avec: { cle: string; nom: string }; longueur: number; type_lien?: string }[];
  lien: string;
  /** Level `mj` only. */
  id?: number; secret?: boolean; promu?: boolean; version?: number;
}

/** The stable key is resolved among readable systems, including both ends of every route; `null` when this level reads none. */
export function composerPanneau(
  systemes: readonly SystemeLu[], routesLues: readonly RouteLue[], niveau: NiveauLecture, cle: string, adresse: { universId: number; galaxieId: number },
): PanneauSysteme | null {
  const s = systemes.find((c) => c.cle === cle);
  if (!s) return null;
  const parId = new Map(systemes.map((c) => [c.id, c]));
  const routes: PanneauSysteme['routes'] = [];
  for (const ro of routesLues) {
    const voisin = ro.depuis_id === s.id ? ro.vers_id : ro.vers_id === s.id ? ro.depuis_id : null;
    const avec = voisin === null ? undefined : parId.get(voisin);
    if (avec) routes.push({ avec: { cle: avec.cle, nom: avec.nom }, longueur: ro.longueur, ...(ro.type_lien !== null ? { type_lien: ro.type_lien } : {}) });
  }
  const panneau: PanneauSysteme = { nom: s.nom, q: s.q, r: s.r, taille: s.taille, couleur: s.couleur, notes: s.notes, routes,
    lien: `/univers/${adresse.universId}/outils/swn/galaxie/${adresse.galaxieId}?systeme=${encodeURIComponent(s.cle)}` };
  if (s.classe !== null) panneau.classe = s.classe;
  if (niveau === 'mj') Object.assign(panneau, { id: s.id, secret: estMasque(s), promu: s.promu === 1, version: s.version });
  return panneau;
}

export interface ResultatRecherche { cle: string; nom: string; q: number; r: number }

/** A name without its accents nor its capitals: what a search compares. */
export const plier = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Search on readable names only; nothing under two characters, twenty at most. */
export function rechercher(systemes: readonly SystemeLu[], recherche: string): ResultatRecherche[] {
  const texte = plier(recherche.trim());
  if ([...texte].length < 2) return [];
  return systemes
    .filter((s) => plier(s.nom).includes(texte))
    .sort((x, y) => {
      const nx = plier(x.nom), ny = plier(y.nom);
      return nx < ny ? -1 : nx > ny ? 1 : x.cle < y.cle ? -1 : x.cle > y.cle ? 1 : 0;
    })
    .slice(0, 20).map(({ cle, nom, q, r }) => ({ cle, nom, q, r }));
}

export interface ReferenceGalaxie { cle: string; nom: string; q: number; r: number }

/** The system at the origin when this level reads it, else the first one defined (the twin of `referenceGalaxie` of the server). */
export function reference(systemes: readonly SystemeLu[]): ReferenceGalaxie | null {
  const s = systemes.find((x) => x.q === 0 && x.r === 0) ?? systemes[0];
  return s ? { cle: s.cle, nom: s.nom, q: s.q, r: s.r } : null;
}
