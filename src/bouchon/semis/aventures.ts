import type { Db } from '../../db/db.js';
import { creerCompteRendu } from '../../services/comptes_rendus.js';
import { changerStatutFiche } from '../../services/fiches.js';
import { ajouterTache } from '../../services/preparation.js';
import { aColonne, fabriquerFiche, fabriquerRanger } from './aide.js';
import type { Monde } from './comptes.js';

/**
 * The adventures of « Lame d'Ébène »: the campaign « La Couronne brisée », its scenario « Acte II » below it, two preparation
 * tasks and the report « Séance 12 » of Léa. A base migrated before the pivot (0017) has no adventure: nothing to seed there.
 */
export function semerAventures(db: Db, monde: Pick<Monde, 'id' | 'lame'>): { couronne: number; acte: number } | undefined {
  const { id, lame } = monde;
  if (!aColonne(db, 'taches_preparation', 'fiche_id')) return undefined;
  const fiche = fabriquerFiche(db, id.antor, lame.id);
  const ranger = fabriquerRanger(db, id.antor, lame.id);
  const couronne = fiche('aventure', 'La Couronne brisée', [{ titre: 'Présentation', lue: true }], undefined, 'Campagne');
  changerStatutFiche(db, { compteId: id.antor }, lame.id, couronne.id, 'en_cours');
  const acte = fiche('aventure', 'Acte II — Le sceau brisé', [{ titre: 'Présentation', lue: false }], undefined, 'Scénario');
  changerStatutFiche(db, { compteId: id.antor }, lame.id, acte.id, 'prete');
  ranger(acte.id, couronne.id);
  ajouterTache(db, id.antor, couronne.id, { categorie: 'cartes', libelle: 'Plan de la crypte' });
  ajouterTache(db, id.antor, couronne.id, { categorie: 'deroulements', libelle: 'Que se passe-t-il si Léa refuse le sceau ?' });
  creerCompteRendu(db, id.lea, lame.id, couronne.id, {
    titre: 'Séance 12', texte: 'La compagnie poursuit la piste du sceau brisé.',
  });
  return { couronne: couronne.id, acte: acte.id };
}
