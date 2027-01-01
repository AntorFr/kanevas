// The manifest of a display (session model § 7.7): strict, read once, and what it keeps from the table.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  FICHIER_MANIFESTE, etatPourLaTable, lireManifeste, schemaDemandeArtefact, schemaFichierArtefact, schemaMessageArtefact,
} from './manifeste.js';

const manifeste = (plus: object = {}) => ({
  v: 1, nom: 'Tableau des scores', description: 'Le classement d\'une régate.', entree: 'index.html',
  reglages: { type: 'object', additionalProperties: false, properties: { titre: { type: 'string' } }, required: ['titre'] },
  etat: { type: 'object', additionalProperties: false,
    properties: { manche: { type: 'integer' }, classement: { type: 'array' }, solution: { type: 'string' } } },
  etat_depart: { manche: 1 }, reserve_mj: ['solution'], branchables: ['classement'], distance: false,
  ...plus,
});
const fautes = (brut: unknown): string[] => {
  const lu = lireManifeste(brut);
  return 'fautes' in lu ? lu.fautes : [];
};

test('un manifeste complet est lu tel quel ; le plus petit n\'a que sa version, son nom et son entrée', () => {
  assert.equal(FICHIER_MANIFESTE, 'manifeste.json');
  assert.deepEqual(lireManifeste(manifeste()), { manifeste: manifeste() });
  assert.deepEqual(lireManifeste({ v: 1, nom: 'Carte', entree: 'vue/index.html' }), { manifeste: { v: 1, nom: 'Carte', entree: 'vue/index.html' } });
});

test('un champ inconnu, une version autre ou un champ requis absent sont refusés', () => {
  assert.equal(fautes(manifeste({ auteur: 'x' })).length, 1);
  assert.equal(fautes(manifeste({ v: 2 })).length, 1);
  assert.equal(fautes({ v: 1, nom: 'Carte' }).length, 1);
  assert.equal(fautes({ v: 1, entree: 'index.html' }).length, 1);
  assert.equal(fautes(null).length, 1);
});

test('l\'entrée est un chemin dans l\'archive, jamais au-dessus ni absolu', () => {
  for (const entree of ['../index.html', '/index.html', 'vue/../../x.html', './index.html', 'vue//index.html', 'vue\\index.html', '']) {
    assert.ok(fautes(manifeste({ entree })).length >= 1, entree);
  }
  for (const entree of ['index.html', 'vue/index.html', 'a/b/c.html']) assert.deepEqual(fautes(manifeste({ entree })), [], entree);
});

test('réglages et état sont des objets fermés : un schéma ouvert est refusé', () => {
  assert.ok(fautes(manifeste({ etat: { type: 'object', properties: {} } })).length >= 1, 'sans additionalProperties: false');
  assert.ok(fautes(manifeste({ etat: { type: 'object', additionalProperties: true, properties: {} } })).length >= 1);
  assert.ok(fautes(manifeste({ reglages: { type: 'array', additionalProperties: false, properties: {} } })).length >= 1);
});

test('état de départ, réserve du MJ et branchables ne nomment que des champs de l\'état', () => {
  assert.deepEqual(fautes(manifeste({ etat_depart: { tour: 1 } })), ['etat_depart.tour: not a field of the state']);
  assert.deepEqual(fautes(manifeste({ reserve_mj: ['secret'] })), ['reserve_mj: « secret » is not a field of the state']);
  assert.deepEqual(fautes(manifeste({ branchables: ['rang'] })), ['branchables: « rang » is not a field of the state']);
  const { etat: _etat, ...sansEtat } = manifeste();
  assert.equal(fautes(sansEtat).length, 3, 'sans schéma d\'état, aucun champ n\'existe');
});

test('l\'état pour la table perd les champs réservés au MJ, et rien d\'autre', () => {
  const lu = lireManifeste(manifeste());
  assert.ok('manifeste' in lu);
  const etat = { manche: 2, classement: ['a', 'b'], solution: 'bleu' };
  assert.deepEqual(etatPourLaTable(lu.manifeste, etat), { manche: 2, classement: ['a', 'b'] });
  assert.deepEqual(etat, { manche: 2, classement: ['a', 'b'], solution: 'bleu' }, 'l\'état du MJ n\'est pas touché');
  assert.deepEqual(etatPourLaTable({ v: 1, nom: 'Carte', entree: 'index.html' }, etat), etat);
});

test('un fichier de l\'archive, le message vers le cadre et la demande du cadre ont leur forme stricte', () => {
  const fichier = { chemin: 'index.html', sha256: 'a'.repeat(64), taille: 1200, type: 'text/html' };
  assert.equal(schemaFichierArtefact.safeParse(fichier).success, true);
  assert.equal(schemaFichierArtefact.safeParse({ ...fichier, sha256: 'A'.repeat(64) }).success, false);
  const message = { type: 'kanevas.artefact', v: 1, pour: 'table', reglages: { titre: 'Régate' }, etat: { manche: 2 } };
  assert.equal(schemaMessageArtefact.safeParse(message).success, true);
  assert.equal(schemaMessageArtefact.safeParse({ ...message, pour: 'joueur' }).success, false);
  assert.equal(schemaMessageArtefact.safeParse({ ...message, jeton: 'x' }).success, false);
  assert.equal(schemaDemandeArtefact.safeParse({ type: 'kanevas.artefact.demande', etat: { manche: 3 } }).success, true);
  assert.equal(schemaDemandeArtefact.safeParse({ type: 'kanevas.artefact.demande', etat: {}, commande: 'x' }).success, false);
});
