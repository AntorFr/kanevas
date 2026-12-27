// The starting world of the stub as the door-test outillages of the lots seed it (AD-sous-systeme-4): the seeds of `bouchon/semis/`
// composed in the order of `semerBouchon`, without `bouchon/depart.ts` (which imports every subsystem). Not a test file.
import assert from 'node:assert/strict';

import type { Db } from '../db/db.js';
import { semerAventures } from '../bouchon/semis/aventures.js';
import { semerElementsAgentiques } from '../bouchon/semis/assistant.js';
import { semerComptes } from '../bouchon/semis/comptes.js';
import { semerElementsSystemes } from '../bouchon/semis/elements-systemes.js';
import { semerEssai } from '../bouchon/semis/essai.js';
import { semerFiches } from '../bouchon/semis/fiches.js';
import { semerFicheEssai } from '../bouchon/semis/fiches-essai.js';
import { semerJetonAdministrateur } from '../bouchon/semis/jeton-administrateur.js';
import { semerRelations } from '../bouchon/semis/relations.js';
import type { Monde } from '../bouchon/semis/comptes.js';
import type { Essai } from '../bouchon/semis/essai.js';
import { creerEspacesManquants, differerEspaces } from '../services/systemes.js';

/** A seed of a tool's world, laid after the trial world it builds on (the star map's: `semerSwn`, passed by the test that exercises it, AD-sous-systeme-7). */
export type SemisApresEssai = (db: Db, monde: Pick<Monde, 'id'>, essai: Essai) => void;

/** Seeds the universes, sheets, trial world (unless `essai: false`), the seeds of `apresEssai` (none by default), adventures, agentic elements and the administrator token, on an empty base. */
export function semerMonde(db: Db, { essai: avecEssai = true, apresEssai = [] }: { essai?: boolean; apresEssai?: SemisApresEssai[] } = {}): void {
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n, 0, 'the base is empty');
  differerEspaces(() => db.transaction(() => {
    const monde = semerComptes(db);
    const fiches = semerFiches(db, monde);
    semerRelations(db, monde, fiches);
    semerFicheEssai(db, monde);
    if (avecEssai) { // `semerBouchon` seeds the trial module's worlds only where the module is offered (the stub or `NODE_ENV=test`)
      const essai = semerEssai(db, monde);
      for (const semer of apresEssai) semer(db, monde, essai);
    }
    semerAventures(db, monde);
    semerElementsAgentiques(db, monde);
    creerEspacesManquants(db);
    semerElementsSystemes(db, monde); // written last: the sheets of the universes keep their ids
  })());
  semerJetonAdministrateur(db);
}
