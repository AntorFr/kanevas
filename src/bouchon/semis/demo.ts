import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMO = join(dirname(fileURLToPath(import.meta.url)), '..', 'demo');

/** Reads a demonstration file shipped with the code (`src/bouchon/demo/`). */
export function fichierDemo(nom: string): Buffer {
  return readFileSync(join(DEMO, nom));
}
