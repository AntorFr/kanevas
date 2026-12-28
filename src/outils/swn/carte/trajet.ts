// The shortest journey between two systems (G-5), on the routes the level reads: the pure rule and its tie-breaks.
import { plusCourtChemin } from '../regles/chemin.js';
import { libelleTrajet } from '../regles/format.js';
import type { RouteLue, SystemeLu } from './lignes.js';

export interface DemandeTrajet {
  depart: string;
  arrivee: string;
  moteur?: number;
  routes?: 'toutes' | 'publiques';
}
export interface EtapeTrajet { cle: string; nom: string; q: number; r: number }
export interface TronconTrajet { depuis: string; vers: string; longueur: number; jours: number }
export type VueTrajet =
  | { trouve: false; libelle: string }
  | { trouve: true; etapes: EtapeTrajet[]; troncons: TronconTrajet[]; cases: number; jours: number; libelle: string };

/** What is not answered: a system this level does not read (the same words as an unknown one), or a demand that is no demand. */
export type RefusTrajet = { refus: 'introuvable' } | { refus: 'invalide'; message: string };

/** A player's `toutes` has exactly the same result as `publiques`, without a signal: he is given the public routes only. */
export function composerTrajet(
  systemes: readonly SystemeLu[], routesLues: readonly RouteLue[], porteeSaut: () => number, demande: DemandeTrajet,
): VueTrajet | RefusTrajet {
  const parCle = new Map(systemes.map((s) => [s.cle, s]));
  if (!parCle.has(demande.depart) || !parCle.has(demande.arrivee)) return { refus: 'introuvable' };
  const moteur = demande.moteur === undefined ? 2 : demande.moteur;
  const choixRoutes = demande.routes === undefined ? 'toutes' : demande.routes;
  if (!Number.isInteger(moteur) || moteur < 1 || moteur > 6) return { refus: 'invalide', message: 'Choisissez un moteur de 1 à 6.' };
  if (choixRoutes !== 'toutes' && choixRoutes !== 'publiques') return { refus: 'invalide', message: 'Choisissez les routes toutes ou publiques.' };
  if (demande.depart === demande.arrivee) return { refus: 'invalide', message: 'Choisissez deux systèmes différents.' };
  const parId = new Map(systemes.map((s) => [s.id, s]));
  const routes = routesLues
    .filter((r) => choixRoutes === 'toutes' || r.publique === 1)
    .flatMap((r) => {
      const d = parId.get(r.depuis_id), v = parId.get(r.vers_id);
      return d && v ? [{ a: d.cle, b: v.cle, longueur: r.longueur }] : [];
    });
  const resultat = plusCourtChemin(routes, demande.depart, demande.arrivee, moteur, porteeSaut());
  if (!resultat.trouve) return { trouve: false, libelle: 'Aucun trajet avec ce moteur.' };
  return {
    trouve: true,
    etapes: resultat.systemes.map((cle) => {
      const s = parCle.get(cle)!;
      return { cle: s.cle, nom: s.nom, q: s.q, r: s.r };
    }),
    troncons: resultat.troncons.map((t) => ({ depuis: t.de, vers: t.vers, longueur: t.longueur, jours: t.longueur / moteur + 1 })),
    cases: resultat.cases, jours: resultat.jours, libelle: libelleTrajet(resultat.cases, resultat.jours),
  };
}
