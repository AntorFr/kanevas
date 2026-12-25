// Reads of the temporary directories that the tests create themselves (a volume under `os.tmpdir()`, a token file, `/proc`). The
// choice of tests does not see these as doubtful (this file is not a test, AD-sous-systeme-5), so every helper refuses at run time
// any other path: a test cannot read the repository through them, by a computed path, without failing. A test that reads the
// repository calls `node:fs` itself, with a literal path. No helper launches a program, for the same reason.
// Not a test file.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, type Stats } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';

/** What a test made or what no tracked file is: the temporary directory, `/proc`, the installed dependencies. */
const RACINES = [tmpdir(), realpathSync(tmpdir()), '/proc', join(import.meta.dirname, '..', '..', 'node_modules')].map((r) => resolve(r));

/** `chemin` itself, or a refusal when it is outside the directories above. */
function temporaire<T>(chemin: T): T {
  const absolu = resolve(String(chemin));
  if (!RACINES.some((r) => absolu === r || absolu.startsWith(r + sep))) {
    throw new Error(`${absolu}: not a temporary path. Read the repository with node:fs and a literal path (AD-sous-systeme-5).`);
  }
  return chemin;
}

/** `existsSync` of a temporary path. */
export const existsTmp: typeof existsSync = (chemin) => existsSync(temporaire(chemin));
/** `readFileSync` of a temporary file. */
export const readFileTmp = ((chemin: string, options?: BufferEncoding) => readFileSync(temporaire(chemin), options)) as typeof readFileSync;
/** `readdirSync` of a temporary folder. */
export const readdirTmp = ((chemin: string, options?: { recursive?: boolean }) => readdirSync(temporaire(chemin), options)) as typeof readdirSync;

/** Whether the temporary path exists. */
export const existeTmp = (chemin: string): boolean => existsTmp(chemin);
/** The text of a temporary file. */
export const lireTmp = (chemin: string): string => readFileSync(temporaire(chemin), 'utf8');
/** The `stat` of a temporary path. */
export const statTmp = (chemin: string): Stats => statSync(temporaire(chemin));
/** How many entries a temporary tree holds, subfolders included. */
export const compterTmp = (racine: string): number => readdirSync(temporaire(racine), { recursive: true }).length;
/** The files (not folders) of a temporary tree, subfolders included, as directory entries. */
export const fichiersTmp = (racine: string): import('node:fs').Dirent[] =>
  readdirSync(temporaire(racine), { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
/** How many files (not folders) a temporary tree holds, subfolders included. */
export const compterFichiersTmp = (racine: string): number => fichiersTmp(racine).length;
/** The sorted names directly under a temporary folder. */
export const listerTmp = (racine: string): string[] => readdirSync(temporaire(racine)).sort();
/** The bytes of a temporary file. */
export const lireOctetsTmp = (chemin: string): Buffer => readFileSync(temporaire(chemin));
/** The relative paths of everything a temporary tree holds, subfolders included. */
export const listerArbreTmp = (racine: string): string[] => readdirSync(temporaire(racine), { recursive: true }).map(String);
