// E-31 / E-32 (kanevas-sons-mesures): what the « Mesures » block, a row's duration and the « Durée » filter say for each state.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const commun = (await vite.ssrLoadModule('./commun.ts')) as typeof import('./commun');
const { puces } = (await vite.ssrLoadModule('./liste.tsx')) as typeof import('./liste');
test.after(() => vite.close());
const { dureeLisible, dureeDeLigne, lignesMesures, minutesEnSecondes, requeteDeFiltres, filtresDeAdresse, adresseDeFiltres, nbFiltres } = commun;

const faite = { etat: 'faite' as const, debit: 128000, frequence: 44100, canaux: 2, lufs: -23, creteDbtp: -3, lra: 4 };
const son = (o: Record<string, unknown> = {}) => ({ format: 'mp3', taille: 3_000_000, duree: 1800, gain: 5, mesure: faite, ...o }) as never;
const filtres = (o: Record<string, unknown> = {}) => ({ ...filtresDeAdresse(new URLSearchParams(), true), ...o }) as never;

test('dureeLisible : 30:00 sans heures, 1:02:03 dès une heure, secondes sur deux chiffres', () => {
  assert.equal(dureeLisible(1800), '30:00');
  assert.equal(dureeLisible(2), '0:02');
  assert.equal(dureeLisible(59.6), '1:00');
  assert.equal(dureeLisible(3723), '1:02:03');
});

test('une ligne de E-31 : la durée si elle est connue, « Mesure en cours » si elle vient, rien sinon', () => {
  assert.equal(dureeDeLigne({ duree: 1800, mesure: faite }), '30:00');
  assert.equal(dureeDeLigne({ duree: null, mesure: { ...faite, etat: 'en_cours' } }), 'Mesure en cours');
  assert.equal(dureeDeLigne({ duree: null, mesure: { ...faite, etat: 'indisponible' } }), null);
});

test('bloc Mesures, son mesuré : les trois lignes avec leurs valeurs', () => {
  const l = lignesMesures(son());
  assert.deepEqual(l.fichier, ['MP3', '30:00', '128 kb/s', '44,1 kHz', 'Stéréo', tailleDe(3_000_000)]);
  assert.deepEqual(l.sonie, ['Sonie −23,0 LUFS', 'Crête −3,0 dBTP', 'Plage 4,0 LU']);
  assert.equal(l.gain, 'Gain de lecture +5,0 dB');
  assert.equal(l.etat, null);
});
function tailleDe(n: number) { return commun.tailleLisible(n); }

test('bloc Mesures, en cours : « Mesure en cours » à la place des lignes', () => {
  const l = lignesMesures(son({ duree: null, gain: null, mesure: { ...faite, etat: 'en_cours', debit: null, frequence: null, canaux: null, lufs: null, creteDbtp: null, lra: null } }));
  assert.deepEqual(l, { fichier: [], sonie: [], gain: null, etat: 'Mesure en cours' });
});

test('bloc Mesures, indisponible : « Mesure indisponible sur ce serveur », aucune valeur', () => {
  const l = lignesMesures(son({ duree: null, gain: null, mesure: { ...faite, etat: 'indisponible' } }));
  assert.deepEqual(l, { fichier: [], sonie: [], gain: null, etat: 'Mesure indisponible sur ce serveur' });
});

test('bloc Mesures, sonie nulle : la première ligne seule et « Sonie non mesurée », ni crête ni gain', () => {
  const l = lignesMesures(son({ gain: null, mesure: { ...faite, lufs: null, creteDbtp: null, lra: null } }));
  assert.equal(l.fichier[0], 'MP3');
  assert.deepEqual(l.sonie, []);
  assert.equal(l.gain, null);
  assert.equal(l.etat, 'Sonie non mesurée');
});

test('un gain négatif prend le vrai signe moins, un gain de 0 dB est affiché sans signe', () => {
  assert.equal(lignesMesures(son({ gain: -4.5 })).gain, 'Gain de lecture −4,5 dB');
  assert.equal(lignesMesures(son({ gain: 0 })).gain, 'Gain de lecture 0,0 dB');
});

test('mono, fréquence entière, nombre de canaux autre', () => {
  const f = (m: object) => lignesMesures(son({ mesure: { ...faite, ...m } })).fichier;
  assert.ok(f({ canaux: 1, frequence: 48000 }).includes('Mono'));
  assert.ok(f({ canaux: 1, frequence: 48000 }).includes('48 kHz'));
  assert.ok(f({ canaux: 6 }).includes('6 canaux'));
});

test('filtre Durée : les minutes tapées partent en secondes dans la requête, vides ou fausses ne partent pas', () => {
  assert.equal(minutesEnSecondes('2'), 120);
  assert.equal(minutesEnSecondes('0,5'), 30);
  assert.equal(minutesEnSecondes('0'), 0);
  for (const v of ['', ' ', 'abc', '-1', '1e3', '1.']) assert.equal(minutesEnSecondes(v), null, v);
  assert.equal(requeteDeFiltres(filtres({ dureeMin: '1', dureeMax: '30' }), false), '?dureeMin=60&dureeMax=1800');
  assert.equal(requeteDeFiltres(filtres({ dureeMin: '0' }), false), '?dureeMin=0');
  assert.equal(requeteDeFiltres(filtres({ dureeMin: 'x', dureeMax: '' }), false), '');
});

test('filtre Durée : il vit dans l’adresse, compte pour un filtre et a ses puces', () => {
  const f = filtresDeAdresse(new URLSearchParams('dureemin=1&dureemax=30'), false);
  assert.deepEqual([f.dureeMin, f.dureeMax], ['1', '30']);
  assert.equal(adresseDeFiltres(f).toString(), 'dureemin=1&dureemax=30');
  assert.equal(nbFiltres(f), 2);
  const p = puces(f);
  assert.deepEqual(p.map((x) => x.libelle), ['durée d’au moins 1 min', 'durée d’au plus 30 min']);
  assert.equal(puces(p[0]!.retirer(f)).length, 1);
  assert.equal(p[1]!.retirer(f).dureeMax, '');
});
