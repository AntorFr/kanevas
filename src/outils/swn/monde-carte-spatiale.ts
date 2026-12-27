// What a test that exercises the star map passes to the shared outillages (AD-sous-systeme-7): the `swn` module, the registrar of its
// imports and its seed. The outillages (`monde-routes-api.ts`, `monde-outils.ts`, `semis-outils.ts`…) carry none of it by default.
// Not a test file.
import { enregistrerImportCarteSpatiale } from '../../routes/import-carte-spatiale.js';
import type { PartiesApp } from '../../app-socle.js';
import { semerSwn } from '../../bouchon/semis/swn.js';
import type { Db } from '../../db/db.js';
import { monterOutils } from '../monde-outils.js';
import { semerMondeOutils } from '../semis-outils.js';
import { swn } from './index.js';

export { semerSwn, swn, enregistrerImportCarteSpatiale };

/** The parts of an app that carry the star map: its module and its routes of import, added to `plus`. */
export function avecCarteSpatiale(plus: PartiesApp = {}): PartiesApp {
  return {
    ...plus,
    modules: [swn, ...(plus.modules ?? [])],
    api: [enregistrerImportCarteSpatiale, ...(plus.api ?? [])],
  };
}

/** The options of `semerMondeApi` / `semerMonde` that lay the star map's world after the trial world. */
export const SEMIS_CARTE_SPATIALE = { apresEssai: [semerSwn] };

/** `monterOutils` with the star map's module and routes of import: the application of the tests of the map tool. */
export async function monterOutilsSwn(plus: PartiesApp = {}) {
  return monterOutils(swn, { ...plus, api: [enregistrerImportCarteSpatiale, ...(plus.api ?? [])] });
}

/** `semerMondeOutils` with the star map's world: accounts, universes, sheets, the trial universes, its galaxy and designer. */
export function semerMondeOutilsSwn(db: Db): true {
  return semerMondeOutils(db, semerSwn);
}

/** What `startServer` of `serveur-lot-vaisseaux.ts` takes for the star map: its module, its routes of import and its world. */
export const PARTIES_CARTE_SPATIALE = { ...avecCarteSpatiale(), semis: SEMIS_CARTE_SPATIALE };
