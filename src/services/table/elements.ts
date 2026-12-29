import type { Db } from '../../db/db.js';
import { clesEpisodeTropLongues, REFUS_CLE_TROP_LONGUE } from '../../outils/table/seance/contrat.js';
import { GENRES_SOCLE, genresElementSocle, schemaActionAvec, type GenreElementSocle } from '../../outils/table/seance/elements.js';
import type { ElementPaquet } from '../../outils/table/seance/paquet.js';
import { nomDeSection, REFUS_ELEMENTS_PERIMES, schemaElementsPoser, type ElementPose, type RapportElements } from '../../outils/table/seance/portes.js';
import { resoudreFiche } from '../cles.js';
import { empreinte, jsonCanonique } from '../empreintes.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { chargerFiche } from '../fiches.js';
import type { JetonRequete } from '../jetons.js';
import { lireFicheApi } from '../lecture-api.js';
import { lireLot, noterDansLot, type Issue } from '../lots.js';
import type { Acteur } from '../types.js';
import {
  contributionsActives, dejaJoue, exigerNonEmportee, exigerPreparation, fauteDe, ligneSeance, lireCorps, refusChamp, scenariosDe,
  type LigneScenario, type LigneSeance, type OutilContribuant,
} from './gardes.js';

/**
 * The elements of preparation (session model § 7): the only writer of `seance_elements`. An element is carried by a
 * scenario (an adventure sheet) or by a session; a session reads those of ALL its scenarios, then its own.
 *
 * Nothing here writes a sheet, so nothing here enters the history of the universe. No SQL names a table that is not
 * `seance_*`: a sheet and its sections are read through their own services.
 */

/** Who carries the elements: a scenario, by the key of its sheet, or a session, by its key. */
export type PorteurElements = { scenario: string } | { seance: string };

/** The nature the batches of a tool count the elements under (`?lot=`), once `table/seance` declares it. */
export const NATURE_LOT_ELEMENTS = 'elements';

/** The refusals of the elements, as `detail` of the error or `code` of a report. They are part of the contract of the doors. */
export const REFUS_ELEMENT = {
  invalide: 'element_invalide',
  genre: 'genre_inconnu',
  forme: 'forme_inconnue',
  section: 'section_inconnue',
  double: 'cle_double',
  /** `version_lue` of ONE element is stale: counted in the report, the others are written. */
  perime: 'element_perime',
  miseEnPlace: 'mise_en_place_double',
  /** The play already touched it (§ 7.2): it is no longer deleted, nor turned into another genre. */
  joue: 'element_joue',
  lot: 'lot_autre_outil',
} as const;

interface LigneElement {
  id: number;
  section_id: number | null;
  section_cle: string | null;
  cle: string;
  genre: string;
  position: number;
  forme: number;
  donnees: string;
  version: number;
}
type Donnees = Record<string, unknown>;

// ───────────────────────────────────────────────────────────── the genres

/** A genre of element as the service reads it: the core's, or a tool's (`outil`). */
export interface GenreConnu extends Omit<GenreElementSocle, 'genre'> { genre: string; outil: OutilContribuant | null }

/** The genres this universe knows: the twelve of the core, `action` widened by the effects of the active tools, and those of these tools. */
export function genresConnus(outils: readonly OutilContribuant[]): Map<string, GenreConnu> {
  const effets = outils.flatMap((o) => (o.seance.genresEffet ?? []).map((g) => g.schema));
  const socle = genresElementSocle.map((g): GenreConnu => ({ ...g, outil: null, ...(g.genre === 'action' ? { schema: schemaActionAvec(effets) } : {}) }));
  const apportes = outils.flatMap((o) => o.seance.genresElement.map((g): GenreConnu => ({ ...g, outil: o })));
  return new Map([...socle, ...apportes].map((g) => [g.genre, g]));
}

/**
 * The keys of the lines of an element that become participants (`<episode>.<line>`, § 2.3): those of its list `lignes`.
 * Only an element a tool brings opens an episode; no declaration says which list, so the word is a convention.
 */
function lignesDe(donnees: Donnees): string[] {
  const { lignes } = donnees;
  return Array.isArray(lignes) ? lignes.flatMap((l: { cle?: unknown } | null) => (typeof l?.cle === 'string' ? [l.cle] : [])) : [];
}

const estApporte = (genre: string): boolean => !(GENRES_SOCLE as readonly string[]).includes(genre);

/**
 * The keys that would not fit if this scenario had this prefix (`clesEpisodeTropLongues`): read by the composition of a
 * session before it gives a prefix.
 */
export function clesTropLonguesSousPrefixe(db: Db, ficheId: number, prefixe: string): string[] {
  return (db.prepare('SELECT cle, genre, donnees FROM seance_elements WHERE fiche_id = ? ORDER BY position, id').all(ficheId) as LigneElement[])
    .filter((e) => estApporte(e.genre))
    .flatMap((e) => clesEpisodeTropLongues(prefixe, e.cle, lignesDe(JSON.parse(e.donnees) as Donnees)));
}

// ───────────────────────────────────────────────────────────── the sections of the scenarios

/**
 * A section of a scenario: its id, its key, its key AS A SESSION NAMES IT (`nom`, behind the prefix of its scenario), and the
 * files joined to it, each by its key, or by its id when it has none.
 */
export interface SectionScenario { id: number; ficheId: number; cle: string; nom: string; fichiers: string[] }

/** The sections of a scenario, in order, read through the service of the sheets. */
export function sectionsDeScenario(db: Db, acteur: Acteur, universId: number, ficheId: number, prefixe = ''): SectionScenario[] {
  return lireFicheApi(db, acteur, universId, String(ficheId)).sections
    .flatMap((s) => (s.cle === null ? [] : [{
      id: s.id, ficheId, cle: s.cle, nom: nomDeSection(prefixe, s.cle), fichiers: s.fichiers.map((f) => f.cle ?? String(f.id)),
    }]));
}

/** The sections of every scenario of a session whose sheet still exists. */
export const sectionsDeSeance = (db: Db, acteur: Acteur, universId: number, scenarios: readonly LigneScenario[]): SectionScenario[] =>
  scenarios.flatMap((s) => (s.fiche_id === null ? [] : sectionsDeScenario(db, acteur, universId, s.fiche_id, s.prefixe)));

// ───────────────────────────────────────────────────────────── who carries

interface Porteur { colonne: 'fiche_id' | 'seance_id'; id: number; seance: LigneSeance | null; sections: SectionScenario[] }

/** An adventure sheet of the universe, by key, former key or id; anything else is `introuvable`. */
export function ficheScenario(db: Db, universId: number, reference: string): { id: number; cle: string } {
  const r = resoudreFiche(db, universId, reference);
  if (!r || chargerFiche(db, universId, r.id).type !== 'aventure') throw introuvable();
  return { id: r.id, cle: r.cle };
}

function porteurDe(db: Db, acteur: Acteur, universId: number, p: PorteurElements): Porteur {
  exigerPreparation(db, acteur, universId);
  if ('scenario' in p) {
    const { id } = ficheScenario(db, universId, p.scenario);
    return { colonne: 'fiche_id', id, seance: null, sections: sectionsDeScenario(db, acteur, universId, id) };
  }
  const seance = ligneSeance(db, universId, p.seance);
  return { colonne: 'seance_id', id: seance.id, seance, sections: sectionsDeSeance(db, acteur, universId, scenariosDe(db, seance.id)) };
}

// ───────────────────────────────────────────────────────────── reading

const lignesElements = (db: Db, p: Pick<Porteur, 'colonne' | 'id'>): LigneElement[] =>
  db.prepare(`SELECT id, section_id, section_cle, cle, genre, position, forme, donnees, version FROM seance_elements
    WHERE ${p.colonne} = ? ORDER BY position, id`).all(p.id) as LigneElement[];

/** The data of an element in the shape its genre reads today; as stored when the genre is unknown or its migration fails (`manques` tells it). */
function migrees(l: LigneElement, genres: ReadonlyMap<string, GenreConnu>): { forme: number; donnees: Donnees } {
  const donnees = JSON.parse(l.donnees) as Donnees;
  const g = genres.get(l.genre);
  if (!g || l.forme >= g.forme) return { forme: l.forme, donnees };
  try {
    return { forme: g.forme, donnees: g.migrer(donnees, l.forme) as Donnees };
  } catch {
    return { forme: l.forme, donnees };
  }
}

function versElement(l: LigneElement, genres: ReadonlyMap<string, GenreConnu>, sections: readonly SectionScenario[]): ElementPaquet {
  const section = l.section_id === null ? null : sections.find((s) => s.id === l.section_id)?.nom ?? null;
  return { cle: l.cle, genre: l.genre, section, position: l.position, version: l.version, ...migrees(l, genres) };
}

const listeDe = (db: Db, p: Porteur, genres: ReadonlyMap<string, GenreConnu>): ElementPaquet[] =>
  lignesElements(db, p).map((l) => versElement(l, genres, p.sections));

/**
 * The elements of a scenario or of a session, migrated, and the print of the list, given back to `poserElements`
 * (`GET …/elements`). The elements of a session are its OWN; `elementsDeSeance` gives what the play reads.
 */
export function lireElements(db: Db, acteur: Acteur, universId: number, porteur: PorteurElements): { elements: ElementPaquet[]; empreinte: string } {
  const p = porteurDe(db, acteur, universId, porteur);
  const elements = listeDe(db, p, genresConnus(contributionsActives(db, universId)));
  return { elements, empreinte: empreinte(elements) };
}

/**
 * Every element a session plays (§ 7.2): those of its scenarios in order, each key behind the prefix of its scenario, then
 * its own; at the same key, the element of the session wins and takes the place of the other. In a scenario that has a
 * prefix, the citations of another element of the SAME scenario receive that prefix too, so that a key means one thing in
 * the whole session. The citations inside an element a tool brings are not touched: only that tool knows them (its pictures are files).
 */
export function elementsDeSeance(
  db: Db, seance: LigneSeance, scenarios: readonly LigneScenario[], sections: readonly SectionScenario[], genres: ReadonlyMap<string, GenreConnu>,
): ElementPaquet[] {
  const tous = new Map<string, ElementPaquet>();
  for (const s of scenarios) {
    if (s.fiche_id === null) continue;
    const siens = lignesElements(db, { colonne: 'fiche_id', id: s.fiche_id }).map((l) => versElement(l, genres, sections));
    const cles = new Set(siens.map((e) => e.cle));
    for (const e of siens) {
      const cle = s.prefixe === '' ? e.cle : `${s.prefixe}.${e.cle}`;
      if (s.prefixe !== '') {
        for (const c of citations(e.genre, e.donnees)) if (NATURES_ELEMENT.has(c.nature) && cles.has(c.cle)) c.remplacer(`${s.prefixe}.${c.cle}`);
      }
      tous.set(cle, { ...e, cle });
    }
  }
  for (const l of lignesElements(db, { colonne: 'seance_id', id: seance.id })) tous.set(l.cle, versElement(l, genres, sections));
  return [...tous.values()];
}

// ───────────────────────────────────────────────────────────── writing

/** The batch of the import a write is counted in (`?lot=`): the token of the request and the id of its batch. */
export interface LotElements { jeton: JetonRequete; lotId: number }

function exigerLot(db: Db, lot: LotElements): void {
  const l = lireLot(db, lot.jeton, lot.lotId);
  if (l.closLe !== null) throw new ErreurService('conflit', 'Le lot est clos.', 'lot_clos');
  if (!l.natures?.some((n) => n.nom === NATURE_LOT_ELEMENTS)) throw refusChamp(REFUS_ELEMENT.lot, 'lot', 'Ce lot ne reçoit pas les éléments d’une séance.');
}

/** The batch as an element is judged: its rank, its genre, its section and its data in the shape of today. */
interface ElementJuge { pose: ElementPose; section: SectionScenario | null; donnees: Donnees; forme: number }

function juger(pose: ElementPose, rang: number, genres: ReadonlyMap<string, GenreConnu>, p: Porteur, prefixes: readonly string[]): ElementJuge {
  const non = (detail: string, champ: string, raison: string) =>
    new ErreurService('invalide', `Élément « ${pose.cle} » : ${raison}.`, detail, champ, rang);
  const g = genres.get(pose.genre);
  if (!g) throw non(REFUS_ELEMENT.genre, 'genre', `le genre « ${pose.genre} » est inconnu`);
  if (pose.forme > g.forme) throw non(REFUS_ELEMENT.forme, 'forme', `la forme ${pose.forme} est plus récente que celle de Kanevas (${g.forme})`);
  const section = pose.section === undefined ? null : p.sections.find((s) => s.nom === pose.section);
  if (section === undefined) throw non(REFUS_ELEMENT.section, 'section', `la section « ${pose.section} » n’existe pas`);
  let brut: unknown;
  try {
    brut = pose.forme === g.forme ? pose.donnees : g.migrer(pose.donnees, pose.forme);
  } catch {
    throw non(REFUS_ELEMENT.invalide, 'donnees', `données illisibles en forme ${pose.forme}`);
  }
  const lu = g.schema.safeParse(brut);
  if (!lu.success) {
    const f = fauteDe(lu.error);
    throw non(REFUS_ELEMENT.invalide, f.champ || 'donnees', `« ${f.champ || 'donnees'} », ${f.raison}`);
  }
  const donnees = lu.data as Donnees;
  const longue = g.outil ? prefixes.flatMap((x) => clesEpisodeTropLongues(x, pose.cle, lignesDe(donnees)))[0] : undefined;
  if (longue !== undefined) throw non(REFUS_CLE_TROP_LONGUE, 'cle', `la clé « ${longue} » est trop longue pour un épisode`);
  return { pose, section, donnees, forme: g.forme };
}

const miseEnPlace = (e: ElementPaquet): boolean => e.genre === 'action' && e.donnees.mise_en_place === true && e.section !== null;

/** The settings that start the same scene, beyond the first of each section (§ 7.4: one at most per scene). */
export function misesEnPlaceEnTrop(elements: readonly ElementPaquet[]): ElementPaquet[] {
  const vues = new Set<string>();
  return elements.filter(miseEnPlace).filter((e) => vues.has(e.section!) || !vues.add(e.section!));
}

/** The sessions whose play may cite an element, with the key the play gives it: the session that carries it, or all those that play its scenario. */
function clesEnJeu(db: Db, p: Porteur, cle: string): { seanceId: number; cle: string }[] {
  if (p.seance) return [{ seanceId: p.id, cle }];
  return (db.prepare('SELECT seance_id, prefixe FROM seance_scenarios WHERE fiche_id = ?').all(p.id) as { seance_id: number; prefixe: string }[])
    .map((s) => ({ seanceId: s.seance_id, cle: s.prefixe === '' ? cle : `${s.prefixe}.${cle}` }));
}

const estJoue = (db: Db, p: Porteur, cle: string): boolean => clesEnJeu(db, p, cle).some((x) => dejaJoue(db, x.seanceId).elements.has(x.cle));

const joue = (cle: string) => new ErreurService('conflit', `L’élément « ${cle} » a déjà servi en séance : il ne se supprime plus.`, REFUS_ELEMENT.joue, 'cle');

/**
 * Writes a batch of elements by key (`PUT …/elements`, § 7.8): replayable, NOTHING is deleted by omission. One
 * transaction, and the batch is all or nothing: one element that does not fit its schema, its genre, its section or its
 * lengths refuses the whole batch (`invalide`, the field, the rank in `index`), and so does a stale `empreinte`. The one
 * thing counted instead of thrown is a stale `version_lue`: that element is left as it is and told in `refus`.
 *
 * `section` absent takes the element out of its scene; `position` absent keeps its place, and puts a new one at the end.
 */
export function poserElements(
  db: Db, acteur: Acteur, universId: number, porteur: PorteurElements, corps: unknown, lot: LotElements | null = null,
): RapportElements {
  return db.transaction((): RapportElements => {
    const p = porteurDe(db, acteur, universId, porteur);
    if (p.seance) exigerNonEmportee(db, p.seance);
    const { elements: poses, empreinte: lue } = lireCorps(schemaElementsPoser, corps);
    if (lot) exigerLot(db, lot);
    const genres = genresConnus(contributionsActives(db, universId));
    if (lue !== undefined && lue !== empreinte(listeDe(db, p, genres))) {
      throw new ErreurService('conflit', 'Ces éléments ont changé depuis que vous les avez lus.', REFUS_ELEMENTS_PERIMES);
    }
    const doublon = poses.findIndex((e, i) => poses.findIndex((x) => x.cle === e.cle) < i);
    if (doublon >= 0) throw new ErreurService('invalide', `L’élément « ${poses[doublon]!.cle} » est deux fois dans le lot.`, REFUS_ELEMENT.double, 'cle', doublon);

    const prefixes = p.seance ? [''] : [...new Set(['', ...(db.prepare('SELECT prefixe FROM seance_scenarios WHERE fiche_id = ?').all(p.id) as { prefixe: string }[]).map((s) => s.prefixe)])];
    const juges = poses.map((pose, i) => juger(pose, i, genres, p, prefixes));
    const rapport: RapportElements = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0, refus: [] };
    const avant = new Map(lignesElements(db, p).map((l) => [l.cle, l]));
    let place = Math.max(-1, ...[...avant.values()].map((l) => l.position)) + 1;
    const le = new Date().toISOString();
    const creer = db.prepare(`INSERT INTO seance_elements (univers_id, ${p.colonne}, section_id, section_cle, cle, genre, position, forme, donnees, modifie_le)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const changer = db.prepare(`UPDATE seance_elements SET section_id = ?, section_cle = ?, genre = ?, position = ?, forme = ?, donnees = ?,
      version = version + 1, modifie_le = ? WHERE id = ?`);

    for (const { pose, section, donnees, forme } of juges) {
      const l = avant.get(pose.cle);
      if (pose.version_lue !== undefined && pose.version_lue !== l?.version) {
        rapport.refusees += 1;
        rapport.refus.push({ cle: pose.cle, code: REFUS_ELEMENT.perime, champ: 'version_lue',
          message: l ? `« ${pose.cle} » a changé depuis que vous l’avez lu.` : `« ${pose.cle} » n’existe plus.` });
        continue;
      }
      if (!l) {
        creer.run(universId, p.id, section?.id ?? null, section?.cle ?? null, pose.cle, pose.genre, pose.position ?? place++, forme, JSON.stringify(donnees), le);
        rapport.creees += 1;
        continue;
      }
      const position = pose.position ?? l.position;
      const meme = l.genre === pose.genre && l.section_id === (section?.id ?? null) && l.position === position && l.forme === forme
        && jsonCanonique(JSON.parse(l.donnees)) === jsonCanonique(donnees);
      if (meme) {
        rapport.inchangees += 1;
        continue;
      }
      if (l.genre !== pose.genre && estJoue(db, p, pose.cle)) throw joue(pose.cle);
      // A section deleted under the element keeps its key in the row: only a section really named replaces it.
      const perdue = section === null && l.section_id === null;
      changer.run(section?.id ?? null, perdue ? l.section_cle : section?.cle ?? null, pose.genre, position, forme, JSON.stringify(donnees), le, l.id);
      rapport.mises_a_jour += 1;
    }

    // Judged on what the batch leaves, so that a batch may move the setting of a scene from one element to another.
    const apres = p.seance ? elementsDeSeance(db, p.seance, scenariosDe(db, p.id), p.sections, genres) : listeDe(db, p, genres);
    const trop = misesEnPlaceEnTrop(apres)[0];
    if (trop) {
      throw new ErreurService('invalide', `La scène de « ${trop.section} » a déjà une mise en place : « ${trop.cle} » serait la seconde.`,
        REFUS_ELEMENT.miseEnPlace, 'mise_en_place');
    }
    if (lot) {
      const notes: [Issue, number][] = [['creees', rapport.creees], ['mises_a_jour', rapport.mises_a_jour], ['inchangees', rapport.inchangees], ['refusees', rapport.refusees]];
      for (const [issue, n] of notes) if (n > 0) noterDansLot(db, lot.lotId, NATURE_LOT_ELEMENTS, issue, [], new Date(le), n);
      noterDansLot(db, lot.lotId, NATURE_LOT_ELEMENTS, null,
        rapport.refus.map((r) => ({ cle: r.cle, objet: NATURE_LOT_ELEMENTS, raison: r.message, gravite: 'refus' as const, code: r.code })), new Date(le));
    }
    return rapport;
  })();
}

/** Removes one element (`DELETE …/elements/:element`). Refused once the play has touched it, in any session that reads it (§ 7.2). */
export function retirerElement(db: Db, acteur: Acteur, universId: number, porteur: PorteurElements, cle: string): void {
  db.transaction(() => {
    const p = porteurDe(db, acteur, universId, porteur);
    if (p.seance) exigerNonEmportee(db, p.seance);
    const l = db.prepare(`SELECT id FROM seance_elements WHERE ${p.colonne} = ? AND cle = ?`).get(p.id, cle) as { id: number } | undefined;
    if (!l) throw introuvable();
    if (estJoue(db, p, cle)) throw joue(cle);
    db.prepare('DELETE FROM seance_elements WHERE id = ?').run(l.id);
  })();
}

// ───────────────────────────────────────────────────────────── what an element of the core cites

/**
 * What a citation names. `lieu` is a scene or any element (`hote.mene.vers`), `affichage` a display, an image or an action
 * (`moment.affichages`), `donnee` a datum an episode publishes (`dans` is the key of that episode).
 */
export type NatureCitee =
  | 'fichier' | 'son' | 'fiche' | 'carte' | 'artefact' | 'jet' | 'participant' | 'scene' | 'donnee'
  | 'moment' | 'compteur' | 'suivi' | 'jalon' | 'trouvaille' | 'episode' | 'lieu' | 'affichage';

/** The natures that name an element of preparation: their key receives the prefix of a scenario. */
const NATURES_ELEMENT: ReadonlySet<NatureCitee> = new Set(['moment', 'compteur', 'suivi', 'jalon', 'trouvaille', 'episode', 'lieu', 'affichage']);

/** One key an element cites, with what it names; `remplacer` writes another key in its place, in the same data. */
export interface Citation { nature: NatureCitee; cle: string; dans?: string; lecture?: string; remplacer(cle: string): void }

const tableau = (v: unknown): Donnees[] => (Array.isArray(v) ? v.filter((x): x is Donnees => typeof x === 'object' && x !== null) : []);
const sous = (v: unknown): Donnees => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Donnees) : {});

/** Every key an element of the core cites (§ 7.3, § 7.4), in its data in the shape of today; of a genre a tool brings, its pictures alone. */
export function citations(genre: string, d: Donnees): Citation[] {
  const sortie: Citation[] = [];
  const cite = (nature: NatureCitee, o: Donnees, champ: string, plus: Pick<Citation, 'dans' | 'lecture'> = {}): void => {
    const v = o[champ];
    if (typeof v === 'string') sortie.push({ nature, cle: v, ...plus, remplacer: (cle) => { o[champ] = cle; } });
    if (Array.isArray(v)) v.forEach((x, i) => { if (typeof x === 'string') sortie.push({ nature, cle: x, ...plus, remplacer: (cle) => { v[i] = cle; } }); });
  };
  const approche = (a: Donnees): void => {
    cite('jet', sous(a.jet), 'cle');
    for (const v of tableau(sous(a.jet).variantes)) cite('trouvaille', sous(v.si), 'parmi');
    cite('trouvaille', a, 'ouverte_par');
    cite('jalon', a, 'a_jalon');
    cite('trouvaille', sous(a.reussi), 'trouvaille');
    for (const e of tableau(sous(a.rate).effets)) cite('compteur', e, 'sur');
  };
  const branche = (b: Donnees): void => {
    cite('compteur', b, 'compteur');
    if (typeof b.episode === 'string') cite('donnee', b, 'donnee', { dans: b.episode });
    cite('episode', b, 'episode');
  };
  const effet = (e: Donnees): void => {
    const vue = sous(e.vue);
    const pose = sous(e.pose);
    if (e.effet === 'montrer') {
      cite('fichier', vue, 'image');
      cite('participant', vue, 'participant');
      cite('fiche', vue, 'fiche');
      cite('compteur', vue, 'sur');
      cite('carte', vue, 'carte');
      cite('episode', vue, 'episode');
      cite('artefact', vue, 'artefact');
    } else if (e.effet === 'calque') {
      cite('suivi', pose, 'suivi');
      cite('compteur', pose, 'sur');
      cite('episode', pose, 'episode');
    } else if (e.effet === 'son') {
      cite('son', e, 'son', typeof e.lecture === 'string' ? { lecture: e.lecture } : {});
    } else if (e.effet === 'artefact') {
      cite('artefact', e, 'artefact');
      for (const b of Object.values(sous(e.branches))) branche(sous(b));
    } else if (e.effet === 'compteur') {
      cite('compteur', e, 'sur');
      cite('participant', e, 'participant');
    } else if (e.effet === 'jalon') {
      cite('suivi', e, 'suivi');
      cite('jalon', e, 'jalon');
    }
  };
  /** Of an element a tool brings, one word is known by convention, as `lignes` above: `image`, at any depth, is a file. */
  const images = (v: unknown): void => {
    if (typeof v !== 'object' || v === null) return;
    if (!Array.isArray(v)) cite('fichier', v as Donnees, 'image');
    Object.values(v).forEach(images);
  };
  switch (genre) {
    case 'moment': cite('fichier', d, 'image'); cite('son', d, 'sons'); cite('affichage', d, 'affichages'); break;
    case 'hote':
      cite('fiche', d, 'fiche');
      cite('moment', d, 'moment');
      tableau(d.approches).forEach(approche);
      for (const r of tableau(d.revele)) cite('jet', sous(r.jet), 'cle');
      for (const m of tableau(d.mene)) cite('lieu', m, 'vers');
      cite('compteur', sous(d.suspect), 'sur');
      break;
    case 'obstacle':
      cite('moment', d, 'moment');
      cite('fichier', d, 'image');
      cite('son', d, 'sons');
      [...tableau(d.approches), ...tableau(d.ensuite)].forEach(approche);
      cite('compteur', sous(d.remplir), 'sur');
      cite('jet', sous(sous(d.remplir).jet), 'cle');
      break;
    case 'suivi': cite('compteur', d, 'jauge'); cite('scene', d, 'scenes'); break;
    case 'jalon': cite('suivi', d, 'suivi'); cite('fichier', d, 'image'); cite('son', d, 'sons'); cite('compteur', sous(d.par_participant), 'sur'); break;
    case 'compteur': for (const s of tableau(d.sauf)) cite('participant', s, 'participant'); break;
    case 'issue': cite('scene', d, 'vers_scene'); break;
    case 'image': cite('fichier', d, 'fichier'); break;
    case 'son': cite('son', d, 'son'); break;
    case 'rappel': cite('participant', d, 'participant'); cite('moment', d, 'moment'); break;
    case 'action': tableau(d.effets).forEach(effet); break;
    default: images(d); break;
  }
  return sortie;
}
