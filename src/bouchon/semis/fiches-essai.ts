import type { Db } from '../../db/db.js';
import { creerFiche } from '../../services/fiches.js';
import { ajouterSection, changerAudience } from '../../services/sections.js';
import type { Monde } from './comptes.js';

/** « Essai Kanka »: a place whose text waits for a key and points at a vanished sheet. */
export function semerFicheEssai(db: Db, monde: Pick<Monde, 'id' | 'essai'>): { anse: number } {
  const { id, essai } = monde;
  const anse = creerFiche(db, id.antor, essai.id, { type: 'lieu', titre: 'Anse-aux-Sels' });
  const descriptionAnse = ajouterSection(db, id.antor, essai.id, anse.id, {
    titre: 'Description',
    contenu:
      'Une crique que fréquentent [[cle:faction:repaire|les contrebandiers du Repaire]] et jadis [[999999|Capitaine Hesk]].',
  });
  changerAudience(db, id.antor, essai.id, anse.id, descriptionAnse.id, { joueursLisent: true });
  return { anse: anse.id };
}
