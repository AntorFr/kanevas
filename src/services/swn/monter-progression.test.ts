// A level action without a level progression is refused and writes nothing (AD-personnages-progression-2, 3).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { poserModules } = await import('../../outils/registre.js');
const { swn } = await import('../../outils/swn/index.js');
poserModules([swn]);
const { migrate, openDb } = await import('../../db/db.js');
const { appliquerCatalogue } = await import('../catalogues.js');
const { assurerCompte } = await import('../comptes.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { importerPersonnages } = await import('./import-personnages.js');
const P = await import('./personnages.js');
const { appliquerAction, SANS_PROGRESSION } = await import('../../outils/swn/personnages/index.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const lireJson = (nom: string) => JSON.parse(readFileSync(`src/outils/swn/exemples/${nom}`, 'utf8'));

test('module : toute action est refusée, avec la phrase', () => {
  const { catalogue: _c, version, progression: _p, ...natures } = lireJson('catalogue-essai-personnages.json');
  const histoire = { classe: natures.classes[0].cle, niveaux: [] };
  for (const geste of ['passer_niveau', 'annuler_niveau'] as const) {
    const r = appliquerAction(histoire as any, { geste }, { catalogue: { version, natures }, xp: 0, libre: true });
    assert.deepEqual(r, { refus: { code: 'action_refusee', raison: SANS_PROGRESSION } }, geste);
  }
});

test('route des actions : refus « progression_absente », rien n’est écrit ; la même action passe quand elle revient', () => {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const u = creerUnivers(db, antor, { nom: 'Essai' }).id;
  const sys = creerEtRattacherSysteme(db, antor, u, { nom: 'Règles d’essai' }).id;
  const mj = { compteId: antor, modeJoueur: false };
  const importer = () => appliquerCatalogue(db, mj, { niveau: 'systeme', id: sys }, 'swn/personnages', lireJson('catalogue-essai-personnages.json'));
  importer();
  importerPersonnages(db, mj, u, lireJson('personnages-essai.json'));
  db.prepare('DELETE FROM swn_catalogue_progression').run();
  const lignes = () => db.prepare('SELECT * FROM swn_personnages ORDER BY id').all() as any[];
  const [avant] = lignes();
  const agir = () => P.agirPersonnage(db, mj, u, avant.id, { action: { geste: 'passer_niveau' }, version: avant.version });
  // « Modification libre » is what lets the passing through once the progression is back.
  db.prepare('UPDATE swn_personnages SET libre = 1 WHERE id = ?').run(avant.id);
  const posee = lignes();
  assert.throws(agir, (e: any) => e.code === 'invalide' && e.detail === 'progression_absente' && e.message === SANS_PROGRESSION);
  assert.deepEqual(lignes(), posee);
  // A choice naming an element is refused for the same reason, not as an unknown element.
  assert.throws(() => P.agirPersonnage(db, mj, u, avant.id, { action: { geste: 'choisir_talent', id: 'inconnu' }, version: avant.version }),
    (e: any) => e.detail === 'progression_absente');
  importer();
  agir();
  assert.equal(lignes()[0].version, avant.version + 1);
});
