import { MESURES_COURSE, course } from '../../../../../src/outils/swn/seance/course';
import { espace } from '../../../../../src/outils/swn/seance/espace';
import { jetsSwn } from '../../../../../src/outils/swn/seance/jets';
import { CLE_PJ, MESURES_PJ, modulePj } from '../../../../../src/outils/swn/seance/pj';
import { MODULE_PNJ, pnj } from '../../../../../src/outils/swn/seance/pnj';
import { sol } from '../../../../../src/outils/swn/seance/sol';
import { MESURES_VAISSEAU, MODULE_VAISSEAU, vaisseau, type EtatVaisseau } from '../../../../../src/outils/swn/seance/vaisseau';
import type { ModuleSeance } from '../../../../../src/outils/table/seance/contrat';
import type { ReglesOutil } from '../../table/seance/modules';
import { vueCartePage } from './carte/vue-outil';

/**
 * The pure rules of the game system, which the page runs itself when it plays without a connection (AD-seance-4): the same
 * objects as the contribution `seance` of the tool on the server (`src/outils/swn/seance/index.ts`), without what reads the
 * database. That declaration cannot be imported here; `regles.test.ts` holds the two together, member by member.
 *
 * Loaded on demand and only by the engine of the page: `regles` of `SWN_SEANCE` (`registre.ts`).
 */
export const reglesSwn: ReglesOutil = {
  modules: () => [modulePj, pnj, vaisseau, sol, espace, course] as unknown as ModuleSeance[],
  mesures: [...MESURES_PJ, ...MESURES_VAISSEAU, ...MESURES_COURSE],
  genresParticipant: [
    { genre: CLE_PJ, module: CLE_PJ, libelle: 'Personnage', joueurs: true, images: 'pj' },
    { genre: MODULE_PNJ, module: MODULE_PNJ, libelle: 'PNJ' },
    { genre: MODULE_VAISSEAU, module: MODULE_VAISSEAU, libelle: 'Vaisseau' },
  ],
  joueurs: ({ genre, etat }) => (genre === MODULE_VAISSEAU ? (etat as EtatVaisseau | undefined)?.camp === 'joueurs' : undefined),
  jets: jetsSwn,
  vues: [vueCartePage],
  contexte: (part) => part,
};
