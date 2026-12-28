// The package, the lease and the upload (session model § 11.1, § 11.2, § 11.4).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  HORS_EMPREINTE, REFUS_EMPORT, VERSION_FORMAT, origineJournal, schemaBail, schemaBailDemande, schemaPaquet, schemaRemontee,
  schemaRemonteeReponse,
} from './paquet.js';

const SHA = 'c'.repeat(64);
const EMPREINTE = '0123456789abcdef0123456789abcdef';

const paquet = (plus: object = {}) => ({
  version_format: 1, version_kanevas: '9.9.9', empreinte: EMPREINTE,
  seance: { cle: 'regate-d-hiver', titre: 'La régate d\'hiver', serie: '', statut: 'preparee', ouverture: 'personne', version: 3 },
  scenarios: [{ position: 0, fiche: 'la-regate', prefixe: '' }, { position: 1, fiche: null, prefixe: 'bis' }],
  scenes: [{ cle: 'port', position: 0, titre: 'Le port', section: 'le-port', html: '<p>Le quai.</p>',
    sons: [{ cle: 'port-de-nuit', media: SHA, lecture: 'musique', boucle: true, gain_db: -6 }],
    fichiers: [{ cle: 'vue-du-port', media: SHA, nom: 'vue-du-port.webp' }] }],
  elements: [{ cle: 'vue-du-port', genre: 'image', section: 'le-port', position: 0, forme: 1, version: 2,
    donnees: { fichier: 'vue-du-port', titre: 'Le port', surprise: false } }],
  participants: [{ cle: 'j.antor', pid: 'p4m8x2', genre: 'essai/heros', nom: 'Antor Gram' }],
  reserve: [{ genre: 'essai/heros', source: 'une-invitee', nom: 'Une invitée', amorce: { niveau: 1 } }],
  modules: [{ cle: 'table/fil', regles: 1, forme: 1 }, { cle: 'essai/duel', regles: 2, forme: 1 }],
  etats: { fil: { module: 'table/fil', forme: 1, version: 4, etat: {}, pli: {}, pli_rang: 0, depart: {}, alerte: null } },
  journal: { dernier_rang: 1, entrees: [{ rang: 1, entree: { v: 1 }, public: null }] },
  contributions: { 'essai/regles': { catalogue: [] } },
  artefacts: [{ cle: 'tableau-des-scores', media: SHA, manifeste: { v: 1, nom: 'Tableau', entree: 'index.html' },
    contenu: [{ chemin: 'index.html', sha256: SHA, taille: 900, type: 'text/html' }] }],
  medias: [{ sha256: SHA, taille: 48000, type: 'image/webp', extension: 'webp', adresse: '/api/univers/1/fichiers/9/contenu' }],
  manques: [{ quoi: 'son', cle: 'sirene', ou: 'port' }],
  ...plus,
});

test('un paquet complet passe le zod ; un champ inconnu ou absent est refusé', () => {
  assert.deepEqual(schemaPaquet.parse(paquet()), paquet());
  assert.equal(schemaPaquet.safeParse(paquet({ jeton: 'x' })).success, false);
  const { manques: _manques, ...sans } = paquet();
  assert.equal(schemaPaquet.safeParse(sans).success, false);
  assert.equal(schemaPaquet.safeParse(paquet({ version_format: 2 })).success, false);
  assert.equal(schemaPaquet.safeParse(paquet({ empreinte: 'abc' })).success, false);
  assert.equal(schemaPaquet.safeParse(paquet({ modules: [{ cle: 'duel', regles: 1, forme: 1 }] })).success, false);
  assert.equal(VERSION_FORMAT, 1);
});

test('l\'empreinte du paquet ne compte ni elle-même, ni la version de Kanevas', () => {
  assert.deepEqual([...HORS_EMPREINTE], ['empreinte', 'version_kanevas']);
});

test('prendre le bail : l\'empreinte du paquet lu et les versions des modules de la page', () => {
  const demande = { empreinte: EMPREINTE, appareil: 'Tablette de la table', modules: [{ cle: 'table/fil', regles: 1, forme: 1 }] };
  assert.equal(schemaBailDemande.safeParse(demande).success, true);
  assert.equal(schemaBailDemande.safeParse({ ...demande, modules: [] }).success, false);
  assert.equal(schemaBailDemande.safeParse({ ...demande, compte: 7 }).success, false);
  const bail = { bail: 'a7', appareil: 'Tablette de la table', statut: 'actif', depuis_rang: 12, dernier_n: 0,
    pris_le: '2031-03-04T19:00:00.000Z', rendu_le: null };
  assert.equal(schemaBail.safeParse(bail).success, true);
  assert.equal(schemaBail.safeParse({ ...bail, statut: 'perdu' }).success, false);
  assert.equal(schemaBail.safeParse({ ...bail, bail: 'A7' }).success, false);
});

test('les quatre refus de l\'emport ont leur code HTTP', () => {
  assert.deepEqual(REFUS_EMPORT, { paquet_perime: 409, page_perimee: 409, seance_emportee: 423, seance_perimee: 409 });
});

test('une remontée porte ses entrées en texte, octet pour octet, et dit si c\'est la fin', () => {
  const remontee = { version_format: 1, bail: 'a7', empreinte_paquet: EMPREINTE, depuis_n: 0,
    entrees: [{ n: 1, entree: '{"v":1,"id":"a7.1"}', public: null }, { n: 2, entree: '{"v":1,"id":"a7.2"}', public: '{"v":1}' }],
    empreintes: { apres_n: 2, etats: { fil: 'f'.repeat(32) } }, etats: { fil: '{}' }, fin: true };
  assert.equal(schemaRemontee.safeParse(remontee).success, true);
  assert.equal(schemaRemontee.safeParse({ ...remontee, entrees: [{ n: 1, entree: { v: 1 }, public: null }] }).success, false, 'jamais un objet relu');
  assert.equal(schemaRemontee.safeParse({ ...remontee, entrees: [{ n: 0, entree: '{}', public: null }] }).success, false);
  const { fin: _fin, ...sansFin } = remontee;
  assert.equal(schemaRemontee.safeParse(sansFin).success, false);
  const { empreintes: _e, etats: _t, ...court } = remontee;
  assert.equal(schemaRemontee.safeParse(court).success, true);
});

test('la réponse à une remontée dit où c\'est rangé et ce qui n\'a pas pu être plié', () => {
  const reponse = { bail: 'a7', rangees_en: 'seance', recues: 2, inchangees: 0, non_pliees: 1, dernier_n: 2,
    avertissements: [{ code: 'etat_divergent', espace: 'fil', detail: 'empreinte différente après la 2' }] };
  assert.equal(schemaRemonteeReponse.safeParse(reponse).success, true);
  assert.equal(schemaRemonteeReponse.safeParse({ ...reponse, rangees_en: 'corbeille' }).success, false);
  assert.equal(schemaRemonteeReponse.safeParse({ ...reponse, refusees: 1 }).success, false, 'une remontée ne refuse rien');
});

test('l\'origine d\'un journal rejouable : la séance, la plume, l\'empreinte du paquet', () => {
  assert.equal(origineJournal('regate-d-hiver', 'a7', EMPREINTE), `regate-d-hiver:a7:${EMPREINTE}`);
});
