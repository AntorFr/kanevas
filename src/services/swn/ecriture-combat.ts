import type { Db } from '../../db/db.js';
import { NATURE_VAISSEAUX_COMBAT, type FicheCombat } from '../../outils/swn/seance/types-combat.js';
import { ErreurService } from '../erreurs.js';
import { systemeRattache } from '../systemes.js';
import type { Acteur } from '../types.js';
import { stockageVaisseauxCombat } from './catalogue-combat.js';
import { lireCombats } from './lecture-combat.js';
import { poserElement } from './portes-seance.js';
import type { FichesCombat } from './table-vaisseaux.js';

// What the report of a session writes on the combat sheets (session model § 4.5, § 6.6): one it read, or the new one of an
// improvised ship. Every write goes through `poserElement`, the ordinary door of the catalogue: same checks, same refusals, and a
// sheet of the game system gives way to the universe's own copy. Apart from `table-vaisseaux.ts`, which the declaration of the tool
// imports: the combat sheets reach the designs (a cycle). The routes of the tool hand it over (`brancherFichesCombat`).

/** Lower case, accents folded, a hyphen for any other run. */
const cleDuNom = (nom: string): string =>
  nom.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 56).replace(/^-+|-+$/g, '') || 'vaisseau';

/** A key nobody has, at either level: one the universe withdrew is taken too, a new sheet under it would not be seen. */
function cleLibre(db: Db, universId: number, nom: string): string {
  const systeme = systemeRattache(db, universId);
  const prise = (cle: string): boolean => stockageVaisseauxCombat.lirePar(db, { universId }, NATURE_VAISSEAUX_COMBAT, cle) !== null
    || (systeme !== null && stockageVaisseauxCombat.lirePar(db, { systemeId: systeme.id }, NATURE_VAISSEAUX_COMBAT, cle) !== null);
  const nue = cleDuNom(nom);
  let cle = nue;
  for (let n = 2; prise(cle); n++) cle = `${nue}-${n}`;
  return cle;
}

const relire = (db: Db, acteur: Acteur, universId: number, cle: string) => {
  const lu = lireCombats(db, acteur, universId, [cle]).combats[0];
  if (!lu) throw new ErreurService('conflit', 'La fiche de combat ne se relit pas.', 'fiche_illisible');
  return lu;
};

/** The combat sheets, for the report. */
export const fichesCombat: FichesCombat = {
  lire: lireCombats,
  ecrire(db, acteur, universId, { cle, nom, version }, donnees: FicheCombat) {
    poserElement(db, acteur, universId, NATURE_VAISSEAUX_COMBAT, { cle, nom, donnees }, version);
    return relire(db, acteur, universId, cle);
  },
  creer(db, acteur, universId, nom, donnees: FicheCombat) {
    const cle = cleLibre(db, universId, nom);
    const poser = (d: FicheCombat): void => { poserElement(db, acteur, universId, NATURE_VAISSEAUX_COMBAT, { cle, nom, donnees: d }, undefined); };
    try { poser(donnees); } catch (e) {
      // An improvised ship drawn from a known one names the same lore sheet, which has its combat sheet already: made without the link.
      if (!(e instanceof ErreurService) || e.detail !== 'fiche_deja_liee') throw e;
      const { fiche: _fiche, ...libre } = donnees;
      poser(libre);
    }
    return relire(db, acteur, universId, cle);
  },
};
