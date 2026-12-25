// The seeds of the tests of the tool modules (AD-sous-systeme-4): the seeds of one subsystem, never `semerBouchon`, which imports
// every subsystem. For a test that opens a database without any route. Not a test file.
import assert from 'node:assert/strict';

import type { Db } from '../db/db.js';
import { semerComptes } from '../bouchon/semis/comptes.js';
import { semerElementsSystemes } from '../bouchon/semis/elements-systemes.js';
import { semerEssai } from '../bouchon/semis/essai.js';
import { semerFiches } from '../bouchon/semis/fiches.js';
import { semerFicheEssai } from '../bouchon/semis/fiches-essai.js';
import { semerRelations } from '../bouchon/semis/relations.js';
import type { SemisApresEssai } from '../routes/monde-semis.js';
import { creerEspacesManquants, differerEspaces } from '../services/systemes.js';

/** The tool module a test exercises: `'battlemap'`, or the seed of another module's world (the star map's `semerSwn`), passed by the test itself; the trial module always comes with it (the universes and the system of the seed are its). */
export type ModuleOutil = 'battlemap' | SemisApresEssai;

/** The world of the module's tests on an empty base: accounts, universes, sheets, the trial universes and, for a module that passes its seed, that module's world. Returns `true`, as `semerBouchon` did. */
export function semerMondeOutils(db: Db, module: ModuleOutil): true {
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n, 0, 'the base is empty');
  differerEspaces(() => db.transaction(() => {
    const monde = semerComptes(db);
    const fiches = semerFiches(db, monde);
    semerRelations(db, monde, fiches);
    semerFicheEssai(db, monde);
    const e = semerEssai(db, monde);
    if (typeof module === 'function') module(db, monde, e);
    creerEspacesManquants(db);
    semerElementsSystemes(db, monde); // written last: the sheets of the universes keep their ids
  })());
  return true;
}

export { semerBattlemap } from '../bouchon/semis/battlemap.js';
