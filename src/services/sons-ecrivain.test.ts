import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// AD-sons-1: only `sons.ts` (and `cles.ts` for keys) names the tables of the sound library.
const TABLES = /\b(sons|sons_octets|sons_bibliotheques|sons_cles_anciennes|sections_sons|sons_categories|sons_valeurs)\b/;
const AUTORISES = new Set(['sons.ts', 'cles.ts', 'sons-mesures.ts', 'sons-admin.ts']);

function sources(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dossier, e.name))
      : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')
        ? [join(dossier, e.name)]
        : [],
  );
}

test('aucun autre fichier de src/services/ ne lit ni n’écrit les tables des sons', () => {
  const racine = join(import.meta.dirname);
  const fautifs = sources(racine)
    .filter((f) => !AUTORISES.has(f.slice(racine.length + 1)))
    .filter((f) => /\b(FROM|JOIN|INTO|UPDATE|TABLE)\s+/i.test(readFileSync(f, 'utf8')) && new RegExp(`\\b(FROM|JOIN|INTO|UPDATE|TABLE)\\s+${TABLES.source}`, 'i').test(readFileSync(f, 'utf8')))
    .map((f) => f.slice(racine.length + 1));
  assert.deepEqual(fautifs, []);
});
