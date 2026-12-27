// E-31: what an alert says for each refusal of a deposit (the effect itself is proved by the routes' tests), and the name a deposit takes.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { avisDeRefus } = (await vite.ssrLoadModule('./liste.tsx')) as typeof import('./liste');
const { ErreurApi } = (await vite.ssrLoadModule('../../api.ts')) as typeof import('../../api');
const { nomDuFichier, tailleLisible } = (await vite.ssrLoadModule('./commun.ts')) as typeof import('./commun');
test.after(() => vite.close());

const fichier = new File([new Uint8Array(4)], 'Orage.mp3');
const existants = [{ cle: 'orage', nom: 'Orage lointain' }] as never;

test('son_existant : avertissement avec le nom du son déjà là et sa clé pour « Importer celui-là »', () => {
  const a = avisDeRefus(new ErreurApi(409, 'x', 'son_existant', { cle: 'orage' }), 3, fichier, existants);
  assert.equal(a.sens, 'avertissement');
  assert.equal(a.texte, 'Ce fichier existe déjà : Orage lointain');
  assert.equal(a.existant, 'orage');
  assert.equal(a.numero, 3);
});

test('son_existant dont la clé n’est pas dans la liste : la clé, pas de plantage ; sans clé : erreur générale', () => {
  assert.equal(avisDeRefus(new ErreurApi(409, 'x', 'son_existant', { cle: 'inconnu' }), 1, fichier, []).texte, 'Ce fichier existe déjà : inconnu');
  const sans = avisDeRefus(new ErreurApi(409, 'x', 'son_existant'), 1, fichier, []);
  assert.equal(sans.sens, 'danger');
  assert.equal(sans.existant, undefined);
});

test('413 : la limite en Mo est dite ; sans limite dans le corps, le texte reste sensé', () => {
  assert.equal(avisDeRefus(new ErreurApi(413, 'x', 'fichier_trop_lourd', { limiteMo: 25 }), 1, fichier, []).texte, 'Fichier trop lourd (limite 25 Mo)');
  assert.equal(avisDeRefus(new ErreurApi(413, 'x'), 1, fichier, []).texte, 'Fichier trop lourd');
});

test('format_inconnu : le texte exact de la conception, sans « Réessayer »', () => {
  const a = avisDeRefus(new ErreurApi(400, 'x', 'format_inconnu'), 1, fichier, []);
  assert.equal(a.texte, 'Ce fichier n’est pas un son reconnu (mp3, ogg, flac, wav, m4a).');
  assert.equal(a.fichier, undefined);
});

test('« Envoi interrompu » (statut 0) garde le fichier pour « Réessayer » ; un autre échec ne le garde pas', () => {
  const a = avisDeRefus(new ErreurApi(0, 'réseau'), 5, fichier, []);
  assert.equal(a.texte, 'Envoi interrompu');
  assert.equal(a.fichier, fichier);
  const b = avisDeRefus(new ErreurApi(500, 'x'), 5, fichier, []);
  assert.equal(b.fichier, undefined);
  assert.equal(avisDeRefus(new Error('?'), 5, fichier, []).sens, 'danger');
});

test('le nom du dépôt : fichier sans sa dernière extension ; extension seule ou vide → jamais un nom vide', () => {
  assert.equal(nomDuFichier('Orage lointain.mp3'), 'Orage lointain');
  assert.equal(nomDuFichier('a.b.ogg'), 'a.b');
  assert.equal(nomDuFichier('sans-extension'), 'sans-extension');
  assert.equal(nomDuFichier('.mp3'), '.mp3');
  assert.notEqual(nomDuFichier('   '), '');
  assert.equal(tailleLisible(16 * 1024), '16 Ko');
  assert.equal(tailleLisible(1.5 * 1024 * 1024), '1,5 Mo');
});
