// The exits of a system towards its neighbours (AD-carte-3), from the systems and routes the level reads, in order of id: a
// private route or a hidden neighbour yields no entry, no gap and no count.
import type { CoeurCarte } from './coeur.js';
import type { RouteLue, SystemeLu } from './lignes.js';

export interface SortieVue { q: number; r: number; heure: number; nom: string | null; distance: number; type_lien: string | null }

export function composerSorties(
  coeur: Pick<CoeurCarte, 'heure_vers_voisin'>, systemes: readonly SystemeLu[], routes: readonly RouteLue[], q: number, r: number,
): SortieVue[] {
  const origine = systemes.find((s) => s.q === q && s.r === r);
  if (!origine) return [];
  const parId = new Map(systemes.map((s) => [s.id, s]));
  const vus = new Set<number>();
  const sorties: SortieVue[] = [];
  for (const ro of routes) {
    const autre = ro.depuis_id === origine.id ? ro.vers_id : ro.vers_id === origine.id ? ro.depuis_id : null;
    const voisin = autre === null ? undefined : parId.get(autre);
    if (!voisin || voisin.id === origine.id || vus.has(voisin.id)) continue;
    vus.add(voisin.id);
    sorties.push({ q: voisin.q, r: voisin.r, heure: coeur.heure_vers_voisin(q, r, voisin.q, voisin.r), nom: voisin.nom, distance: ro.longueur, type_lien: ro.type_lien });
  }
  return sorties;
}
