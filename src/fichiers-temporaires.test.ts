// The pass-through reads of `routes/fichiers-temporaires.ts` are invisible to the choice of tests, so they must not read the
// repository (AD-sous-systeme-5), wherever the checkout sits: the proofs of the chain play the suite in a checkout extracted under
// the temporary directory.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import * as passe from './routes/fichiers-temporaires.js';

const volume = mkdtempSync(join(tmpdir(), 'passe-plats-'));
writeFileSync(join(volume, 'jeton'), 'abc');
after(() => rmSync(volume, { recursive: true, force: true }));

const FICHIERS = ['existsTmp', 'existeTmp', 'readFileTmp', 'lireTmp', 'lireOctetsTmp', 'statTmp'] as const;
const DOSSIERS = ['readdirTmp', 'listerTmp', 'listerArbreTmp', 'compterTmp', 'compterFichiersTmp', 'fichiersTmp'] as const;
const appeler = (nom: string, chemin: string): unknown => (passe as unknown as Record<string, (c: string) => unknown>)[nom]!(chemin);

describe('temporary pass-through reads', () => {
  it('read a volume the test made itself', () => {
    assert.equal(passe.lireTmp(join(volume, 'jeton')), 'abc');
    assert.deepEqual(passe.listerTmp(volume), ['jeton']);
    assert.equal(passe.compterFichiersTmp(volume), 1);
  });

  it('every one of them refuses a file or a folder of the repository', () => {
    for (const nom of FICHIERS) assert.throws(() => appeler(nom, join(import.meta.dirname, '../package.json')), /not a temporary path/, nom);
    for (const nom of DOSSIERS) assert.throws(() => appeler(nom, import.meta.dirname), /not a temporary path/, nom);
  });
});
