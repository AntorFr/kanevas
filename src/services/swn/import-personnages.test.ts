// Tests of the character import service (kanevas-personnages-import-service; AD-personnages-2, 3, 6, 7, import-3 to 6, B-183, B-186).
// Counters, versions and refusals are written by hand from the task's exit criterion.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROGRESSION_ESSAI } from '../../outils/swn/exemples/progression-essai.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre } = await import('../membres.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { poserModules } = await import('../../outils/registre.js');
const { swn } = await import('../../outils/swn/index.js');
poserModules([swn]);
const { ecrire } = await import('../historique.js');
const { lireJournalPersonnage } = await import('./journal-personnages.js');
const { creerJeton } = await import('../jetons.js');
const { ouvrirLot, cloreLot, lireLot } = await import('../lots.js');
const P = await import('./personnages.js');
const { declarationPersonnages } = await import('./catalogue-personnages.js');
const { importerPersonnages } = await import('./import-personnages.js');
const { importerPersonnagesParJeton } = await import('./import-personnages-lot.js');
const { lireHistoire, lireEtatJeu } = await import('../../outils/swn/personnages/index.js');
type Db = ReturnType<typeof openDb>;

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
const HIST_1: Histoire = {
  classe: 'guerrier',
  identite: { nom: 'Aldara' },
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
    espece: 'humain', historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'robuste' }, { id: 'tireur', competence_bonus: 'tir', source: 'guerrier' }],
    loisir: 'tir', de_pv: 4, pv: 7,
  },
  equipement: [{ ligne: 1, id: 'pistolet' }, { ligne: 2, id: 'epee' }, { ligne: 3, id: 'armure' }, { ligne: 4, id: 'bouclier' }, { ligne: 5, id: 'grenade', qte: 3 }],
  xp: 1, credits: 10,
}

/** antor MJ of u1, lea player of u1 (linked), bob player of u1 (other), carl MJ of u2 (other universe), dan member of nothing. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const bob = assurerCompte(db, 'bob').id;
  const carl = assurerCompte(db, 'carl').id;
  const dan = assurerCompte(db, 'dan').id;
  const u1 = creerUnivers(db, antor, { nom: 'Essai un' }).id;
  ajouterMembre(db, antor, u1, 'lea', 'joueur');
  ajouterMembre(db, antor, u1, 'bob', 'joueur');
  const u2 = creerUnivers(db, carl, { nom: 'Essai deux' }).id;
  const semer = (mj: number, u: number) => {
    const sys = creerEtRattacherSysteme(db, mj, u, { nom: `Sys ${u}` }).id;
    for (const [nature, liste] of Object.entries(CATALOGUE.natures)) {
      for (const x of liste as any[]) {
        db.prepare(`INSERT INTO swn_catalogue_${nature} (proprietaire, systeme_id, cle, nom, resume, donnees, version_catalogue) VALUES ('systeme', ?, ?, ?, ?, ?, '1')`)
          .run(sys, x.cle, x.nom, x.resume ?? null, JSON.stringify({ ...x.donnees }));
      }
    }
    return sys;
  };
  const sys = semer(antor, u1);
  semer(carl, u2);
  return { db, antor, lea, bob, carl, dan, u1, u2, sys };
}

const A = (compteId: number) => ({ compteId, modeJoueur: false });
const err = (fn: () => unknown) => {
  try { fn(); } catch (x: any) { return x as { code: string; message: string; detail?: string; champ?: string }; }
  return assert.fail('aucune erreur levée');
};
const { xp: _x, credits: _c, ...BASE } = HIST_1 as any;
const hist = (nom: string, plus: Record<string, unknown> = {}) => ({ version: 1, ...BASE, identite: { nom }, ...plus });
const perso = (cle: string, nom: string, plus: Record<string, unknown> = {}) => ({ cle, histoire: hist(nom), xp: 1, credits: 10, ...plus });
const DEUX = () => ({ personnages: [perso('aldara', 'Aldara'), perso('brann', 'Brann')] });
const ligne = (db: Db, cle: string) => db.prepare('SELECT * FROM swn_personnages WHERE cle = ?').get(cle) as any;
const cpt = (r: any) => r.natures.personnages;
const imp = (m: ReturnType<typeof monde>, corps: unknown) => importerPersonnages(m.db, A(m.antor), m.u1, corps);
const NIV1 = { niveau: 2, talent: { id: 'athlete' }, achats: [{ type: 'competence', id: 'melee' }, { type: 'competence', id: 'pilotage' }], des: [3, 4] };
const NIV2 = { niveau: 3, achats: [{ type: 'attribut', id: 'CHA' }], des: [2, 5, 6] };

test('premier import : 2 créées, sans joueur, sans fiche, journal geste import origine import ; rejeu : 2 inchangées sans bouger les versions', () => {
  const m = monde();
  const r = imp(m, DEUX());
  assert.deepEqual(cpt(r), { creees: 2, mises_a_jour: 0, inchangees: 0, refusees: 0 });
  assert.deepEqual(r.refus, []);
  for (const cle of ['aldara', 'brann']) {
    const l = ligne(m.db, cle);
    assert.equal(l.compte_id, null);
    assert.equal(l.version, 1);
    assert.equal(l.version_jeu, 1);
    const h = m.db.prepare("SELECT geste, origine FROM historique WHERE personnage_id = ?").all(l.id) as any[];
    assert.ok(h.length >= 1);
    assert.ok(h.every((x) => x.geste === 'import' && x.origine === 'import'), JSON.stringify(h));
    const j = lireJournalPersonnage(m.db, A(m.antor), m.u1, l.id);
    assert.equal(j[0]!.geste, 'import');
  }
  assert.equal((m.db.prepare("SELECT COUNT(*) n FROM fiches WHERE type = 'personnage'").get() as any).n, 0);
  const avant = m.db.prepare('SELECT id, version, version_jeu, histoire, resultat FROM swn_personnages ORDER BY id').all();
  const nbH = (m.db.prepare('SELECT COUNT(*) n FROM historique').get() as any).n;
  // an entry of the catalogue used by the files goes away: the replay computes nothing, so it stays equal
  m.db.prepare("DELETE FROM swn_catalogue_competences WHERE cle = 'tir'").run();
  const r2 = imp(m, DEUX());
  assert.deepEqual(cpt(r2), { creees: 0, mises_a_jour: 0, inchangees: 2, refusees: 0 });
  assert.deepEqual(m.db.prepare('SELECT id, version, version_jeu, histoire, resultat FROM swn_personnages ORDER BY id').all(), avant);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM historique').get() as any).n, nbH);
});

test('égalité du rejeu : ordre des clés, nom rogné et portrait écarté ne changent rien', () => {
  const m = monde();
  imp(m, { personnages: [perso('aldara', 'Aldara')] });
  const id = ligne(m.db, 'aldara').id;
  const h = JSON.parse(ligne(m.db, 'aldara').histoire);
  h.identite.portrait = 'abc';
  ecrire(m.db, m.antor, () => m.db.prepare('UPDATE swn_personnages SET histoire = ? WHERE id = ?').run(JSON.stringify(h), id), 'identite');
  const v = ligne(m.db, 'aldara').version;
  const renverse = { credits: 10, xp: 1, histoire: { ...hist('  Aldara  '), identite: { nom: '  Aldara  ', joueur: 'Bob', espece: 'x', monde: 'y', employeur: 'z', historique_libelle: 'q', portrait: 'autre' } }, cle: 'aldara' };
  assert.deepEqual(cpt(imp(m, { personnages: [renverse] })), { creees: 0, mises_a_jour: 0, inchangees: 1, refusees: 0 });
  assert.equal(ligne(m.db, 'aldara').version, v);
});

test('niveau ajouté dans Kanevas puis rejeu sans lui : refusé histoire.niveaux, etat_jeu garde ce qui a été écrit ; fichier avec un niveau de plus : 1 mise à jour sans toucher etat_jeu ni le portrait', () => {
  const m = monde();
  imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 7 })] });
  const id = ligne(m.db, 'aldara').id;
  const h = JSON.parse(ligne(m.db, 'aldara').histoire);
  h.niveaux = [NIV1];
  h.identite.portrait = 'portrait-garde';
  ecrire(m.db, m.antor, () => {
    m.db.prepare('UPDATE swn_personnages SET histoire = ?, etat_jeu = ?, version_jeu = version_jeu + 1 WHERE id = ?').run(JSON.stringify(h), JSON.stringify({ pv_actuels: 3 }), id);
  }, 'jeu');
  const avant = ligne(m.db, 'aldara');
  const r = imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 7 })] });
  assert.deepEqual(cpt(r), { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(r.refus[0]!.cle, 'aldara');
  assert.equal(r.refus[0]!.champ, 'histoire.niveaux');
  assert.deepEqual(ligne(m.db, 'aldara'), avant);
  assert.deepEqual(JSON.parse(ligne(m.db, 'aldara').etat_jeu), { pv_actuels: 3 });
  // a file that diverges inside the stored prefix is refused too
  const diverge = imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 7, histoire: hist('Aldara', { niveaux: [{ ...NIV1, des: [4, 4] }] }) })] });
  assert.equal(diverge.refus[0]?.champ, 'histoire.niveaux');
  // the file that adds one level
  const r2 = imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 7, histoire: hist('Aldara', { niveaux: [NIV1, NIV2] }) })] });
  assert.deepEqual(cpt(r2), { creees: 0, mises_a_jour: 1, inchangees: 0, refusees: 0 });
  const apres = ligne(m.db, 'aldara');
  assert.equal(apres.version, avant.version + 1);
  assert.equal(apres.etat_jeu, avant.etat_jeu);
  assert.equal(apres.version_jeu, avant.version_jeu);
  assert.equal(apres.compte_id, null);
  const ha = JSON.parse(apres.histoire);
  assert.equal(ha.niveaux.length, 2);
  assert.equal(ha.identite.portrait, 'portrait-garde');
  assert.equal(JSON.parse(apres.resultat).niveau ?? 2, 2);
  assert.equal(lireJournalPersonnage(m.db, A(m.antor), m.u1, id)[0]!.geste, 'import');
});

test("l'expérience ne baisse pas : refusée xp ; elle monte : mise à jour", () => {
  const m = monde();
  imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 5 })] });
  const bas = imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 4, credits: 99 })] });
  assert.equal(bas.refus[0]?.champ, 'xp');
  assert.equal(ligne(m.db, 'aldara').xp, 5);
  assert.equal(ligne(m.db, 'aldara').credits, 10);
  assert.deepEqual(cpt(imp(m, { personnages: [perso('aldara', 'Aldara', { xp: 6 })] })), { creees: 0, mises_a_jour: 1, inchangees: 0, refusees: 0 });
  assert.equal(ligne(m.db, 'aldara').xp, 6);
});

test('compétence inconnue : refusée avec la clé et un chemin, l’autre passe, rien du refusé', () => {
  const m = monde();
  const mauvais = perso('mauvais', 'Mauvais', { histoire: hist('Mauvais', { creation: { ...HIST_1.creation, loisir: 'inexistante' } }) });
  const r = imp(m, { personnages: [mauvais, perso('brann', 'Brann')] });
  assert.deepEqual(cpt(r), { creees: 1, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(r.refus[0]!.cle, 'mauvais');
  assert.match(r.refus[0]!.champ, /^histoire/);
  assert.ok(r.refus[0]!.raison.length > 0);
  assert.equal(ligne(m.db, 'mauvais'), undefined);
  assert.ok(ligne(m.db, 'brann'));
  assert.equal((m.db.prepare("SELECT COUNT(*) n FROM historique h JOIN swn_personnages p ON p.id = h.personnage_id WHERE p.cle = 'mauvais'").get() as any).n, 0);
});

test('forme refusée par élément : champ inconnu, clé de chiffres, doublon, xp négative, version 2, niveau avec des et pv', () => {
  const m = monde();
  const cas: [string, any, string][] = [
    ['x1', { ...perso('x1', 'A'), plus: 1 }, 'plus'],
    ['123', perso('123', 'A'), 'cle'],
    ['x3', perso('x3', 'A', { xp: -1 }), 'xp'],
    ['x4', perso('x4', 'A', { histoire: { ...hist('A'), version: 2 } }), 'histoire.version'],
    ['x5', perso('x5', 'A', { histoire: hist('A', { niveaux: [{ niveau: 1, des: [3], pv: 5 }] }) }), 'histoire.niveaux[0].pv'],
    ['x6', perso('x6', 'A', { histoire: hist('A', { equipement: [{ ligne: 1, id: 'sac' }], ligne_suivante: 1 }) }), 'histoire.ligne_suivante'],
    ['x7', perso('x7', 'A', { histoire: hist('A', { creation: { methode: 'import' } }) }), 'histoire.creation.instantane'],
    ['x8', perso('x8', 'A', { histoire: hist('A', { niveaux: Array.from({ length: 21 }, (_, i) => ({ niveau: i + 1 })) }) }), 'histoire.niveaux'],
    ['x9', perso('x9', 'A', { histoire: hist('A', { equipement: Array.from({ length: 201 }, (_, i) => ({ ligne: i, id: 'sac' })) }) }), 'histoire.equipement'],
  ];
  const r = imp(m, { personnages: cas.map((c) => c[1]) });
  assert.deepEqual(cpt(r), { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: cas.length });
  assert.deepEqual(r.refus.map((x) => [x.cle, x.champ]), cas.map((c) => [c[0], c[2]]));
  const d = imp(m, { personnages: [perso('dup', 'A'), perso('dup', 'A')] });
  assert.deepEqual(cpt(d), { creees: 1, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(nbPerso(m), 1);
});
const nbPerso = (m: ReturnType<typeof monde>) => (m.db.prepare('SELECT COUNT(*) n FROM swn_personnages').get() as any).n as number;

test('corps : 101 éléments, clé inconnue du corps, non-objet → invalide sans écriture ; vide accepté', () => {
  const m = monde();
  const trop = Array.from({ length: 101 }, (_, i) => perso(`p${i}`, 'A'));
  assert.equal(err(() => imp(m, { personnages: trop })).code, 'invalide');
  for (const mauvais of [null, [], { personnages: 'x' }, { personnages: [], autre: 1 }]) assert.equal(err(() => imp(m, mauvais)).code, 'invalide', JSON.stringify(mauvais));
  assert.equal(nbPerso(m), 0);
  const cent = Array.from({ length: 100 }, (_, i) => perso(`p${i}x`, 'A'));
  assert.equal(cpt(imp(m, { personnages: cent })).creees, 100);
  assert.deepEqual(cpt(imp(m, { personnages: [] })), { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 });
});

test('un compte devenu joueur reçoit refuse, rien écrit ni compté ; sans rôle : introuvable ; MJ en mode joueur : refuse', () => {
  const m = monde();
  const lot = lotDe(m);
  const avant = nbPerso(m);
  assert.equal(err(() => importerPersonnages(m.db, A(m.lea), m.u1, DEUX())).code, 'refuse');
  assert.equal(err(() => importerPersonnages(m.db, A(m.dan), m.u1, DEUX())).code, 'introuvable');
  assert.equal(err(() => importerPersonnages(m.db, { compteId: m.antor, modeJoueur: true }, m.u1, DEUX())).code, 'refuse');
  // refusal before any element, even for a body that would be invalid
  assert.equal(err(() => importerPersonnages(m.db, A(m.lea), m.u1, null)).code, 'refuse');
  assert.equal(nbPerso(m), avant);
  // a token whose account turned player
  m.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(m.antor, m.u1);
  assert.equal(err(() => importerPersonnagesParJeton(m.db, lot.jeton, lot.lotId, DEUX())).code, 'refuse');
  assert.equal(nbPerso(m), 0);
  assert.deepEqual(lireLot(m.db, lot.jeton, lot.lotId).compteurs.personnages, { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 });
});

function lotDe(m: ReturnType<typeof monde>) {
  (declarationPersonnages as any).importation ??= { natures: [{ nom: 'personnages', libelle: 'Personnage', libellePluriel: 'Personnages' }], appliquer: () => undefined };
  const { jeton } = creerJeton(m.db, m.antor, m.u1, { nom: 'essai', dureeJours: 7 });
  const j = { ...jeton, outils: ['swn/personnages'] };
  const { lot } = ouvrirLot(m.db, j, new Date(), 'swn/personnages');
  // The `importation` declaration of the tool is a later task: the batch is given the counters that declaration will give it.
  return { jeton: j, lotId: lot.lotId };
}

test('lot : compte créés, mis à jour, inchangés et refusés avec une entrée par refus ; lot clos : lot_clos ; lot d’un autre outil : invalide lot', () => {
  const m = monde();
  const { jeton, lotId } = lotDe(m);
  importerPersonnagesParJeton(m.db, jeton, null, { personnages: [perso('aldara', 'Aldara', { xp: 1 }), perso('brann', 'Brann')] });
  const mauvais = perso('mauvais', 'M', { histoire: hist('M', { classe: 'inexistante' }) });
  const r = importerPersonnagesParJeton(m.db, jeton, lotId, { personnages: [perso('aldara', 'Aldara', { xp: 2 }), perso('brann', 'Brann'), perso('cora', 'Cora'), mauvais] });
  assert.deepEqual(cpt(r), { creees: 1, mises_a_jour: 1, inchangees: 1, refusees: 1 });
  const lot = lireLot(m.db, jeton, lotId);
  assert.deepEqual(lot.compteurs.personnages, { creees: 1, mises_a_jour: 1, inchangees: 1, refusees: 1 });
  const entrees = lot.rapport.filter((x: any) => x.objet === 'personnages');
  assert.equal(entrees.length, 1);
  assert.equal(entrees[0]!.cle, 'mauvais');
  // a request refused as a whole counts nothing in the batch
  assert.equal(err(() => importerPersonnagesParJeton(m.db, jeton, lotId, { personnages: 'x' })).code, 'invalide');
  assert.deepEqual(lireLot(m.db, jeton, lotId).compteurs.personnages, { creees: 1, mises_a_jour: 1, inchangees: 1, refusees: 1 });
  // the journal lines of the batch carry its id
  assert.ok((m.db.prepare('SELECT COUNT(*) n FROM historique WHERE lot_id = ?').get(lotId) as any).n >= 1);
  cloreLot(m.db, jeton, lotId);
  const clos = err(() => importerPersonnagesParJeton(m.db, jeton, lotId, DEUX()));
  assert.equal(clos.code, 'conflit');
  assert.equal(clos.detail, 'lot_clos');
  // a batch of another tool
  const autre = { ...jeton, outils: ['swn/personnages', 'swn/vaisseaux'] };
  const { lot: l2 } = ouvrirLot(m.db, autre, new Date(), 'swn/vaisseaux');
  const e2 = err(() => importerPersonnagesParJeton(m.db, autre, l2.lotId, DEUX()));
  assert.equal(e2.code, 'invalide');
  assert.equal(e2.champ, 'lot');
});

test('lireHistoire / lireEtatJeu : bornes, valeurs ignorées, chemins', () => {
  const ok: any = lireHistoire({ version: 1, classe: 'guerrier', identite: { nom: ' N ', joueur: 'x', espece: 'x', monde: 'x', employeur: 'x', historique_libelle: 'x', portrait: 'p' } });
  assert.deepEqual(ok.histoire.identite, { nom: 'N' });
  assert.equal(ok.histoire.portrait, undefined);
  const e = (v: unknown): any => (lireHistoire(v) as any).erreur;
  assert.equal(e(null).chemin, 'histoire');
  assert.equal(e({ version: 2, classe: 'g', identite: { nom: 'a' } }).chemin, 'histoire.version');
  assert.equal(e({ version: 1, classe: 'g', identite: { nom: '' } }).chemin, 'histoire.identite.nom');
  assert.equal(e({ version: 1, classe: 'g', identite: { nom: 'a' }, niveaux: Array.from({ length: 21 }, () => ({})) }).chemin, 'histoire.niveaux');
  assert.equal((lireHistoire({ version: 1, classe: 'g', identite: { nom: 'a' }, niveaux: Array.from({ length: 20 }, () => ({})) }) as any).erreur, undefined);
  assert.equal(e({ version: 1, classe: 'g', identite: { nom: 'a' }, equipement: [{ ligne: 3, id: 'a' }], ligne_suivante: 3 }).chemin, 'histoire.ligne_suivante');
  assert.equal((lireHistoire({ version: 1, classe: 'g', identite: { nom: 'a' }, equipement: [{ ligne: 3, id: 'a' }], ligne_suivante: 4 }) as any).erreur, undefined);
  assert.equal(e({ version: 1, classe: 'g', identite: { nom: 'a' }, creation: { methode: 'import' } }).chemin, 'histoire.creation.instantane');
  const j = (v: unknown): any => (lireEtatJeu(v) as any);
  assert.deepEqual(j({ pv_actuels: 4, lignes: { 3: { etat: 'bord' } } }).jeu, { pv_actuels: 4, lignes: { 3: { etat: 'bord' } } });
  assert.equal(j({ pv_actuels: -1 }).erreur.chemin, 'etat_jeu.pv_actuels');
  assert.equal(j({ lignes: { 1: { etat: 'perdu' } } }).erreur.chemin, 'etat_jeu.lignes.1.etat');
  assert.equal(j([]).erreur.chemin, 'etat_jeu');
});

test('etat_jeu du fichier posé à la création', () => {
  const m = monde();
  imp(m, { personnages: [perso('aldara', 'Aldara', { etat_jeu: { pv_actuels: 2, tension: 1 } })] });
  assert.deepEqual(JSON.parse(ligne(m.db, 'aldara').etat_jeu), { pv_actuels: 2, tension: 1 });
});
