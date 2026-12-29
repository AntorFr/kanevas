import type { Db } from '../db/db.js';
import { attachmentsDir, env } from '../config/env.js';
import { assurerCompte } from '../services/comptes.js';
import { creerEspacesManquants, differerEspaces } from '../services/systemes.js';
import { modulesActifs, poserModules } from '../outils/registre.js';
import { TOUS_LES_MODULES } from '../outils/modules.js';
import { semerAventures } from './semis/aventures.js';
import { semerElementsAgentiques } from './semis/assistant.js';
import { semerBattlemap } from './semis/battlemap.js';
import { semerCarteDeLaCote } from './semis/cartes.js';
import { semerComptes } from './semis/comptes.js';
import { semerElementsSystemes } from './semis/elements-systemes.js';
import { semerEssai } from './semis/essai.js';
import { semerFiches, semerNotesDeTable } from './semis/fiches.js';
import { semerFicheEssai } from './semis/fiches-essai.js';
import { semerMediatheque, semerPortraits } from './semis/mediatheque.js';
import { semerRelations } from './semis/relations.js';
import { semerSeance } from './semis/seance.js';
import { semerSwn } from './semis/swn.js';

export { JETON_BOUCHON } from './semis/comptes.js';
export { fichierDemo } from './semis/demo.js';
export { JETON_BOUCHON_ADMIN, semerJetonAdministrateur } from './semis/jeton-administrateur.js';
import { semerJetonAdministrateur } from './semis/jeton-administrateur.js';

/**
 * Starting world of the stub mode (AD-55, `docs/ecrans.md` « Données de départ du bouchon »), seeded through the service
 * functions (AD-2), never SQL, by the seeds of `./semis/` composed in the order the world has always been written (AD-sous-systeme-4):
 * universes, members, systems and sheets without illustration; the illustrations are seeded afterwards by
 * `semerIllustrations` (below), which `server.ts` calls once this function has returned.
 * Demonstration files live in `./demo/` (versioned with the code).
 */
export function semerBouchon(db: Db): boolean {
  // The stub seeds the whole world, tools included: it lays every module itself (already laid ones stay held once).
  poserModules(TOUS_LES_MODULES);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number };
  if (n > 0) return false;

  differerEspaces(() => db.transaction(() => {
    const monde = semerComptes(db);
    const fiches = semerFiches(db, monde);
    semerRelations(db, monde, fiches);
    semerFicheEssai(db, monde);
    // The trial module is offered only under the stub or in test (`reserveBouchon`): without it, no trial universe.
    if (modulesActifs().some((m) => m.nom === 'essai')) {
      const essai = semerEssai(db, monde);
      if (modulesActifs().some((m) => m.nom === 'swn')) semerSwn(db, monde, essai);
    }
    semerAventures(db, monde);
    semerElementsAgentiques(db, monde);
    creerEspacesManquants(db);
    semerElementsSystemes(db, monde); // written last: the sheets of the universes keep their ids
  })());
  semerJetonAdministrateur(db);
  return true;
}

/**
 * Second half of the stub starting world: the illustrations, put by the real upload function
 * (AD-93), and the two refusal files (« plan.pdf », the empty one) which stay in `./demo/` for the
 * browser to pick. To be called right after `semerBouchon` returned true.
 */
export async function semerIllustrations(db: Db, racine: string = attachmentsDir): Promise<void> {
  await semerPortraits(db, racine);
  await semerMediatheque(db, racine);
  await semerCarteDeLaCote(db);
  semerNotesDeTable(db);
  if (!env.KANEVAS_SANS_SEMIS_BATTLEMAP && modulesActifs().some((m) => m.nom === 'battlemap')) await semerBattlemap(db, racine);
  await semerSeance(db, racine); // last: a universe of its own, so that no id above moves
}
