import type { Db } from '../../db/db.js';
import type { ContexteVerification } from '../../outils/declaration.js';
import { lireLien, verifierLien } from '../../outils/table/seance/liens.js';
import type { ElementPaquet, Manque } from '../../outils/table/seance/paquet.js';
import { resoudreElements } from '../catalogues.js';
import { resoudreFiche } from '../cles.js';
import { ErreurService } from '../erreurs.js';
import { lireFiche } from '../fiches.js';
import { detailFichier, fichierDeCle } from '../fichiers.js';
import { extraireLiensSeance } from '../markdown.js';
import { declarationOutil, listerCartesOutils } from '../outils.js';
import { lireSon, type SonVue } from '../sons.js';
import type { Acteur, SectionVue } from '../types.js';
import { affichageTient } from './archive-artefact.js';
import { citations, elementsDeSeance, genresConnus, misesEnPlaceEnTrop, sectionsDeSeance, type Citation, type GenreConnu, type SectionScenario } from './elements.js';
import { contributionsActives, exigerPreparation, ligneSeance, scenariosDe, type LigneScenario, type LigneSeance, type OutilContribuant } from './gardes.js';
import { debutDeCle, participantsDe, scenesDe, type LigneScene, type ParticipantSeance } from './seances.js';

/**
 * What would keep a session from being played (session model § 7.8): what its preparation cites and that does not exist.
 * A computation: it reads, and stores nothing. A thing missing never stops a scene from being launched (§ 7.4).
 */

/**
 * The words of `quoi` (`schemaManque`). They are part of the contract of the doors: a screen names each of them.
 *
 * What is cited and unknown: `son`, `image` (no such file in the library), `fiche`, `carte`, `artefact` (a display never laid,
 * or whose archive was replaced in the library since), `affichage` (neither a display, an image nor an action), `jet` (a roll the game system does not know),
 * `scene`, `lieu` (neither a scene nor an element), `moment`, `compteur`, `suivi`, `jalon`, `trouvaille`, `episode`,
 * `donnee` (a datum no module of that episode publishes), `participant` (absent from the list, or its sheet cannot start),
 * `action` (a text of a scene carries `action:<key>` and no action has that key; `jet` serves a `jet:` link too).
 * What is wrong by itself: `scenario` and `section` (deleted), `genre` (an element whose tool is off or gone), `element` (it no
 * longer reads, or its tool refuses it: the reason is in `ou`), `mise_en_place` (a second one for the same scene), `lien` (a
 * link of a text that is almost `jet:` or `action:` and does not read: the address is the key, the reason is in `ou`).
 */
export const QUOI_MANQUE = [
  'son', 'image', 'fiche', 'carte', 'artefact', 'affichage', 'jet', 'scene', 'lieu', 'moment', 'compteur', 'suivi', 'jalon', 'trouvaille',
  'episode', 'donnee', 'participant', 'action', 'scenario', 'section', 'genre', 'element', 'mise_en_place', 'lien',
] as const;
type Quoi = (typeof QUOI_MANQUE)[number];

/** Everything the preparation of a session is made of, read once: `preparation.ts` renders it, this file judges it. */
export interface Matiere {
  seance: LigneSeance;
  scenarios: LigneScenario[];
  sections: SectionScenario[];
  scenes: LigneScene[];
  /** The sections of the scenes as the GM reads them (text rendered, files, sounds), by id. */
  vues: Map<number, SectionVue>;
  elements: ElementPaquet[];
  participants: ParticipantSeance[];
  outils: OutilContribuant[];
  genres: Map<string, GenreConnu>;
}

/** Reads what a session is made of. A GM outside player mode, or `introuvable`. */
export function lireMatiere(db: Db, acteur: Acteur, universId: number, cle: string): Matiere {
  exigerPreparation(db, acteur, universId);
  const seance = ligneSeance(db, universId, cle);
  const scenarios = scenariosDe(db, seance.id);
  const sections = sectionsDeSeance(db, acteur, universId, scenarios);
  const scenes = scenesDe(db, seance.id);
  const outils = contributionsActives(db, universId);
  const genres = genresConnus(outils);
  const fiches = new Set(scenes.flatMap((s) => sections.filter((x) => x.id === s.section_id).map((x) => x.ficheId)));
  const vues = new Map([...fiches].flatMap((id) => lireFiche(db, acteur, universId, id).sections).map((s) => [s.id, s]));
  return {
    seance, scenarios, sections, scenes, vues, outils, genres,
    elements: elementsDeSeance(db, seance, scenarios, sections, genres), participants: participantsDe(db, seance.id),
  };
}

/** The name of the section of a scene, as the elements name theirs; `null` without a text. */
export const sectionDeScene = (m: Pick<Matiere, 'sections'>, s: LigneScene): string | null => m.sections.find((x) => x.id === s.section_id)?.nom ?? null;

/** `null` where the service says `introuvable`: any other error goes through. */
function siConnu<T>(lire: () => T): T | null {
  try {
    return lire();
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return null;
    throw e;
  }
}

/** The sound of a key as the GM reads it, `null` when the library does not hold it. */
export const sonConnu = (db: Db, acteur: Acteur, universId: number, cle: string): SonVue | null => siConnu(() => lireSon(db, acteur, universId, cle));

/** A file of the library as the preparation names it: its key, or its id when it was laid by hand and has none. */
export interface FichierConnu { cle: string; id: number; nom: string; jeton: string }

/** The file named by its key or by its id, `null` when the library does not hold it. */
export function fichierConnu(db: Db, acteur: Acteur, universId: number, cle: string): FichierConnu | null {
  const f = fichierDeCle(db, universId, cle);
  if (f) return { cle, id: f.id, nom: f.nom, jeton: f.disque };
  if (!/^[1-9][0-9]{0,14}$/.test(cle)) return null;
  const d = siConnu(() => detailFichier(db, acteur, universId, Number(cle)).fichier);
  return d ? { cle: d.cleOrigine ?? cle, id: d.id, nom: d.nom, jeton: d.jeton } : null;
}

/** What a tool may ask about the catalogues when it checks one of its elements: its own natures first, then those of the tools it depends on. */
function contexteDe(db: Db, universId: number, outil: OutilContribuant): Omit<ContexteVerification, 'cle'> {
  const lus = new Map<string, Map<string, Record<string, unknown>>>();
  const nature = (nom: string): Map<string, Record<string, unknown>> => {
    const deja = lus.get(nom);
    if (deja) return deja;
    const porteur = [outil.cle, ...outil.dependances].find((cle) => siConnu(() => declarationOutil(cle))?.catalogue?.natures.some((n) => n.nom === nom));
    const lu = new Map(porteur === undefined ? [] : resoudreElements(db, universId, porteur, nom, { inclureMasques: false }).map((e) => [e.cle, e.donnees]));
    lus.set(nom, lu);
    return lu;
  };
  return { existe: (n, cle) => nature(n).has(cle), donnees: (n, cle) => nature(n).get(cle) ?? null };
}

/** What is missing in a session already read. */
export function manquesDe(db: Db, acteur: Acteur, universId: number, m: Matiere): Manque[] {
  const manques = new Map<string, Manque>();
  const dire = (quoi: Quoi, cle: string, ou: string): void => {
    const manque = { quoi, cle: cle.slice(0, 200) || '?', ou: ou.slice(0, 200) };
    manques.set(JSON.stringify(manque), manque);
  };
  const scene = (s: LigneScene): string => `scène « ${s.titre} »`;
  const element = (e: ElementPaquet): string => {
    const s = e.section === null ? undefined : m.scenes.find((x) => sectionDeScene(m, x) === e.section);
    return `${s ? `${scene(s)}, ` : ''}élément « ${e.cle} »`;
  };

  for (const s of m.scenarios) if (s.fiche_id === null) dire('scenario', s.fiche_cle ?? '?', 'scénarios de la séance');
  for (const s of m.scenes) {
    if (s.section_id === null && s.section_cle !== null) dire('section', s.section_cle, scene(s));
    const vue = s.section_id === null ? undefined : m.vues.get(s.section_id);
    for (const x of vue?.sons ?? []) if (x.manquant) dire('son', x.manquant.cle ?? x.manquant.nom, scene(s));
    for (const f of vue?.piecesJointes ?? []) if (f.attente !== undefined) dire('image', f.attente, scene(s));
  }
  if (m.seance.statut === 'preparee') {
    for (const p of m.participants) {
      const outil = m.outils.find((o) => o.seance.genresParticipant.some((g) => g.genre === p.genre));
      const depart = outil && p.source !== null
        ? partOuRefus(() => outil.seance.amorcer(db, acteur, universId, { genre: p.genre, source: p.source! })) : 'refus';
      if (depart === 'refus') dire('participant', p.cle, 'participants de la séance');
    }
  }

  const parGenre = new Map(m.elements.map((e) => [e.cle, e.genre]));
  const scenes = new Set(m.scenes.map((s) => s.cle));
  const presents = new Set(m.participants.map((p) => p.cle));
  const attendus = new Set(m.participants.map((p) => debutDeCle(p.genre)));
  const outilDe = (cle: string | undefined): OutilContribuant | null => m.genres.get(parGenre.get(cle ?? '') ?? '')?.outil ?? null;
  let cartes: Set<string> | undefined;
  const lesCartes = (): Set<string> => (cartes ??= new Set(listerCartesOutils(db, acteur, universId).map((c) => String(c.id))));
  // One context per tool that checks rolls, built only when an element cites one. No such tool: a roll cannot be judged.
  const contextes = new Map<string, unknown>();
  const jetConnu = (cle: string): boolean => {
    const juges = m.outils.filter((o) => o.seance.jets);
    return juges.length === 0 || juges.some((o) => {
      if (!contextes.has(o.cle)) {
        const siens = m.participants.flatMap((p) => (p.source !== null && o.seance.genresParticipant.some((g) => g.genre === p.genre) ? [{ genre: p.genre, source: p.source }] : []));
        contextes.set(o.cle, o.seance.contexte(o.seance.descendre(db, acteur, universId, siens)));
      }
      return o.seance.jets!.verifier(cle, contextes.get(o.cle));
    });
  };
  const connu = (c: Citation): boolean => {
    switch (c.nature) {
      case 'son': return sonConnu(db, acteur, universId, c.cle) !== null;
      case 'fichier': return fichierConnu(db, acteur, universId, c.cle) !== null;
      case 'fiche': return resoudreFiche(db, universId, c.cle, acteur.compteId) !== null;
      case 'carte': return lesCartes().has(c.cle);
      case 'artefact': return affichageTient(db, universId, c.cle);
      case 'affichage': return affichageTient(db, universId, c.cle) || ['image', 'action'].includes(parGenre.get(c.cle) ?? '');
      case 'jet': return jetConnu(c.cle);
      case 'scene': return scenes.has(c.cle);
      case 'lieu': return scenes.has(c.cle) || parGenre.has(c.cle);
      case 'episode': return outilDe(c.cle) !== null;
      case 'donnee': {
        const outil = outilDe(c.dans);
        // The episode itself is unknown: told once, as `episode`.
        return outil === null || outil.seance.modules().some((x) => Object.hasOwn(x.publie ?? {}, c.cle));
      }
      case 'participant': {
        // Born of an episode (`<episode>.<line>`), or of a kind nobody of which is expected: it enters during the play.
        const debut = c.cle.slice(0, c.cle.lastIndexOf('.'));
        return presents.has(c.cle) || outilDe(debut) !== null || !attendus.has(c.cle.split('.')[0]!);
      }
      default: return parGenre.get(c.cle) === c.nature;
    }
  };
  const verifications = new Map<string, Omit<ContexteVerification, 'cle'>>();
  const verification = (o: OutilContribuant, cle: string): ContexteVerification => {
    if (!verifications.has(o.cle)) verifications.set(o.cle, contexteDe(db, universId, o));
    return { ...verifications.get(o.cle)!, cle };
  };
  const mot = (c: Citation): Quoi => (c.nature === 'fichier' ? 'image' : c.nature);

  for (const e of m.elements) {
    const g = m.genres.get(e.genre);
    if (!g) {
      dire('genre', e.genre, element(e));
      continue;
    }
    if (e.forme !== g.forme || !g.schema.safeParse(e.donnees).success) {
      dire('element', e.cle, `${element(e)} : données illisibles`);
      continue;
    }
    const raison = g.outil?.seance.genresElement.find((x) => x.genre === e.genre)?.verifier?.(e.donnees, verification(g.outil, e.cle));
    if (raison) dire('element', e.cle, `${element(e)} : ${raison}`);
    for (const c of citations(e.genre, e.donnees)) if (!connu(c)) dire(mot(c), c.cle, element(e));
  }
  for (const e of misesEnPlaceEnTrop(m.elements)) dire('mise_en_place', e.cle, element(e));
  // The links of the texts of the scenes (§ 7.4, § 7.6), judged on the source by the one reader of Markdown. The source of
  // a section comes with its view when the GM may write it; one its tool manages is read again in the form that carries it.
  const sait = { jet: jetConnu, action: (cle: string) => parGenre.get(cle) === 'action' };
  const sources = new Map<number, Map<number, string | undefined>>();
  const source = (s: LigneScene): string => {
    const vue = m.vues.get(s.section_id!);
    if (vue?.contenu !== undefined) return vue.contenu;
    const ficheId = m.sections.find((x) => x.id === s.section_id)?.ficheId;
    if (ficheId === undefined) return '';
    if (!sources.has(ficheId)) sources.set(ficheId, new Map(lireFiche(db, acteur, universId, ficheId, 'markdown').sections.map((x) => [x.id, x.contenu])));
    return sources.get(ficheId)!.get(s.section_id!) ?? '';
  };
  for (const s of m.scenes) {
    if (s.section_id === null) continue;
    for (const adresse of extraireLiensSeance(source(s))) {
      const refus = verifierLien(adresse, sait);
      const lu = lireLien(adresse);
      if (refus === null || lu === null) continue;
      if ('faute' in lu) dire('lien', adresse, `${scene(s)} : ${refus.raison}`);
      else dire(lu.genre, lu.cle, scene(s));
    }
  }
  return [...manques.values()];
}

/** The start of a participant can be read, or its tool refuses it. */
function partOuRefus(lire: () => unknown): 'lu' | 'refus' {
  try {
    lire();
    return 'lu';
  } catch (e) {
    if (e instanceof ErreurService) return 'refus';
    throw e;
  }
}

/** What would keep from playing (`GET /seances/:cle/manques`). A GM outside player mode, or `introuvable`. */
export function lireManques(db: Db, acteur: Acteur, universId: number, cle: string): { manques: Manque[] } {
  return { manques: manquesDe(db, acteur, universId, lireMatiere(db, acteur, universId, cle)) };
}
