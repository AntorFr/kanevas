import { course } from '../../../../../src/outils/swn/seance/course';
import { espace } from '../../../../../src/outils/swn/seance/espace';
import { modulePj } from '../../../../../src/outils/swn/seance/pj';
import { direPnj } from '../../../../../src/outils/swn/seance/pnj';
import { direSol } from '../../../../../src/outils/swn/seance/sol';
import { vaisseau } from '../../../../../src/outils/swn/seance/vaisseau';
import type { OutilSeance } from '../../table/seance/modules';
import { aUneCourse } from './course/presence';

/**
 * What the game system registers on the page for the session of play (session model § 9.4): for each of its session
 * modules (`swn/pj`, `swn/pnj`, `swn/vaisseau`, `swn/sol`, `swn/espace`, `swn/course`), the GM's panel, the drawing on the
 * players' screen and the sentences of the journal; its pure rules for the play without a connection; who may make a cited
 * roll; and what it brings to the shell of the game screen.
 *
 * The three entities say their sentences and have the GM's sheet (`entites/`), which also fills the tab « Personnages ». The
 * three episodes say their sentences, draw themselves on the players' screen and fill a tab each: the fight on the ground
 * (`sol/`, tab « Combat », panel `combat-sol`), the fight in space (`espace/`, tab « Vaisseaux ») and the race (`course/`,
 * tab « Course », shown only when the session has a race). The star map (`carte/`) fills the tab « Carte ». Each slice that
 * builds a module names its line in its assembly sheet; the hand that assembles the wave writes it here.
 *
 * `phrases` is the `dire` of the module, imported from the pure file the server uses. `regles` is one lazy import of a
 * pure file that exports a `ReglesOutil` (`../../table/seance/modules`): never the declaration of the tool on the server,
 * which reads the database. `presence.ts` is imported as it is: the shell asks whether the session has a race when it
 * opens, whatever the tab, so that file holds neither a rule nor a schema.
 */
export const SWN_SEANCE: OutilSeance = {
  outil: 'swn/seance',
  modules: {
    'swn/pj': { phrases: modulePj.dire, panneau: () => import('./entites/fiche-pj') },
    'swn/pnj': { phrases: direPnj, panneau: () => import('./entites/fiche-pnj') },
    'swn/vaisseau': { phrases: vaisseau.dire, panneau: () => import('./entites/fiche-vaisseau') },
    'swn/sol': { phrases: direSol, vueJoueurs: () => import('./sol/vue-joueurs') },
    'swn/espace': { phrases: espace.dire, vueJoueurs: () => import('./espace/vue-joueurs') },
    'swn/course': { phrases: course.dire, panneau: () => import('./course/panneau'), vueJoueurs: () => import('./course/vue-joueurs') },
  },
  regles: () => import('./regles').then((m) => m.reglesSwn),
  candidats: (acces, cle) => import('./candidats').then((m) => m.lireCandidatsJet(acces, cle)),
  coquille: {
    // In the order of the tabs of the bar.
    parties: [
      { onglet: 'personnages', charger: () => import('./entites/personnages') },
      { onglet: 'combat', charger: () => import('./sol/combat') },
      { onglet: 'vaisseaux', charger: () => import('./espace/vaisseaux') },
      { onglet: 'course', charger: () => import('./course/course'), presente: aUneCourse },
      { onglet: 'carte', charger: () => import('./carte/carte') },
    ],
    panneaux: [{ cle: 'combat-sol', charger: () => import('./sol/panneaux'), auMj: true }],
  },
};
