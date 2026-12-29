// The invented level progression of the trial, for the tests that lay their catalogue in memory (AD-personnages-17): its figures
// live in `catalogue-essai-personnages.json` alone. Not a test file; no product code imports it.
import { readFileSync } from 'node:fs';

import type { Catalogue, Entree, Progression } from '../personnages/types.js';

/** The entry `progression` of the trial catalogue. */
export const PROGRESSION_ESSAI = (JSON.parse(readFileSync(new URL('./catalogue-essai-personnages.json', import.meta.url), 'utf8')) as { progression: Entree[] })
  .progression[0] as Entree & { donnees: Progression };

/** The same catalogue with a level progression: the trial's, or the trial's with the fields given. */
export const avecProgression = (catalogue: Catalogue, champs: Partial<Progression> = {}): Catalogue => ({
  ...catalogue, natures: { ...catalogue.natures, progression: [{ ...PROGRESSION_ESSAI, donnees: { ...PROGRESSION_ESSAI.donnees, ...champs } }] },
});
