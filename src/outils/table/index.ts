import { donneesSeance, retirerDelegations } from '../../services/table/donnees.js';
import type { DeclarationAide, DeclarationModule } from '../declaration.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import { outilsSeance } from './assistant.js';

/** The nature a batch of the import counts the elements of preparation under (`NATURE_LOT_ELEMENTS` of `services/table/elements.ts`). */
export const NATURE_ELEMENTS = 'elements';

/**
 * The session of play (AD-seance-1): sessions, journal, states, lease, package, upload, preparation, players' screen,
 * displays. It knows no game system: the rules come from the tools that declare a `seance` contribution. Open to a token
 * (`parJeton`): agents write the preparation, the app takes the package away.
 */
export const tableSeance: DeclarationAide = {
  cle: CLE_SOCLE_SEANCE, parJeton: true, libelle: 'Séance', description: 'La séance de jeu : préparation, journal, écran des joueurs, jeu à la table et hors connexion.',
  type: 'aide', portee: 'tous', dependances: [],
  visibiliteParDefaut: { mj: true, joueur: false }, usages: [], reglages: {},
  // What the session keeps in a universe (sessions, elements, journals, displays), counted and erased; nothing at the system level.
  donnees: donneesSeance,
  // What was handed to a member in the sessions of the universe is taken back when the member leaves.
  membreRetire: retirerDelegations,
  // The elements of preparation are counted in a batch of the import (`?lot=`): without this nature the batch refuses them.
  importation: {
    natures: [{ nom: NATURE_ELEMENTS, libelle: 'Élément', libellePluriel: 'Éléments' }],
    // The target is the sheet of the scenario that carries the elements. Lazy: the service reaches the sheets, which import the registry (a cycle).
    appliquer: async (db, acteur, universId, cible, corps) =>
      (await import('../../services/table/elements.js')).poserElements(db, acteur, universId, { scenario: String(cible) }, corps),
  },
  // The tools of an agent: it prepares a session and reads it back, it never plays.
  outilsAssistant: outilsSeance,
  ecran: { libelle: 'Séances', icone: 'Dices', phrase: 'Préparer une séance et la mener à la table', groupe: 'univers' },
};

/** The module `table` applies to every game system; it is laid last in the list of modules. */
export const table: DeclarationModule = {
  nom: 'table', libelle: 'Table de jeu', reglagesCommuns: {}, outils: [tableSeance],
  // Loaded at registration of the routes (same cycle as `swn` and `battlemap`).
  routes: async (app, garde) => {
    const { enregistrerTable, porteSession } = await import('./routes.js');
    enregistrerTable(app, porteSession(garde));
  },
};
