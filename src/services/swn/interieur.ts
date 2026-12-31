// The one read of the interior of a system (AD-systeme-3): the only caller of the core's `tirer_systeme` and
// `transition_defaut` in the services. A hexagon with a `swn_systemes` row is a defined system (its rows are the
// truth); one without is drawn by the core from the star the block's draw holds there, or is not found. The rows are composed
// by `src/outils/swn/carte/interieur.ts`, which the reader of a package calls too.
import type { Db } from '../../db/db.js';
import type { CoeurCarte } from '../../outils/swn/carte/coeur.js';
import {
  composerDefini, composerTire, tirerSysteme, type AstreLu, type ElementLu, type FicheLiee, type FormationLue, type InterieurVue, type Tire,
} from '../../outils/swn/carte/interieur.js';
import { lireZoneStockee, type Objet } from '../../outils/swn/carte/lignes.js';
import { blocDe } from '../../outils/swn/carte/tirage.js';
import { chargerModule } from '../../wasm/charger.js';
import { introuvable } from '../erreurs.js';
import { texteBrut } from '../markdown.js';
import type { Acteur } from '../types.js';
import { roleDe, sqlFicheLisible, sqlSectionLisible } from '../droits.js';
import { colonneReserve, sqlElementLisible, systemeLisible } from './lisibilite.js';
import { aspectLu } from './elements-aspect.js';
import { galaxieLisible, zonesLisibles, type LigneGalaxie, type NiveauLecture } from './galaxies.js';
import { systemesExclusants } from './tirage-etoiles.js';
import { reglagesDe } from './reglages.js';
import { surchargesDe } from './catalogue-aspects.js';

export type { AstreVue, ElementVue, FicheLiee, FormationVue, InterieurVue, Tire } from '../../outils/swn/carte/interieur.js';

type Coeur = Pick<CoeurCarte, 'tirer_bloc' | 'tirer_systeme' | 'transition_defaut' | 'graine_de'>;

// Loaded once at import so that the service stays synchronous; a failed load makes every read throw the generic error.
let coeur: Coeur | undefined;
try {
  coeur = await chargerModule<Coeur>('coeur');
} catch {
  coeur = undefined;
}
function leCoeur(): Coeur {
  if (!coeur) throw new Error('Wasm module "coeur" is missing or unreadable.');
  return coeur;
}

export const RESUME_MAX = 280;

/** The rows of a defined system in order of id, their JSON read: the elements this level reads, no hole and no count of the others. */
export function lignesInterieur(db: Db, systemeId: number, niveau: NiveauLecture): { astres: AstreLu[]; formations: FormationLue[]; elements: ElementLu[] } {
  const astres = db.prepare(`SELECT a.cle, a.genre, p.cle AS parent_cle, a.etoile_rang, a.type, a.nom, a.orbite, a.heure,
      a.taille, a.aspect, a.version, a.description, a.fiche_id FROM swn_astres a LEFT JOIN swn_astres p ON p.id = a.parent_id
      WHERE a.systeme_id = ? ORDER BY a.id`).all(systemeId) as (Omit<AstreLu, 'aspect'> & { aspect: string })[];
  const formations = db.prepare(`SELECT cle, forme, nom, parametres, etoile_rang, version, description, fiche_id FROM swn_formations
      WHERE systeme_id = ? ORDER BY id`).all(systemeId) as (Omit<FormationLue, 'parametres'> & { parametres: string })[];
  // One predicate for what the reader sees of the elements (`sqlElementLisible`): a reserved one is absent, no hole, no count.
  const elements = db.prepare(`SELECT e.cle, e.genre, e.nom, e.description, a.cle AS sur,
      CASE WHEN e.astre_id IS NULL THEN e.orbite ELSE a.orbite END AS orbite,
      CASE WHEN e.astre_id IS NULL THEN e.heure ELSE a.heure END AS heure,
      CASE WHEN e.astre_id IS NULL THEN NULL ELSE e.orbite END AS autour_rang,
      CASE WHEN e.astre_id IS NULL THEN NULL ELSE e.heure END AS autour_heure,
      e.aspect, e.version, e.fiche_id, ${colonneReserve('e')}
      FROM swn_elements e JOIN swn_systemes s ON s.id = e.systeme_id LEFT JOIN swn_astres a ON a.id = e.astre_id
      WHERE e.systeme_id = ? AND ${sqlElementLisible('e', 's', niveau)} ORDER BY e.id`).all(systemeId) as (Omit<ElementLu, 'aspect'> & { aspect: string })[];
  return {
    astres: astres.map((a) => ({ ...a, aspect: JSON.parse(a.aspect) as Objet })),
    formations: formations.map((f) => ({ ...f, parametres: JSON.parse(f.parametres) as Objet })),
    elements: elements.map((e) => ({ ...e, aspect: aspectLu(e.genre, e.aspect) })),
  };
}

/**
 * The interior of the system at `(q, r)`. Role, unknown galaxy, hexagon without star and a secret system seen by a
 * player (or a GM in Player mode) are the same `introuvable`. There is no guard per body (AD-150) and nothing
 * hidden, no raw `fiche_id`, no `secret`, no row id leaves.
 */
export function lireInterieur(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, q: number, r: number,
): InterieurVue {
  const { galaxie, niveau } = galaxieLisible(db, acteur, universId, galaxieId);
  if (!Number.isSafeInteger(q) || !Number.isSafeInteger(r)) throw introuvable();
  const entrees = { niveau, surcharges: surchargesDe(db, galaxie.id), versionGenerateur: reglagesDe(db, galaxie.id).versionGenerateur };
  const ligne = db.prepare('SELECT id, cle, nom, q, r, transition, voile, version FROM swn_systemes WHERE galaxie_id = ? AND q = ? AND r = ?')
    .get(galaxie.id, q, r) as { id: number; cle: string; nom: string; q: number; r: number; transition: number | null; voile: string | null; version: number } | undefined;
  if (ligne) {
    if (!systemeLisible(db, acteur, ligne.id)) throw introuvable();
    const lignes = lignesInterieur(db, ligne.id, niveau);
    const fiches = fichesLisibles(db, acteur, universId, [...lignes.astres, ...lignes.formations, ...lignes.elements].map((x) => x.fiche_id));
    return composerDefini(leCoeur(), { ...entrees, systeme: ligne, ...lignes, fiches });
  }
  // No row: the star must be the one the block's draw holds at (q, r), with the exclusions of every reader.
  const tire = lireTire(db, galaxie, niveau, q, r);
  if (!tire) throw introuvable();
  return composerTire(leCoeur(), { ...entrees, q, r, tire, versionGalaxie: galaxie.version });
}

/**
 * The sheets of `ids` this reader reads, `{id, titre}` by id, in one query (AD-liens-2): the rule of `lireRelations`
 * (`sqlFicheLisible`), the sheet's own title at each reading, a sheet of another universe never.
 */
export function fichesLisibles(db: Db, acteur: Acteur, universId: number, ids: (number | null)[]): Map<number, FicheLiee> {
  const uniques = [...new Set(ids.filter((i): i is number => i !== null))];
  if (uniques.length === 0) return new Map();
  const role = roleDe(db, universId, acteur.compteId);
  if (!role) return new Map();
  const lisible = sqlFicheLisible(role, acteur, 'f');
  const lignes = db.prepare(`SELECT f.id, f.titre FROM fiches f WHERE f.univers_id = ? AND f.id IN (${uniques.map(() => '?').join(',')})
      ${lisible ? `AND ${lisible.sql}` : ''}`).all(universId, ...uniques, ...(lisible?.params ?? [])) as { id: number; titre: string }[];
  // The summary: `contenu_public` of the first section this reader reads (the same predicate as the sheet's), never `contenu`.
  const sections = sqlSectionLisible(role, acteur, 's');
  const lireSection = db.prepare(`SELECT s.contenu_public FROM sections s WHERE s.fiche_id = ? AND trim(s.contenu_public) <> ''
      ${sections ? `AND ${sections.sql}` : ''} ORDER BY s.ordre LIMIT 1`);
  return new Map(lignes.map((l) => {
    const section = lireSection.get(l.id, ...(sections?.params ?? [])) as { contenu_public: string } | undefined;
    const resume = section ? texteBrut(section.contenu_public, RESUME_MAX) : '';
    return [l.id, { id: l.id, titre: l.titre, ...(resume !== '' ? { resume } : {}) }];
  }));
}

/** The core's draw of the interior of a star, as its JSON: the one call of `tirer_systeme`, with a version and an override. */
export function tirerInterieur(etoile: { q: number; r: number; taille: number; lettre: string }, version: number, valeurs: string): string {
  return leCoeur().tirer_systeme(etoile.q, etoile.r, etoile.taille, etoile.lettre, version, valeurs);
}

/**
 * The system the draw holds at `(q, r)` for this level, with its star, or null: the one place a drawn interior is
 * computed, which the anchoring of `ecriture-systeme.ts` reuses so that what it freezes is what was read.
 */
export function lireTire(db: Db, galaxie: LigneGalaxie, niveau: NiveauLecture, q: number, r: number): Tire | null {
  const bloc = blocDe(q, r);
  const zones = zonesLisibles(db, galaxie.id, niveau).map(lireZoneStockee);
  return tirerSysteme(leCoeur(), galaxie, zones, systemesExclusants(db, galaxie.id, bloc, bloc), reglagesDe(db, galaxie.id), q, r);
}
