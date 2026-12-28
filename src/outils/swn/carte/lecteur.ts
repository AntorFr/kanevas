// Answers the readings of the map from a package, as the server answers them from its tables: the same pure compositions, on
// rows filtered here where the server filters them in SQL. `src/services/swn/paquet-carte.test.ts` compares the two, answer by answer, at both levels.
import { composerBlocs, aspectDisparu, routeVue, systemeVue, zoneVue, type BlocGenere, type VueBlocs } from './blocs.js';
import type { CoeurCarte } from './coeur.js';
import {
  elementLisibleAuNiveau, galaxieLisibleAuNiveau, lisibleAuNiveau, routeLisibleAuNiveau, zoneLisibleAuNiveau, type NiveauLecture,
} from './filtre.js';
import { composerDefini, composerTire, tirerSysteme, type FicheLiee, type InterieurVue } from './interieur.js';
import type { PaquetGalaxie } from './paquet.js';
import { composerSorties, type SortieVue } from './sorties.js';
import { composerPanneau, rechercher, reference, type PanneauSysteme, type ReferenceGalaxie, type ResultatRecherche } from './systeme.js';
import { blocDe, entreesBloc, rectangleValide, systemesExclusants, tirerEtoiles, type CoordonneesBloc } from './tirage.js';
import { composerTrajet, type DemandeTrajet, type RefusTrajet, type VueTrajet } from './trajet.js';

export interface VueGalaxie {
  id: number; titre: string; visible?: boolean; version: number; niveau: NiveauLecture;
  porteeSaut: number; reference: ReferenceGalaxie | null;
}

/**
 * What this level reads by name, whole: what a list of places or a search over all of them needs, and the server has no reading
 * for (a rectangle of blocks holds only what lies in it). The same shapes as in the blocks.
 */
export type RepertoireCarte = Pick<VueBlocs, 'systemes' | 'routes' | 'zones'>;

/**
 * The seven readings of the server, and the directory. `null` is the `introuvable` of the server — unknown and hidden are the same answer; a rectangle that is
 * no rectangle is `null` too.
 */
export interface LecteurCarte {
  niveau: NiveauLecture;
  repertoire: () => RepertoireCarte;
  galaxie: () => VueGalaxie;
  blocs: (de: CoordonneesBloc, a: CoordonneesBloc) => VueBlocs | null;
  systeme: (cle: string) => PanneauSysteme | null;
  interieur: (q: number, r: number) => InterieurVue | null;
  sorties: (q: number, r: number) => SortieVue[] | null;
  rechercher: (texte: string) => ResultatRecherche[];
  trajet: (demande: DemandeTrajet) => VueTrajet | RefusTrajet;
}

const parSysteme = <T extends { systeme_id: number }>(lignes: readonly T[]): Map<number, Omit<T, 'systeme_id'>[]> => {
  const m = new Map<number, Omit<T, 'systeme_id'>[]>();
  for (const { systeme_id, ...reste } of lignes) { const l = m.get(systeme_id); if (l) l.push(reste); else m.set(systeme_id, [reste]); }
  return m;
};

/** The reader of one galaxy at one level; `null` when this level may not open it (the tool closed to the players, a galaxy not visible). */
export function lecteurCarte(coeur: CoeurCarte, p: PaquetGalaxie, niveau: NiveauLecture): LecteurCarte | null {
  const { galaxie, reglages } = p;
  if (!galaxieLisibleAuNiveau(niveau, galaxie, p.outil.ouvert_joueurs)) return null;
  const tous = new Map(p.systemes.map((s) => [s.id, s]));
  const systemes = p.systemes.filter((s) => lisibleAuNiveau(niveau, s));
  const routes = p.routes.filter((ro) => {
    const d = tous.get(ro.depuis_id), v = tous.get(ro.vers_id);
    return d !== undefined && v !== undefined && routeLisibleAuNiveau(niveau, ro, d, v);
  });
  const zones = p.zones.filter((z) => zoneLisibleAuNiveau(niveau, z));
  const masques = new Set(p.systemes.filter((s) => !lisibleAuNiveau(niveau, s)).map((s) => `${s.q},${s.r}`));
  const astres = parSysteme(p.astres), formations = parSysteme(p.formations), elements = parSysteme(p.elements);
  const surcharges = new Map(p.aspects);
  const fiches = new Map<number, FicheLiee>(p.fiches.flatMap((f) => { const lue = f[niveau]; return lue ? [[f.id, { id: f.id, ...lue }] as const] : []; }));
  const eteints = new Set(p.astres.filter((a) => a.genre === 'etoile' && a.etoile_rang === 0 && a.parent_cle === null && aspectDisparu(a.aspect)).map((a) => a.systeme_id));
  const entrees = { niveau, surcharges, versionGenerateur: reglages.versionGenerateur };

  const interieur = (q: number, r: number): InterieurVue | null => {
    if (!Number.isSafeInteger(q) || !Number.isSafeInteger(r)) return null;
    const s = p.systemes.find((x) => x.q === q && x.r === r);
    if (s) {
      if (!lisibleAuNiveau(niveau, s)) return null;
      return composerDefini(coeur, {
        ...entrees, systeme: s, astres: astres.get(s.id) ?? [], formations: formations.get(s.id) ?? [],
        elements: (elements.get(s.id) ?? []).filter((e) => elementLisibleAuNiveau(niveau, { secret: e.reserve })), fiches,
      });
    }
    const bloc = blocDe(q, r);
    const tire = tirerSysteme(coeur, galaxie, zones, systemesExclusants(p.systemes, bloc, bloc), reglages, q, r);
    return tire && composerTire(coeur, { ...entrees, q, r, tire, versionGalaxie: galaxie.version });
  };

  return {
    niveau,
    repertoire: () => ({
      systemes: systemes.map((s) => systemeVue(s, niveau, eteints)),
      routes: routes.map((ro) => routeVue(ro, tous.get(ro.depuis_id)!, tous.get(ro.vers_id)!, niveau)),
      zones: zones.map((z) => zoneVue(z, niveau)),
    }),
    galaxie: () => ({
      id: galaxie.id, titre: galaxie.titre, version: galaxie.version, niveau, porteeSaut: p.outil.portee_saut, reference: reference(systemes),
      ...(niveau === 'mj' ? { visible: galaxie.visible === 1 } : {}),
    }),
    blocs: (de, a) => {
      if (!rectangleValide(de, a)) return null;
      return composerBlocs({
        niveau, systemes, routes, zones, masques, eteintes: () => eteints,
        generes: () => {
          const exclusants = systemesExclusants(p.systemes, de, a);
          const blocs: BlocGenere[] = [];
          for (let by = de.by; by <= a.by; by++) for (let bx = de.bx; bx <= a.bx; bx++) {
            blocs.push({ bx, by, generes: tirerEtoiles(coeur, galaxie.graine, bx, by, entreesBloc(bx, by, zones, galaxie.densite_defaut, exclusants)) });
          }
          return blocs;
        },
      }, de, a);
    },
    systeme: (cle) => composerPanneau(systemes, routes, niveau, cle, { universId: p.universId, galaxieId: galaxie.id }),
    interieur,
    // As the server: no exit of a system this level does not read.
    sorties: (q, r) => (interieur(q, r) === null ? null : composerSorties(coeur, systemes, routes, q, r)),
    rechercher: (texte) => rechercher(systemes, texte),
    trajet: (demande) => composerTrajet(systemes, routes, () => p.outil.portee_saut, demande),
  };
}
