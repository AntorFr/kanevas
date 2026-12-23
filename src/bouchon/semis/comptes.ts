import type { Db } from '../../db/db.js';
import { assurerCompte } from '../../services/comptes.js';
import { ajouterMembre } from '../../services/membres.js';
import { creerJetonDeValeur } from '../../services/jetons.js';
import { creerEtRattacherSysteme, rattacherSysteme } from '../../services/systemes.js';
import { creerUnivers } from '../../services/univers.js';

/** The stub token of « Essai Kanka » (docs/ecrans.md): fixed, known to the tests, stub mode only. */
export const JETON_BOUCHON = 'kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue';

type Univers = { id: number };

/** What the accounts, universes and systems of the seed give to the other seeds. */
export interface Monde {
  id: { antor: number; lea: number; teo: number; mira: number; admin: number };
  lame: Univers;
  landes: Univers;
  cendres: Univers;
  essai: Univers;
  cof: { id: number };
  cof2: { id: number };
}

/**
 * The accounts, the universes with their members, the token of « Essai Kanka » and the game systems. Called by `semerBouchon`
 * under `differerEspaces` and a transaction: the ids of the universes are those the starting data have always had.
 */
export function semerComptes(db: Db): Monde {
  const compte = (u: string) => assurerCompte(db, u).id;
  const id = { antor: compte('antor'), lea: compte('lea'), teo: compte('teo'), mira: compte('mira'), admin: compte('admin') };

  const lame = creerUnivers(db, id.antor, {
    nom: "Lame d'Ébène",
    description: 'Une cité marchande rongée par les secrets.',
  });
  ajouterMembre(db, id.antor, lame.id, 'lea', 'joueur');
  const landes = creerUnivers(db, id.mira, {
    nom: 'Les Landes grises',
    description: 'Tourbières, brumes et villages isolés.',
  });
  const cendres = creerUnivers(db, id.admin, {
    nom: 'Les Cendres de Vaëlis',
    description: 'Un royaume après la chute de son astre.',
  });
  ajouterMembre(db, id.admin, cendres.id, 'antor', 'joueur');
  // `kanevas-import`: the universe where the import criteria play, without game system.
  const essai = creerUnivers(db, id.antor, {
    nom: 'Essai Kanka',
    description: "Un univers d'essai pour l'import.",
  });
  ajouterMembre(db, id.antor, essai.id, 'lea', 'joueur');
  creerJetonDeValeur(db, id.antor, essai.id, {
    nom: 'Jeton du bouchon',
    dureeJours: 365,
    valeur: JETON_BOUCHON,
  });

  const cof = creerEtRattacherSysteme(db, id.antor, lame.id, { nom: 'CoF Mini' });
  rattacherSysteme(db, id.mira, landes.id, cof.id);
  const cof2 = creerEtRattacherSysteme(db, id.admin, cendres.id, { nom: 'Chroniques Oubliées Fantasy' });
  return { id, lame, landes, cendres, essai, cof, cof2 };
}
