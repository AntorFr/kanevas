import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Db } from '../../db/db.js';
import { swn } from '../../outils/swn/index.js';
import { poserModules } from '../../outils/registre.js';
import { appliquerCatalogue } from '../../services/catalogues.js';
import { creerFiche, lireFiche } from '../../services/fiches.js';
import { poserActivation } from '../../services/outils.js';
import { changerAudience } from '../../services/sections.js';
import { creerConception, enregistrerConception } from '../../services/swn/conceptions.js';
import { semerGalaxieEssai } from '../../services/swn/galaxies.js';
import type { Monde } from './comptes.js';
import type { Essai } from './essai.js';
import { semerPersonnagesEssai } from './personnages.js';

const EXEMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'outils', 'swn', 'exemples');
const exemple = (nom: string): unknown => JSON.parse(readFileSync(join(EXEMPLES, nom), 'utf8'));

/**
 * The galaxy, the ship designer and the character tool on the trial universes (B-71, V-11, AD-personnages-socle-8), once `semerEssai` has made them. Lays its one module.
 */
export function semerSwn(db: Db, monde: Pick<Monde, 'id'>, essai: Essai): void {
  poserModules([swn]);
  const { id } = monde;
  // The galaxy tool is on for the system, visible to GMs and players (B-71).
  poserActivation(db, id.antor, { niveau: 'systeme', id: essai.systeme.id }, 'swn/galaxie', true);
  semerGalaxieEssai(db, essai.eneria.id);
  semerVaisseauxEssai(db, { antor: id.antor, lea: id.lea }, essai.systeme.id, essai.eneria.id);
  // A base migrated short of the character tables (the migration tests) has nothing to seed there.
  try {
    semerPersonnagesEssai(db, { antor: id.antor, lea: id.lea }, essai.systeme.id, essai.eneria.id);
  } catch (e) {
    if (!/no such table/.test(String((e as Error).message))) throw e;
  }
  // Starting activation of the retirement slice: « Univers voisin » forces the designer on, « Éneria d'essai » follows the system.
  poserActivation(db, id.antor, { niveau: 'univers', id: essai.voisin.id }, 'swn/vaisseaux', true);
  const sentinelle = creerFiche(db, id.antor, essai.voisin.id, { type: 'vaisseau', titre: 'Sentinelle du voisin' }).id;
  creerConception(db, { compteId: id.antor }, essai.voisin.id, { ficheId: sentinelle, coque: 'eclaireur' });
}

/**
 * The ship designer on the trial universe (V-11): the tool on for the system, the invented catalogue imported at both levels
 * (the spear at the universe's), and three ship sheets — « Vent d'Orak » (Léa's design, readable by her and the GMs),
 * « Étoile du soir » (Léa's design, readable by the players) and « Aube de Sel » (no design yet).
 */
function semerVaisseauxEssai(db: Db, id: { antor: number; lea: number }, systemeId: number, universId: number): void {
  const antor = { compteId: id.antor };
  const lea = { compteId: id.lea };
  poserActivation(db, id.antor, { niveau: 'systeme', id: systemeId }, 'swn/vaisseaux', true);
  appliquerCatalogue(db, antor, { niveau: 'systeme', id: systemeId }, 'swn/vaisseaux', exemple('catalogue-essai.json'));
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/vaisseaux', exemple('catalogue-essai-univers.json'));
  // A second local element (with « Lance d'essai »: two), added by a further import of the universe's catalogue.
  appliquerCatalogue(db, antor, { niveau: 'univers', id: universId }, 'swn/vaisseaux', {
    catalogue: 'swn/vaisseaux', version: '2026-11-essai-vaisseaux-univers-2',
    modifications: [{ cle: 'plaque-d-essai', nom: "Plaque d'essai", cout: 6000, puissance: 1, masse: 1, x_cout: true,
      x_puissance: false, x_masse: true, pv: 3, ca: 1, limite: 0 }],
  });
  const fiche = (titre: string) => creerFiche(db, id.antor, universId, { type: 'vaisseau', titre }).id;
  const ligne = (nature: string, cle: string) => ({ nature, cle, quantite: 1 });

  const orak = fiche("Vent d'Orak");
  creerConception(db, antor, universId, { ficheId: orak, coque: 'fregate', auteurId: id.lea });
  enregistrerConception(db, lea, universId, orak, {
    coque: 'fregate', version: 1,
    choix: [ligne('moteurs', 'moteur-2'), ligne('amenagements', 'soute'), ligne('armes', 'laser'), ligne('armes', 'lance-d-essai')],
  });

  const etoile = fiche('Étoile du soir');
  const vue = creerConception(db, antor, universId, { ficheId: etoile, coque: 'eclaireur', auteurId: id.lea });
  enregistrerConception(db, lea, universId, etoile, { coque: 'eclaireur', version: vue.version, choix: [ligne('moteurs', 'moteur-1'), ligne('armes', 'laser')] });
  const section = lireFiche(db, antor, universId, etoile).sections.find((s) => s.titre === 'Caractéristiques')!;
  changerAudience(db, id.antor, universId, etoile, section.id, { joueursLisent: true });

  fiche('Aube de Sel');
}
