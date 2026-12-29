// Review tests of kanevas-personnages-gerer-historique (E-24: the characters' lines; AD-personnages-gerer-5, B-192, B-193, R-13).
// Expectations are written by hand from the task's exit criterion and the design.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PROGRESSION_ESSAI } from '../outils/swn/exemples/progression-essai.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../db/db.js');
const { assurerCompte } = await import('./comptes.js');
const { ajouterMembre } = await import('./membres.js');
const { creerEtRattacherSysteme } = await import('./systemes.js');
const { creerUnivers } = await import('./univers.js');
await import('../outils/registre.js');
const { listerHistorique, lireLigne, restaurer } = await import('./historique.js');
const P = await import('./swn/personnages.js');

const A = (compteId: number, modeJoueur = false) => ({ compteId, modeJoueur });
const err = (fn: () => unknown) => {
  try { fn(); } catch (x: any) { return x as { code: string; detail?: string; champ?: string }; }
  return assert.fail('aucune erreur levée');
};

const e = (cle: string, nom: string, donnees: Record<string, any> = {}, plus: Record<string, any> = {}) => ({ cle, nom, donnees, ...plus });
const CATALOGUE = {
  version: 'essai-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('melee', 'Mêlée', { combat: true }), e('bagarre', 'Bagarre', { combat: true, mains_nues: true }),
      e('reparation', 'Réparation', { entretien: true }), e('discretion', 'Discrétion'), e('pilotage', 'Pilotage'),
      e('telepathie', 'Télépathie', { psychique: true }, { resume: 'Lire les esprits' }),
    ],
    origines: [e('nomade', 'Nomade', {
      code_competence_gratuite: 'discretion', codes_croissance: ['+1 ATTR', 'pilotage'], codes_apprentissage: ['reparation', 'pilotage'],
      codes_competences_rapides: ['discretion', 'pilotage', 'reparation'],
    })],
    classes: [
      e('guerrier', 'Guerrier', { code: 'guerrier', traits: [{ nom: 'Aguerri', resume: 'Tient bon' }] }),
      e('expert', 'Expert', { code: 'expert' }), e('psychique', 'Psychique', { code: 'psychique', traits: [{ nom: 'Esprit ouvert' }] }),
      e('aventurier', 'Aventurier', { code: 'aventurier' }), e('av_guerrier', 'Guerrier partiel', { code: 'guerrier_partiel' }),
      e('av_expert', 'Expert partiel', { code: 'expert_partiel' }),
    ],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 }, niveau_1: 'Un PV de plus par niveau' }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir', effets_calc: { degats_competence: 'distance' } }),
      e('sociable', 'Sociable', { type: 'non_combat' }), e('athlete', 'Athlète', { type: 'non_combat' }),
      e('vif', 'Vif', { type: 'combat', effets_calc: { initiative: 2 } }),
    ],
    disciplines: [e('telepathie', 'Télépathie', { effort_seuils: [1] })],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Lecture de surface', { discipline: 'telepathie', niveau: 1 }),
    ],
    equipement: [
      e('pistolet', 'Pistolet', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'tir', enc: 1, charges: 10 }),
      e('epee', 'Épée', { categorie: 'arme_melee', degats: '1d8', attribut: 'FOR/DEX', competence: 'melee', enc: 1 }),
      e('grenade', 'Grenade', { categorie: 'arme_lourde', degats: '2d6', degats_fixes: true, sans_jet: true, enc: '1#' }),
      e('armure', 'Armure', { categorie: 'armure', ca: 14, enc: 2 }), e('bouclier', 'Bouclier', { categorie: 'armure', bouclier: true, ca: 12, enc: 1 }),
      e('sac', 'Sac', { categorie: 'divers', enc: 1 }),
    ],
    especes: [e('humain', 'Humaine', {}, { description: 'Sans effet' })],
  },
}
const HIST_1: any = {
  classe: 'guerrier',
  identite: { nom: 'Aldara' },
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
    espece: 'humain', historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'robuste' }, { id: 'tireur', competence_bonus: 'tir', source: 'guerrier' }],
    loisir: 'tir', de_pv: 4, pv: 7,
  },
  equipement: [{ ligne: 1, id: 'pistolet' }],
  xp: 1, credits: 10,
}
const HIST = HIST_1;

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const bob = assurerCompte(db, 'bob').id;
  const dan = assurerCompte(db, 'dan').id;
  const u1 = creerUnivers(db, antor, { nom: 'Essai un' }).id;
  ajouterMembre(db, antor, u1, 'lea', 'joueur');
  ajouterMembre(db, antor, u1, 'bob', 'joueur');
  const u2 = creerUnivers(db, dan, { nom: 'Essai deux' }).id;
  const sys = creerEtRattacherSysteme(db, antor, u1, { nom: 'Sys' }).id;
  for (const [nature, liste] of Object.entries(CATALOGUE.natures)) {
    for (const x of liste as any[]) {
      db.prepare(`INSERT INTO swn_catalogue_${nature} (proprietaire, systeme_id, cle, nom, resume, donnees, version_catalogue) VALUES ('systeme', ?, ?, ?, ?, ?, '1')`)
        .run(sys, x.cle, x.nom, x.resume ?? null, JSON.stringify({ ...x.donnees }));
    }
  }
  const marta = P.poserPersonnage(db, A(antor), u1, { nom: 'Marta', histoire: HIST, xp: 5, credits: 0, compteId: lea }).id;
  const ligne = (id = marta) => db.prepare('SELECT * FROM swn_personnages WHERE id = ?').get(id) as any;
  return { db, antor, lea, bob, dan, u1, u2, marta, ligne };
}


describe('historique des personnages (E-24)', () => {
  test('XP donnée, joueur changé, suppression : trois lignes nommées par le nom ; filtre fiche les exclut, filtre contributeur les garde ; détail XP 5 → 9', () => {
    const m = monde();
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 4, version: m.ligne().version });
    P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, m.bob);
    const avantSuppr = P.lirePersonnage(m.db, A(m.antor), m.u1, m.marta);
    assert.ok(avantSuppr);
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    const tout = listerHistorique(m.db, A(m.antor), m.u1).lignes.filter((l) => l.objet === 'personnage' && l.geste !== 'creer');
    assert.deepEqual(tout.map((l) => l.geste).sort(), ['joueur', 'supprimer', 'xp']);
    for (const l of tout) assert.equal(l.ficheTitre, 'Marta');
    assert.equal(tout.find((l) => l.geste === 'supprimer')!.personnageId, null);
    // filtre de fiche : aucune ligne de personnage
    assert.equal(listerHistorique(m.db, A(m.antor), m.u1, { fiche: '999999' }).lignes.filter((l) => l.objet === 'personnage').length, 0);
    // filtre de contributeur : les trois restent
    const parCompte = listerHistorique(m.db, A(m.antor), m.u1, { compte: String(m.antor) }).lignes.filter((l) => l.objet === 'personnage' && l.geste !== 'creer');
    assert.equal(parCompte.length, 3);
    assert.equal(listerHistorique(m.db, A(m.antor), m.u1, { compte: String(m.bob) }).lignes.filter((l) => l.objet === 'personnage' && l.geste !== 'creer').length, 0);
    // filtre d'action
    const supprimees = listerHistorique(m.db, A(m.antor), m.u1, { action: 'supprimee' }).lignes.filter((l) => l.objet === 'personnage');
    assert.deepEqual(supprimees.map((l) => l.geste), ['supprimer']);
    // détail de l'XP : 5 → 9
    const xp = tout.find((l) => l.geste === 'xp')!;
    const d = lireLigne(m.db, A(m.antor), m.u1, xp.id);
    assert.deepEqual(d.changements, [{ libelle: 'Expérience', avant: '5', apres: '9' }]);
    // détail du joueur : lea → bob
    const j = lireLigne(m.db, A(m.antor), m.u1, tout.find((l) => l.geste === 'joueur')!.id);
    assert.deepEqual(j.changements, [{ libelle: 'Joueur', avant: 'lea', apres: 'bob' }]);
  });

  test('détail d’une suppression : nom, niveau, XP, crédits et fiche calculée', () => {
    const m = monde();
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 4, version: m.ligne().version });
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    const l = listerHistorique(m.db, A(m.antor), m.u1).lignes.find((x) => x.geste === 'supprimer')!;
    const d = lireLigne(m.db, A(m.antor), m.u1, l.id);
    assert.equal(d.personnage?.nom, 'Marta');
    assert.equal(d.personnage?.xp, 9);
    assert.equal(d.personnage?.credits, 0);
    assert.equal(d.personnage?.niveau, 1);
    assert.ok(d.personnage?.fiche && typeof d.personnage.fiche === 'object', 'la fiche calculée est rendue');
    assert.equal(d.avant, null);
  });

  test('un catalogue qui ne calcule plus l’histoire : fiche null, les quatre valeurs restent', () => {
    const m = monde();
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    m.db.prepare('DELETE FROM swn_catalogue_classes').run();
    const l = listerHistorique(m.db, A(m.antor), m.u1).lignes.find((x) => x.geste === 'supprimer')!;
    const d = lireLigne(m.db, A(m.antor), m.u1, l.id);
    assert.equal(d.personnage?.fiche, null);
    assert.equal(d.personnage?.nom, 'Marta');
    assert.equal(d.personnage?.xp, 5);
  });

  test('un joueur, même l’ancien lié, est refusé par E-24 : liste, détail, restauration', () => {
    const m = monde();
    P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, m.bob);
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    const l = listerHistorique(m.db, A(m.antor), m.u1).lignes.find((x) => x.geste === 'supprimer')!;
    for (const qui of [m.lea, m.bob]) {
      assert.ok(['refuse', 'introuvable'].includes(err(() => listerHistorique(m.db, A(qui), m.u1)).code));
      assert.ok(['refuse', 'introuvable'].includes(err(() => lireLigne(m.db, A(qui), m.u1, l.id)).code));
      assert.ok(['refuse', 'introuvable'].includes(err(() => restaurer(m.db, A(qui), m.u1, l.id, {})).code));
    }
    // le MJ en mode joueur n'y entre pas non plus
    assert.ok(['refuse', 'introuvable'].includes(err(() => listerHistorique(m.db, A(m.antor, true), m.u1)).code));
    assert.ok(['refuse', 'introuvable'].includes(err(() => lireLigne(m.db, A(m.antor, true), m.u1, l.id)).code));
  });

  test('aucune ligne de personnage ne se restaure, ni la suppression ni une modification', () => {
    const m = monde();
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 1, version: m.ligne().version });
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    const lignes = listerHistorique(m.db, A(m.antor), m.u1).lignes.filter((x) => x.objet === 'personnage');
    assert.ok(lignes.length >= 2);
    for (const l of lignes) {
      assert.equal(err(() => restaurer(m.db, A(m.antor), m.u1, l.id, { version: 1, empreinte: 'x' })).code, 'invalide', String(l.geste));
    }
    assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM swn_personnages').get().n, 0);
  });

  test('une ligne d’un autre univers est introuvable ; aucun compte de lignes cachées', () => {
    const m = monde();
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    const l = listerHistorique(m.db, A(m.antor), m.u1).lignes.find((x) => x.geste === 'supprimer')!;
    assert.ok(['refuse', 'introuvable'].includes(err(() => lireLigne(m.db, A(m.dan), m.u2, l.id)).code));
    assert.ok(!listerHistorique(m.db, A(m.dan), m.u2).lignes.some((x) => x.objet === 'personnage'));
  });

  test('le nom est celui du moment : un renommage ne change pas le nom des lignes antérieures', () => {
    const m = monde();
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 1, version: m.ligne().version });
    P.changerIdentite(m.db, A(m.antor), m.u1, m.marta, { nom: 'Marta Venn', version: m.ligne().version } as any);
    const l = listerHistorique(m.db, A(m.antor), m.u1).lignes.filter((x) => x.objet === 'personnage');
    const xp = l.find((x) => x.geste === 'xp')!;
    const idt = l.find((x) => x.geste === 'identite')!;
    assert.equal(xp.ficheTitre, 'Marta');
    assert.equal(idt.ficheTitre, 'Marta Venn');
    assert.equal(xp.personnageId, m.marta);
  });
});
