// The map on the players' screen as the PAGE makes it when it plays alone, in the app: the very function of the server
// (`src/outils/swn/seance/carte-montree.ts`), with the core of the page. For `vues` of the rules of the game system (`../regles.ts`).
import type { CoeurCarte } from '../../../../../../src/outils/swn/carte/coeur';
import { vueCarte } from '../../../../../../src/outils/swn/seance/carte-montree';
import { chargerModule } from '../../../../wasm/charger';

let coeur: CoeurCarte | null = null;

/** Loads the core the view is drawn with, before the rules are handed over: a rule answers at once. Its failure stops no session. */
export const preparerVueCarte = (): Promise<void> => chargerModule('coeur').then((c) => { coeur = c; }, () => undefined);

export const vueCartePage = vueCarte(() => {
  // It could not be loaded at the opening: the next asking may find it.
  if (!coeur) void preparerVueCarte();
  return coeur;
});
