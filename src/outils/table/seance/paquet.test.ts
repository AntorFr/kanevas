// The package, the lease and the upload (session model § 11.1, § 11.2, § 11.4).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { z } from 'zod';

import { lireJournal } from './appliquer.js';
import { MOTIF_SORTE } from './entree.js';
import {
  HORS_EMPREINTE, ID_SCHEMA_PAQUET, REFUS_EMPORT, VERSION_FORMAT, entreeLisible, origineJournal, repliEntreeIllisible, schemaBail,
  schemaBailDemande, schemaJsonPaquet, schemaLigneJournalPaquet, schemaFichierPaquet, schemaPaquet, schemaRemontee, schemaRemonteeReponse,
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
  participants: [{ cle: 'j.antor', pid: 'p4m8x2k7', genre: 'essai/heros', nom: 'Antor Gram' }],
  reserve: [{ genre: 'essai/heros', source: 'une-invitee', nom: 'Une invitée', amorce: { niveau: 1 } }],
  modules: [{ cle: 'table/fil', regles: 1, forme: 1 }, { cle: 'essai/duel', regles: 2, forme: 1 }],
  etats: { fil: { module: 'table/fil', forme: 1, version: 4, etat: {}, pli: {}, pli_rang: 0, depart: {}, alerte: null } },
  journal: { dernier_rang: 1, entrees: [{ rang: 1, entree: { v: 1 }, public: null }] },
  contributions: { 'essai/regles': { catalogue: [] } },
  artefacts: [{ cle: 'tableau-des-scores', media: SHA, manifeste: { v: 1, nom: 'Tableau', entree: 'index.html' },
    contenu: [{ chemin: 'index.html', sha256: SHA, taille: 900, type: 'text/html' }] }],
  fichiers: [{ cle: 'vue-du-port', media: SHA, nom: 'vue-du-port.webp' }, { cle: 'portrait-antor', media: SHA, nom: 'Antor Gram' }],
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

test('le paquet nomme ses fichiers par leur clé, ceux qu\'aucune scène ne liste compris (un portrait)', () => {
  const { fichiers: _fichiers, ...sans } = paquet();
  assert.equal(schemaPaquet.safeParse(sans).success, false, 'la liste est due, même vide');
  assert.equal(schemaPaquet.safeParse(paquet({ fichiers: [] })).success, true);
  const portrait = { cle: 'portrait-antor', media: SHA, nom: 'Antor Gram' };
  assert.equal(schemaFichierPaquet.safeParse(portrait).success, true);
  assert.equal(schemaFichierPaquet.safeParse({ ...portrait, media: 'abc' }).success, false, 'une empreinte, pas une adresse');
  assert.equal(schemaFichierPaquet.safeParse({ ...portrait, adresse: '/x' }).success, false);
  // Whose picture it is: by participant, by sheet. A package made before this field still reads.
  assert.equal(schemaPaquet.safeParse(paquet()).success, true);
  assert.equal(schemaPaquet.safeParse(paquet({ portraits: { 'pj.antor': 'portrait-antor', 'la-capitaine': '12' } })).success, true);
  assert.equal(schemaPaquet.safeParse(paquet({ portraits: { 'pj.antor': null } })).success, false, 'sans portrait, on n\'y est pas');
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
  assert.deepEqual(REFUS_EMPORT, { seance_non_ouverte: 409, paquet_perime: 409, page_perimee: 409, seance_emportee: 423, seance_perimee: 409 });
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

test('le schéma publié kanevas:table/seance/paquet/1 est celui du zod', () => {
  assert.equal(ID_SCHEMA_PAQUET, 'kanevas:table/seance/paquet/1');
  assert.equal(schemaJsonPaquet.$id, ID_SCHEMA_PAQUET);
  const { $id: _id, ...corps } = schemaJsonPaquet;
  assert.deepEqual(corps, z.toJSONSchema(schemaPaquet));
  const s = corps as { type: string; additionalProperties: boolean; required: string[]; properties: Record<string, any> };
  assert.equal(s.type, 'object');
  assert.equal(s.additionalProperties, false);
  assert.deepEqual([...s.required].sort(), ['artefacts', 'contributions', 'elements', 'empreinte', 'etats', 'fichiers', 'journal', 'manques', 'medias',
    'modules', 'participants', 'reserve', 'scenarios', 'scenes', 'seance', 'version_format', 'version_kanevas']);
  assert.equal(s.properties.version_format.const, 1);
  assert.equal(s.properties.participants.items.properties.pid.pattern, '^[a-z0-9]{8,16}$');
});

test('un participant du paquet : une clé de participant et un pid d\'au moins huit caractères', () => {
  const p = paquet().participants[0]!;
  assert.equal(schemaPaquet.safeParse(paquet({ participants: [{ ...p, pid: 'k7f2qd' }] })).success, false);
  assert.equal(schemaPaquet.safeParse(paquet({ participants: [{ ...p, cle: 'antor' }] })).success, false, 'sans préfixe de genre');
  assert.equal(schemaPaquet.safeParse(paquet({ participants: [{ ...p, cle: 'j/antor' }] })).success, false, 'jamais de barre');
});

test('une entrée illisible reste rangée : ses colonnes obligatoires viennent de la règle de repli', () => {
  const recuLe = '2031-03-05T08:00:00.000Z';
  const pasJson = repliEntreeIllisible({ bail: 'a7', n: 42, texte: 'pas du json {', recuLe, refus: 'enveloppe illisible' });
  assert.deepEqual(pasJson, { id: 'a7.42', plume: 'a7', sorte: 'table/socle:illisible', le: recuLe,
    entree: '"pas du json {"', pliee: 0, refus: 'enveloppe illisible' });
  assert.equal(JSON.parse(pasJson.entree), 'pas du json {', 'le texte reçu, rangé en chaîne JSON');
  assert.equal(MOTIF_SORTE.test(pasJson.sorte), true);
  const horsForme = repliEntreeIllisible({ bail: 'a7', n: 43, texte: '{"v":9,"sorte":"x"}', recuLe, refus: 'x'.repeat(600) });
  assert.equal(horsForme.entree, '{"v":9,"sorte":"x"}', 'du JSON est rangé tel quel');
  assert.equal(horsForme.sorte, 'table/socle:illisible', 'jamais la sorte que le texte prétend');
  assert.equal(horsForme.refus.length, 500);
  assert.equal(entreeLisible('pas du json {'), false);
  assert.equal(entreeLisible('{"v":9}'), false);
  assert.equal(entreeLisible(JSON.stringify({ v: 1, id: 'a7.12', le: recuLe, sorte: 'table/fil:noter', forme: 1, regles: 1,
    acteur: { role: 'mj', porte: 'app' }, donnees: {}, ecarts: [], annulable: 'toujours' })), true);
});

test('une ligne du journal du paquet dit ce que le serveur a mis de côté : non pliée, ou illisible', () => {
  const entree = { v: 1, id: 'a7.12', le: '2031-03-05T08:00:00.000Z', sorte: 'table/fil:noter', forme: 1, regles: 1,
    acteur: { role: 'mj', porte: 'app' }, donnees: {}, ecarts: [], annulable: 'toujours' };
  const lignes = [
    { rang: 1, entree, public: null },
    { rang: 2, entree: { ...entree, id: 'a7.13' }, public: null, pliee: false },
    { rang: 3, entree: { ...entree, id: 'a7.14' }, public: null, pliee: false, sorte: 'table/socle:illisible' },
    { rang: 4, entree: 'pas du json {', public: null, pliee: false, sorte: 'table/socle:illisible' },
  ];
  const p = schemaPaquet.parse(paquet({ journal: { dernier_rang: 4, entrees: lignes } }));
  assert.deepEqual(p.journal.entrees, lignes);
  const lu = lireJournal(p.journal.entrees);
  assert.deepEqual(lu.map((l) => ('illisible' in l ? 'illisible' : l.pliee)), [true, false, 'illisible', 'illisible'],
    'le noyau lit la ligne comme le serveur l\'a rangée');
  const ligne = lignes[0]!;
  assert.equal(schemaLigneJournalPaquet.safeParse({ ...ligne, pliee: true }).success, false, 'pliée se dit par l\'absence : une seule écriture');
  assert.equal(schemaLigneJournalPaquet.safeParse({ ...ligne, sorte: 'table/fil:noter' }).success, false, 'seule la sorte réservée se dit ici');
  assert.equal(schemaLigneJournalPaquet.safeParse({ ...ligne, refus: 'x' }).success, false, 'le refus ne descend pas');
  const publie = schemaJsonPaquet as unknown as { properties: { journal: { properties: { entrees: { items: { properties: Record<string, unknown>; required: string[] } } } } } };
  const ligneDuSchema = publie.properties.journal.properties.entrees.items;
  assert.deepEqual(Object.keys(ligneDuSchema.properties).sort(), ['entree', 'pliee', 'public', 'rang', 'sorte']);
  assert.equal(ligneDuSchema.required.includes('pliee') || ligneDuSchema.required.includes('sorte'), false);
});
