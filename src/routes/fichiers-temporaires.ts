// Reads of the temporary directories that the route tests create themselves (a volume under `os.tmpdir()`, a token file): never a read
// of the repository, so the test that names them by a variable is not « in doubt » for the choice of tests (AD-sous-systeme-5).
// Not a test file.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, type Stats } from 'node:fs';

/** Whether the temporary path exists. */
export const existeTmp = (chemin: string): boolean => existsSync(chemin);
/** The text of a temporary file. */
export const lireTmp = (chemin: string): string => readFileSync(chemin, 'utf8');
/** The `stat` of a temporary path. */
export const statTmp = (chemin: string): Stats => statSync(chemin);
/** How many entries a temporary tree holds, subfolders included. */
export const compterTmp = (racine: string): number => readdirSync(racine, { recursive: true, withFileTypes: true } as never).length;
/** How many files (not folders) a temporary tree holds, subfolders included. */
export const compterFichiersTmp = (racine: string): number =>
  (readdirSync(racine, { recursive: true, withFileTypes: true }) as import('node:fs').Dirent[]).filter((e) => e.isFile()).length;
/** The sorted names directly under a temporary folder. */
export const listerTmp = (racine: string): string[] => readdirSync(racine).sort();
/** The bytes of a temporary file. */
export const lireOctetsTmp = (chemin: string): Buffer => readFileSync(chemin);
/** The relative paths of everything a temporary tree holds, subfolders included. */
export const listerArbreTmp = (racine: string): string[] => readdirSync(racine, { recursive: true }).map(String);
/** The files (not folders) of a temporary tree, subfolders included, as directory entries. */
export const fichiersTmp = (racine: string): import('node:fs').Dirent[] =>
  (readdirSync(racine, { recursive: true, withFileTypes: true }) as import('node:fs').Dirent[]).filter((e) => e.isFile());

// The same calls of `node:fs` and `node:child_process`, under names of their own, for the tests that read a volume or a directory they
// made themselves (an assistant's token directory, a sound volume, a fake engine's home) by a path they computed (AD-sous-systeme-5).
/** `existsSync` of a temporary path. */
export const existsTmp: typeof existsSync = existsSync;
/** `readFileSync` of a temporary file. */
export const readFileTmp: typeof readFileSync = readFileSync;
/** `readdirSync` of a temporary folder. */
export const readdirTmp: typeof readdirSync = readdirSync;
/** `spawn` of a program the test wrote itself into a temporary folder. */
export const spawnTmp: typeof spawn = spawn;
