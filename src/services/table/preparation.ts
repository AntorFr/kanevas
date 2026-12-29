import type { Db } from '../../db/db.js';
import type { ElementPaquet } from '../../outils/table/seance/paquet.js';
import type { Preparation, ReserveLue } from '../../outils/table/seance/portes.js';
import type { LectureSon } from '../../outils/table/seance/types-fil.js';
import type { Acteur } from '../types.js';
import { citations } from './elements.js';
import { contributionsActives, exigerPreparation, ligneSeance } from './gardes.js';
import { fichierConnu, lireMatiere, manquesDe, sectionDeScene, sonConnu, type FichierConnu, type Matiere } from './manques.js';
import { ficheMontree } from './moteur.js';
import { imagesDe, portraitsDesParticipants } from './portraits.js';
import { lireSeance, participantsDe, scenariosLus, type LigneScene, type ParticipantSeance } from './seances.js';

/**
 * The preparation of a session read at once (session model § 7.8), and the reserve of those who may walk in (§ 4.2). Read
 * only: a GET hashes nothing and writes nothing; the prints of the media belong to the package.
 */

type SceneLue = Preparation['scenes'][number];

/** Where the page fetches a file of the library: its address changes with its bytes. */
const adresseFichier = (universId: number, f: FichierConnu): string => `/api/univers/${universId}/fichiers/${f.id}?v=${encodeURIComponent(f.jeton)}`;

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
function sceneLue(db: Db, acteur: Acteur, universId: number, m: Matiere, scenarios: Preparation['scenarios'], s: LigneScene): SceneLue {
  const vue = s.section_id === null ? undefined : m.vues.get(s.section_id);
  const cites = elementsDeScene(m, s).flatMap((e) => citations(e.genre, e.donnees));
  const sons = new Map<string, SceneLue['sons'][number]>();
  const adresseSon = (cle: string) => `/api/univers/${universId}/sons/${encodeURIComponent(cle)}/fichier`;
  for (const x of vue?.sons ?? []) {
    if (x.son && !sons.has(x.son.cle)) {
      sons.set(x.son.cle, { cle: x.son.cle, nom: x.son.nom, adresse: adresseSon(x.son.cle), lecture: x.lecture ?? x.son.type, boucle: x.boucle, gain_db: x.gainDb });
    }
  }
  for (const c of cites) {
    if (c.nature !== 'son' || sons.has(c.cle)) continue;
    const son = sonConnu(db, acteur, universId, c.cle);
    if (!son) continue;
    const lecture = (c.lecture as LectureSon | undefined) ?? son.type;
    sons.set(c.cle, { cle: c.cle, nom: son.nom, adresse: adresseSon(c.cle), lecture, boucle: lecture !== 'bruitage', gain_db: 0 });
  }
  const fichiers = new Map<string, SceneLue['fichiers'][number]>();
  const joints = m.sections.find((x) => x.id === s.section_id)?.fichiers ?? [];
  for (const cle of [...joints, ...cites.filter((c) => c.nature === 'fichier').map((c) => c.cle)]) {
    const f = fichiers.has(cle) ? null : fichierConnu(db, acteur, universId, cle);
    if (f) fichiers.set(cle, { cle, adresse: adresseFichier(universId, f), nom: f.nom });
  }
  const section = m.sections.find((x) => x.id === s.section_id);
  // As `scenarios` names it today: the key kept with the session is only the memory of a sheet that is gone.
  const fiche = section === undefined ? null : scenarios[m.scenarios.findIndex((x) => x.fiche_id === section.ficheId)]?.fiche ?? null;
  return { cle: s.cle, position: s.position, titre: s.titre, fiche, section: section?.cle ?? null, html: vue?.html ?? '', sons: [...sons.values()], fichiers: [...fichiers.values()] };
}

/**
 * The whole preparation, and whose picture is which file of the library: `portraits`, by the key of a participant or of a sheet
 * an element cites. The package needs the key where the page needs an address.
 */
export function preparer(db: Db, acteur: Acteur, universId: number, cle: string): { preparation: Preparation; portraits: Map<string, string> } {
  const m = lireMatiere(db, acteur, universId, cle);
  const scenarios = scenariosLus(db, universId, m.scenarios);
  const portraits = portraitsDesParticipants(db, acteur, universId, m.seance.id, m.participants, m.outils);
  const adresse = (image: string | null | undefined): string | null => {
    const f = image === null || image === undefined ? null : fichierConnu(db, acteur, universId, image);
    return f && adresseFichier(universId, f);
  };
  const fiches: Preparation['fiches'] = {};
  for (const c of new Set(m.elements.flatMap((e) => citations(e.genre, e.donnees)).filter((x) => x.nature === 'fiche').map((x) => x.cle))) {
    const f = ficheMontree(db, acteur, universId, c);
    if (!f) continue;
    fiches[c] = { nom: f.nom, portrait: adresse(f.portrait) };
    if (f.portrait !== null) portraits.set(c, f.portrait);
  }
  const reserve = reserveDe(db, acteur, universId, m.participants);
  const nommes = new Set([imagesDe(reserve), imagesDe(m.elements)].flatMap((i) => i.portraits));
  const preparation = {
    seance: lireSeance(db, acteur, universId, cle),
    scenarios,
    scenes: m.scenes.map((s) => sceneLue(db, acteur, universId, m, scenarios, s)),
    elements: m.elements,
    participants: m.participants.map((p) => ({ ...p, portrait: adresse(portraits.get(p.cle)) })),
    fiches,
    // Under the key they are asked by: the id of a file that has a key of its own is a name of it too.
    fichiers: [...nommes].flatMap((image) => {
      const f = fichierConnu(db, acteur, universId, image);
      return f ? [{ cle: image, adresse: adresseFichier(universId, f), nom: f.nom }] : [];
    }),
    reserve,
    manques: manquesDe(db, acteur, universId, m),
  };
  return { preparation, portraits };
}

/** The whole preparation of a session (`GET /seances/:cle/preparation`). A GM outside player mode, or `introuvable`. */
export const lirePreparation = (db: Db, acteur: Acteur, universId: number, cle: string): Preparation => preparer(db, acteur, universId, cle).preparation;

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
