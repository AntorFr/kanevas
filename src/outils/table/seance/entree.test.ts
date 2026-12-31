// The envelope of a journal entry (session model § 3.1, § 3.2) and its public part (§ 3.7).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import { schemaEcart } from './ecarts.js';
import {
  ANNULABLES, ANNULABLES_IMPOSES, CLE_PARTICIPANT_MAX, COMMANDES_FIL, COMMANDES_SOCLE, ID_SCHEMA_ENTREE, MOTIF_FORMULE,
  MOTIF_ID_ENTREE, MOTIF_SORTE, SORTE_ILLISIBLE, schemaCleParticipant, schemaEntree, schemaJetPublic, schemaJsonEntree,
  schemaOu, schemaPartPublique, schemaPartRecue, schemaPid,
} from './entree.js';

const entree = (plus: object = {}) => ({
  v: 1, id: 'a7.12', le: '2031-03-04T20:15:00.000Z', sorte: 'essai/duel:tirer', forme: 1, regles: 1,
  acteur: { compte: 7, role: 'mj', porte: 'app' }, ou: { soiree: 1, scene: 'quai', episode: 'duel-du-quai' },
  donnees: { de: 'g.vigiles-a', sur: 'j.antor' },
  jets: [{ cle: 'toucher', formule: '1d20+2', des: [{ faces: 20, valeur: 14, garde: true }], bonus: 2, total: 16, source: 'app',
    sujet: 'g.vigiles-a', seuil: 15 }],
  cles: ['a1b2c3d4'],
  ecarts: [{ espace: 'j.antor', chemin: '/vie', g: 'nombre', delta: -4, bornes: [0, { chemin: '/vie_max' }] }],
  dit: { modele: 'essai.duel.touche', donnees: { de: 'g.vigiles-a', sur: 'j.antor', perdu: 4 } },
  vues: { 'g.vigiles-a': 'silhouette' },
  mesures: [{ nom: 'essai.vie_perdue', valeur: 4, sujet: 'g.vigiles-a', cible: 'j.antor', ecart: 0 }],
  durables: [{ n: 1, participant: 'j.antor', forme: 1, action: { perd: 'sa lampe' } }],
  ordres: [{ genre: 'son', donnees: { son: 'coup-sourd' } }],
  annulable: 'toujours',
  ...plus,
});

test('une entrée complète passe le zod, et une entrée réduite au requis aussi', () => {
  assert.deepEqual(schemaEntree.parse(entree()), entree());
  const { ou: _ou, jets: _jets, cles: _cles, dit: _dit, vues: _vues, mesures: _m, durables: _d, ordres: _o, ...requis } = entree();
  assert.equal(schemaEntree.safeParse(requis).success, true);
  assert.equal(schemaEntree.safeParse(entree({ le: '2031-03-04T21:15:00+01:00' })).success, true);
});

test('le zod de l\'entrée refuse un champ inconnu, à tous les étages', () => {
  const refuse = (e: object) => assert.equal(schemaEntree.safeParse(e).success, false, JSON.stringify(e).slice(0, 80));
  refuse(entree({ note: 'x' }));
  refuse(entree({ acteur: { role: 'mj', porte: 'app', nom: 'Antor' } }));
  refuse(entree({ ou: { scene: 'quai', lieu: 'x' } }));
  refuse(entree({ jets: [{ cle: 'toucher', source: 'app', relance: true }] }));
  refuse(entree({ jets: [{ cle: 'toucher', source: 'app', des: [{ faces: 20, valeur: 14, garde: true, couleur: 'x' }] }] }));
  refuse(entree({ ecarts: [{ espace: 'j.antor', chemin: '/vie', g: 'nombre', delta: -4, raison: 'x' }] }));
  refuse(entree({ dit: { modele: 'essai.duel.touche', donnees: {}, texte: 'Touché.' } }));
  refuse(entree({ mesures: [{ nom: 'essai.vie_perdue', valeur: 4, unite: 'x' }] }));
});

test('le zod de l\'entrée refuse un identifiant, une sorte, une heure, un acteur ou un annulable hors forme', () => {
  const refuse = (plus: object) => assert.equal(schemaEntree.safeParse(entree(plus)).success, false, JSON.stringify(plus));
  for (const id of ['a7', 'a7.0', 'A7.1', '7a.1', 'a7.01', '.1']) refuse({ id });
  for (const sorte of ['tirer', 'essai:tirer', 'essai/duel', 'essai/duel:Tirer', 'essai/duel:tirer:x']) refuse({ sorte });
  refuse({ v: 2 });
  refuse({ le: '2031-03-04 20:15' });
  refuse({ forme: 0 });
  refuse({ regles: 1.5 });
  refuse({ acteur: { role: 'spectateur', porte: 'app' } });
  refuse({ acteur: { role: 'mj', porte: 'courrier' } });
  refuse({ annulable: 'parfois' });
  refuse({ vues: { 'g.vigiles-a': 'floue' } });
  refuse({ cles: ['court'] });
  refuse({ ecarts: Array(501).fill({ espace: 'e', chemin: '/n', g: 'nombre', delta: 1 }) });
  assert.equal(MOTIF_ID_ENTREE.test('srv.4'), true);
  assert.equal(MOTIF_SORTE.test('table/socle:episode_creer'), true);
});

test('un jet garde ses dés un par un ; une formule hors forme est refusée', () => {
  for (const f of ['1d20', '2d6+3', '3d8-1', '1d100', '10d10']) assert.equal(MOTIF_FORMULE.test(f), true, f);
  for (const f of ['d20', '0d6', '1d7', '2d6+', '1d20+1d4', '2D6']) assert.equal(MOTIF_FORMULE.test(f), false, f);
  assert.equal(schemaEntree.safeParse(entree({ jets: [{ cle: 'toucher', source: 'table', des: null, total: 16 }] })).success, true);
  assert.equal(schemaEntree.safeParse(entree({ jets: [{ cle: 'toucher', source: 'devine' }] })).success, false);
});

test('le schéma publié kanevas:table/seance/entree/1 est celui du zod', () => {
  assert.equal(ID_SCHEMA_ENTREE, 'kanevas:table/seance/entree/1');
  assert.equal(schemaJsonEntree.$id, ID_SCHEMA_ENTREE);
  const { $id: _id, ...corps } = schemaJsonEntree;
  assert.deepEqual(corps, z.toJSONSchema(schemaEntree));
  const s = corps as { type: string; additionalProperties: boolean; required: string[]; properties: Record<string, any> };
  assert.equal(s.type, 'object');
  assert.equal(s.additionalProperties, false);
  assert.deepEqual([...s.required].sort(), ['acteur', 'annulable', 'donnees', 'ecarts', 'forme', 'id', 'le', 'regles', 'sorte', 'v']);
  assert.deepEqual(Object.keys(s.properties).sort(), ['acteur', 'annulable', 'cause', 'cible', 'cles', 'dit', 'donnees', 'durables',
    'ecarts', 'forme', 'id', 'jets', 'le', 'mesures', 'ordres', 'ou', 'regles', 'remplace', 'sorte', 'v', 'vues']);
  assert.equal(s.properties.acteur.additionalProperties, false);
  assert.equal(s.properties.ecarts.maxItems, 500);
  assert.equal(JSON.stringify(schemaJsonEntree).includes('"additionalProperties":{}'), true, 'donnees reste ouvert, tenu par son module');
});

test('un écart est d\'un des trois genres, et rien d\'autre', () => {
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: '/scene', g: 'valeur', avant: null, apres: 'quai' }).success, true);
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: '/scenes_lancees', g: 'ensemble', plus: ['quai'] }).success, true);
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: '/scene', g: 'liste', plus: ['quai'] }).success, false);
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: 'scene', g: 'nombre', delta: 1 }).success, false);
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: '/n', g: 'nombre', delta: 1.5 }).success, false);
  assert.equal(schemaEcart.safeParse({ espace: 'fil', chemin: '/n', g: 'nombre', delta: 1, bornes: [0] }).success, false);
  assert.equal(schemaEcart.safeParse({ espace: '', chemin: '/n', g: 'nombre', delta: 1 }).success, false);
});

test('la part publique : une entrée vue de la table, ou l\'annulation d\'une part', () => {
  const part = { v: 1, ref: 'k7f2qd9a', table: { modele: 'essai.duel.touche', donnees: { sur: 'p4m8x2k7' } },
    soi: { 'j.antor': { modele: 'essai.duel.touche', donnees: { perdu: 4 } } } };
  assert.equal(schemaPartPublique.safeParse(part).success, true);
  assert.equal(schemaPartPublique.safeParse({ v: 1, ref: 'k7f2qd9a', table: null }).success, true);
  const reprise = { v: 1, ref: 'm3n4p5q6', annule: ['k7f2qd9a', 'a1b2c3d4'] };
  assert.equal(schemaPartPublique.safeParse(reprise).success, true, 'une part peut n\'être que des reprises');
  assert.deepEqual(schemaPartPublique.parse({ ...part, annule: ['m3n4p5q6'] }), { ...part, annule: ['m3n4p5q6'] }, 'ou dire quelque chose et reprendre à la fois');
  assert.deepEqual(schemaPartPublique.parse({ ...reprise, annule: 'k7f2qd9a' }), { ...reprise, annule: 'k7f2qd9a' }, 'la première forme, un seul nom, se lit encore');
  for (const annule of [[], ['srv.12'], [1]]) assert.equal(schemaPartPublique.safeParse({ ...reprise, annule }).success, false, JSON.stringify(annule));
  assert.equal(schemaPartPublique.safeParse({ ...part, annule: 'm3n4p5q6' }).success, false, 'à côté d\'un texte, toujours une liste');
  assert.equal(schemaPartPublique.safeParse({ ...part, id: 'a7.12' }).success, false, 'jamais l\'identifiant de l\'entrée');
  assert.equal(schemaPartPublique.safeParse({ v: 1, ref: 'a7.12', table: null }).success, false);
  assert.equal(schemaJetPublic.safeParse({ des: [{ faces: 20, valeur: 14, garde: true }], total: 16, source: 'app', sujet: 'p4m8x2k7' }).success, true);
  assert.equal(schemaJetPublic.safeParse({ des: null, total: 16, source: 'app', sujet: null, seuil: 15 }).success, false, 'jamais le seuil');
});

test('le socle et le fil nomment leurs commandes, sans doublon', () => {
  assert.equal(COMMANDES_SOCLE.length, 19);
  assert.equal(COMMANDES_FIL.length, 20);
  assert.equal(new Set([...COMMANDES_SOCLE]).size, 19);
  assert.equal(new Set([...COMMANDES_FIL]).size, 20);
});

test('une part reçue par un lecteur : sa part ou celle de la table, jamais la forme rangée ni une clé interne', () => {
  const part = { modele: 'essai.duel.touche', donnees: { sur: 'p4m8x2k7', perdu: 4 } };
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part }).success, true);
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part, pour: 'p4m8x2k7' }).success, true, 'un lecteur qui tient plusieurs participants');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'm3n4p5q6', annule: ['k7f2qd9a'] }).success, true);
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'm3n4p5q6', part, annule: ['k7f2qd9a'] }).success, true, 'un règlement changé : le nouveau, et l\'ancien à retirer');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'm3n4p5q6', annule: 'k7f2qd9a' }).success, false, 'reçue, toujours une liste');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part, pour: 'j.antor' }).success, false, 'jamais une clé de participant');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', table: part, soi: { 'j.antor': part } }).success, false, 'jamais la forme rangée');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part, table: part }).success, false, 'jamais les deux parts');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part: null }).success, false, 'une entrée sans part pour ce lecteur est omise');
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'k7f2qd9a', part, rang: 12 }).success, false);
  assert.equal(schemaPartRecue.safeParse({ v: 1, ref: 'm3n4p5q6', annule: ['k7f2qd9a'], pour: 'p4m8x2k7' }).success, false);
});

test('un jet public nomme son lanceur par un nom tiré ou par personne, jamais par une clé', () => {
  const jet = { des: null, total: 9, source: 'table' };
  assert.equal(schemaJetPublic.safeParse({ ...jet, sujet: null }).success, true);
  assert.equal(schemaJetPublic.safeParse({ ...jet, sujet: 'a1b2c3d4' }).success, true);
  assert.equal(schemaJetPublic.safeParse({ ...jet, sujet: 'g.vigiles-a' }).success, false);
  assert.equal(schemaJetPublic.safeParse({ ...jet, sujet: 'p4m8x2' }).success, false, 'six caractères : périmé');
  assert.equal(schemaJetPublic.safeParse({ ...jet, sujet: null, bonus: 2 }).success, false);
});

test('les sortes du socle dont la valeur d\'annulable est imposée', () => {
  assert.deepEqual(ANNULABLES_IMPOSES, { remettre: 'dernier', ouvrir: 'jamais', reporter: 'jamais', migrer: 'jamais',
    annuler: 'jamais', retablir: 'jamais', episode_clore: 'toujours' });
  for (const [sorte, valeur] of Object.entries(ANNULABLES_IMPOSES)) {
    assert.ok((COMMANDES_SOCLE as readonly string[]).includes(sorte), sorte);
    assert.ok((ANNULABLES as readonly string[]).includes(valeur), valeur);
  }
  assert.equal((COMMANDES_SOCLE as readonly string[]).includes('episode_rouvrir'), false, 'rouvrir un épisode = annuler sa clôture');
});

test('un pid a de 8 à 16 caractères tirés, partout', () => {
  for (const pid of ['a1b2c3d4', 'k7f2qd9am3n4p5q6']) assert.equal(schemaPid.safeParse(pid).success, true, pid);
  for (const pid of ['k7f2qd', 'K7F2QD9A', 'j.antor', 'a1b2c3d4e5f6g7h8i']) assert.equal(schemaPid.safeParse(pid).success, false, pid);
});

test('une clé de participant : un genre, un point, une clé courte ; jamais de barre, 64 caractères au plus', () => {
  for (const cle of ['j.antor', 'g.vigiles-a', 'duel-du-quai.vigiles-a', 'bis.duel-du-quai.2.vigiles-a']) {
    assert.equal(schemaCleParticipant.safeParse(cle).success, true, cle);
  }
  for (const cle of ['antor', 'j/antor', 'J.antor', 'j.', '.antor', 'j.antor gram', '', `j.${'a'.repeat(CLE_PARTICIPANT_MAX)}`]) {
    assert.equal(schemaCleParticipant.safeParse(cle).success, false, cle);
  }
  assert.equal(schemaCleParticipant.safeParse(`j.${'a'.repeat(CLE_PARTICIPANT_MAX - 2)}`).success, true);
  const refuse = (plus: object) => assert.equal(schemaEntree.safeParse(entree(plus)).success, false, JSON.stringify(plus));
  refuse({ acteur: { role: 'joueur', porte: 'ecran', pour: 'p4m8x2k7' } });
  refuse({ vues: { 'g/vigiles': 'cache' } });
  refuse({ durables: [{ n: 1, participant: 'antor', forme: 1, action: {} }] });
  refuse({ jets: [{ cle: 'toucher', source: 'app', sujet: 'vigiles' }] });
  assert.equal(schemaPartPublique.safeParse({ v: 1, ref: 'k7f2qd9a', table: null, soi: { p4m8x2k7: { modele: 'essai.x', donnees: {} } } }).success, false,
    'la part rangée est indexée par clé de participant');
});

test('ou.soiree reste facultatif dans la forme : c\'est le socle qui le pose', () => {
  assert.equal(schemaOu.safeParse({}).success, true);
  assert.equal(schemaOu.safeParse({ soiree: 2, scene: 'port' }).success, true);
  assert.equal(schemaOu.safeParse({ soiree: 0 }).success, false);
});

test('la sorte réservée d\'une entrée illisible a la forme d\'une sorte et n\'est pas une commande', () => {
  assert.equal(SORTE_ILLISIBLE, 'table/socle:illisible');
  assert.equal(MOTIF_SORTE.test(SORTE_ILLISIBLE), true);
  assert.equal((COMMANDES_SOCLE as readonly string[]).includes('illisible'), false);
});
