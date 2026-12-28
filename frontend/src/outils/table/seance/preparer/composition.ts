// The pure share of the page of a session: what it writes back when it changes ONE thing of a list the server takes whole
// (scenes, participants), the keys it proposes, and which list carries an element. No React, no access.
import type { ElementPaquet, Manque, ScenarioSeance } from '../../../../../../src/outils/table/seance/paquet';
import type { ElementPose } from '../../../../../../src/outils/table/seance/portes';
import type { ParticipantAttendu, ParticipantsPoses, PorteurElements, PreparationJouee, ScenariosPoses, ScenesPosees } from '../donnees/port';

export type SceneAPoser = ScenesPosees['scenes'][number];
export type ScenarioAPoser = ScenariosPoses['scenarios'][number];
export type ParticipantAPoser = ParticipantsPoses['participants'][number];
type ScenePreparee = PreparationJouee['scenes'][number] & { fiche?: string | null };

/** A key from a title: lower-case letters, digits, hyphens, 64 at most, never one of `prises`. Empty for a title without any letter. */
export function cleDepuis(titre: string, prises: ReadonlySet<string> = new Set(), max = 64): string {
  const entiere = titre.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // Too long, it ends at a whole word when it has several.
  const nue = entiere.length <= max ? entiere : entiere.slice(0, max + 1).replace(/-[^-]*$/, '').slice(0, max);
  if (nue === '' || !prises.has(nue)) return nue;
  for (let n = 2; ; n++) {
    const suite = `-${n}`;
    const cle = nue.slice(0, max - suite.length) + suite;
    if (!prises.has(cle)) return cle;
  }
}

/** The list with one line moved by one place; the same list when it would leave it. */
export function deplacer<T>(liste: readonly T[], rang: number, sens: -1 | 1): T[] {
  const copie = [...liste];
  const vers = rang + sens;
  if (rang < 0 || rang >= copie.length || vers < 0 || vers >= copie.length) return copie;
  [copie[rang], copie[vers]] = [copie[vers]!, copie[rang]!];
  return copie;
}

// ───────────────────────────────────────────────────────────── scenarios and scenes

/** The scenarios as they are written back. A scenario whose sheet is gone cannot be named: `null` says the list cannot be written with it. */
export const scenariosAPoser = (scenarios: readonly ScenarioSeance[]): (ScenarioAPoser | null)[] =>
  scenarios.map((s) => (s.fiche === null ? null : { fiche: s.fiche, ...(s.prefixe === '' ? {} : { prefixe: s.prefixe }) }));

/** The prefix each scenario needs in this order: none for the first; the others keep theirs, or receive one from their key. */
export function prefixer(scenarios: readonly ScenarioAPoser[]): ScenarioAPoser[] {
  const pris = new Set(scenarios.slice(1).flatMap((s) => (s.prefixe === undefined ? [] : [s.prefixe])));
  return scenarios.map(({ fiche, prefixe }, i) => {
    if (i === 0) return { fiche };
    if (prefixe !== undefined) return { fiche, prefixe };
    // The key of a sheet carries its type (`aventure:une-dette`): the prefix is made of its own part.
    const cle = fiche.split(':').at(-1)!.replace(/^[^a-z]+/, '');
    const propose = cleDepuis(cle === '' ? 'annexe' : cle, pris, 24);
    pris.add(propose);
    return { fiche, prefixe: propose };
  });
}

/** The scenario a section belongs to, from the name a session gives it: behind the prefix of an annex scenario, bare in the main one. */
export function scenarioDeSection(section: string, scenarios: readonly ScenarioSeance[]): ScenarioSeance | undefined {
  return scenarios.find((s) => s.prefixe !== '' && section.startsWith(`${s.prefixe}.`)) ?? scenarios.find((s) => s.prefixe === '');
}

/** The key of a section in its own sheet, without the prefix a session puts before it. */
export function sectionNue(section: string, prefixe: string): string {
  return prefixe !== '' && section.startsWith(`${prefixe}.`) ? section.slice(prefixe.length + 1) : section;
}

/** The scenes as they are written back: a section is named by its sheet and its own key, never by the prefixed name that was read. */
export function scenesAPoser(scenes: readonly ScenePreparee[], scenarios: readonly ScenarioSeance[]): SceneAPoser[] {
  return scenes.map((s) => {
    if (s.section === null) return { cle: s.cle, titre: s.titre };
    const scenario = s.fiche ? scenarios.find((x) => x.fiche === s.fiche) : s.fiche === null ? undefined : scenarioDeSection(s.section, scenarios);
    // The sheet or its section is gone: the server keeps the key it knew when the scene comes back without one.
    if (!scenario?.fiche) return { cle: s.cle, titre: s.titre };
    return { cle: s.cle, titre: s.titre, fiche: scenario.fiche, section: sectionNue(s.section, scenario.prefixe) };
  });
}

// ───────────────────────────────────────────────────────────── participants

/**
 * The source of a participant, which the server asks back with the whole list and does not say in the preparation: the
 * answer once it carries one, else what this page wrote itself (`connues`, by key), else `null`. It is NEVER guessed from the
 * key, which drops the type of a sheet (`personnage:ilse-varn` gives `pj.ilse-varn`): a wrong source would make somebody else
 * of them, without the account they were handed to.
 */
export const sourceDe = (p: ParticipantAttendu & { source?: string | null }, connues: ReadonlyMap<string, string> = new Map()): string | null =>
  p.source ?? connues.get(p.cle) ?? null;

/** The participants as they are written back, or the names of those whose source is not known. */
export function participantsAPoser(
  participants: readonly ParticipantAttendu[], connues: ReadonlyMap<string, string> = new Map(),
): { participants: ParticipantAPoser[] } | { inconnus: string[] } {
  const lus = participants.map((p) => ({ p, source: sourceDe(p, connues) }));
  const inconnus = lus.filter((x) => x.source === null).map((x) => x.p.nom);
  if (inconnus.length > 0) return { inconnus };
  return { participants: lus.map(({ p, source }) => ({ genre: p.genre, source: source!, nom: p.nom })) };
}

// ───────────────────────────────────────────────────────────── elements

/** An element of the session, and where it is written: the list that carries it and its key in that list. */
export interface ElementSitue { element: ElementPaquet; porteur: PorteurElements; cle: string }

/**
 * Which list carries an element the preparation names: the session's own when its key is there, else the annex scenario of
 * its prefix, else the main one. `null` when the sheet of that scenario is gone.
 */
export function situer(element: ElementPaquet, seance: string, propres: ReadonlySet<string>, scenarios: readonly ScenarioSeance[]): ElementSitue | null {
  if (propres.has(element.cle)) return { element, porteur: { seance }, cle: element.cle };
  const annexe = scenarios.find((s) => s.prefixe !== '' && element.cle.startsWith(`${s.prefixe}.`));
  const scenario = annexe ?? scenarios.find((s) => s.prefixe === '');
  if (!scenario?.fiche) return null;
  return { element, porteur: { scenario: scenario.fiche }, cle: annexe ? element.cle.slice(annexe.prefixe.length + 1) : element.cle };
}

/** An element as it is written back, whole: what is left out would be lost. */
export const elementAPoser = (e: ElementPaquet, position = e.position): ElementPose => ({
  cle: e.cle, genre: e.genre, position, forme: e.forme, donnees: e.donnees, version_lue: e.version, ...(e.section === null ? {} : { section: e.section }),
});

/**
 * What to write so that two elements of one list trade places, the others staying where they are. The places of the list are
 * kept when they tell its lines apart; else every line takes its rank.
 */
export function echanger(liste: readonly ElementPaquet[], a: string, b: string): ElementPose[] {
  const ordre = [...liste];
  const [i, j] = [ordre.findIndex((e) => e.cle === a), ordre.findIndex((e) => e.cle === b)];
  if (i < 0 || j < 0) return [];
  [ordre[i], ordre[j]] = [ordre[j]!, ordre[i]!];
  const distinctes = liste.every((e, k) => k === 0 || e.position > liste[k - 1]!.position);
  return ordre.flatMap((e, k) => {
    const position = distinctes ? liste[k]!.position : k;
    return e.position === position ? [] : [elementAPoser(e, position)];
  });
}

/** The element a missing thing was found in: the one it names, or the one the place it is said to be at quotes. */
export function elementDuManque(m: Manque, elements: readonly ElementPaquet[]): ElementPaquet | undefined {
  if (m.quoi === 'element' || m.quoi === 'mise_en_place') return elements.find((e) => e.cle === m.cle);
  return elements.find((e) => m.ou.includes(`élément « ${e.cle} »`));
}
/** The scene a missing thing was found in, by its quoted title. */
export function sceneDuManque(m: Manque, scenes: readonly ScenePreparee[]): ScenePreparee | undefined {
  return scenes.find((s) => m.ou.startsWith(`scène « ${s.titre} »`));
}
