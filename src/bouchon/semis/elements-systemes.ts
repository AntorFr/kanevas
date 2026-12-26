import type { Db } from '../../db/db.js';
import { creerFiche, lireFiche } from '../../services/fiches.js';
import { ecrireContenu } from '../../services/sections.js';
import { creerEspacesManquants, creerSysteme } from '../../services/systemes.js';
import { aColonne } from './aide.js';
import type { Monde } from './comptes.js';

/**
 * The elements of a system are sheets of its hidden space (AD-151). The seed grants the system's GMs the way the admin does
 * (a `membres` row of the space, AD-152), then writes through the sheet services. Written last by `semerBouchon`: the sheets
 * of the universes keep their ids. A base held short of 0056 has no space: the migration creates them, the elements come later.
 */
export function semerElementsSystemes(db: Db, monde: Pick<Monde, 'id' | 'cof' | 'cof2'>): void {
  const { id, cof, cof2 } = monde;
  if (!aColonne(db, 'univers', 'espace_systeme_id')) return;
  const element = (sid: number, acteur: number, type: string, noms: string[]) => {
    const espace = (db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sid) as { id: number }).id;
    db.prepare("INSERT OR IGNORE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(espace, acteur);
    for (const titre of noms) {
      const f = creerFiche(db, acteur, espace, { type, titre, sections: [{ titre: 'Description', joueursLisent: true }] });
      const section = lireFiche(db, { compteId: acteur }, espace, f.id).sections[0]!;
      ecrireContenu(db, acteur, espace, f.id, section.id, `${titre} : entrée de démonstration.`, section.version);
    }
  };
  element(cof.id, id.antor, 'regle', ['Attaque au contact', 'Points de chance', 'Repos']);
  element(cof.id, id.antor, 'creature', ['Gobelin des Landes', 'Loup des brumes', "Sentinelle d'Ébène", 'Vouivre des tourbières']);
  element(cof.id, id.antor, 'objet', ['Lame grise', 'Sceau de Val-Fortin']);
  // `kanevas-systemes-jeu-api-ecran`: a system attached to no universe, of which Antor is a GM (E-23, « Écriture » offered).
  const swn = creerSysteme(db, id.antor, { nom: 'Stars Without Number' });
  creerEspacesManquants(db); // the seed still defers the spaces: this one is given its own
  element(swn.id, id.antor, 'objet', ['Fusil laser']);
  element(cof2.id, id.admin, 'regle', ['Initiative', 'Voies de capacité']);
  element(cof2.id, id.admin, 'creature', ['Squelette de garde', 'Ogre des collines']);
  element(cof2.id, id.admin, 'objet', ['Potion de soin', 'Bâton de mage']);
}
