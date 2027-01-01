// Review tests of the character's management (kanevas-personnages-gerer-service; AD-personnages-gerer-1, 4; B-183, B-184, B-193, B-195).
// Expectations are written by hand from the task's exit criterion.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PROGRESSION_ESSAI } from '../../outils/swn/exemples/progression-essai.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre, retirerMembreNoyau } = await import('../membres.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { creerFiche, supprimerFiche } = await import('../fiches.js');
const { poserModules } = await import('../../outils/registre.js');
const { swn } = await import('../../outils/swn/index.js');
poserModules([swn]);
const { lireJournalPersonnage } = await import('./journal-personnages.js');
const P = await import('./personnages.js');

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
  const lignes = (geste: string) => db.prepare('SELECT * FROM historique WHERE geste = ? ORDER BY id').all(geste) as any[];
  const fichier = (type: string, visibilite = 'joueurs', univers = u1) => Number(db.prepare(
    `INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, 'f', ?, 3, ?, ?, ?, '2026-01-01')`)
    .run(univers, type, `d${Math.random()}`, visibilite, antor).lastInsertRowid);
  return { db, antor, lea, bob, dan, u1, u2, marta, ligne, lignes, fichier };
}

describe('xp', () => {
  test('le MJ donne de l’XP ; le joueur lié reçoit refuse ; version périmée = conflit', () => {
    const m = monde();
    const v = m.ligne().version;
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 7, version: v });
    assert.equal(m.ligne().xp, 12);
    assert.equal(m.ligne().version, v + 1);
    assert.equal(err(() => P.donnerXp(m.db, A(m.lea), m.u1, m.marta, { ajout: 1, version: v + 1 })).code, 'refuse');
    const c = err(() => P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 1, version: v }));
    assert.equal(c.code, 'conflit'); assert.equal(c.detail, 'personnage_modifie');
    assert.equal(m.ligne().xp, 12);
    assert.equal(m.lignes('xp').length, 1);
  });
  test('bornes : zéro, non entier, sous 0, au-dessus de 1 000 000', () => {
    const m = monde();
    const go = (ajout: any) => err(() => P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout, version: m.ligne().version }));
    for (const x of [0, 1.5, NaN, '3', null, -6]) assert.equal(go(x).code, 'invalide', String(x));
    assert.equal(go(1_000_000).code, 'invalide');
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 999_995, version: m.ligne().version });
    assert.equal(m.ligne().xp, 1_000_000);
    assert.equal(go(1).code, 'invalide');
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: -1_000_000, version: m.ligne().version });
    assert.equal(m.ligne().xp, 0);
  });
  test('introuvable pour un non lié, un autre univers, un id inconnu', () => {
    const m = monde();
    const v = m.ligne().version;
    assert.equal(err(() => P.donnerXp(m.db, A(m.bob), m.u1, m.marta, { ajout: 1, version: v })).code, 'introuvable');
    assert.equal(err(() => P.donnerXp(m.db, A(m.dan), m.u1, m.marta, { ajout: 1, version: v })).code, 'introuvable');
    assert.equal(err(() => P.donnerXp(m.db, A(m.antor), m.u2, m.marta, { ajout: 1, version: v })).code, 'introuvable');
    assert.equal(err(() => P.donnerXp(m.db, A(m.antor), m.u1, 9999, { ajout: 1, version: v })).code, 'introuvable');
  });
});

describe('lierJoueur', () => {
  test('réaffecter : l’ancien lié reçoit introuvable aussitôt, le nouveau lit', () => {
    const m = monde();
    assert.ok(P.lirePersonnage(m.db, A(m.lea), m.u1, m.marta));
    const v = m.ligne().version;
    P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, m.bob);
    assert.equal(err(() => P.lirePersonnage(m.db, A(m.lea), m.u1, m.marta)).code, 'introuvable');
    assert.ok(P.lirePersonnage(m.db, A(m.bob), m.u1, m.marta));
    assert.equal(m.ligne().version, v, 'aucun compteur ne bouge');
    assert.equal(m.lignes('joueur').length, 1);
  });
  test('un non-membre, un compte inconnu : invalide ; null : sans joueur ; un joueur lié ne peut pas lier', () => {
    const m = monde();
    assert.equal(err(() => P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, m.dan)).code, 'invalide');
    assert.equal(err(() => P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, 9999)).code, 'invalide');
    assert.equal(err(() => P.lierJoueur(m.db, A(m.lea), m.u1, m.marta, m.bob)).code, 'refuse');
    P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, null);
    assert.equal(m.ligne().compte_id, null);
  });
});

describe('lierFiche', () => {
  test('lie une fiche personnage ; déjà liée ailleurs = fiche_deja_liee ; null délie', () => {
    const m = monde();
    const f = creerFiche(m.db, m.antor, m.u1, { type: 'personnage', titre: 'Marta', charge: { pj: false } }).id;
    const autre = P.poserPersonnage(m.db, A(m.antor), m.u1, { nom: 'Autre', histoire: HIST, xp: 0, credits: 0, compteId: null }).id;
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f);
    assert.equal(m.ligne().fiche_id, f);
    const c = err(() => P.lierFiche(m.db, A(m.antor), m.u1, autre, f));
    assert.equal(c.code, 'conflit'); assert.equal(c.detail, 'fiche_deja_liee');
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f); // la même, idempotent
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, null);
    assert.equal(m.ligne().fiche_id, null);
  });
  test('refuse une fiche d’un autre type, d’un autre univers, inconnue', () => {
    const m = monde();
    const lieu = creerFiche(m.db, m.antor, m.u1, { type: 'lieu', titre: 'Port' }).id;
    const etr = creerFiche(m.db, m.dan, m.u2, { type: 'personnage', titre: 'X', charge: { pj: false } }).id;
    for (const f of [lieu, etr, 9999]) assert.equal(err(() => P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f)).code, 'invalide', String(f));
    assert.equal(m.ligne().fiche_id, null);
  });
  test('une fiche que le MJ lit (fiche hors lecture d’un joueur) : ficheDeLaBase suit la lecture', () => {
    const m = monde();
    const f = creerFiche(m.db, m.antor, m.u1, { type: 'personnage', titre: 'Marta', charge: { pj: false } }).id;
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f);
    assert.deepEqual(P.lirePersonnage(m.db, A(m.antor), m.u1, m.marta).ficheDeLaBase, { id: f, titre: 'Marta', illustration: null });
  });
});

describe('libre', () => {
  test('posé puis levé ne change que libre et version', () => {
    const m = monde();
    const avant = m.ligne();
    P.poserLibre(m.db, A(m.antor), m.u1, m.marta, { libre: true, version: avant.version });
    P.poserLibre(m.db, A(m.antor), m.u1, m.marta, { libre: false, version: avant.version + 1 });
    const apres = m.ligne();
    assert.deepEqual({ ...apres, version: 0, resultat: 0, version_reglages: 0, version_catalogue: 0 }, { ...avant, version: 0, resultat: 0, version_reglages: 0, version_catalogue: 0 });
    assert.equal(apres.version, avant.version + 2);
    assert.equal(apres.libre, 0);
    assert.equal(err(() => P.poserLibre(m.db, A(m.antor), m.u1, m.marta, { libre: true, version: avant.version })).detail, 'personnage_modifie');
    assert.equal(err(() => P.poserLibre(m.db, A(m.lea), m.u1, m.marta, { libre: true, version: apres.version })).code, 'refuse');
    assert.equal(err(() => P.poserLibre(m.db, A(m.antor), m.u1, m.marta, { libre: 'oui' as any, version: apres.version })).code, 'invalide');
  });
});

describe('identité', () => {
  test('le joueur lié change nom et notes, la clé ne suit pas le nom', () => {
    const m = monde();
    const cle = m.ligne().cle;
    P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { nom: '  Marta Vel  ', notes: 'n', version: m.ligne().version });
    assert.equal(P.lirePersonnage(m.db, A(m.lea), m.u1, m.marta).nom, 'Marta Vel');
    assert.equal(m.ligne().cle, cle);
  });
  test('nom vide, trop long, notes trop longues : invalide, rien d’écrit', () => {
    const m = monde();
    const v = m.ligne().version;
    const go = (e: any) => err(() => P.changerIdentite(m.db, A(m.antor), m.u1, m.marta, { ...e, version: v }));
    assert.equal(go({ nom: '' }).code, 'invalide');
    assert.equal(go({ nom: '   ' }).code, 'invalide');
    assert.equal(go({ nom: 'x'.repeat(81) }).code, 'invalide');
    assert.equal(go({ notes: 'x'.repeat(10_001) }).code, 'invalide');
    P.changerIdentite(m.db, A(m.antor), m.u1, m.marta, { nom: 'x'.repeat(80), notes: 'x'.repeat(10_000), version: v });
    assert.equal(m.ligne().version, v + 1);
  });
  test('un joueur non lié : introuvable ; version périmée : conflit', () => {
    const m = monde();
    const v = m.ligne().version;
    assert.equal(err(() => P.changerIdentite(m.db, A(m.bob), m.u1, m.marta, { nom: 'Z', version: v })).code, 'introuvable');
    P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { nom: 'Z', version: v });
    assert.equal(err(() => P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { nom: 'Y', version: v })).detail, 'personnage_modifie');
  });
  test('portrait : image lisible acceptée, non image / illisible / autre univers / inconnu refusés, null l’ôte', () => {
    const m = monde();
    const img = m.fichier('image/png');
    const pdf = m.fichier('application/pdf');
    const secret = m.fichier('image/png', 'mj');
    const etr = m.fichier('image/png', 'joueurs', m.u2);
    const v = () => m.ligne().version;
    const lea = (portrait: any) => err(() => P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { portrait, version: v() }));
    assert.equal(lea(pdf).code, 'invalide');
    assert.equal(lea(secret).code, 'invalide', 'illisible pour la joueuse');
    assert.equal(lea(etr).code, 'invalide');
    assert.equal(lea(9999).code, 'invalide');
    assert.equal(lea(1.5).code, 'invalide');
    P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { portrait: img, version: v() });
    assert.deepEqual(P.lirePersonnage(m.db, A(m.lea), m.u1, m.marta).portrait, { id: img, url: `/api/univers/${m.u1}/fichiers/${img}` });
    // le MJ, lui, peut poser un fichier réservé au MJ ; la joueuse ne voit alors pas le portrait
    P.changerIdentite(m.db, A(m.antor), m.u1, m.marta, { portrait: secret, version: v() });
    assert.equal(P.lirePersonnage(m.db, A(m.lea), m.u1, m.marta).portrait, null);
    assert.ok(P.lirePersonnage(m.db, A(m.antor), m.u1, m.marta).portrait);
    P.changerIdentite(m.db, A(m.lea), m.u1, m.marta, { portrait: null, version: v() });
    assert.equal(P.lirePersonnage(m.db, A(m.antor), m.u1, m.marta).portrait, null);
  });
});

describe('suppression', () => {
  test('laisse une ligne supprimer avec la ligne entière ; la fiche de la base reste', () => {
    const m = monde();
    const f = creerFiche(m.db, m.antor, m.u1, { type: 'personnage', titre: 'Marta', charge: { pj: false } }).id;
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f);
    const avant = m.ligne();
    P.supprimerPersonnage(m.db, A(m.antor), m.u1, m.marta);
    assert.equal(m.ligne(), undefined);
    assert.ok(m.db.prepare('SELECT 1 FROM fiches WHERE id = ?').get(f));
    const l = m.lignes('supprimer');
    assert.equal(l.length, 1);
    assert.equal(l[0].action, 'supprimee');
    const va = JSON.parse(l[0].valeur_avant);
    assert.equal(va.xp, avant.xp); assert.equal(va.fiche_id, f); assert.equal(va.compte_id, m.lea); assert.equal(va.cle, avant.cle);
    assert.equal(va.histoire.identite.nom, 'Marta');
  });
  test('le joueur lié peut supprimer, un autre non', () => {
    const m = monde();
    assert.equal(err(() => P.supprimerPersonnage(m.db, A(m.bob), m.u1, m.marta)).code, 'introuvable');
    P.supprimerPersonnage(m.db, A(m.lea), m.u1, m.marta);
    assert.equal(m.ligne(), undefined);
  });
});

describe('crochets de départ', () => {
  test('retirerMembreNoyau d’un membre lié : sans joueur, ligne joueur, même transaction', () => {
    const m = monde();
    retirerMembreNoyau(m.db, m.u1, m.lea);
    assert.equal(m.ligne().compte_id, null);
    assert.equal(m.lignes('joueur').length, 1);
    assert.equal(m.lignes('joueur')[0].geste, 'joueur');
    assert.equal(P.lirePersonnage(m.db, A(m.antor), m.u1, m.marta).joueur, null);
  });
  test('un retrait qui échoue (dernier MJ) ne délie rien', () => {
    const m = monde();
    P.lierJoueur(m.db, A(m.antor), m.u1, m.marta, m.antor);
    assert.equal(err(() => retirerMembreNoyau(m.db, m.u1, m.antor)).code, 'invalide');
    assert.equal(m.ligne().compte_id, m.antor);
  });
  test('un membre non lié, ou d’un autre univers : rien ne change', () => {
    const m = monde();
    retirerMembreNoyau(m.db, m.u1, m.bob);
    assert.equal(m.ligne().compte_id, m.lea);
    assert.equal(m.lignes('joueur').length, 0);
  });
  test('supprimerFiche d’une fiche liée délie le personnage (ligne fiche, geste jamais nul)', () => {
    const m = monde();
    const f = creerFiche(m.db, m.antor, m.u1, { type: 'personnage', titre: 'Marta', charge: { pj: false } }).id;
    P.lierFiche(m.db, A(m.antor), m.u1, m.marta, f);
    supprimerFiche(m.db, A(m.antor), m.u1, f);
    assert.equal(m.ligne().fiche_id, null);
    const l = m.db.prepare("SELECT * FROM historique WHERE personnage_id = ? ORDER BY id").all(m.marta) as any[];
    assert.ok(l.length >= 2);
    assert.ok(l.every((x) => x.geste !== null), 'aucune ligne sans geste');
    assert.equal(l[l.length - 1].geste, 'fiche');
  });
  test('supprimer une fiche non liée ne touche aucun personnage', () => {
    const m = monde();
    const f = creerFiche(m.db, m.antor, m.u1, { type: 'personnage', titre: 'Seule', charge: { pj: false } }).id;
    const n = m.lignes('fiche').length;
    supprimerFiche(m.db, A(m.antor), m.u1, f);
    assert.equal(m.lignes('fiche').length, n);
  });
  test('un outil sans crochet ne change rien au départ d’un membre', async () => {
    const { poserFournisseurDeCrochets, avertirMembreRetire } = await import('../crochets-depart.js');
    const m = monde();
    poserFournisseurDeCrochets(() => [{}, { ficheSupprimee() {} }]);
    try { avertirMembreRetire(m.db, m.u1, m.lea); } finally {
      const { modulesActifs } = await import('../../outils/registre.js');
      poserFournisseurDeCrochets(() => modulesActifs().flatMap((x) => x.outils));
    }
    assert.equal(m.ligne().compte_id, m.lea);
  });
  test('le journal du personnage montre les gestes à la lectrice qui lit encore', () => {
    const m = monde();
    P.donnerXp(m.db, A(m.antor), m.u1, m.marta, { ajout: 1, version: m.ligne().version });
    const j = lireJournalPersonnage(m.db, A(m.antor), m.u1, m.marta);
    assert.equal(j[0].geste, 'xp');
  });
});
