import type { z } from 'zod';

import type { Db } from '../../db/db.js';
import { REFUS_CLE_TROP_LONGUE } from '../../outils/table/seance/contrat.js';
import { CLE_PARTICIPANT_MAX } from '../../outils/table/seance/entree.js';
import type { OuvertureSeance, ScenarioSeance, schemaParticipantPaquet } from '../../outils/table/seance/paquet.js';
import {
  schemaConfier, schemaParticipantsPoser, schemaScenariosPoser, schemaScenesPoser, schemaSeancePoser, type SeanceLue,
} from '../../outils/table/seance/portes.js';
import { suffixer, slug } from '../cles-forme.js';
import { resoudreFiche } from '../cles.js';
import { exigerRole, roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { chargerFiche } from '../fiches.js';
import type { Acteur } from '../types.js';
import { clesTropLonguesSousPrefixe, REFUS_ELEMENT, sectionsDeSeance } from './elements.js';
import {
  bailActif, contributionsActives, dejaJoue, exigerPreparation, ligneSeance, lireCorps, nomTire, refusChamp,
  REFUS_PREPARATION, scenariosDe, seanceAEcrire, type LigneScenario, type LigneSeance, type OutilContribuant,
} from './gardes.js';

/**
 * The sessions of a universe and what composes them (session model § 1.1, 2.3, 7.8, 10): header, scenarios, scenes, who is
 * expected, who holds whom. The only writer of `seance_scenarios`, `seance_scenes` and `seance_participants.compte_id`;
 * the header, its status and the other columns of the participants are also written by the play (`jouer.ts`), which projects
 * them from the journal.
 *
 * `seance_seances.version` guards the header and the composition, never the play: every write names the version it read.
 * Under a lease all of it is refused, except handing a participant to an account, which is a right.
 */

/** Sessions per page of the list. */
export const PAGE_SEANCES = 50;

/** The refusals of the composition, as `detail` of the error (with those of `gardes.ts`). They are part of the contract of the doors. */
export const REFUS_COMPOSITION = {
  cle: 'cle_invalide',
  curseur: 'curseur_invalide',
  scenarioInconnu: 'scenario_inconnu',
  scenarioDouble: 'scenario_double',
  prefixe: 'prefixe_invalide',
  /** A scene of the session is a section of the scenario that would leave. */
  scenarioCite: 'scenario_cite',
  /** The play already touched an element of the scenario that would leave or change its prefix. */
  scenarioJoue: 'scenario_joue',
  /** The scene in play, an episode or a note cites the scene that would leave (§ 7.2). */
  sceneCitee: 'scene_citee',
  participantDouble: 'participant_double',
  membre: 'membre_inconnu',
} as const;

const maintenant = () => new Date().toISOString();

// ───────────────────────────────────────────────────────────── who reads

/**
 * The participants this account holds in a session (§ 10.2): those handed to it, and those the active tools link to it,
 * read at every call. A removed participant is held by nobody.
 */
export function participantsTenus(db: Db, universId: number, seanceId: number, compteId: number): string[] {
  const lignes = db.prepare('SELECT cle, genre, source_cle, compte_id FROM seance_participants WHERE seance_id = ? AND retire = 0 ORDER BY cle')
    .all(seanceId) as { cle: string; genre: string; source_cle: string | null; compte_id: number | null }[];
  if (lignes.length === 0) return [];
  const lies = contributionsActives(db, universId).flatMap((o) => o.seance.lies(db, universId, compteId));
  return lignes.filter((p) => p.compte_id === compteId || lies.some((l) => l.genre === p.genre && l.source === p.source_cle)).map((p) => p.cle);
}

/** Whether this account reads the session as a player (§ 10.1): by its opening, `personne` by default. An unknown word opens nothing. */
function ouverteAuJoueur(db: Db, universId: number, l: LigneSeance, compteId: number): boolean {
  if (l.ouverture === 'membres') return true;
  return l.ouverture === 'participants' && participantsTenus(db, universId, l.id, compteId).length > 0;
}

/** The header as read. The lease carries the name of the device and a rank of the journal: a GM's matter, `null` for a player. */
function seanceLue(db: Db, l: LigneSeance, mj: boolean): SeanceLue {
  return {
    cle: l.cle, titre: l.titre, serie: l.serie, statut: l.statut, ouverture: l.ouverture as OuvertureSeance, version: l.version,
    ouverte_le: l.ouverte_le, close_le: l.close_le, bail: mj ? bailActif(db, l.id) : null,
  };
}

/**
 * The sessions of the universe this account reads, the last created first, by pages (`GET /seances`). A player receives
 * those open to them and is never told that there are others. The cursor is the key of the last session of the page.
 */
export function listerSeances(db: Db, acteur: Acteur, universId: number, curseur?: string): { seances: SeanceLue[]; curseur: string | null } {
  const mj = vueMJ(exigerRole(db, universId, acteur.compteId), acteur);
  const visibles = (db.prepare('SELECT * FROM seance_seances WHERE univers_id = ? ORDER BY id DESC').all(universId) as LigneSeance[])
    .filter((l) => mj || ouverteAuJoueur(db, universId, l, acteur.compteId));
  const debut = curseur === undefined ? 0 : visibles.findIndex((l) => l.cle === curseur) + 1;
  if (curseur !== undefined && debut === 0) throw refusChamp(REFUS_COMPOSITION.curseur, 'curseur', 'Le curseur est invalide.');
  const page = visibles.slice(debut, debut + PAGE_SEANCES);
  return { seances: page.map((l) => seanceLue(db, l, mj)), curseur: debut + PAGE_SEANCES < visibles.length ? page.at(-1)!.cle : null };
}

/** One session (`GET`): a GM, or a player it is open to; `introuvable` for anyone else, as for an unknown key. */
export function lireSeance(db: Db, acteur: Acteur, universId: number, cle: string): SeanceLue {
  const mj = vueMJ(exigerRole(db, universId, acteur.compteId), acteur);
  const l = ligneSeance(db, universId, cle);
  if (!mj && !ouverteAuJoueur(db, universId, l, acteur.compteId)) throw introuvable();
  return seanceLue(db, l, mj);
}

// ───────────────────────────────────────────────────────────── the header

/**
 * Creates a session or changes its header (`PUT /seances/:cle`). Without `version_lue` it creates, and refuses a key already
 * taken; with it, it changes the session read at that version. A field left out keeps its value (`serie` empty and
 * `ouverture` « personne » at the creation). The same header written again changes nothing, its version included.
 */
export function poserSeance(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): SeanceLue {
  return db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(cle)) {
      throw refusChamp(REFUS_COMPOSITION.cle, 'cle', 'La clé d’une séance : lettres minuscules, chiffres et tirets, 64 au plus.');
    }
    const c = lireCorps(schemaSeancePoser, corps);
    const le = maintenant();
    if (c.version_lue === undefined) {
      if (db.prepare('SELECT 1 FROM seance_seances WHERE univers_id = ? AND cle = ?').get(universId, cle)) {
        throw new ErreurService('conflit', `La séance « ${cle} » existe déjà.`, REFUS_PREPARATION.existante);
      }
      db.prepare(`INSERT INTO seance_seances (univers_id, cle, titre, serie, ouverture, mj_id, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(universId, cle, c.titre, c.serie ?? '', c.ouverture ?? 'personne', acteur.compteId, le, le);
      return seanceLue(db, ligneSeance(db, universId, cle), true);
    }
    const l = seanceAEcrire(db, acteur, universId, cle, c.version_lue);
    const serie = c.serie ?? l.serie;
    const ouverture = c.ouverture ?? l.ouverture;
    if (c.titre !== l.titre || serie !== l.serie || ouverture !== l.ouverture) {
      db.prepare('UPDATE seance_seances SET titre = ?, serie = ?, ouverture = ?, version = version + 1, modifie_le = ? WHERE id = ?')
        .run(c.titre, serie, ouverture, le, l.id);
    }
    return seanceLue(db, ligneSeance(db, universId, cle), true);
  })();
}

/**
 * Deletes a session (`DELETE /seances/:cle`, § 2.3): refused under a lease, and while one of its branches is not settled.
 * Its journal goes with it, whole (an entry never leaves alone); its settled branches and its orphans stay, attached to nothing.
 */
export function supprimerSeance(db: Db, acteur: Acteur, universId: number, cle: string): void {
  db.transaction(() => {
    const l = seanceAEcrire(db, acteur, universId, cle);
    if (db.prepare("SELECT 1 FROM seance_journaux WHERE seance_id = ? AND genre = 'branche' AND regle_le IS NULL").get(l.id)) {
      throw new ErreurService('conflit', 'Une branche de cette séance n’est pas réglée : réglez-la d’abord.', REFUS_PREPARATION.branche);
    }
    db.prepare("DELETE FROM seance_journaux WHERE seance_id = ? AND genre = 'seance'").run(l.id);
    db.prepare('DELETE FROM seance_seances WHERE id = ?').run(l.id);
  })();
}

/** Runs one write of the composition, raises the version when it changed something, and reads the session back. */
function composer(db: Db, acteur: Acteur, universId: number, cle: string, versionLue: number, ecrire: (l: LigneSeance) => boolean): SeanceLue {
  const l = seanceAEcrire(db, acteur, universId, cle, versionLue);
  if (ecrire(l)) db.prepare('UPDATE seance_seances SET version = version + 1, modifie_le = ? WHERE id = ?').run(maintenant(), l.id);
  return seanceLue(db, ligneSeance(db, universId, cle), true);
}

const memes = (a: readonly unknown[], b: readonly unknown[]): boolean => JSON.stringify(a) === JSON.stringify(b);

// ───────────────────────────────────────────────────────────── the scenarios

/** The key a scenario is named by: the current one of its sheet, or the last one known once the sheet is gone. */
const cleDeScenario = (db: Db, universId: number, s: LigneScenario): string | null =>
  s.fiche_id === null ? s.fiche_cle : resoudreFiche(db, universId, String(s.fiche_id))?.cle ?? s.fiche_cle;

/** The scenarios of a session as read (`schemaScenarioSeance`): `fiche` is `null` once the sheet is gone. */
export const scenariosLus = (db: Db, universId: number, scenarios: readonly LigneScenario[]): ScenarioSeance[] =>
  scenarios.map((s) => ({ position: s.position, fiche: s.fiche_id === null ? null : cleDeScenario(db, universId, s), prefixe: s.prefixe }));

/** The elements a scenario owns, as the play state names them under a prefix. */
function clesDuScenario(db: Db, s: LigneScenario): string[] {
  if (s.fiche_id === null) return [];
  return (db.prepare('SELECT cle FROM seance_elements WHERE fiche_id = ?').all(s.fiche_id) as { cle: string }[])
    .map((e) => (s.prefixe === '' ? e.cle : `${s.prefixe}.${e.cle}`));
}

/**
 * The scenarios the session plays, IN ORDER, whole list (`PUT …/scenarios`, § 1.1). The first is the main one and takes no
 * prefix; every other one needs its own. A scenario whose sheet is gone stays when its key is given back. Refused: a scenario
 * that would leave while a scene of the session is one of its sections, and one that would leave or change its prefix once
 * the play has touched one of its elements.
 */
export function poserScenarios(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): SeanceLue {
  return db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    ligneSeance(db, universId, cle);
    const c = lireCorps(schemaScenariosPoser, corps);
    return composer(db, acteur, universId, cle, c.version_lue, (l) => {
      const avant = scenariosDe(db, l.id);
      const apres = c.scenarios.map((s, position): LigneScenario => {
        const champ = (nom: string) => `scenarios[${position}].${nom}`;
        const prefixe = s.prefixe ?? '';
        if ((position === 0) !== (prefixe === '')) {
          throw refusChamp(REFUS_COMPOSITION.prefixe, champ('prefixe'), position === 0
            ? 'Le premier scénario est le principal : il n’a pas de préfixe.' : 'Chaque scénario après le premier demande un préfixe.');
        }
        const r = resoudreFiche(db, universId, s.fiche);
        const perdu = r ? undefined : avant.find((a) => a.fiche_id === null && a.fiche_cle === s.fiche);
        if (perdu) return { ...perdu, position, prefixe };
        if (!r || chargerFiche(db, universId, r.id).type !== 'aventure') {
          throw refusChamp(REFUS_COMPOSITION.scenarioInconnu, champ('fiche'), `« ${s.fiche} » n’est pas un scénario de cet univers.`);
        }
        const longue = clesTropLonguesSousPrefixe(db, r.id, prefixe)[0];
        if (longue !== undefined) throw refusChamp(REFUS_CLE_TROP_LONGUE, champ('prefixe'), `Avec ce préfixe, la clé « ${longue} » est trop longue pour un épisode.`);
        return { position, fiche_id: r.id, fiche_cle: r.cle, prefixe };
      });
      apres.forEach((s, i) => {
        const autres = apres.slice(0, i);
        if (autres.some((a) => a.fiche_cle === s.fiche_cle)) {
          throw refusChamp(REFUS_COMPOSITION.scenarioDouble, `scenarios[${i}].fiche`, `Le scénario « ${s.fiche_cle} » est deux fois dans la séance.`);
        }
        if (autres.some((a) => a.prefixe === s.prefixe)) {
          throw refusChamp(REFUS_COMPOSITION.prefixe, `scenarios[${i}].prefixe`, `Le préfixe « ${s.prefixe} » sert déjà à un autre scénario.`);
        }
      });
      if (memes(avant, apres)) return false;

      const joues = dejaJoue(db, l.id).elements;
      const citees = new Map((db.prepare('SELECT titre, section_id FROM seance_scenes WHERE seance_id = ? AND section_id IS NOT NULL').all(l.id) as { titre: string; section_id: number }[])
        .map((s) => [s.section_id, s.titre]));
      for (const a of avant) {
        if (a.fiche_id === null) continue;
        const reste = apres.find((s) => s.fiche_id === a.fiche_id);
        const touche = reste?.prefixe === a.prefixe ? undefined : clesDuScenario(db, a).find((k) => joues.has(k));
        if (touche !== undefined) {
          throw new ErreurService('conflit', `« ${touche} » a déjà servi en séance : son scénario ne se retire plus et garde son préfixe.`, REFUS_COMPOSITION.scenarioJoue);
        }
        const scene = reste ? undefined : sectionsDeSeance(db, acteur, universId, [a]).map((s) => citees.get(s.id)).find((t) => t !== undefined);
        if (scene !== undefined) {
          throw new ErreurService('conflit', `La scène « ${scene} » vient de ce scénario : retirez-la d’abord de la séance.`, REFUS_COMPOSITION.scenarioCite);
        }
      }
      db.prepare('DELETE FROM seance_scenarios WHERE seance_id = ?').run(l.id);
      const poser = db.prepare('INSERT INTO seance_scenarios (seance_id, position, fiche_id, fiche_cle, prefixe) VALUES (?, ?, ?, ?, ?)');
      for (const s of apres) poser.run(l.id, s.position, s.fiche_id, s.fiche_cle, s.prefixe);
      return true;
    });
  })();
}

// ───────────────────────────────────────────────────────────── the scenes

/** A scene of a session as stored. */
export interface LigneScene { cle: string; position: number; titre: string; section_id: number | null; section_cle: string | null }

/** The scenes of a session, in order. */
export const scenesDe = (db: Db, seanceId: number): LigneScene[] =>
  db.prepare('SELECT cle, position, titre, section_id, section_cle FROM seance_scenes WHERE seance_id = ? ORDER BY position, cle').all(seanceId) as LigneScene[];

/**
 * The scenes the session cites, in order, whole list (`PUT …/scenes`). A scene is a section of one of the session's
 * scenarios, or has no prepared text. Refused: removing a scene the play cites (§ 7.2). A scene whose section was deleted
 * keeps the memory of its key while it is sent back without one.
 */
export function poserScenes(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): SeanceLue {
  return db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    ligneSeance(db, universId, cle);
    const c = lireCorps(schemaScenesPoser, corps);
    return composer(db, acteur, universId, cle, c.version_lue, (l) => {
      const avant = scenesDe(db, l.id);
      const sections = sectionsDeSeance(db, acteur, universId, scenariosDe(db, l.id));
      const apres = c.scenes.map((s, position): LigneScene => {
        if (c.scenes.findIndex((x) => x.cle === s.cle) < position) {
          throw refusChamp(REFUS_ELEMENT.double, `scenes[${position}].cle`, `La scène « ${s.cle} » est deux fois dans la séance.`);
        }
        const commun = { cle: s.cle, position, titre: s.titre };
        if (s.fiche === undefined) {
          const perdue = avant.find((a) => a.cle === s.cle && a.section_id === null);
          return { ...commun, section_id: null, section_cle: perdue?.section_cle ?? null };
        }
        const fiche = resoudreFiche(db, universId, s.fiche);
        const section = sections.find((x) => x.ficheId === fiche?.id && x.cle === s.section);
        if (!fiche || !sections.some((x) => x.ficheId === fiche.id)) {
          throw refusChamp(REFUS_COMPOSITION.scenarioInconnu, `scenes[${position}].fiche`, `« ${s.fiche} » n’est pas un scénario de cette séance.`);
        }
        if (!section) throw refusChamp(REFUS_ELEMENT.section, `scenes[${position}].section`, `« ${s.section} » n’est pas une section de ce scénario.`);
        return { ...commun, section_id: section.id, section_cle: section.cle };
      });
      if (memes(avant, apres)) return false;
      const joues = dejaJoue(db, l.id).scenes;
      const partie = avant.find((a) => joues.has(a.cle) && !apres.some((s) => s.cle === a.cle));
      if (partie) {
        throw new ErreurService('conflit', `La scène « ${partie.titre} » a déjà servi : elle est en cours, lancée, ou citée par un épisode ou une note.`, REFUS_COMPOSITION.sceneCitee);
      }
      db.prepare('DELETE FROM seance_scenes WHERE seance_id = ?').run(l.id);
      const poser = db.prepare('INSERT INTO seance_scenes (seance_id, cle, position, titre, section_id, section_cle) VALUES (?, ?, ?, ?, ?, ?)');
      for (const s of apres) poser.run(l.id, s.cle, s.position, s.titre, s.section_id, s.section_cle);
      return true;
    });
  })();
}

// ───────────────────────────────────────────────────────────── who is expected

type ParticipantLu = z.infer<typeof schemaParticipantPaquet>;
/** A participant as the preparation needs it: how it is read, and the source its tool understands. */
export type ParticipantSeance = ParticipantLu & { source: string | null };

/** The participants of a session that were not removed, in the order they entered. */
export const participantsDe = (db: Db, seanceId: number): ParticipantSeance[] =>
  db.prepare('SELECT cle, pid, genre, nom, source_cle AS source FROM seance_participants WHERE seance_id = ? AND retire = 0 ORDER BY rowid').all(seanceId) as ParticipantSeance[];

/** The first word of the key of a participant: the last part of its kind (`jeu/heros` gives `heros`). */
export const debutDeCle = (genre: string): string => slug(genre.split('/').at(-1)!).replace(/^[^a-z]+/, '') || 'p';

/** A short key proper to the session (§ 2.3): `<kind>.<source>`, numbered when it is taken, 64 characters at most. */
function cleDeParticipant(genre: string, source: string, prises: ReadonlySet<string>): string {
  const debut = `${debutDeCle(genre)}.`;
  const base = slug(source.split(':').at(-1)!) || slug(source) || 'x';
  return debut + suffixer(base, CLE_PARTICIPANT_MAX - debut.length, (c) => prises.has(debut + c));
}

/** The name of someone expected without one: what the reserve of its tool calls it, else its source. */
function nomDe(db: Db, acteur: Acteur, universId: number, outil: OutilContribuant, genre: string, source: string): string {
  return outil.seance.reserve(db, acteur, universId).find((r) => r.genre === genre && r.source === source)?.nom ?? source;
}

/**
 * Who is expected, whole list, BEFORE the opening (`PUT …/participants`). Someone already there (same kind, same source)
 * keeps their key, their public id and the account they were handed to. Once the session was opened a participant enters
 * by an entry of the journal, and this list is refused (`seance_commencee`).
 */
export function poserParticipants(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): SeanceLue {
  return db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    ligneSeance(db, universId, cle);
    const c = lireCorps(schemaParticipantsPoser, corps);
    return composer(db, acteur, universId, cle, c.version_lue, (l) => {
      if (l.statut !== 'preparee') {
        throw new ErreurService('conflit', 'La séance a commencé : un participant entre maintenant depuis la table.', REFUS_PREPARATION.commencee);
      }
      const outils = contributionsActives(db, universId);
      const avant = db.prepare('SELECT cle, pid, genre, nom, source_outil, source_cle, compte_id, ajoute_le FROM seance_participants WHERE seance_id = ? ORDER BY rowid')
        .all(l.id) as { cle: string; pid: string; genre: string; nom: string; source_outil: string | null; source_cle: string; compte_id: number | null; ajoute_le: string }[];
      const prises = new Set(avant.map((p) => p.cle));
      const pids = new Set(avant.map((p) => p.pid));
      const le = maintenant();
      const apres = c.participants.map((p, i) => {
        if (c.participants.findIndex((x) => x.genre === p.genre && x.source === p.source) < i) {
          throw refusChamp(REFUS_COMPOSITION.participantDouble, `participants[${i}].source`, `« ${p.source} » est deux fois dans la liste.`);
        }
        const outil = outils.find((o) => o.seance.genresParticipant.some((g) => g.genre === p.genre));
        if (!outil) throw refusChamp(REFUS_ELEMENT.genre, `participants[${i}].genre`, `Le genre « ${p.genre} » est inconnu dans cet univers.`);
        const deja = avant.find((a) => a.genre === p.genre && a.source_cle === p.source);
        if (deja) return { ...deja, nom: p.nom ?? deja.nom };
        let pid = nomTire();
        while (pids.has(pid)) pid = nomTire();
        pids.add(pid);
        const nouvelle = cleDeParticipant(p.genre, p.source, prises);
        prises.add(nouvelle);
        return {
          cle: nouvelle, pid, genre: p.genre, nom: p.nom ?? nomDe(db, acteur, universId, outil, p.genre, p.source).slice(0, 200),
          source_outil: outil.cle, source_cle: p.source, compte_id: null, ajoute_le: le,
        };
      });
      if (memes(avant, apres)) return false;
      db.prepare('DELETE FROM seance_participants WHERE seance_id = ?').run(l.id);
      const poser = db.prepare(`INSERT INTO seance_participants (seance_id, cle, pid, genre, nom, source_outil, source_cle, compte_id, ajoute_le)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const p of apres) poser.run(l.id, p.cle, p.pid, p.genre, p.nom, p.source_outil, p.source_cle, p.compte_id, p.ajoute_le);
      return true;
    });
  })();
}

/**
 * Hands a participant to an account for this session, or takes it back (`PUT …/participants/:participant/confie`, § 10.2).
 * A RIGHT: never an entry of the journal, so it stays open under a lease and does not raise the version of the header. The
 * account must be a member of the universe now.
 */
export function confierParticipant(db: Db, acteur: Acteur, universId: number, cle: string, participant: string, corps: unknown): void {
  db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    const l = ligneSeance(db, universId, cle);
    if (!db.prepare('SELECT 1 FROM seance_participants WHERE seance_id = ? AND cle = ? AND retire = 0').get(l.id, participant)) throw introuvable();
    const { compteId } = lireCorps(schemaConfier, corps);
    if (compteId !== null && roleDe(db, universId, compteId) === null) {
      throw refusChamp(REFUS_COMPOSITION.membre, 'compteId', 'Ce compte n’est pas membre de l’univers.');
    }
    db.prepare('UPDATE seance_participants SET compte_id = ? WHERE seance_id = ? AND cle = ?').run(compteId, l.id, participant);
  })();
}
