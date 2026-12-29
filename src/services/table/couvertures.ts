import type { Db } from '../../db/db.js';
import type { SeanceListee } from '../../outils/table/seance/portes.js';
import type { Acteur } from '../types.js';
import { scenariosDe, type LigneSeance } from './gardes.js';
import { fichierConnu } from './manques.js';

/**
 * What the choice of a session shows of each: its picture and the scene it stopped at. For the GM alone, and only read when the
 * sessions are listed: neither is part of a session as the preparation reads it. It reads and writes nothing.
 */

interface LigneScene { cle: string; titre: string; position: number; section_id: number | null }
interface LigneImage { donnees: string; section_id: number | null }

/** The address of a file of the library, its token in the query so that a replaced file is read again. */
export const adresseFichier = (universId: number, f: { id: number; jeton: string }): string => `/api/univers/${universId}/fichiers/${f.id}?v=${encodeURIComponent(f.jeton)}`;

/** The illustration of the first scenario whose sheet has one. */
function imageDuScenario(db: Db, universId: number, fiches: readonly number[]): string | null {
  const lire = db.prepare('SELECT x.id, x.disque AS jeton FROM fiches f JOIN fichiers x ON x.id = f.illustration_fichier_id WHERE f.id = ?');
  const f = fiches.flatMap((id) => (lire.get(id) as { id: number; jeton: string } | undefined) ?? [])[0];
  return f ? adresseFichier(universId, f) : null;
}

/**
 * The first picture that may be shown before the game starts, by the same rule as the home of the app (`imageAccueil`): of the
 * scene reached, else of the session in the order of its scenes, NEVER one marked as a surprise. Without any, the scenario's.
 */
export function couvertureDe(db: Db, acteur: Acteur, universId: number, l: LigneSeance): Required<Pick<SeanceListee, 'image' | 'arret'>> {
  const scenes = db.prepare('SELECT cle, titre, position, section_id FROM seance_scenes WHERE seance_id = ? ORDER BY position').all(l.id) as LigneScene[];
  const fil = db.prepare("SELECT json_extract(etat, '$.scene') AS scene FROM seance_etats WHERE seance_id = ? AND espace = 'fil'").get(l.id) as { scene: string | null } | undefined;
  const arret = scenes.find((s) => s.cle === fil?.scene);
  const fiches = scenariosDe(db, l.id).flatMap((s) => (s.fiche_id === null ? [] : [s.fiche_id]));
  const elements = (db.prepare(`SELECT donnees, section_id FROM seance_elements WHERE genre = 'image'
    AND (seance_id = ? OR fiche_id IN (SELECT value FROM json_each(?))) ORDER BY position, id`).all(l.id, JSON.stringify(fiches)) as LigneImage[])
    .map((e) => ({ section: e.section_id, ...(JSON.parse(e.donnees) as { fichier?: unknown; surprise?: unknown }) }))
    .flatMap((e) => (typeof e.fichier === 'string' ? [{ section: e.section, surprise: e.surprise === true, fichier: fichierConnu(db, acteur, universId, e.fichier) }] : []));
  const surprises = new Set(elements.flatMap((e) => (e.surprise && e.fichier ? [e.fichier.id] : [])));
  const joints = db.prepare(`SELECT f.id, f.disque AS jeton FROM fichiers_sections j JOIN fichiers f ON f.id = j.fichier_id
    WHERE j.section_id = ? AND f.type LIKE 'image/%' ORDER BY f.id`);
  for (const s of [...(arret ? [arret] : []), ...scenes.filter((x) => x !== arret)]) {
    if (s.section_id === null) continue;
    const f = [...(joints.all(s.section_id) as { id: number; jeton: string }[]), ...elements.flatMap((e) => (e.section === s.section_id && e.fichier ? [e.fichier] : []))]
      .find((x) => !surprises.has(x.id));
    if (f) return { image: adresseFichier(universId, f), arret: arretDe(arret) };
  }
  return { image: imageDuScenario(db, universId, fiches), arret: arretDe(arret) };
}
const arretDe = (s: LigneScene | undefined): { rang: number; titre: string } | null => (s ? { rang: s.position + 1, titre: s.titre } : null);
