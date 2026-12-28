import { modulePj } from '../../../../../src/outils/swn/seance/pj';
import { direPnj } from '../../../../../src/outils/swn/seance/pnj';
import { vaisseau } from '../../../../../src/outils/swn/seance/vaisseau';
import type { OutilSeance } from '../../table/seance/modules';

/**
 * What the game system registers on the page for the session of play (session model § 9.4): for each of its session
 * modules (`swn/pj`, `swn/pnj`, `swn/vaisseau`, `swn/sol`, `swn/espace`, `swn/course`), the GM's panel, the drawing on the
 * players' screen and the sentences of the journal; and, once they exist, its pure rules for the play without a connection.
 *
 * The three entities say their sentences; no panel, no drawing and no tab yet. Each slice that builds a module names its
 * line in its assembly sheet; the hand that assembles the wave writes it here. A line looks like:
 *
 *   'swn/sol': { panneau: () => import('./sol/panneau'), vueJoueurs: () => import('./sol/vue-joueurs'), phrases: dire },
 *
 * where `dire` is the `dire` of the module, imported from the pure file the server uses. `regles` is one lazy import of a
 * pure file that exports a `ReglesOutil` (`../../table/seance/modules`): never the declaration of the tool on the server,
 * which reads the database.
 */
export const SWN_SEANCE: OutilSeance = {
  outil: 'swn/seance',
  modules: {
    'swn/pj': { phrases: modulePj.dire },
    'swn/pnj': { phrases: direPnj },
    'swn/vaisseau': { phrases: vaisseau.dire },
  },
};
