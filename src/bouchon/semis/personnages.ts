import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Db } from '../../db/db.js';
import { appliquerCatalogue } from '../../services/catalogues.js';
import { creerFiche } from '../../services/fiches.js';
import { poserActivation } from '../../services/outils.js';
import { poserPersonnage } from '../../services/swn/personnages.js';

const EXEMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'outils', 'swn', 'exemples');
const exemple = (nom: string): unknown => JSON.parse(readFileSync(join(EXEMPLES, nom), 'utf8'));

/**
 * The character tool on the trial universe (AD-personnages-socle-8): the tool on for the system, an invented catalogue at the
 * universe's level, and two characters placed by `poserPersonnage` — « Marta Venn » (level 1, linked to Léa) and
 * « Orlan Pike » (level 3, no player). No datum nor text of the book: every name is invented.
 */
export function semerPersonnagesEssai(db: Db, id: { antor: number; lea: number }, systemeId: number, universId: number): void {
  const antor = { compteId: id.antor };
  poserActivation(db, id.antor, { niveau: 'systeme', id: systemeId }, 'swn/personnages', true);
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/personnages', exemple('catalogue-essai-personnages.json'));
  const histoire = {
    classe: 'lame',
    creation: {
      methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
      espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
      talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }],
      loisir: 'visee', de_pv: 4, pv: 7,
    },
    equipement: [
      { ligne: 1, id: 'pistolet-d-essai' }, { ligne: 2, id: 'lame-d-essai' }, { ligne: 3, id: 'cuirasse-d-essai' },
      { ligne: 4, id: 'targe-d-essai' }, { ligne: 5, id: 'grenade-d-essai', qte: 3 },
    ],
  };
  poserPersonnage(db, antor, universId, { nom: 'Marta Venn', histoire: { ...histoire, identite: { nom: 'Marta Venn' } }, xp: 1, credits: 10, compteId: id.lea });
  poserPersonnage(db, antor, universId, {
    nom: 'Orlan Pike', xp: 7, credits: 10, compteId: null,
    histoire: {
      ...histoire, identite: { nom: 'Orlan Pike' },
      niveaux: [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'corps-a-corps' }, { type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'attribut', id: 'CHA' }], des: [2, 5, 6] },
      ],
    },
  });
  // The sheet of the base a character gets linked to (AD-personnages-gerer-6): a `personnage` sheet the players read, linked to nobody.
  const existe = db.prepare("SELECT 1 FROM fiches WHERE univers_id = ? AND type = 'personnage' AND titre = 'Marta Venn'").get(universId);
  if (existe === undefined) {
    creerFiche(db, id.antor, universId, { type: 'personnage', titre: 'Marta Venn', charge: { v: 1, pj: true }, sections: [{ titre: 'Description', joueursLisent: true }] });
  }
}
