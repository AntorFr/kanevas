// The live illustration of a sheet (AD-image-astre-2): the body a sheet names, resolved for a reader, read only. A body shows
// only while it is still linked to the asking sheet and its system is one the reader reads — the predicate of `presenceDeFiche`
// (`niveauLecture`, `FILTRE_SYSTEMES`, `g.visible = 1` below the GM level) — and the answer is the route of its picture.
import type { Db } from '../../db/db.js';
import { FILTRE_SYSTEMES, niveauLecture } from './galaxies.js';
import type { Acteur } from '../types.js';

export interface DemandeIllustration { ficheId: number; ref: string }
export interface IllustrationResolue { adresse: string; nom: string }

interface Ligne { id: number; fiche_id: number; cle: string; nom: string | null; gid: number; q: number; r: number }

/** The address of the illustration route of a body, without `cote` (the client adds its size). */
export const adresseIllustrationAstre = (universId: number, gid: number, q: number, r: number, cle: string): string =>
  `/api/univers/${universId}/outils/swn/galaxie/galaxies/${gid}/interieur/${q}/${r}/astres/${encodeURIComponent(cle)}/illustration`;

/** One query for the whole page: the sheets that resolve, by sheet id. */
export function illustrationsVivantes(db: Db, acteur: Acteur, universId: number, demandes: DemandeIllustration[]): Map<number, IllustrationResolue> {
  const trouvees = new Map<number, IllustrationResolue>();
  const refs = [...new Set(demandes.map((d) => d.ref).filter((v) => /^\d{1,15}$/.test(v)).map(Number))];
  if (refs.length === 0) return trouvees;
  const niveau = niveauLecture(db, acteur, universId);
  if (!niveau) return trouvees;
  const garde = `s.univers_id = ? AND ${FILTRE_SYSTEMES[niveau]}${niveau === 'mj' ? '' : ' AND g.visible = 1'}`;
  const lignes = db.prepare(`SELECT a.id, a.fiche_id, a.cle, a.nom, g.id AS gid, s.q, s.r
    FROM swn_astres a JOIN swn_systemes s ON s.id = a.systeme_id JOIN swn_galaxies g ON g.id = s.galaxie_id
    WHERE a.id IN (SELECT value FROM json_each(?)) AND ${garde}`).all(JSON.stringify(refs), universId) as Ligne[];
  const parId = new Map(lignes.map((l) => [l.id, l]));
  for (const d of demandes) {
    const l = parId.get(Number(d.ref));
    if (!l || l.fiche_id !== d.ficheId || String(l.id) !== d.ref) continue;
    trouvees.set(d.ficheId, {
      adresse: adresseIllustrationAstre(universId, l.gid, l.q, l.r, l.cle),
      nom: l.nom !== null && l.nom !== '' ? l.nom : 'Astre sans nom',
    });
  }
  return trouvees;
}
