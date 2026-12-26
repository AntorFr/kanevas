import type { Db } from '../../db/db.js';
import { ajouterElement as ajouterSkill, importerElement as importerSkill } from '../../services/assistant/elements.js';
import type { Monde } from './comptes.js';

/**
 * Three added skills (AD-ajout-6), through the service writes: imported for all, for the GM only, never imported; and two
 * added agents (AD-agents-5). A base migrated short of the library (the migration test) has no table yet: nothing to seed there.
 */
export function semerElementsAgentiques(db: Db, monde: Pick<Monde, 'id' | 'essai'>): void {
  const { id, essai } = monde;
  try {
    const skill = (nom: string, description: string, contenu: string) =>
      ajouterSkill(db, id.admin, { sorte: 'skill', nom, description, contenu, global: false });
    const seance = skill('Préparer une séance', 'Aide le MJ à préparer la prochaine séance.', 'Propose un plan de séance à partir des fiches lues.');
    importerSkill(db, id.admin, seance.id, essai.id, 'tous');
    const notes = skill('Notes du MJ', 'Range les notes secrètes du MJ.', 'Classe les notes du MJ sans les révéler aux joueurs.');
    importerSkill(db, id.admin, notes.id, essai.id, 'mj');
    // The GM-only agent holds `creer_fiche`, the one for all only `chercher`.
    const agent = (nom: string, description: string, contenu: string, outils: string[]) =>
      ajouterSkill(db, id.admin, { sorte: 'agent', nom, description, contenu, outils, global: false });
    const chef = agent('Chef de faction', 'Mène les factions et crée leurs fiches.', 'Tu mènes les factions du monde ; tu cherches et tu crées des fiches.', ['chercher', 'creer_fiche']);
    importerSkill(db, id.admin, chef.id, essai.id, 'mj');
    const veilleur = agent('Veilleur', 'Surveille le monde et retrouve les fiches.', 'Tu veilles sur le monde ; tu cherches des fiches, sans rien écrire.', ['chercher']);
    importerSkill(db, id.admin, veilleur.id, essai.id, 'tous');
    skill('Brouillon', 'Un skill en cours d’écriture.', 'Brouillon de skill, pas encore ouvert à un univers.');
  } catch (e) {
    if (!/no such table/.test(String((e as Error).message))) throw e;
  }
}
