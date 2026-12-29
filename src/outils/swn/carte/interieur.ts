// The interior of a system (AD-systeme-3), composed from rows already read or drawn by the core. A hexagon with a row is a
// defined system (its rows are the truth); one without is drawn from the star the block's draw holds there, or is not found.
// Nothing hidden, no raw `fiche_id`, no `secret`, no row id leaves (AD-150).
import { fusionSurcharges } from './aspects.js';
import type { CoeurCarte } from './coeur.js';
import type { NiveauLecture } from './filtre.js';
import type { Objet, ZoneLue } from './lignes.js';
import { blocDe, entreesBloc, tirerEtoileComplete, type EtoileTiree } from './tirage.js';

/** `amas` (carte-allure): a field of asteroids, drawn as rocks round its place (its `aspect.materiaux`, as a formation's). */
export const GENRES_ELEMENT = ['vaisseau', 'ville', 'station', 'base', 'autre', 'amas'] as const;
export type GenreElement = (typeof GENRES_ELEMENT)[number];

/** `materiaux`: the rocks of a field (`amas` only), `[name, weight]` pairs as a formation's; `photo` (carte-allure): the settings
 *  of its photograph, a formation's `parametres.photo` (the core's bounds). */
export interface AspectElement { icone: string; couleur: string; materiaux?: [string, number][]; photo?: Record<string, unknown> }

export interface FicheLiee {
  id: number; titre: string;
  /** At most 280 characters of plain text of the first section the reader reads (AD-apercus-1); absent when it has none. */
  resume?: string;
}
export interface AstreVue {
  cle: string; genre: 'etoile' | 'planete' | 'lune' | 'comete'; parent_cle: string | null; etoile_rang: number; type: string;
  nom: string | null; orbite: number | null; heure: number; taille: number; aspect: Record<string, unknown>;
  /** Token of the write (AD-edition-2): a GM outside Player mode only; a drawn body reads 1. */
  version?: number;
  /** The linked sheet, only when the reader reads it (AD-liens-2); a hidden sheet is `null`, like no link at all. */
  fiche: FicheLiee | null;
  /** Plain text of a defined body, for the form « Modifier » of the writing GM only (absent when empty). */
  description?: string;
}
export interface FormationVue {
  cle: string; forme: 'anneau' | 'nuage'; nom: string | null; parametres: Record<string, unknown>; etoile_rang: number;
  version?: number;
  fiche: FicheLiee | null;
  /** As for a body: the writing GM only. */
  description?: string;
}
/**
 * A non-celestial element (B-96). Its place is read, never stored, when it sits on a body: `sur` is that body's `cle` and
 * `orbite` / `heure` are the body's, so the element follows it; `autour` is then its own rank and bearing round the body
 * when it has them (carte-allure: the system map draws it there), else `null`. `reserve` and `version` only for the writing GM.
 */
export interface ElementVue {
  cle: string; genre: GenreElement; nom: string; sur: string | null; orbite: number | null; heure: number;
  autour: { rang: number; heure: number } | null;
  aspect: AspectElement; fiche: FicheLiee | null; description?: string;
  /** The writing GM only: « Réservé au MJ » (the badge « MJ seul ») and the token of the write. */
  reserve?: boolean; version?: number;
}
export interface InterieurVue {
  q: number; r: number; nom: string | null; etat: 'tire' | 'defini'; transition: number;
  /** The system's veil colour `#rrggbb` (AD-ciel-4); `null` for a drawn system or a stored value of another shape. */
  voile: string | null;
  astres: AstreVue[]; formations: FormationVue[]; elements: ElementVue[]; version_generateur: number;
  /** GM outside Player mode only (AD-edition-2): the writes are open, and the token of the system (defined: its row's
   * `version`; drawn: the galaxy's `version`, which a seed or settings change moves). */
  peutEcrire?: true; versionSysteme?: number;
}
export interface Tire {
  etoile: EtoileTiree;
  astres: AstreVue[]; formations: FormationVue[]; transition: number;
}

/** The rows of a defined system, in order of id, their JSON read. */
export interface AstreLu extends Omit<AstreVue, 'fiche' | 'version' | 'description'> { version: number; description: string | null; fiche_id: number | null }
export interface FormationLue extends Omit<FormationVue, 'fiche' | 'version' | 'description'> { version: number; description: string | null; fiche_id: number | null }
export interface ElementLu extends Omit<ElementVue, 'fiche' | 'reserve' | 'autour' | 'version' | 'description'> {
  version: number; description: string | null; fiche_id: number | null; reserve: number; autour_rang: number | null; autour_heure: number | null;
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * The order of « Corps » (E-23, AD-systeme-3): the star, its companions (by rank), then each planet by increasing orbit
 * with its moons right after, then the comets and the anomalies (even one of genre `planete`) by increasing orbit.
 * Stable: equal orbits keep the order the rows come in.
 */
function ordonner(astres: AstreVue[]): AstreVue[] {
  const lunes = new Map<string, AstreVue[]>();
  for (const a of astres) if (a.genre === 'lune' && a.parent_cle !== null) {
    lunes.set(a.parent_cle, [...(lunes.get(a.parent_cle) ?? []), a]);
  }
  const tetes = astres.filter((a) => a.genre !== 'lune');
  const groupe = (a: AstreVue): number => (a.genre === 'etoile' ? 0 : a.genre === 'planete' && a.type !== 'anomalie' ? 1 : 2);
  tetes.sort((x, y) => groupe(x) - groupe(y)
    || (groupe(x) === 0 ? x.etoile_rang - y.etoile_rang : num(x.orbite) - num(y.orbite)));
  return tetes.flatMap((a) => [a, ...(lunes.get(a.cle) ?? [])]);
}

/** The orbit of a zone: where a ring starts, the centre of a cloud. */
function orbiteFormation(f: FormationVue): number {
  return num(f.forme === 'anneau' ? f.parametres.de : f.parametres.orbite);
}

/** Zones by increasing orbit; on the same orbit a cloud comes after the rings. Stable. */
function ordonnerFormations(formations: FormationVue[]): FormationVue[] {
  return [...formations].sort((x, y) => orbiteFormation(x) - orbiteFormation(y)
    || (x.forme === y.forme ? 0 : x.forme === 'anneau' ? -1 : 1));
}

type CoeurInterieur = Pick<CoeurCarte, 'transition_defaut' | 'graine_de'>;

function composer(
  coeur: CoeurInterieur, q: number, r: number, nom: string | null, etat: InterieurVue['etat'], transition: number | null,
  astres: AstreVue[], formations: FormationVue[], versionGenerateur: number, elements: ElementVue[] = [], voile: string | null = null,
): InterieurVue {
  const triees = ordonner(astres.map((a) => ({ ...a, fiche: a.fiche ?? null })));
  const fs = ordonnerFormations(formations.map((f) => ({ ...f, fiche: f.fiche ?? null })));
  return {
    q, r, nom, etat, voile,
    transition: transition ?? coeur.transition_defaut(JSON.stringify(triees), JSON.stringify(fs)),
    astres: triees, formations: fs, elements, version_generateur: versionGenerateur,
  };
}

/** Each body with its effective aspect (AD-reglages-6): the galaxy's override of its type under its own aspect. */
function avecAspectEffectif(coeur: CoeurInterieur, surcharges: ReadonlyMap<string, Objet>, astres: AstreVue[], cleSysteme?: string): AstreVue[] {
  return astres.map((a) => {
    const aspect = fusionSurcharges(surcharges, a.type, a.aspect);
    // A defined body without a seed (a row older than the slice, a body made on a screen) is drawn with the seed the import
    // would have written, filled in here at the read and never stored (AD-aspects-socle-2): one body, one picture for every reader.
    if (cleSysteme !== undefined && aspect.graine === undefined) return { ...a, aspect: { ...aspect, graine: coeur.graine_de(cleSysteme, a.cle) } };
    return { ...a, aspect };
  });
}

/** What only the writing GM holds: the tokens of AD-edition-2 (a drawn body is version 1, what anchoring writes). */
function ouvrirEcriture(vue: InterieurVue, versionSysteme: number): InterieurVue {
  for (const x of [...vue.astres, ...vue.formations]) x.version ??= 1;
  return { ...vue, peutEcrire: true, versionSysteme };
}
function sansJetons(vue: InterieurVue): InterieurVue {
  for (const x of [...vue.astres, ...vue.formations]) { delete x.version; delete x.description; }
  for (const x of vue.elements) { delete x.version; delete x.reserve; }
  return vue;
}

export interface EntreesInterieur {
  niveau: NiveauLecture;
  /** The overrides of the galaxy, by type. */
  surcharges: ReadonlyMap<string, Objet>;
  versionGenerateur: number;
}

/** A defined system this level reads. `elements`: those it reads; `fiches`: the linked sheets it reads, by id. */
export function composerDefini(coeur: CoeurInterieur, e: EntreesInterieur & {
  systeme: { q: number; r: number; cle: string; nom: string; transition: number | null; voile: string | null; version: number };
  astres: readonly AstreLu[]; formations: readonly FormationLue[]; elements: readonly ElementLu[]; fiches: ReadonlyMap<number, FicheLiee>;
}): InterieurVue {
  const s = e.systeme;
  const ficheDe = (id: number | null): FicheLiee | null => e.fiches.get(id ?? -1) ?? null;
  const astres = e.astres.map(({ description, fiche_id, ...a }): AstreVue => ({ ...a, fiche: ficheDe(fiche_id), ...(description ? { description } : {}) }));
  const formations = e.formations.map(({ description, fiche_id, ...f }): FormationVue => ({ ...f, fiche: ficheDe(fiche_id), ...(description ? { description } : {}) }));
  const elements = e.elements.map(({ description, fiche_id, reserve, autour_rang, autour_heure, ...el }): ElementVue => ({
    ...el, autour: autour_rang !== null && autour_heure !== null ? { rang: autour_rang, heure: autour_heure } : null, fiche: ficheDe(fiche_id),
    ...(description ? { description } : {}), reserve: reserve === 1,
  }));
  const vue = composer(coeur, s.q, s.r, s.nom, 'defini', s.transition, avecAspectEffectif(coeur, e.surcharges, astres, s.cle), formations, e.versionGenerateur, elements,
    typeof s.voile === 'string' && /^#[0-9a-f]{6}$/.test(s.voile) ? s.voile : null);
  return e.niveau === 'mj' ? ouvrirEcriture(vue, s.version) : sansJetons(vue);
}

/** A drawn system. */
export function composerTire(coeur: CoeurInterieur, e: EntreesInterieur & { q: number; r: number; tire: Tire; versionGalaxie: number }): InterieurVue {
  const vue = composer(coeur, e.q, e.r, null, 'tire', e.tire.transition, avecAspectEffectif(coeur, e.surcharges, e.tire.astres), e.tire.formations, e.versionGenerateur);
  return e.niveau === 'mj' ? ouvrirEcriture(vue, e.versionGalaxie) : sansJetons(vue);
}

/**
 * The system the draw holds at `(q, r)`, with its star, or null: the one place a drawn interior is computed. `zones` are those
 * the level reads; `exclusants`, the systems of the galaxy (or those near the block), unfiltered.
 */
export function tirerSysteme(
  coeur: Pick<CoeurCarte, 'tirer_bloc' | 'tirer_systeme'>,
  galaxie: { graine: string; densite_defaut: number },
  zones: readonly Pick<ZoneLue, 'contour' | 'plages' | 'densite'>[],
  exclusants: readonly (readonly [number, number])[],
  reglages: { versionGenerateur: number; valeurs: string },
  q: number, r: number,
): Tire | null {
  const { bx, by } = blocDe(q, r);
  const etoile = tirerEtoileComplete(coeur, galaxie.graine, bx, by, entreesBloc(bx, by, zones, galaxie.densite_defaut, exclusants));
  if (!etoile || etoile.q !== q || etoile.r !== r) return null;
  const tire = JSON.parse(coeur.tirer_systeme(etoile.q, etoile.r, etoile.taille, etoile.lettre, reglages.versionGenerateur, reglages.valeurs)) as
    { astres: AstreVue[]; formations: FormationVue[]; transition: number };
  return { etoile, ...tire };
}
