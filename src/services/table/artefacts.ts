import type { Db } from '../../db/db.js';
import type { schemaArtefactLu } from '../../outils/table/seance/portes.js';
import type { z } from 'zod';
import { introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { exigerPreparation } from './gardes.js';

/**
 * The animated displays of a universe as the preparation lists them (session model § 7.7, § 7.8), and their removal. Laying one
 * (reading the archive, its manifest, its files) and serving its bytes in an isolated frame are not here yet.
 */

/** A display as read. */
export type ArtefactLu = z.infer<typeof schemaArtefactLu>;

/** Every display of the universe, by key; `fichier` is the key of its archive in the library, its id when it has none. */
export function listerArtefacts(db: Db, acteur: Acteur, universId: number): { artefacts: ArtefactLu[] } {
  exigerPreparation(db, acteur, universId);
  const lignes = db.prepare(`SELECT a.cle, COALESCE(f.cle_origine, CAST(f.id AS TEXT)) AS fichier, a.forme, a.manifeste, a.contenu, a.version
    FROM seance_artefacts a JOIN fichiers f ON f.id = a.fichier_id WHERE a.univers_id = ? ORDER BY a.cle`).all(universId) as
    (Omit<ArtefactLu, 'manifeste' | 'contenu'> & { manifeste: string; contenu: string })[];
  return { artefacts: lignes.map((l) => ({ ...l, manifeste: JSON.parse(l.manifeste) as ArtefactLu['manifeste'], contenu: JSON.parse(l.contenu) as ArtefactLu['contenu'] })) };
}

/** Removes a display. Its archive stays in the library; an element that still cites it is told by `manques`. */
export function retirerArtefact(db: Db, acteur: Acteur, universId: number, cle: string): void {
  exigerPreparation(db, acteur, universId);
  if (db.prepare('DELETE FROM seance_artefacts WHERE univers_id = ? AND cle = ?').run(universId, cle).changes === 0) throw introuvable();
}
