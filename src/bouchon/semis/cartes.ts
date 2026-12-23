import type { Db } from '../../db/db.js';
import { assurerCompte } from '../../services/comptes.js';
import { ajouterElement, creerCarte } from '../../services/cartes.js';

/** A graph map holds Port-Sel and « Maître Aldric » (the place goes with the sheet when it is deleted). Returns the map's id. */
export async function semerCarteDeLaCote(db: Db): Promise<number> {
  const antor = assurerCompte(db, 'antor').id;
  const fiches = db
    .prepare('SELECT f.id, f.univers_id, f.titre FROM fiches f JOIN univers u ON u.id = f.univers_id WHERE u.nom = ?')
    .all("Lame d'Ébène") as { id: number; univers_id: number; titre: string }[];
  const trouver = (titre: string) => {
    const l = fiches.find((x) => x.titre === titre);
    if (!l) throw new Error(`Fiche de démonstration absente : ${titre}`);
    return l;
  };
  const port = trouver('Port-Sel');
  const graphe = await creerCarte(db, antor, false, port.univers_id, { titre: 'Carte de la côte', forme: 'graphe' });
  ajouterElement(db, antor, false, graphe.id, { ficheId: port.id });
  ajouterElement(db, antor, false, graphe.id, { ficheId: trouver('Maître Aldric').id });
  return graphe.id;
}
