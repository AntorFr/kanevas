// The second half of the stub world for the door tests (AD-sous-systeme-4): the illustrations, the map of the coast, the table
// notes and, when the battle-map module is posed, its seed — the seeds of `bouchon/semis/`, never `bouchon/depart.ts` (which imports
// every subsystem). To call after `semerMondeApi`. Not a test file.
import type { Db } from '../db/db.js';
import { attachmentsDir, env } from '../config/env.js';
import { semerBattlemap } from '../bouchon/semis/battlemap.js';
import { semerCarteDeLaCote } from '../bouchon/semis/cartes.js';
import { semerNotesDeTable } from '../bouchon/semis/fiches.js';
import { semerMediatheque, semerPortraits } from '../bouchon/semis/mediatheque.js';
import { modulesActifs } from '../outils/registre.js';

export { fichierDemo } from '../bouchon/semis/demo.js';

/** The illustrations of the stub world, put by the real upload function, then the map, the notes and the battle-map seed. */
export async function semerIllustrations(db: Db, racine: string = attachmentsDir): Promise<void> {
  await semerPortraits(db, racine);
  await semerMediatheque(db, racine);
  await semerCarteDeLaCote(db);
  semerNotesDeTable(db);
  if (!env.KANEVAS_SANS_SEMIS_BATTLEMAP && modulesActifs().some((m) => m.nom === 'battlemap')) await semerBattlemap(db, racine);
}
