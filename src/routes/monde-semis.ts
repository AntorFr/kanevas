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
import { semerSwn } from '../bouchon/semis/swn.js';
import { creerEspacesManquants, differerEspaces } from '../services/systemes.js';

/** Seeds the universes, sheets, trial and map-tool worlds, adventures, agentic elements and the administrator token, on an empty base. */
export function semerMonde(db: Db): void {
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n, 0, 'the base is empty');
  differerEspaces(() => db.transaction(() => {
    const monde = semerComptes(db);
    const fiches = semerFiches(db, monde);
    semerRelations(db, monde, fiches);
    semerFicheEssai(db, monde);
    const essai = semerEssai(db, monde);
    semerSwn(db, monde, essai);
    semerAventures(db, monde);
    semerElementsAgentiques(db, monde);
    creerEspacesManquants(db);
    semerElementsSystemes(db, monde); // written last: the sheets of the universes keep their ids
  })());
  semerJetonAdministrateur(db);
}
