import type { Db } from '../db/db.js';
import { applicable } from '../outils/declaration.js';
import { modulesDeclares } from '../outils/registre.js';

type Visibilites = { visibilite_mj: number | null; visibilite_joueur: number | null };

/**
 * Detaching a system reopens nothing it had closed (AD-sans-systeme-1). For each tool valid without a system that the
 * universe row enables, a visibility the universe leaves empty and the system sets apart from the declared default is copied
 * into the universe row, where it stays a choice of the universe. Called before `univers.systeme_id` is cleared, in the same
 * transaction; a change from one system to another does not call it. A tool unavailable at that moment is covered too: its
 * row outlives the absence. Apart from `outils.ts`, which imports `systemes.ts`.
 */
export function garderRestrictionsAuDetachement(db: Db, universId: number, systemeId: number): void {
  const univers = db.prepare(`SELECT visibilite_mj, visibilite_joueur FROM outils_univers
    WHERE univers_id = ? AND outil = ? AND active = 1`);
  const systeme = db.prepare('SELECT visibilite_mj, visibilite_joueur FROM outils_systeme WHERE systeme_id = ? AND outil = ?');
  for (const outil of modulesDeclares().flatMap((m) => m.outils).filter((o) => applicable(o, null))) {
    const u = univers.get(universId, outil.cle) as Visibilites | undefined;
    const s = systeme.get(systemeId, outil.cle) as Visibilites | undefined;
    if (!u || !s) continue;
    for (const role of ['mj', 'joueur'] as const) {
      const colonne = `visibilite_${role}` as const;
      if (u[colonne] !== null || Boolean(s[colonne]) === outil.visibiliteParDefaut[role]) continue;
      db.prepare(`UPDATE outils_univers SET ${colonne} = ? WHERE univers_id = ? AND outil = ?`).run(s[colonne], universId, outil.cle);
    }
  }
}
