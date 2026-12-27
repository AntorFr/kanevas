import type { Db } from '../db/db.js';
import { accessible } from '../services/outils.js';
import type { Acteur } from '../services/types.js';
import { modulesActifs } from './registre.js';

export interface DemandeVivante { ficheId: number; outil: string; ref: string }

/**
 * The live illustrations of sheets (AD-image-astre-2), the way `blocsDeFiche` collects the blocks: only the accessible tools
 * are asked, each once for all its sheets of the page. A sheet no tool resolves is absent from the answer.
 */
export function illustrationsDeFiches(db: Db, acteur: Acteur, universId: number, demandes: DemandeVivante[]): Map<number, { adresse: string; nom: string }> {
  const trouvees = new Map<number, { adresse: string; nom: string }>();
  if (demandes.length === 0) return trouvees;
  for (const module of modulesActifs()) {
    for (const declare of module.outils) {
      if (!declare.illustrationsFiches) continue;
      const siennes = demandes.filter((d) => d.outil === declare.cle).map(({ ficheId, ref }) => ({ ficheId, ref }));
      if (siennes.length === 0 || !accessible(db, acteur, universId, declare.cle)) continue;
      for (const [id, v] of declare.illustrationsFiches(db, acteur, universId, siennes)) trouvees.set(id, { adresse: v.adresse, nom: v.nom });
    }
  }
  return trouvees;
}
