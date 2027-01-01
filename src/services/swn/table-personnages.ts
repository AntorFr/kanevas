import type { Db } from '../../db/db.js';
import { CLE_PJ, type AmorcePj, type ContextePj } from '../../outils/swn/seance/pj.js';
import { ErreurService, introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { catalogueDe, imageDeTable, lirePersonnage, listerPersonnages, OUTIL_PERSONNAGES, personnageParCle, versionsDe } from './personnages.js';

// The characters as the session of play reads them (session model § 4.2, § 9.2): the adaptors of the genre `swn/pj` that the
// contribution of `swn/seance` calls. READ ONLY, and only through the functions of the Characters tool: no SQL here, no
// test of a role, no second reading of a row. Who may read a character is decided by that tool, and an unreadable character
// is answered as an unknown one.

/** The start of one character, by its own key (`source`): its frozen history and its state of play as stored. */
export function amorcerPersonnage(db: Db, acteur: Acteur, universId: number, cle: string): AmorcePj {
  const stocke = personnageParCle(db, universId, cle);
  if (!stocke) throw introuvable();
  // The guard is the one of the tool: this throws the same `introuvable` when the caller may not read the character.
  const vue = lirePersonnage(db, acteur, universId, stocke.id);
  // A history the tool cannot replay gives no sheet: said at the opening, by name, rather than in the middle of a game.
  if (!vue.fiche.pv) throw new ErreurService('invalide', `Le personnage « ${vue.nom} » ne se calcule pas : ${vue.erreurs[0] ?? 'histoire illisible'}.`, 'histoire_invalide', 'histoire');
  const versions = versionsDe(db, universId);
  return {
    source: { outil: OUTIL_PERSONNAGES, cle, id: stocke.id, version: vue.version, version_jeu: vue.version_jeu, catalogue: versions.catalogue, reglages: versions.reglages },
    histoire: stocke.histoire, xp: vue.xp, credits: vue.credits, libre: vue.libre, jeu: vue.etat_jeu,
  };
}

/**
 * A ready start for every character the caller may read (§ 4.2), so that one may walk in without the server. A character that
 * cannot be computed is left out: it must not keep the others from being taken away.
 */
export function reservePersonnages(db: Db, acteur: Acteur, universId: number): { genre: string; source: string; nom: string; amorce: AmorcePj }[] {
  return listerPersonnages(db, acteur, universId).personnages.flatMap((p) => {
    try {
      return [{ genre: CLE_PJ, source: p.cle, nom: p.nom, amorce: amorcerPersonnage(db, acteur, universId, p.cle) }];
    } catch (e) {
      if (e instanceof ErreurService && e.detail === 'histoire_invalide') return [];
      throw e;
    }
  });
}

/**
 * The characters an account HOLDS (§ 10.2), read at every request: those linked to it in the tool. Asked as a player, so that a
 * game master holds the characters linked to them and not the whole table; somebody who is no longer a member holds none.
 */
export function personnagesLies(db: Db, universId: number, compteId: number): { genre: string; source: string }[] {
  try {
    return listerPersonnages(db, { compteId, modeJoueur: true }, universId).personnages.map((p) => ({ genre: CLE_PJ, source: p.cle }));
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return [];
    throw e;
  }
}

/**
 * The pictures of the characters in a session, by their own key (AD-import-portrait-3): the share `pj` of `descendre`, which
 * `services/table/portraits.ts` reads after the state and the start. Neither of those changes.
 */
export function imagesPersonnages(db: Db, universId: number, participants: readonly { genre: string; source: string }[]): Record<string, { portrait: string }> {
  return Object.fromEntries(participants.flatMap(({ genre, source }) => {
    const image = genre === CLE_PJ ? imageDeTable(db, universId, source) : null;
    return image === null ? [] : [[source, { portrait: String(image) }]];
  }));
}

/** The share of the package the module needs (`ContextePj`): the resolved catalogue of the characters and the settings of the tool. */
export function descendrePersonnages(db: Db, acteur: Acteur, universId: number): ContextePj['personnages'] {
  return { catalogue: catalogueDe(db, acteur, universId), reglages: { version: versionsDe(db, universId).reglages } };
}
