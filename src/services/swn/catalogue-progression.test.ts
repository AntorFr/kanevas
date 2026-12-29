// The level progression as an entry of the catalogue (AD-personnages-17, AD-personnages-progression-1 to 4), through the real
// services: what its import accepts, what a character says without it, which writes it holds back. Every figure is the invented one of the trial.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { poserModules } = await import('../../outils/registre.js');
const { swn } = await import('../../outils/swn/index.js');
poserModules([swn]);
const { migrate, openDb } = await import('../../db/db.js');
const { appliquerCatalogue, lireCatalogue, masquerElement, previsualiserCatalogue } = await import('../catalogues.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre } = await import('../membres.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { resumeProgression } = await import('./catalogue-personnages.js');
const { importerPersonnages } = await import('./import-personnages.js');
const P = await import('./personnages.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const OUTIL = 'swn/personnages';
const PHRASE = "La progression n'est pas au catalogue.";
const lireJson = (nom: string) => JSON.parse(readFileSync(`src/outils/swn/exemples/${nom}`, 'utf8'));
const FICHIER = () => lireJson('catalogue-essai-personnages.json');
const PERSONNAGES = () => lireJson('personnages-essai.json');
const err = (fn: () => unknown) => {
  try { fn(); } catch (x: any) { return x as { code: string; message: string; detail?: string }; }
  return assert.fail('aucune erreur levée');
};

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id, lea = assurerCompte(db, 'lea').id;
  const u = creerUnivers(db, antor, { nom: 'Essai' }).id;
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  const sys = creerEtRattacherSysteme(db, antor, u, { nom: 'Règles d’essai' }).id;
  const mj = { compteId: antor, modeJoueur: false };
  const importer = (fichier: unknown, niveau: 'systeme' | 'univers' = 'systeme') =>
    appliquerCatalogue(db, mj, { niveau, id: niveau === 'systeme' ? sys : u }, OUTIL, fichier);
  const lignes = () => db.prepare('SELECT * FROM swn_personnages ORDER BY id').all() as any[];
  return { db, antor, lea, u, sys, mj, importer, lignes };
}
/** The whole trial, its two characters filed, then the progression taken away. */
function mondeSansProgression() {
  const m = monde();
  m.importer(FICHIER());
  assert.equal((importerPersonnages(m.db, m.mj, m.u, PERSONNAGES()) as any).natures.personnages.creees, 2);
  m.db.prepare('DELETE FROM swn_catalogue_progression').run();
  return m;
}

describe('import de la progression', () => {
  test('la progression entre avec les huit autres natures ; rejouée, elle est inchangée et aucune version ne bouge', () => {
    const m = monde();
    const r = m.importer(FICHIER());
    assert.deepEqual(r.refus, []);
    assert.deepEqual(r.natures.progression, { ajoutes: 1, modifies: 0, inchanges: 0, refuses: 0 });
    assert.deepEqual(m.importer(FICHIER()).natures.progression, { ajoutes: 0, modifies: 0, inchanges: 1, refuses: 0 });
    assert.equal((m.db.prepare('SELECT version FROM swn_catalogue_progression').get() as any).version, 1);
  });

  const cas: [string, (e: any) => void, string, RegExp][] = [
    ['une autre clé', (e) => { e.cle = 'ma-progression'; }, 'cle', /« progression »/],
    ['un champ de trop', (e) => { e.donnees.bonus = 1; }, 'donnees', /./],
    ['la table d’expérience absente', (e) => { delete e.donnees.table_xp; }, 'donnees.table_xp', /./],
    ['la table d’expérience vide', (e) => { e.donnees.table_xp = []; }, 'donnees.table_xp', /./],
    ['un trou dans les niveaux', (e) => { e.donnees.table_xp.splice(3, 1); }, 'donnees.table_xp', /sans trou/],
    ['un premier niveau qui ne part pas de 0', (e) => { e.donnees.table_xp[0].xp = 1; }, 'donnees.table_xp', /part de 0/],
    ['une expérience qui ne monte pas', (e) => { e.donnees.table_xp[2].xp = e.donnees.table_xp[1].xp; }, 'donnees.table_xp', /monte à chaque niveau/],
    ['un palier nul', (e) => { e.donnees.xp_par_niveau_suivant = 0; }, 'donnees.xp_par_niveau_suivant', /./],
    ['un trou dans les coûts de compétence', (e) => { e.donnees.cout_competence.shift(); }, 'donnees.cout_competence', /à partir de 0/],
    ['un trou dans les coûts d’attribut', (e) => { e.donnees.cout_attribut_table.shift(); }, 'donnees.cout_attribut_table', /à partir de 1/],
    ['des niveaux de talent en désordre', (e) => { e.donnees.niveaux_talents = [4, 2]; }, 'donnees.niveaux_talents', /dans l'ordre/],
    ['un talent au niveau 1', (e) => { e.donnees.niveaux_talents = [1, 2]; }, 'donnees.niveaux_talents', /de 2 à 20/],
  ];
  for (const [quoi, casser, champ, raison] of cas) {
    test(`refusée sur son champ : ${quoi} ; le reste du fichier passe`, () => {
      const m = monde(), f = FICHIER();
      casser(f.progression[0]);
      const r = m.importer(f);
      assert.equal(r.refus.length, 1, JSON.stringify(r.refus));
      assert.equal(r.refus[0]!.nature, 'progression');
      assert.ok(r.refus[0]!.champ === champ || r.refus[0]!.champ.startsWith(`${champ}.`), r.refus[0]!.champ);
      assert.match(r.refus[0]!.raison, raison);
      assert.equal((m.db.prepare('SELECT COUNT(*) n FROM swn_catalogue_progression').get() as any).n, 0);
      assert.ok(r.natures.competences!.ajoutes > 0);
    });
  }
  test('sans aucun niveau de talent, elle est acceptée', () => {
    const m = monde(), f = FICHIER();
    f.progression[0].donnees.niveaux_talents = [];
    assert.deepEqual(m.importer(f).refus, []);
  });
  test('l’aperçu dit les mêmes refus et n’écrit rien', () => {
    const m = monde(), f = FICHIER();
    f.progression[0].cle = 'autre';
    assert.equal(previsualiserCatalogue(m.db, m.mj, { niveau: 'systeme', id: m.sys }, OUTIL, f).refus[0]!.champ, 'cle');
    assert.equal((m.db.prepare('SELECT COUNT(*) n FROM swn_catalogue_competences').get() as any).n, 0);
  });
  test('sa ligne au catalogue se lit en français', () => {
    const p = FICHIER().progression[0].donnees;
    assert.equal(resumeProgression(p), 'niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9');
    assert.equal(resumeProgression({ ...p, niveaux_talents: [3] }), 'niveaux 1 à 10 · talent au niveau 3');
    assert.equal(resumeProgression({ ...p, niveaux_talents: [], table_xp: [{ niveau: 1, xp: 0 }] }), 'niveau 1 · aucun talent');
    const m = monde();
    m.importer(FICHIER());
    const page = lireCatalogue(m.db, m.mj, { niveau: 'systeme', id: m.sys }, OUTIL, { nature: 'progression' });
    assert.deepEqual(page.elements.map((e: any) => [e.cle, e.nom, e.resume]), [['progression', "Progression d'essai", 'niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9']]);
  });
});

describe('un catalogue renvoyé à l’identique', () => {
  /** The same value with the keys of every object in the other order. */
  const retourner = (v: any): any => (Array.isArray(v) ? v.map(retourner)
    : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, retourner(x)])) : v);
  test('les clés dans un autre ordre : tout est inchangé, et la version de chaque ligne aussi', () => {
    const m = monde();
    const f = FICHIER();
    for (const nature of ['competences', 'talents', 'equipement']) f[nature][0] = { ...f[nature][0], resume: 'Un résumé.', description: 'Une description.', source: 'Essai' };
    m.importer(f);
    const natures = Object.keys(m.importer(f).natures);
    assert.equal(natures.length, 9);
    const versions = () => natures.map((n) => m.db.prepare(`SELECT cle, version, donnees FROM swn_catalogue_${n} ORDER BY cle`).all());
    const avant = versions();
    const r = m.importer(retourner(f));
    for (const n of natures) assert.deepEqual([r.natures[n]!.ajoutes, r.natures[n]!.modifies, r.natures[n]!.refuses], [0, 0, 0], n);
    assert.deepEqual(versions(), avant);
    assert.ok(avant.flat().every((l: any) => l.version === 1), 'aucune version n’a monté depuis la première écriture');
  });
  test('une vraie différence reste une modification', () => {
    const m = monde(), f = FICHIER();
    m.importer(f);
    f.progression[0].donnees.xp_par_niveau_suivant += 1;
    assert.equal(m.importer(f).natures.progression!.modifies, 1);
    assert.equal((m.db.prepare('SELECT version FROM swn_catalogue_progression').get() as any).version, 2);
  });
});

describe('sans progression', () => {
  test('la lecture répond, dit ce qui manque et garde le nom ; avec elle, rien ne manque', () => {
    const m = mondeSansProgression();
    const id = m.lignes()[0].id;
    const vue = P.lirePersonnage(m.db, m.mj, m.u, id);
    assert.equal(vue.manque, 'progression');
    assert.deepEqual([vue.fiche, vue.non_apprises], [{}, []]);
    assert.deepEqual(vue.erreurs, [PHRASE]);
    assert.equal(vue.nom, "Maëlle d'essai");
    m.importer(FICHIER());
    const apres = P.lirePersonnage(m.db, m.mj, m.u, id);
    assert.equal(apres.manque, undefined);
    assert.equal(apres.fiche.niveau, 2);
    assert.deepEqual(apres.erreurs, []);
  });
  test('la liste répond encore', () => {
    const m = mondeSansProgression();
    assert.equal(P.listerPersonnages(m.db, m.mj, m.u).personnages.length, 2);
  });

  const ecritures: [string, (m: ReturnType<typeof monde>, l: any) => unknown][] = [
    ['l’état de jeu', (m, l) => P.jouerPersonnage(m.db, m.mj, m.u, l.id, { version_jeu: l.version_jeu, etat_jeu: { pv_actuels: 3 } })],
    ['l’expérience', (m, l) => P.donnerXp(m.db, m.mj, m.u, l.id, { ajout: 1, version: l.version })],
    ['le mode libre', (m, l) => P.poserLibre(m.db, m.mj, m.u, l.id, { libre: true, version: l.version })],
    ['l’identité', (m, l) => P.changerIdentite(m.db, m.mj, m.u, l.id, { nom: 'Autre', version: l.version })],
  ];
  for (const [quoi, ecrire] of ecritures) {
    test(`${quoi} : refus « progression_absente », rien n’est écrit ; la même écriture passe quand elle revient`, () => {
      const m = mondeSansProgression();
      const avant = m.lignes();
      const e = err(() => ecrire(m, avant[0]));
      assert.deepEqual([e.code, e.detail, e.message], ['invalide', 'progression_absente', PHRASE]);
      assert.deepEqual(m.lignes(), avant);
      m.importer(FICHIER());
      ecrire(m, avant[0]);
      assert.notDeepEqual(m.lignes()[0], avant[0]);
    });
  }
  test('lier un joueur ne calcule rien : le geste reste permis', () => {
    const m = mondeSansProgression();
    const l = m.lignes()[0];
    P.lierJoueur(m.db, m.mj, m.u, l.id, m.lea);
    assert.deepEqual([m.lignes()[0].compte_id, m.lignes()[0].resultat], [m.lea, l.resultat]);
  });
  test('importer des personnages : chacun refusé sur son histoire, aucun créé', () => {
    const m = monde(), f = FICHIER();
    delete f.progression;
    m.importer(f);
    const r = importerPersonnages(m.db, m.mj, m.u, PERSONNAGES()) as any;
    assert.equal(r.natures.personnages.refusees, 2);
    for (const x of r.refus) { assert.equal(x.champ, 'histoire'); assert.match(x.raison, /La progression n'est pas au catalogue/); }
    assert.equal(m.lignes().length, 0);
  });
});

describe('progression remplacée ou masquée dans l’univers', () => {
  test('celle de l’univers passe avant celle du système', () => {
    const m = monde();
    m.importer(FICHIER());
    importerPersonnages(m.db, m.mj, m.u, PERSONNAGES());
    const f = FICHIER();
    const seule = { version: f.version, catalogue: f.catalogue, progression: f.progression };
    seule.progression[0].donnees.table_xp = [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 7 }, { niveau: 3, xp: 90 }];
    const id = m.lignes()[0].id;
    const avant = P.lirePersonnage(m.db, m.mj, m.u, id).fiche.xp_prochain;
    assert.deepEqual(m.importer(seule, 'univers').refus, []);
    assert.equal(P.lirePersonnage(m.db, m.mj, m.u, id).fiche.xp_prochain, 90);
    assert.notEqual(avant, 90);
  });
  test('masquée, elle compte encore et part toujours dans le catalogue résolu, joueur compris ; un talent masqué, non', () => {
    const m = monde();
    m.importer(FICHIER());
    importerPersonnages(m.db, m.mj, m.u, PERSONNAGES());
    const f = FICHIER();
    m.importer({ version: f.version, catalogue: f.catalogue, progression: f.progression, talents: [f.talents[0]] }, 'univers');
    masquerElement(m.db, m.mj, m.u, OUTIL, 'progression', 'progression', { masque: true, version: 1 });
    masquerElement(m.db, m.mj, m.u, OUTIL, 'talents', f.talents[0].cle, { masque: true, version: 1 });
    const vu = P.catalogueDe(m.db, { compteId: m.lea, modeJoueur: false }, m.u);
    assert.deepEqual(vu.natures.progression!.map((e) => e.donnees), [f.progression[0].donnees]);
    assert.ok(!vu.natures.talents!.some((e) => e.cle === f.talents[0].cle));
    assert.equal(P.lirePersonnage(m.db, m.mj, m.u, m.lignes()[0].id).manque, undefined);
  });
});
