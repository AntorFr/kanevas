import { createHash } from 'node:crypto';

import type { Db } from '../../db/db.js';
import { FICHIER_MANIFESTE, type FichierArtefact } from '../../outils/table/seance/manifeste.js';
import { parcourirFichier } from '../stockage.js';
import { ArchiveRefusee, lireArchive, lireFichierZip, type Octets } from './archive-zip.js';

/**
 * The archive of an animated display (session model § 7.7, AD-seance-5): what it may hold, its files with their prints, and whether
 * an archive of the library is still the one a display was laid with.
 */

/**
 * What an archive may hold, by extension: what a page draws with. No sound and no video: the sounds of a session are played by
 * the table (§ 8.1), never by a display, which would sound twice where two copies are shown.
 */
export const TYPES_ARTEFACT: Readonly<Record<string, string>> = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', txt: 'text/plain',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml',
  woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', glb: 'model/gltf-binary',
};
function typeDe(chemin: string): string | undefined {
  const nom = chemin.slice(chemin.lastIndexOf('/') + 1);
  const extension = nom.includes('.') ? nom.slice(nom.lastIndexOf('.') + 1).toLowerCase() : '';
  return Object.hasOwn(TYPES_ARTEFACT, extension) ? TYPES_ARTEFACT[extension] : undefined;
}

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

/** Reads a whole archive: its files with their prints, by path, and the bytes of its manifest. Throws `ArchiveRefusee`. */
export function lireContenu(o: Octets): { contenu: FichierArtefact[]; manifeste: Buffer } {
  const fichiers = lireArchive(o);
  if (!fichiers.some((f) => f.chemin === FICHIER_MANIFESTE)) {
    const ailleurs = fichiers.find((f) => f.chemin.endsWith(`/${FICHIER_MANIFESTE}`));
    throw new ArchiveRefusee(ailleurs ? `« ${ailleurs.chemin} » doit être à la racine : refaites l’archive depuis l’intérieur du dossier` : `il n’y a pas de « ${FICHIER_MANIFESTE} » à la racine`);
  }
  let manifeste = Buffer.alloc(0);
  const contenu = fichiers.map((f): FichierArtefact => {
    const type = typeDe(f.chemin);
    if (type === undefined) throw new ArchiveRefusee(`« ${f.chemin} » n’est pas d’un genre qu’un affichage peut porter`);
    const octets = lireFichierZip(o, f);
    if (f.chemin === FICHIER_MANIFESTE) manifeste = octets as typeof manifeste;
    return { chemin: f.chemin, sha256: sha256(octets), taille: f.taille, type };
  }).sort((a, b) => (a.chemin < b.chemin ? -1 : 1));
  return { contenu, manifeste };
}

/** `null` where the archive does not read. */
function sansRefus<T>(lire: () => T): T | null {
  try {
    return lire();
  } catch (e) {
    if (e instanceof ArchiveRefusee) return null;
    throw e;
  }
}

/** The bytes of one file of a stored archive, `null` when they are not those whose print was written at the deposit. */
export function lireDansArchive(disque: string, attendu: FichierArtefact): Buffer | null {
  const octets = parcourirFichier(disque, (o) => sansRefus(() => {
    const f = lireArchive(o).find((x) => x.chemin === attendu.chemin);
    return f ? lireFichierZip(o, f) : null;
  }));
  return octets && sha256(octets) === attendu.sha256 ? octets : null;
}

const connus = new Map<string, string>();
/**
 * What a stored archive holds, as the deposit writes it. A stored name is never rewritten (a replacement gets a new one,
 * `stockage.ts`): it is remembered by name. `null`: it is missing, or no longer reads.
 */
function contenuStocke(disque: string): string | null {
  const deja = connus.get(disque);
  if (deja !== undefined) return deja;
  const lu = parcourirFichier(disque, (o) => sansRefus(() => JSON.stringify(lireContenu(o).contenu)));
  if (lu !== null) connus.set(disque, lu);
  return lu;
}

/** Whether a display is there to be shown: laid, and its archive still the one it was laid with. */
export function affichageTient(db: Db, universId: number, cle: string): boolean {
  const l = db.prepare('SELECT f.disque, a.contenu FROM seance_artefacts a JOIN fichiers f ON f.id = a.fichier_id WHERE a.univers_id = ? AND a.cle = ?')
    .get(universId, cle) as { disque: string; contenu: string } | undefined;
  return l !== undefined && contenuStocke(l.disque) === l.contenu;
}
