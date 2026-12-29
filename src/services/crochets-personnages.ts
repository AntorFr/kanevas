import type { Db } from '../db/db.js';
import type { DetailLigne, LigneHistorique, LigneRow } from './historique.js';
import type { Acteur } from './types.js';

// What the core asks of the character tool (AD-sous-systeme-8): the files service and the history name a character without
// importing its service, which registers itself here when it is loaded. Until then no character exists to speak of.
export interface CrochetsPersonnages {
  /** Throws the service's refusal unless the account may change this character's identity. */
  exigerIdentite(db: Db, acteur: Acteur, universId: number, personnageId: number): void;
  changerIdentite(db: Db, acteur: Acteur, universId: number, personnageId: number, entree: { portrait: number; version: number }): void;
  /** The history detail of a `personnage` line (AD-personnages-gerer-5). */
  detailHistorique(db: Db, l: LigneRow, ligne: LigneHistorique, gardee: boolean): DetailLigne;
}
let crochets: CrochetsPersonnages | undefined;
export function brancherPersonnagesAuCoeur(c: CrochetsPersonnages): void { crochets = c; }
export function personnagesDuCoeur(): CrochetsPersonnages | undefined { return crochets; }
