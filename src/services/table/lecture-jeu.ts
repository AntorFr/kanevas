import type { Readable } from 'node:stream';

import type { Db } from '../../db/db.js';
import { FORME_SOCLE, REGLES_SOCLE, lecture } from '../../outils/table/seance/appliquer.js';
import { empreinte } from '../../outils/table/seance/empreinte.js';
import { MODULE_SOCLE } from '../../outils/table/seance/entree.js';
import { documentDe, type Etats, type Regles } from '../../outils/table/seance/frontiere.js';
import { contient, type Tenu } from '../../outils/table/seance/joueur.js';
import type { JeuLu, VersionsLues, VueLue } from '../../outils/table/seance/portes.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { construireVue, type VueConstruite } from '../../outils/table/seance/vue.js';
import { introuvable } from '../erreurs.js';
import { ouvrirFichierParReference } from '../fichiers.js';
import { sonsDeSection } from '../sons.js';
import type { Acteur } from '../types.js';
import { directDeSeance } from './direct.js';
import { sectionsDeSeance } from './elements.js';
import { lecteurDe, lireDocuments, type Lecteur, type LigneSeance } from './etats.js';
import { bailActif, scenariosDe } from './gardes.js';
import { partsDuLecteur } from './journal.js';
import { auxYeuxDuMj } from './jouer.js';
import { monterJeu, moteurSeance } from './moteur.js';
import { lireSeance, participantsDe, scenariosLus, scenesDe } from './seances.js';

/**
 * What the screens of the play read besides the states and the journal (session model § 8.3, § 10.1): what a page opens with,
 * what says that something changed, the view built for a reader with what is theirs in it, and the media this view names.
 *
 * Read only. The players' side leaves by `vueDuLecteur` alone: what `construireVue` built, never a state minus fields, and
 * never why something was dropped.
 */

/** What the game screen opens with (`schemaJeuLu`). A player is told neither the scenarios nor the lease. */
export function lireJeu(db: Db, acteur: Acteur, universId: number, cle: string): JeuLu {
  const { seance, mj } = lecteurDe(db, moteurSeance, acteur, universId, cle);
  const { modules } = moteurSeance.regles(db, acteur, seance);
  return {
    role: mj ? 'mj' : 'joueur',
    seance: lireSeance(db, acteur, universId, cle),
    scenarios: mj ? scenariosLus(db, universId, scenariosDe(db, seance.id)) : [],
    modules: [{ cle: MODULE_SOCLE, regles: REGLES_SOCLE, forme: FORME_SOCLE }, ...[...modules.values()].map(({ cle: c, regles, forme }) => ({ cle: c, regles, forme }))],
  };
}

/**
 * A print of what the preparation of a session is made of: its scenarios, the sections they carry with their files and their
 * sounds, its scenes, its elements, who is expected and who holds them, the displays, and how many files the library has
 * received. Not in it: the catalogues and the sheets of a tool, which `reserve` and `manques` read.
 */
function empreintePreparation(db: Db, acteur: Acteur, seance: LigneSeance): string {
  const u = seance.univers_id;
  const scenarios = scenariosDe(db, seance.id);
  const scenes = scenesDe(db, seance.id);
  return empreinte([
    scenarios, scenes, participantsDe(db, seance.id),
    sectionsDeSeance(db, acteur, u, scenarios).map((s) => [s.id, s.nom, s.fichiers]),
    db.prepare(`SELECT s.id, s.version, s.titre FROM sections s WHERE s.fiche_id IN (SELECT fiche_id FROM seance_scenarios WHERE seance_id = ?) ORDER BY s.id`).all(seance.id),
    scenes.map((s) => (s.section_id === null ? [] : sonsDeSection(db, acteur, s.section_id))),
    db.prepare(`SELECT id, version FROM seance_elements WHERE seance_id = ? OR fiche_id IN (SELECT fiche_id FROM seance_scenarios WHERE seance_id = ?) ORDER BY id`).all(seance.id, seance.id),
    db.prepare('SELECT cle, version FROM seance_artefacts WHERE univers_id = ? ORDER BY cle').all(u),
    db.prepare('SELECT COUNT(*) AS n, MAX(id) AS dernier FROM fichiers WHERE univers_id = ?').get(u),
  ]);
}

const versionsDe = (db: Db, acteur: Acteur, seance: LigneSeance): VersionsLues => ({
  versions: Object.fromEntries((db.prepare('SELECT espace, version FROM seance_etats WHERE seance_id = ? ORDER BY espace').all(seance.id) as
    { espace: string; version: number }[]).map((e) => [e.espace, e.version])),
  seance: seance.version,
  bail: bailActif(db, seance.id)?.bail ?? null,
  preparation: empreintePreparation(db, acteur, seance),
});

/** The ONE light reading that says something changed (`schemaVersionsLues`). A GM outside player mode, or `introuvable`. */
export function lireVersions(db: Db, acteur: Acteur, universId: number, cle: string): VersionsLues {
  const { seance, mj } = lecteurDe(db, moteurSeance, acteur, universId, cle);
  if (!mj) throw introuvable();
  return versionsDe(db, acteur, seance);
}

// ---- The view of a reader (§ 8.2, § 8.3).

/**
 * What each module shows a reader in addition, for whom they hold (`vuePour`): of their own entities, and of the episodes in
 * play. A piece that holds a space or the key of a participant is dropped whole, as `construireVue` does: a secret read
 * aloud is not mended. So is the piece of a module that fails: the rest of the view still arrives.
 */
function piecesPour(etats: Etats, regles: Regles, tenus: readonly Tenu[]): NonNullable<VueLue['pour']> {
  const fil = documentDe(etats, 'fil')?.etat as EtatFil | undefined;
  if (!fil || tenus.length === 0) return [];
  const internes = new Set([...Object.keys(etats).filter((e) => e !== 'fil'), ...Object.keys(fil.participants)]);
  const cles = tenus.map((t) => t.cle);
  const piece = (espace: string, qui?: string): NonNullable<VueLue['pour']> => {
    const module = regles.modules.get(documentDe(etats, espace)?.module ?? '');
    if (!module?.vuePour) return [];
    try {
      const l = lecture(etats, regles, module.cle);
      const donnees = JSON.parse(JSON.stringify(module.vuePour(l.etat(espace), l, cles) ?? null)) as unknown;
      if (donnees === null || contient(donnees, (t) => internes.has(t))) return [];
      return [{ module: module.cle, ...(qui === undefined ? {} : { qui }), donnees }];
    } catch { return []; }
  };
  return [
    ...tenus.flatMap((t) => piece(`entite:${t.cle}`, t.pid)),
    ...Object.entries(fil.episodes).filter(([, e]) => e.statut === 'en_cours').flatMap(([cle]) => piece(`episode:${cle}`)),
  ];
}

/** The view built for one reader, with what is behind its tokens. `affichage` is the table's screen: a player who holds nobody. */
function vueDuLecteur(db: Db, acteur: Acteur, lecteur: Lecteur, affichage: boolean): { lue: VueLue; medias: VueConstruite['medias'] } {
  const { regles, preparation } = monterJeu(db, acteur, lecteur.seance);
  const etats = lireDocuments(db, lecteur.seance.id);
  const { vue, medias } = construireVue({ etats, regles, preparation, direct: directDeSeance(db, lecteur.seance.id) });
  return { lue: affichage || lecteur.mj ? { vue } : { vue, pour: piecesPour(etats, regles, lecteur.tenus) }, medias };
}

/**
 * The view of whoever asks (`schemaVueLue`): what the table sees, and for a player what is theirs in addition. A GM reads the
 * view of the table, without `pour`: it is their check of what is shown. `affichage` is the table's screen, whoever reads.
 */
export function lireVue(db: Db, acteur: Acteur, universId: number, cle: string, affichage = false): VueLue {
  return vueDuLecteur(db, acteur, lecteurDe(db, moteurSeance, acteur, universId, cle), affichage).lue;
}

/**
 * The bytes of one medium, by the token the view names it with, ONLY while the view of this reader cites it (§ 8.3). The file
 * is then read with the eyes of a GM: showing it is what opens it to the table, and its visibility in the library does not move.
 */
export async function ouvrirMediaVue(
  db: Db, acteur: Acteur, universId: number, cle: string, jeton: string,
): Promise<{ flux: Readable; nom: string; type: string; taille: number }> {
  const lecteur = lecteurDe(db, moteurSeance, acteur, universId, cle);
  const { medias } = vueDuLecteur(db, acteur, lecteur, true);
  if (!Object.hasOwn(medias, jeton)) throw introuvable();
  return ouvrirFichierParReference(db, auxYeuxDuMj(db, acteur, lecteur.seance), universId, medias[jeton]!);
}

/**
 * The display the view of this reader shows, `null` when it shows none: its files are open to them ONLY while it does (§ 8.3), as
 * a medium is. A display whose view was dropped (it would have told a secret) is not shown.
 */
export function artefactMontre(db: Db, acteur: Acteur, universId: number, cle: string): string | null {
  const { vue } = vueDuLecteur(db, acteur, lecteurDe(db, moteurSeance, acteur, universId, cle), true).lue.vue;
  return vue.genre === 'artefact' ? vue.artefact : null;
}

// ---- What the stream compares.

/**
 * A text that changes when, and only when, what this reader may read of the session changes (§ 8.3 « deux canaux »). For a GM:
 * the versions, the lease, the preparation. For anyone else, and for the table's screen: THEIR view and THEIR part of the
 * journal, so that a hidden gesture of the GM signals nothing. `introuvable` once the session is no longer theirs to read.
 */
export function empreinteDuLecteur(db: Db, acteur: Acteur, universId: number, cle: string, affichage = false): string {
  const lecteur = lecteurDe(db, moteurSeance, acteur, universId, cle);
  if (lecteur.mj && !affichage) return empreinte(versionsDe(db, acteur, lecteur.seance));
  const { lue } = vueDuLecteur(db, acteur, lecteur, affichage);
  return empreinte([lue, affichage ? null : partsDuLecteur(db, lecteur.seance, lecteur.tenus).map((p) => p[0]!.ref)]);
}

