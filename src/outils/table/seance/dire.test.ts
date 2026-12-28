// The sentences of the journal (session model § 3.8), made at reading time from a template and its data.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { direFil, direSocle, jetComplet, phrase } from './dire.js';
import { COMMANDES_SOCLE, type Jet } from './entree.js';

const noms = { 'pj.a': 'Ada', k7f2qd00: 'Ada', 'pj.b': 'Bo' };

test('chaque sorte du socle a sa phrase', () => {
  for (const nom of COMMANDES_SOCLE) {
    const s = direSocle({ modele: `socle.${nom}`, donnees: nom === 'corriger' ? { espace: 'fil', chemin: '/compteurs/air/valeur', valeur: 2 } : {} }, {});
    assert.ok(s !== `socle.${nom}` && s.length > 5 && !/undefined|null|NaN|\[object/.test(s), `${nom} : ${s}`);
  }
});

test('un modèle inconnu, ou celui d\'un objet nu, donne son propre nom', () => {
  assert.equal(direFil({ modele: 'fil.demain', donnees: {} }, {}), 'fil.demain');
  assert.equal(direFil({ modele: 'constructor', donnees: {} }, {}), 'constructor');
});

test('la même phrase sert au MJ par la clé et au joueur par le nom public, et se passe d\'un nom inconnu', () => {
  const jet = { libelle: 'Réparation', total: 10 };
  assert.equal(direFil({ modele: 'fil.jet_cite', donnees: { qui: 'pj.a', ...jet, seuil: 8 } }, noms), 'Ada, Réparation : 10 (seuil 8).');
  assert.equal(direFil({ modele: 'fil.jet', donnees: { libelle: 'Réparation', jet: { des: null, total: 10, source: 'table', sujet: 'k7f2qd00' } } }, noms), 'Ada, Réparation : 10 à la table.');
  assert.equal(direFil({ modele: 'fil.jet_cite', donnees: { qui: 'pj.inconnu', ...jet } }, noms), 'Réparation : 10.');
  assert.equal(direFil({ modele: 'fil.trouvaille', donnees: { nom: 'Une carte grise', par: null } }, noms), 'Trouvé : Une carte grise.');
  assert.equal(direFil({ modele: 'fil.compteur', donnees: { nom: 'Air', delta: -1 } }, noms), 'Air : −1.');
});

test('annuler et rétablir redisent ce qu\'ils visent, quel que soit le module', () => {
  const vise = { sorte: 'table/fil:compteur', dit: { modele: 'fil.compteur', donnees: { nom: 'Air', delta: 1 } } };
  const annule = { modele: 'socle.annuler', donnees: { cible: 'srv.3', ...vise } };
  assert.equal(direSocle(annule, noms), 'Annulé : « Air : +1. »');
  assert.equal(direSocle({ modele: 'socle.retablir', donnees: { cible: 'srv.4', sorte: 'table/socle:annuler', dit: annule } }, noms), 'Rétabli : « Annulé : « Air : +1. » »');
  const ailleurs = { modele: 'socle.annuler', donnees: { cible: 'srv.3', sorte: 'essai/duel:frapper', dit: { modele: 'essai.duel.frapper', donnees: {} } } };
  assert.equal(direSocle(ailleurs, noms), 'Annulé : un geste.');
  assert.equal(direSocle(ailleurs, noms, (m) => (m === 'essai/duel' ? () => 'Bo frappe.' : undefined)), 'Annulé : « Bo frappe. »');
});

test('un module qui lève en disant ne coupe pas la lecture du journal', () => {
  const e = { sorte: 'essai/duel:frapper', dit: { modele: 'x', donnees: {} } };
  assert.equal(phrase(e, {}, () => () => { throw new Error('panne'); }), null);
  assert.equal(phrase({ sorte: 'table/fil:noter' }, {}), null);
});

test('un jet complété : le dernier total dit l\'emporte, un bonus seul s\'ajoute', () => {
  const j: Jet = { cle: 'reparation', des: null, bonus: 1, total: 9, source: 'app', seuil: 8 };
  assert.deepEqual(jetComplet(j, []), j);
  assert.deepEqual(jetComplet(j, [{ cle: 'complement', source: 'table', bonus: 2 }]), { ...j, bonus: 3, total: 11 });
  assert.equal(jetComplet(j, [{ cle: 'complement', source: 'table', bonus: 2 }, { cle: 'complement', source: 'table', total: 15 }]).total, 15);
  assert.equal(jetComplet({ ...j, total: null }, [{ cle: 'complement', source: 'table', bonus: 2 }]).total, null);
});
