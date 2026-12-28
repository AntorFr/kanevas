import type { Db } from '../../db/db.js';
import type { ElementPaquet } from '../../outils/table/seance/paquet.js';
import type { Preparation, ReserveLue } from '../../outils/table/seance/portes.js';
import type { LectureSon } from '../../outils/table/seance/types-fil.js';
import type { Acteur } from '../types.js';
import { citations } from './elements.js';
import { contributionsActives, exigerPreparation, ligneSeance } from './gardes.js';
import { fichierConnu, lireMatiere, manquesDe, sectionDeScene, sonConnu, type Matiere } from './manques.js';
import { lireSeance, participantsDe, scenariosLus, type LigneScene, type ParticipantSeance } from './seances.js';

/**
 * The preparation of a session read at once (session model § 7.8), and the reserve of those who may walk in (§ 4.2). Read
 * only: a GET hashes nothing and writes nothing; the prints of the media belong to the package.
 */

type SceneLue = Preparation['scenes'][number];

/** The elements whose media a scene needs: those of its section, and those of no section, a tracker and its stages only where it serves. */
function elementsDeScene(m: Matiere, s: LigneScene): ElementPaquet[] {
  const section = sectionDeScene(m, s);
  const sert = (suivi: unknown): boolean => {
    const scenes = m.elements.find((e) => e.cle === suivi && e.genre === 'suivi')?.donnees.scenes;
    return !Array.isArray(scenes) || scenes.includes(s.cle);
  };
  return m.elements.filter((e) => {
    if (e.section !== null) return e.section === section;
    return e.genre === 'suivi' ? sert(e.cle) : e.genre === 'jalon' ? sert(e.donnees.suivi) : true;
  });
}

/**
 * One scene: its text rendered for the GM, its sounds and its files with their address. The sounds and the files come from
 * its section first, then from the elements of the scene that cite one its section does not hold: every medium the scene
 * may play or show has its address here. What the library does not hold is in `manques`, not here.
 */
function sceneLue(db: Db, acteur: Acteur, universId: number, m: Matiere, s: LigneScene): SceneLue {
  const vue = s.section_id === null ? undefined : m.vues.get(s.section_id);
  const cites = elementsDeScene(m, s).flatMap((e) => citations(e.genre, e.donnees));
  const sons = new Map<string, SceneLue['sons'][number]>();
  const adresseSon = (cle: string) => `/api/univers/${universId}/sons/${encodeURIComponent(cle)}/fichier`;
  for (const x of vue?.sons ?? []) {
    if (x.son && !sons.has(x.son.cle)) {
      sons.set(x.son.cle, { cle: x.son.cle, adresse: adresseSon(x.son.cle), lecture: x.lecture ?? x.son.type, boucle: x.boucle, gain_db: x.gainDb });
    }
  }
  for (const c of cites) {
    if (c.nature !== 'son' || sons.has(c.cle)) continue;
    const son = sonConnu(db, acteur, universId, c.cle);
    if (!son) continue;
    const lecture = (c.lecture as LectureSon | undefined) ?? son.type;
    sons.set(c.cle, { cle: c.cle, adresse: adresseSon(c.cle), lecture, boucle: lecture !== 'bruitage', gain_db: 0 });
  }
  const fichiers = new Map<string, SceneLue['fichiers'][number]>();
  const joints = m.sections.find((x) => x.id === s.section_id)?.fichiers ?? [];
  for (const cle of [...joints, ...cites.filter((c) => c.nature === 'fichier').map((c) => c.cle)]) {
    const f = fichiers.has(cle) ? null : fichierConnu(db, acteur, universId, cle);
    if (f) fichiers.set(cle, { cle, adresse: `/api/univers/${universId}/fichiers/${f.id}?v=${encodeURIComponent(f.jeton)}`, nom: f.nom });
  }
  const ficheId = m.sections.find((x) => x.id === s.section_id)?.ficheId;
  const fiche = ficheId === undefined ? null : m.scenarios.find((x) => x.fiche_id === ficheId)?.fiche_cle ?? null;
  return { cle: s.cle, position: s.position, titre: s.titre, fiche, section: sectionDeScene(m, s), html: vue?.html ?? '', sons: [...sons.values()], fichiers: [...fichiers.values()] };
}

/** The whole preparation of a session (`GET /seances/:cle/preparation`). A GM outside player mode, or `introuvable`. */
export function lirePreparation(db: Db, acteur: Acteur, universId: number, cle: string): Preparation {
  const m = lireMatiere(db, acteur, universId, cle);
  return {
    seance: lireSeance(db, acteur, universId, cle),
    scenarios: scenariosLus(db, universId, m.scenarios),
    scenes: m.scenes.map((s) => sceneLue(db, acteur, universId, m, s)),
    elements: m.elements,
    participants: m.participants.map(({ source: _source, ...p }) => p),
    reserve: reserveDe(db, acteur, universId, m.participants),
    manques: manquesDe(db, acteur, universId, m),
  };
}

/** What the active tools hold in reserve, less those who are already in the session: one sheet read per character. */
function reserveDe(db: Db, acteur: Acteur, universId: number, participants: readonly ParticipantSeance[]): ReserveLue['reserve'] {
  const presents = new Set(participants.map((p) => JSON.stringify([p.genre, p.source])));
  return contributionsActives(db, universId).flatMap((o) => o.seance.reserve(db, acteur, universId))
    .filter((r) => !presents.has(JSON.stringify([r.genre, r.source])))
    .map(({ genre, source, nom, amorce }) => ({ genre, source, nom, amorce }));
}

/**
 * Who may walk in without notice, each with a start ready to play (§ 4.2, `schemaReserveLue`). The preparation carries the
 * same lines; this reading alone serves a screen that opens « Ajouter quelqu'un » without reading everything again. A GM
 * outside player mode, or `introuvable`.
 */
export function lireReserve(db: Db, acteur: Acteur, universId: number, cle: string): ReserveLue {
  exigerPreparation(db, acteur, universId);
  return { reserve: reserveDe(db, acteur, universId, participantsDe(db, ligneSeance(db, universId, cle).id)) };
}
