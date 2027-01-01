import type { DeclarationModule } from './declaration.js';
import { essai } from './essai/index.js';
import { swn } from './swn/index.js';
import { battlemap } from './battlemap/index.js';
import { table } from './table/index.js';

/** Every module that ships, in one list; the ones marked `reserveBouchon` (the trial module alone) are offered only under the stub or in test. `registre.ts` imports none of them: `buildApp` and `semerBouchon` lay this list. */
export const TOUS_LES_MODULES: DeclarationModule[] = [essai, swn, battlemap, table];
