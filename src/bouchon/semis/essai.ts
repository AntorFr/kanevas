import type { Db } from '../../db/db.js';
import { essai as moduleEssai } from '../../outils/essai/index.js';
import { poserModules } from '../../outils/registre.js';
import { ajouterElement as ajouterSkill, importerElement as importerSkill } from '../../services/assistant/elements.js';
import { assurerCompte } from '../../services/comptes.js';
import { ajouterMembre } from '../../services/membres.js';
import { creerSystemeAncienPourBouchon } from '../../services/outils.js';
import { creerEtRattacherSysteme, rattacherSysteme } from '../../services/systemes.js';
import { creerUnivers } from '../../services/univers.js';
import type { Monde } from './comptes.js';

/** What the trial module's universes give to the other seeds. */
export interface Essai {
  eneria: { id: number };
  voisin: { id: number };
  systeme: { id: number };
}

/**
 * The universes of the trial module (`essai`): « Éneria d'essai » with its system, « Univers voisin » on the same system, and
 * « Univers ancien » on a system of the old shape. Lays its one module.
 */
export function semerEssai(db: Db, monde: Pick<Monde, 'id'>): Essai {
  poserModules([moduleEssai]);
  const { id } = monde;
  assurerCompte(db, 'roxane');
  const eneria = creerUnivers(db, id.antor, { nom: "Éneria d'essai" });
  ajouterMembre(db, id.antor, eneria.id, 'mira', 'mj');
  ajouterMembre(db, id.antor, eneria.id, 'lea', 'joueur');
  ajouterMembre(db, id.antor, eneria.id, 'roxane', 'joueur');
  const systeme = creerEtRattacherSysteme(db, id.antor, eneria.id, { nom: "Système d'essai" });
  const voisin = creerUnivers(db, id.antor, { nom: 'Univers voisin' });
  rattacherSysteme(db, id.antor, voisin.id, systeme.id);
  // AD-sourcesys-4: the only system import of the seed; « Système d'essai » exists only with the `essai` module.
  try {
    const rappel = ajouterSkill(db, id.admin, {
      sorte: 'skill', nom: 'Rappel du système', description: 'Rappelle aux tables les règles du système.',
      contenu: 'Rappelle les règles du système de jeu quand la table les oublie.', global: false,
    });
    importerSkill(db, id.admin, rappel.id, { systeme: systeme.id }, 'tous');
  } catch (e) {
    if (!/no such table/.test(String((e as Error).message))) throw e;
  }
  const ancien = creerUnivers(db, id.mira, { nom: 'Univers ancien' });
  const systemeAncien = creerSystemeAncienPourBouchon(db, 'Système ancien');
  rattacherSysteme(db, id.mira, ancien.id, systemeAncien.id);
  return { eneria, voisin, systeme };
}
