// The adaptors of the characters for the session of play (session model § 4.2, § 10.2), on an invented universe.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre, retirerMembre } = await import('../membres.js');
const { appliquerCatalogue } = await import('../catalogues.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { poserActivation } = await import('../outils.js');
const { poserModules } = await import('../../outils/registre.js');
const { TOUS_LES_MODULES } = await import('../../outils/modules.js');
const P = await import('./personnages.js');
const T = await import('./table-personnages.js');
const { modulePj, ficheDeSeance } = await import('../../outils/swn/seance/pj.js');

poserModules(TOUS_LES_MODULES);

const ICI = dirname(fileURLToPath(import.meta.url));
const exemple = (nom: string) => JSON.parse(readFileSync(join(ICI, '../../outils/swn/exemples', nom), 'utf8'));
const MAELLE = exemple('personnages-essai.json').personnages[0];
const ORSOLYA = exemple('personnages-essai.json').personnages[1];

/** « antor » leads the universe, « lea » plays Maëlle, « bob » plays nobody; « carl » leads another universe. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const compte = (nom: string) => assurerCompte(db, nom).id;
  const [antor, lea, bob, carl] = ['antor', 'lea', 'bob', 'carl'].map(compte) as [number, number, number, number];
  const u = creerUnivers(db, antor, { nom: 'Essai' }).id;
  const ailleurs = creerUnivers(db, carl, { nom: 'Ailleurs' }).id;
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  ajouterMembre(db, antor, u, 'bob', 'joueur');
  const systeme = creerEtRattacherSysteme(db, antor, u, { nom: 'Règles d’essai' }).id;
  poserActivation(db, antor, { niveau: 'systeme', id: systeme }, 'swn/personnages', true);
  appliquerCatalogue(db, { compteId: antor }, { niveau: 'univers', id: u }, 'swn/personnages', exemple('catalogue-essai-personnages.json'));
  const poser = (p: any, compteId: number | null) => P.poserPersonnage(db, { compteId: antor }, u,
    { cle: p.cle, nom: p.histoire.identite.nom, histoire: p.histoire, etat_jeu: p.etat_jeu, xp: p.xp, credits: p.credits, compteId }).id;
  const maelle = poser(MAELLE, lea);
  const orsolya = poser(ORSOLYA, null);
  return { db, antor, lea, bob, carl, u, ailleurs, maelle, orsolya };
}
const codeDe = (fn: () => unknown): string => { try { fn(); } catch (e) { return (e as { code: string }).code; } return assert.fail('aucune erreur levée'); };

test('l\'amorce porte l\'histoire, les colonnes, l\'état de jeu tel qu\'il est rangé et les deux versions', () => {
  const m = monde();
  const a = T.amorcerPersonnage(m.db, { compteId: m.antor }, m.u, 'maelle-d-essai');
  assert.deepEqual({ ...a.source, catalogue: '', reglages: '' }, { outil: 'swn/personnages', cle: 'maelle-d-essai', id: m.maelle, version: 1, version_jeu: 1, catalogue: '', reglages: '' });
  assert.equal(a.source.catalogue, P.versionsDe(m.db, m.u).catalogue);
  assert.equal(a.source.reglages, P.versionsDe(m.db, m.u).reglages);
  assert.deepEqual([a.xp, a.credits, a.libre], [7, 120, false]);
  assert.deepEqual(a.jeu, { pv_actuels: 9, lignes: { 1: { charges_restantes: 6 } } }, 'rien n\'est déplié ici : c\'est le module qui le fait');
  assert.deepEqual(a.histoire.equipement, MAELLE.histoire.equipement);
  assert.ok(!('xp' in a.histoire) && !('credits' in a.histoire));
});

test('l\'amorce et le contexte suffisent au module : la fiche en séance est celle que montre l\'outil', () => {
  const m = monde();
  const ctx = { personnages: T.descendrePersonnages(m.db, { compteId: m.antor }, m.u) };
  for (const [cle, id] of [['maelle-d-essai', m.maelle], ['orsolya-d-essai', m.orsolya]] as const) {
    const etat = modulePj.vide(JSON.parse(JSON.stringify(T.amorcerPersonnage(m.db, { compteId: m.antor }, m.u, cle))), ctx);
    assert.ok('etat' in modulePj.valider(etat, ctx));
    assert.deepEqual(ficheDeSeance(etat, ctx), P.lirePersonnage(m.db, { compteId: m.antor }, m.u, id).fiche);
  }
});

test('un état de jeu écrit depuis l\'outil se retrouve dans l\'amorce suivante, avec sa version', () => {
  const m = monde();
  P.jouerPersonnage(m.db, { compteId: m.lea }, m.u, m.maelle, { version_jeu: 1, etat_jeu: { pv_actuels: 4 } });
  const a = T.amorcerPersonnage(m.db, { compteId: m.antor }, m.u, 'maelle-d-essai');
  assert.deepEqual(a.jeu, { pv_actuels: 4 });
  assert.equal(a.source.version_jeu, 2);
});

test('les droits sont ceux de l\'outil : illisible et inconnu font la même réponse', () => {
  const m = monde();
  const lire = (compteId: number, cle: string, u = m.u, modeJoueur = false) => () => T.amorcerPersonnage(m.db, { compteId, modeJoueur }, u, cle);
  assert.equal(lire(m.lea, 'maelle-d-essai')().source.id, m.maelle);
  for (const refus of [
    lire(m.lea, 'orsolya-d-essai'), lire(m.bob, 'maelle-d-essai'), lire(m.carl, 'maelle-d-essai'), lire(m.antor, 'maelle-d-essai', m.u, true),
    lire(m.antor, 'personne'), lire(m.carl, 'maelle-d-essai', m.ailleurs),
  ]) assert.equal(codeDe(refus), 'introuvable');
});

test('la réserve : tous les personnages pour le MJ, les siens pour un joueur', () => {
  const m = monde();
  const pour = (compteId: number, modeJoueur = false) => T.reservePersonnages(m.db, { compteId, modeJoueur }, m.u);
  assert.deepEqual(pour(m.antor).map((r) => [r.genre, r.source, r.nom]), [['swn/pj', 'maelle-d-essai', 'Maëlle d\'essai'], ['swn/pj', 'orsolya-d-essai', 'Orsolya d\'essai']]);
  assert.deepEqual(pour(m.antor)[0]!.amorce, T.amorcerPersonnage(m.db, { compteId: m.antor }, m.u, 'maelle-d-essai'));
  assert.deepEqual(pour(m.lea).map((r) => r.source), ['maelle-d-essai']);
  assert.deepEqual(pour(m.antor, true), []);
});

test('ce qu\'un compte tient suit le lien de l\'outil, relu à chaque fois', () => {
  const m = monde();
  const lies = (c: number) => T.personnagesLies(m.db, m.u, c).map((x) => `${x.genre} ${x.source}`);
  assert.deepEqual(lies(m.lea), ['swn/pj maelle-d-essai']);
  assert.deepEqual([lies(m.bob), lies(m.antor), lies(m.carl)], [[], [], []], 'le MJ ne tient pas toute la table');
  P.lierJoueur(m.db, { compteId: m.antor }, m.u, m.maelle, m.bob);
  assert.deepEqual([lies(m.lea), lies(m.bob)], [[], ['swn/pj maelle-d-essai']]);
  P.lierJoueur(m.db, { compteId: m.antor }, m.u, m.orsolya, m.antor);
  assert.deepEqual(lies(m.antor), ['swn/pj orsolya-d-essai']);
  retirerMembre(m.db, m.antor, m.u, m.bob);
  assert.deepEqual(lies(m.bob), []);
});

test('l\'adaptateur ne lit la base que par l\'outil Personnages, et aucun fichier du socle ne l\'importe', () => {
  const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code(join(ICI, 'table-personnages.ts')), /\.prepare\(|\bSELECT\b|\bINSERT\b|\bUPDATE\b|roleDe|vueMJ/);
  // Whatever is not of the module `swn` reaches it through the contribution of the tool, never by its name.
  const src = join(ICI, '../..');
  const deSwn = (f: string) => f.startsWith(join('services', 'swn')) || f.startsWith(join('outils', 'swn'));
  const fichiers = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !deSwn(f));
  assert.ok(fichiers.includes(join('outils', 'table', 'seance', 'appliquer.ts')), 'le socle est là');
  assert.deepEqual(fichiers.filter((f) => /table-personnages|swn\/seance\/pj/.test(code(join(src, f)))), []);
});
