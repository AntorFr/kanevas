// The two links of a text of the preparation (session model § 7.4, § 7.6): read strictly, never guessed.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ecrireLien, jetDuLien, lireLien, sansSeuil, verifierLien } from './liens.js';
import { schemaJetDemande } from './types-fil.js';

test('un lien de jet et un lien d\'action se lisent, et s\'écrivent de la même façon', () => {
  assert.deepEqual(lireLien('jet:reparation:8'), { genre: 'jet', cle: 'reparation', seuil: 8 });
  assert.deepEqual(lireLien('jet:tir-de-loin.2:0'), { genre: 'jet', cle: 'tir-de-loin.2', seuil: 0 });
  assert.deepEqual(lireLien('action:declencher-l-alarme'), { genre: 'action', cle: 'declencher-l-alarme' });
  for (const adresse of ['jet:reparation:8', 'action:dette.alarme']) {
    const l = lireLien(adresse);
    assert.ok(l && !('faute' in l));
    assert.equal(ecrireLien(l), adresse);
  }
});

test('un lien mal formé est refusé, jamais deviné', () => {
  const jets = ['jet:', 'jet:reparation', 'jet:reparation:', 'jet:reparation:huit', 'jet:reparation:8:9', 'jet:reparation:-1', 'jet:reparation:08',
    'jet:reparation:8.5', 'jet:reparation:1000', 'jet::8', 'jet:Réparation:8', 'jet:Reparation:8', 'JET:reparation:8', ' jet:reparation:8', 'jet:reparation:8 ', 'jet :reparation:8', 'jet%3Areparation:8', 'jet:reparation:8\n'];
  for (const a of jets) {
    assert.deepEqual(lireLien(a), { faute: 'jet_illisible' }, a);
    assert.equal(verifierLien(a)?.code, 'jet_illisible', a);
  }
  for (const a of ['action:', 'action:Alarme', 'action:l alarme', 'Action:alarme', 'action:alarme?x=1', 'action:../alarme']) {
    assert.deepEqual(lireLien(a), { faute: 'action_illisible' }, a);
    assert.equal(verifierLien(a)?.code, 'action_illisible', a);
  }
});

test('une autre adresse n\'est pas un lien de séance', () => {
  for (const a of ['', 'https://exemple.test/jet:reparation:8', 'fichier:plan', 'jeton:8', 'actions:alarme', '#jet', 'jet']) {
    assert.equal(lireLien(a), null, a);
    assert.equal(verifierLien(a), null, a);
  }
});

test('une clé absente est dite, avec le code du jet ou de l\'action', () => {
  const sait = { jet: (c: string) => c === 'reparation', action: (c: string) => c === 'alarme' };
  assert.equal(verifierLien('jet:reparation:8', sait), null);
  assert.equal(verifierLien('action:alarme', sait), null);
  assert.equal(verifierLien('jet:cuisine:8', sait)?.code, 'jet_inconnu');
  assert.equal(verifierLien('action:sirene', sait)?.code, 'action_inconnue');
  assert.equal(verifierLien('jet:cuisine:8'), null);
});

test('le libellé d\'un jet perd son seuil, et lui seul', () => {
  const lien = { genre: 'jet', cle: 'reparation', seuil: 8 } as const;
  for (const texte of ['Réparation 8', 'Réparation (8)', 'Réparation : 8', 'Réparation, 8']) assert.deepEqual(jetDuLien(lien, texte), { cle: 'reparation', seuil: 8, libelle: 'Réparation' }, texte);
  assert.deepEqual(jetDuLien(lien, '8'), { cle: 'reparation', seuil: 8 });
  assert.equal(sansSeuil('Porte 18', 8), 'Porte 18');
  assert.equal(sansSeuil('Froid -2', -2), 'Froid');
  assert.ok(schemaJetDemande.safeParse(jetDuLien(lien, 'x'.repeat(400))).success);
});
