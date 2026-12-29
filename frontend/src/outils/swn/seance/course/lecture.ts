// What the tab « Course » reads of a session: which races there are, which one is shown, and the reading the RULES of the race
// take (`course-regles.ts`), built from what the screen holds. Pure: no React, no access.
import { courseDe, general, type EtatCourse, type LectureCourse } from '../../../../../../src/outils/swn/seance/course-regles';
import { schemaElementCourse, type ElementCourse } from '../../../../../../src/outils/swn/seance/elements-course';
import { ficheDeSeance, type EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
import { estDite } from '../../../table/seance/journal/lecture';
import { imageDeDepart } from '../../../table/seance/notes/modele';
import type { CampTable } from '../../../table/seance/ui';
import { PJ, portraitDe, sceneEnCours, vaisseauEnReserve, type Monde } from '../entites/lecture';
import { CLE_COURSE } from './presence';

const de = <T>(o: Readonly<Record<string, T>>, cle: string): T | undefined => (Object.hasOwn(o, cle) ? o[cle] : undefined);

/** The words of someone aboard, the figures of the catalogue included when it can compute them. */
function seCalcule(m: Monde, etat: unknown): boolean {
  if (!m.ctx) return false;
  try { ficheDeSeance(etat as EtatPj, m.ctx); return true; } catch { return false; }
}

/**
 * The session as the rules of the race read it. A character whose sheet cannot be computed here is read as absent: its bonus is then
 * unknown, and the total said at the table holds it. One faulty sheet never takes the screen down.
 */
export function lectureDe(m: Monde): LectureCourse {
  return {
    etat: (espace: string) => {
      if (espace === 'fil') return m.fil;
      const lu = de(m.etats, espace);
      return lu === undefined || (lu.module === PJ && !seCalcule(m, lu.etat)) ? undefined : lu.etat;
    },
    espaces: (prefixe: string) => Object.keys(m.etats).filter((e) => e.startsWith(prefixe)),
    participant: (cle: string) => de(m.fil.participants, cle),
    element: (cle: string) => m.preparation.elements.find((e) => e.cle === cle),
    systeme: m.ctx ? { personnages: m.ctx.personnages } : {},
  } as unknown as LectureCourse;
}

/** One race of the session, as the list shows it: a prepared one nobody opened (`episode: null`), or an episode. */
export interface CourseListee {
  cle: string;
  titre: string;
  /** The element it comes from; `null` when it was improvised, or is gone from the preparation. */
  element: string | null;
  episode: string | null;
  statut: 'a_ouvrir' | 'en_cours' | 'fini';
  /** It belongs to the scene in play. */
  ici: boolean;
  concurrents: string[];
  /** The stage in play and how many there are. */
  etape: number;
  sur: number;
  /** Its preparation does not read: it cannot be opened. */
  illisible?: true;
}

export const etatCourse = (m: Pick<Monde, 'etats'>, episode: string): EtatCourse | null => {
  const lu = de(m.etats, `episode:${episode}`);
  return lu?.module === CLE_COURSE ? (lu.etat as EtatCourse) : null;
};

/** The scenes a race belongs to: the one whose section carries it, and those its stages launch. */
function scenesDe(m: Monde, section: string | null, d: ElementCourse | null): Set<string> {
  return new Set([
    ...(section === null ? [] : m.preparation.scenes.filter((s) => s.section === section).map((s) => s.cle)),
    ...(d?.etapes ?? []).flatMap((e) => e.scene ?? []),
  ]);
}

/** Every race: those of the scene in play first, each prepared one followed by the times it was run. */
export function coursesDe(m: Monde): CourseListee[] {
  const l = lectureDe(m);
  const scene = sceneEnCours(m)?.cle ?? null;
  const episodes = Object.entries(m.fil.episodes).filter(([, e]) => e.module === CLE_COURSE);
  const pris = new Set<string>();
  const ligne = ([cle, e]: (typeof episodes)[number], element: string | null, d: ElementCourse | null, scenes: ReadonlySet<string>): CourseListee => {
    const etat = etatCourse(m, cle);
    pris.add(cle);
    return {
      cle, titre: e.titre, element, episode: cle, statut: e.statut, ici: scene !== null && (e.scene === scene || scenes.has(scene)),
      concurrents: etat ? general(etat, null).map((k) => etat.v[k]!.nom) : [], etape: etat?.etape ?? 0, sur: d?.etapes.length ?? 0,
    };
  };
  const out = m.preparation.elements.filter((e) => e.genre === CLE_COURSE).sort((a, b) => a.position - b.position).flatMap((e) => {
    const d = courseDe(l, e.cle);
    const scenes = scenesDe(m, e.section, d);
    const jouees = episodes.filter(([cle]) => etatCourse(m, cle)?.element === e.cle).map((x) => ligne(x, e.cle, d, scenes));
    if (jouees.length > 0) return jouees;
    const titre = d?.titre ?? (typeof e.donnees.titre === 'string' ? e.donnees.titre : e.cle);
    return [{
      cle: e.cle, titre, element: e.cle, episode: null, statut: 'a_ouvrir' as const, ici: scene !== null && scenes.has(scene),
      concurrents: d?.concurrents.map((c) => c.nom) ?? [], etape: 0, sur: d?.etapes.length ?? 0, ...(d ? {} : { illisible: true as const }),
    }];
  });
  // An episode whose element is gone stays playable as far as its state goes.
  for (const x of episodes) if (!pris.has(x[0])) out.push(ligne(x, null, null, new Set()));
  return [...out.filter((c) => c.ici), ...out.filter((c) => !c.ici)];
}

/**
 * The race the tab shows: the one the GM opened, else the one under way in this scene, else the only one under way. `null`: the
 * list. A list asked for stays until a race is chosen.
 */
export function courseMontree(courses: readonly CourseListee[], choix: { liste: boolean; ouverte: string | null }): CourseListee | null {
  if (choix.liste) return null;
  const jouees = courses.filter((c) => c.episode !== null);
  const voulue = jouees.find((c) => c.episode === choix.ouverte);
  if (voulue) return voulue;
  const enCours = jouees.filter((c) => c.statut === 'en_cours');
  return enCours.find((c) => c.ici) ?? (enCours.length === 1 ? enCours[0]! : null);
}

/** The key of a new episode: that of the element, then « -2 », « -3 »… A race may be run again, and the first one stays. */
export function nomDeCourseLibre(element: string, episodes: Readonly<Record<string, unknown>>): string {
  const base = element.slice(0, 60);
  for (let n = 1; ; n += 1) {
    const cle = n === 1 ? base : `${base}-${n}`;
    if (!Object.hasOwn(episodes, cle)) return cle;
  }
}

const plat = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/**
 * The picture of a competitor: that of the ship it was copied from, else the file of the session that bears its name, else the one
 * its combat sheet names (`d`, the race as prepared, says which sheet that is).
 */
export function imageDe(m: Monde, v: { cle: string; nom: string; participant: string | null }, d: ElementCourse | null = null): string | null {
  const sien = v.participant === null ? null : portraitDe(m, v.participant);
  if (sien !== null) return sien;
  const fichiers = [...m.preparation.scenes.flatMap((s) => s.fichiers), ...(m.preparation.fichiers ?? [])];
  const aSonNom = fichiers.find((f) => plat(f.nom) === plat(v.nom))?.media;
  const source = d?.concurrents.find((c) => c.cle === v.cle)?.source;
  if (aSonNom !== undefined || !source || !('combat' in source)) return aSonNom ?? null;
  // A sheet already in the session is no longer in the reserve: its ship has the picture.
  return vaisseauEnReserve(m.preparation, source.combat) ?? portraitDe(m, `vaisseau.${source.combat}`);
}
/** The picture of a stage: the one its scene shows when it is launched; `null` when it launches none. */
export function imageEtape(p: Monde['preparation'], e: { scene?: string } | null): string | null {
  const scene = e?.scene === undefined ? undefined : p.scenes.find((s) => s.cle === e.scene);
  return scene ? imageDeDepart(p, scene)?.media ?? null : null;
}
export const campDe = (v: { joueurs: boolean }): CampTable => (v.joueurs ? 'joueurs' : 'ennemi');

/** Under which stage each line falls, by its rank: the lines before the race keep their scene. */
export function etapesDuJournal(lignes: readonly LigneJournal[], cle: string, titre: (etape: number) => string): Map<number, string> {
  const out = new Map<number, string>();
  let etape: string | null = null;
  for (const l of lignes) {
    if (estDite(l) && l.entree.ou?.episode === cle) {
      const depart = l.entree.sorte === `${CLE_COURSE}:partir` && l.compte ? /^etape-(\d+)$/.exec(l.entree.ou.repere ?? '') : null;
      if (depart) etape = titre(Number(depart[1]));
      else etape ??= 'Avant le départ';
    }
    if (etape !== null) out.set(l.rang, etape);
  }
  return out;
}
