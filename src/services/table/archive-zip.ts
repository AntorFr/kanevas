import { crc32, inflateRawSync } from 'node:zlib';

/**
 * Reads the archive of a display (AD-seance-5): a ZIP file, as every tool makes one. Nothing is ever unpacked on the volume:
 * a file is read out of the archive when it is asked for, so a path can never lead anywhere.
 *
 * It reads what a display needs and refuses the rest in words: files stored or deflated, no password, no 64-bit archive, no
 * link, no path that leaves the archive. The sizes are judged on what the archive DECLARES before anything is inflated, and
 * inflating stops at the declared size: an archive cannot grow in memory.
 */

/** Bytes that can be read anywhere: a stored file, or a buffer. A read past the end gives fewer bytes. */
export interface Octets { taille: number; lire(position: number, longueur: number): Buffer }
export const octetsDe = (b: Buffer): Octets => ({ taille: b.length, lire: (position, longueur) => b.subarray(position, position + longueur) });

/** One file of an archive: its path, and where its bytes are. */
export interface FichierZip { chemin: string; taille: number; compresse: number; methode: 0 | 8; crc: number; position: number }

/** What an archive of a display may hold. */
export const LIMITES_ARCHIVE = { fichiers: 500, fichier: 16 * 1024 * 1024, total: 64 * 1024 * 1024, chemin: 200 } as const;

/** An archive that is not read, with the reason in the words of the GM. */
export class ArchiveRefusee extends Error {}
const refuser = (raison: string): never => { throw new ArchiveRefusee(raison); };

const FIN = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const mio = (n: number): string => `${Math.round(n / 1024 / 1024)} Mio`;

/** What an operating system slips into an archive, and nobody put there. */
const parasite = (chemin: string): boolean => /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/.test(chemin);

/** The path of an entry, or the refusal: relative, clean, readable. Composed accents, as a page writes them. */
function cheminDe(octets: Buffer): string {
  let brut: string;
  try { brut = new TextDecoder('utf-8', { fatal: true }).decode(octets).normalize('NFC'); } catch { return refuser('un nom de fichier de l’archive ne se lit pas'); }
  const nom = brut.endsWith('/') ? brut.slice(0, -1) : brut;
  if (nom === '' || /[\\\u0000-\u001f\u007f]/.test(nom) || nom.split('/').some((s) => s === '' || s === '.' || s === '..') || /^[a-z]:/i.test(nom)) {
    return refuser(`le chemin « ${brut.slice(0, 80)} » sort de l’archive ou ne se lit pas`);
  }
  if (brut.length > LIMITES_ARCHIVE.chemin) return refuser(`le chemin « ${brut.slice(0, 80)}… » dépasse ${LIMITES_ARCHIVE.chemin} caractères`);
  return brut;
}

/** The files of an archive, folders left out, in the order of the archive. Throws `ArchiveRefusee`. */
export function lireArchive(o: Octets): FichierZip[] {
  const queue = Math.min(o.taille, 22 + 0xffff);
  const fin = o.lire(o.taille - queue, queue);
  let i = fin.length - 22;
  while (i >= 0 && !(fin.readUInt32LE(i) === FIN && i + 22 + fin.readUInt16LE(i + 20) === fin.length)) i -= 1;
  if (i < 0) return refuser('ce fichier n’est pas une archive ZIP');
  const nombre = fin.readUInt16LE(i + 10);
  const longueur = fin.readUInt32LE(i + 12);
  const debut = fin.readUInt32LE(i + 16);
  if (fin.readUInt16LE(i + 4) !== 0 || fin.readUInt16LE(i + 8) !== nombre) return refuser('l’archive est en plusieurs morceaux');
  if (nombre === 0xffff || longueur === 0xffffffff || debut === 0xffffffff) return refuser('l’archive est au format ZIP64');
  // Folders and what a system slips in count too: the ceiling here only bounds the reading of the directory.
  if (nombre > LIMITES_ARCHIVE.fichiers * 4 || longueur > 4 * 1024 * 1024) return refuser(`l’archive a trop de fichiers (${LIMITES_ARCHIVE.fichiers} au plus)`);
  const table = o.lire(debut, longueur);
  const abime = (): never => refuser('l’archive est abîmée');
  if (debut + longueur > o.taille - queue + i || table.length !== longueur) return abime();

  const fichiers: FichierZip[] = [];
  const vus = new Set<string>();
  let total = 0;
  let p = 0;
  for (let n = 0; n < nombre; n += 1) {
    if (p + 46 > table.length || table.readUInt32LE(p) !== CENTRAL) return abime();
    const drapeaux = table.readUInt16LE(p + 8);
    const methode = table.readUInt16LE(p + 10);
    const [crc, compresse, taille] = [table.readUInt32LE(p + 16), table.readUInt32LE(p + 20), table.readUInt32LE(p + 24)];
    const [lNom, lPlus, lNote] = [table.readUInt16LE(p + 28), table.readUInt16LE(p + 30), table.readUInt16LE(p + 32)];
    const mode = table.readUInt32LE(p + 38) >>> 16;
    const position = table.readUInt32LE(p + 42);
    if (p + 46 + lNom > table.length) return abime();
    const chemin = cheminDe(table.subarray(p + 46, p + 46 + lNom));
    p += 46 + lNom + lPlus + lNote;
    if (parasite(chemin) || chemin.endsWith('/')) continue;
    if ((mode & 0xf000) === 0xa000) return refuser(`« ${chemin} » est un lien, pas un fichier`);
    if ((drapeaux & 1) !== 0) return refuser('l’archive est protégée par un mot de passe');
    if (methode !== 0 && methode !== 8) return refuser(`« ${chemin} » est comprimé d’une façon que Kanevas ne lit pas`);
    if (compresse === 0xffffffff || taille === 0xffffffff || position === 0xffffffff) return refuser('l’archive est au format ZIP64');
    if (methode === 0 && compresse !== taille) return abime();
    // Two names that differ by case are one file on some devices.
    const cle = chemin.toLowerCase();
    if (vus.has(cle)) return refuser(`« ${chemin} » est deux fois dans l’archive`);
    vus.add(cle);
    if (taille > LIMITES_ARCHIVE.fichier) return refuser(`« ${chemin} » dépasse ${mio(LIMITES_ARCHIVE.fichier)}`);
    total += taille;
    if (total > LIMITES_ARCHIVE.total) return refuser(`l’archive dépasse ${mio(LIMITES_ARCHIVE.total)} une fois ouverte`);
    fichiers.push({ chemin, taille, compresse, methode, crc, position });
    if (fichiers.length > LIMITES_ARCHIVE.fichiers) return refuser(`l’archive a trop de fichiers (${LIMITES_ARCHIVE.fichiers} au plus)`);
  }
  return fichiers;
}

/** The bytes of one file of the archive, checked against its declared size and its sum. Throws `ArchiveRefusee`. */
export function lireFichierZip(o: Octets, f: FichierZip): Buffer {
  const abime = (): never => refuser(`« ${f.chemin} » est abîmé dans l’archive`);
  const tete = o.lire(f.position, 30);
  if (tete.length < 30 || tete.readUInt32LE(0) !== LOCAL) return abime();
  const octets = o.lire(f.position + 30 + tete.readUInt16LE(26) + tete.readUInt16LE(28), f.compresse);
  if (octets.length !== f.compresse) return abime();
  let lu: Buffer;
  try { lu = f.methode === 0 ? octets : inflateRawSync(octets, { maxOutputLength: Math.max(1, f.taille) }); } catch { return abime(); }
  return lu.length === f.taille && crc32(lu) === f.crc ? lu : abime();
}
