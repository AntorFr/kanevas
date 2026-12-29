import { migrate, openDb, type Db } from '../../db/db.js';
import type { DeclarationAide } from '../../outils/declaration.js';
import { poserModules } from '../../outils/registre.js';
import { swn } from '../../outils/swn/index.js';
import type { Profil } from '../../outils/swn/seance/types-profil.js';
import { table } from '../../outils/table/index.js';
import { appliquerCatalogue, type RapportCatalogue } from '../catalogues.js';
import { assurerCompte } from '../comptes.js';
import { creerFiche } from '../fiches.js';
import { ajouterMembre } from '../membres.js';
import { poserActivation, poserVisibilite } from '../outils.js';
import { creerEtRattacherSysteme } from '../systemes.js';
import { creerUnivers } from '../univers.js';
import { composerCatalogue, natureProfils, OUTIL_SEANCE, type RetraitsSeance } from './catalogue-seance.js';

/** The withdrawals of these tests, in memory: their table belongs to another service, which only it may name. */
const poses = new WeakMap<Db, { universId: number; nature: string; cle: string }[]>();
const du = (db: Db) => poses.get(db) ?? poses.set(db, []).get(db)!;
export const retraitsDEssai: RetraitsSeance = {
  lister: (db, universId) => du(db).filter((r) => r.universId === universId).map(({ nature, cle }) => ({ nature, cle })),
  poser(db, universId, nature, cle, retire) {
    poses.set(db, du(db).filter((r) => r.universId !== universId || r.nature !== nature || r.cle !== cle));
    if (retire) du(db).push({ universId, nature, cle });
  },
  compter: (db, universId) => retraitsDEssai.lister(db, universId).length,
  effacer(db, universId) { poses.set(db, du(db).filter((r) => r.universId !== universId)); },
};
/**
 * A small invented universe for the tests of the NPCs of a session: its game system, an equipment catalogue, a few sheets.
 * Nothing here is loaded by the product. The registry holds the module `swn` with the catalogue of THIS slice laid on
 * `swn/seance`, whatever its declaration says.
 */
let pose = false;
function poserModulesDEssai(): void {
  if (pose) return;
  pose = true;
  poserModules([{
    ...swn, outils: swn.outils.map((o) => (o.cle === OUTIL_SEANCE ? { ...o, catalogue: composerCatalogue([natureProfils], retraitsDEssai) } as DeclarationAide : o)),
  }, table]);
}

/** Antor is the GM, Lea and Bob play, Carl is the GM of another universe. */
export function mondeSeance() {
  poserModulesDEssai();
  const db = openDb(':memory:');
  migrate(db);
  const [antor, lea, carl] = ['antor', 'lea', 'carl'].map((n) => assurerCompte(db, n).id) as [number, number, number];
  const u = creerUnivers(db, antor, { nom: 'Essai un' }).id;
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  const autre = creerUnivers(db, carl, { nom: 'Essai deux' }).id;
  const sys = creerEtRattacherSysteme(db, antor, u, { nom: 'Règles d\'essai' }).id;
  const mj = { compteId: antor };
  for (const cle of ['table/seance', 'swn/vaisseaux', 'swn/personnages', OUTIL_SEANCE]) poserActivation(db, mj, { niveau: 'univers', id: u }, cle, true);

  const univers = { niveau: 'univers' as const, id: u };
  const systeme = { niveau: 'systeme' as const, id: sys };
  /** Fills the equipment of the game system: two weapons, and an object. */
  const equiper = () => appliquerCatalogue(db, mj, systeme, 'swn/personnages', { catalogue: 'swn/personnages', version: 'e1', equipement: [
    { cle: 'stylet-d-essai', nom: 'Stylet d\'essai', donnees: { categorie: 'arme_melee', degats: '1d4' } },
    { cle: 'fusil-d-essai', nom: 'Fusil d\'essai', donnees: { categorie: 'arme_distance', degats: '1d10', portee: '100/300' } },
    { cle: 'corde-d-essai', nom: 'Corde', donnees: { categorie: 'divers' } },
  ] });
  const importer = (profils: Record<string, unknown>[], cible: typeof univers | typeof systeme = univers, version = 'p1'): RapportCatalogue =>
    appliquerCatalogue(db, mj, cible, OUTIL_SEANCE, { catalogue: OUTIL_SEANCE, version, profils });
  /** A sheet with one section, open to the players or not; gives its key. */
  const fiche = (titre: string, ouverte: boolean, type = 'personnage'): { id: number; cle: string } => {
    const f = creerFiche(db, antor, u, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}), sections: [{ titre: 'Description', joueursLisent: ouverte }] });
    return { id: f.id, cle: (db.prepare('SELECT cle FROM fiches WHERE id = ?').get(f.id) as { cle: string }).cle };
  };
  const montrerAuxJoueurs = () => poserVisibilite(db, mj, univers, OUTIL_SEANCE, { joueur: true });
  return { db, mj, joueuse: { compteId: lea }, etranger: { compteId: carl }, u, autre, sys, univers, systeme, equiper, importer, fiche, montrerAuxJoueurs };
}
/** One element of a file of profiles. */
export const element = (cle: string, donnees: Partial<Profil>, nom = cle): Record<string, unknown> => ({ cle, nom, donnees: { v: 1, espece: 'humain', ...donnees } });
/** The four figures a profile without base states. */
export const NU = { dv: 1, ca: 12, attaque: 1, sauvegarde: 15 } as const;
