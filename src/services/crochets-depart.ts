import type { Db } from '../db/db.js';

// The departure hooks of the tools (AD-personnages-gerer-4). The core (`membres.ts`, `fiches.ts`) names no tool and cannot import
// the registry (a cycle: the tools import the sheet services), so `outils/registre.ts` registers, when loaded, the way to list
// the tools; until then no tool hears of anything.
export interface CrochetsDeDepart {
  membreRetire?(db: Db, universId: number, compteId: number): void;
  ficheSupprimee?(db: Db, universId: number, ficheId: number): void;
}
let outils: () => CrochetsDeDepart[] = () => [];
export function poserFournisseurDeCrochets(f: () => CrochetsDeDepart[]): void { outils = f; }

/** Every registered tool, enabled or not, hears that a member leaves a universe (inside the caller's transaction). */
export function avertirMembreRetire(db: Db, universId: number, compteId: number): void {
  for (const o of outils()) o.membreRetire?.(db, universId, compteId);
}
/** Every registered tool, enabled or not, hears that a sheet is deleted (inside the caller's transaction). */
export function avertirFicheSupprimee(db: Db, universId: number, ficheId: number): void {
  for (const o of outils()) o.ficheSupprimee?.(db, universId, ficheId);
}
