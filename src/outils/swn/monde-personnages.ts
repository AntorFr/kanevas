// The app and the starting world of the route tests of the character tool (AD-sous-systeme-3, 7): the doors of `routes/monde-routes-api.ts`
// with the star map's module (the character tool is one of its tools) and the character import, and the seeds of the trial world.
// Never `buildApp` nor `semerBouchon`. Not a test file; a test sets its environment before it imports this.
import type { PartiesApp } from '../../app-socle.js';
import type { Db } from '../../db/db.js';
import { enregistrerImportPersonnages } from '../../routes/import-personnages.js';
import { monterApi, semerMondeApi } from '../../routes/monde-routes-api.js';
import { avecCarteSpatiale, SEMIS_CARTE_SPATIALE } from './monde-carte-spatiale.js';

export async function monterPersonnages(plus: PartiesApp = {}) {
  return monterApi(avecCarteSpatiale({ ...plus, api: [enregistrerImportPersonnages] }));
}

/** Returns `true`, as `semerBouchon` did. */
export function semerMondePersonnages(db: Db): true {
  return semerMondeApi(db, SEMIS_CARTE_SPATIALE);
}
