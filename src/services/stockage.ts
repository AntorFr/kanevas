import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { closeSync, fstatSync, openSync, readSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { attachmentsDir } from '../config/env.js';

/**
 * Byte storage on the volume (AD-7, AD-65). No notion of section: attachments
 * and map backgrounds both use it. A file is written under `<racine>/tmp/` then
 * moved in one step to `<racine>/<uuid>`.
 */

const NOM_FICHIER = /^[0-9a-f-]{36}$/;

export interface Ecrit {
  /** Name of the file in `tmp/` (not yet final). */
  temporaire: string;
  taille: number;
  /** The first bytes (up to 16), for the caller to sniff the real type. */
  debut: Buffer;
  /** SHA-256 of the complete stream, computed without buffering it. */
  empreinte: string;
}

/** Writes a stream to `tmp/`. On any failure (interrupted stream) leaves nothing behind. */
export async function ecrireFlux(
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string = attachmentsDir,
): Promise<Ecrit> {
  const tmp = join(racine, 'tmp');
  await mkdir(tmp, { recursive: true });
  const temporaire = randomUUID();
  const chemin = join(tmp, temporaire);
  let taille = 0;
  const hash = createHash('sha256');
  const debut: Buffer[] = [];
  let gardes = 0;
  const compteur = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      taille += chunk.length;
      hash.update(chunk);
      if (gardes < 16) {
        const part = chunk.subarray(0, 16 - gardes);
        debut.push(part);
        gardes += part.length;
      }
      cb(null, chunk);
    },
  });
  try {
    await pipeline(flux, compteur, createWriteStream(chemin, { flags: 'wx' }));
  } catch (e) {
    await rm(chemin, { force: true });
    throw e;
  }
  return { temporaire, taille, debut: Buffer.concat(debut), empreinte: hash.digest('hex') };
}

/** Drops a temporary file (a refused upload). Never throws. */
export async function abandonner(temporaire: string, racine: string = attachmentsDir): Promise<void> {
  await rm(join(racine, 'tmp', temporaire), { force: true }).catch(() => undefined);
}

/**
 * Moves a temporary file to its final name (a fresh UUID), synchronously so it
 * can sit inside a database transaction. Returns the final name.
 */
export function promouvoir(temporaire: string, racine: string = attachmentsDir): string {
  const fichier = randomUUID();
  renameSync(join(racine, 'tmp', temporaire), join(racine, fichier));
  return fichier;
}

/** Deletes a stored file. Never throws. */
export function supprimerFichier(fichier: string, racine: string = attachmentsDir): void {
  if (!NOM_FICHIER.test(fichier)) return;
  try {
    rmSync(join(racine, fichier), { force: true });
  } catch {
    // The row is already gone: an orphan is unreachable (accepted risk, docs/donnees.md).
  }
}

/** Opens a stored file; null if it is missing on the disk. */
export async function lireFichier(
  fichier: string,
  racine: string = attachmentsDir,
  /** Bytes `debut..fin` (both included) only; `taille` stays the whole file's. */
  plage?: { debut: number; fin: number },
): Promise<{ flux: Readable; taille: number } | null> {
  if (!NOM_FICHIER.test(fichier)) return null;
  const chemin = join(racine, fichier);
  try {
    const s = await stat(chemin);
    return { flux: createReadStream(chemin, plage ? { start: plage.debut, end: plage.fin } : undefined), taille: s.size };
  } catch {
    return null;
  }
}

/**
 * Reads a stored file at any position while `faire` runs, then closes it: how one file is taken out of an archive without
 * loading it. Null if it is missing on the disk.
 */
export function parcourirFichier<T>(
  fichier: string,
  faire: (octets: { taille: number; lire(position: number, longueur: number): Buffer }) => T,
  racine: string = attachmentsDir,
): T | null {
  if (!NOM_FICHIER.test(fichier)) return null;
  let fd: number;
  try {
    fd = openSync(join(racine, fichier), 'r');
  } catch {
    return null;
  }
  try {
    const taille = fstatSync(fd).size;
    return faire({
      taille,
      lire: (position, longueur) => {
        const b = Buffer.alloc(Math.max(0, Math.min(longueur, taille - position)));
        return b.subarray(0, b.length === 0 ? 0 : readSync(fd, b, 0, b.length, position));
      },
    });
  } finally {
    closeSync(fd);
  }
}

const sha256Connus = new Map<string, string>();

/**
 * SHA-256 of a stored file (hexadecimal), null if it is missing. A stored name is never rewritten
 * (a replacement gets a new name), so the digest is remembered by name.
 */
export async function sha256Stocke(fichier: string, racine: string = attachmentsDir): Promise<string | null> {
  const cle = `${racine}\0${fichier}`;
  const connu = sha256Connus.get(cle);
  if (connu !== undefined) return connu;
  const o = await lireFichier(fichier, racine);
  if (!o) return null;
  const hash = createHash('sha256');
  for await (const morceau of o.flux) hash.update(morceau as Buffer);
  const hex = hash.digest('hex');
  sha256Connus.set(cle, hex);
  return hex;
}

/** Empties `tmp/` (startup: any upload still there was cut short, AD-65). */
export async function viderTmp(racine: string = attachmentsDir): Promise<void> {
  const tmp = join(racine, 'tmp');
  await mkdir(tmp, { recursive: true });
  for (const f of await readdir(tmp)) await rm(join(tmp, f), { recursive: true, force: true });
}


/**
 * Writes a derived file `<racine>/<nom>` (a cache, AD-carte-2): the bytes go to `<nom>.<uuid>.tmp` beside it, then one rename,
 * so a reader never sees half a file. On any failure nothing is left behind.
 */
export async function ecrireDerive(racine: string, nom: string, octets: Uint8Array): Promise<void> {
  if (!/^[0-9a-f]{64}\.webp$/.test(nom)) throw new Error('Invalid cache name.');
  await mkdir(racine, { recursive: true });
  const temporaire = join(racine, `${nom}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporaire, octets, { flag: 'wx' });
    await rename(temporaire, join(racine, nom));
  } catch (e) {
    await rm(temporaire, { force: true }).catch(() => undefined);
    throw e;
  }
}

/** Removes the `*.tmp` of a derived directory (startup: a write cut short left them). */
export async function viderTemporaires(racine: string): Promise<void> {
  await mkdir(racine, { recursive: true });
  for (const f of await readdir(racine)) if (f.endsWith('.tmp')) await rm(join(racine, f), { force: true });
}
