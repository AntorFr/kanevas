// The bodies and answers of the doors of the session (session model § 7.8, § 10, § 11.5).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  OUTILS_MCP_SEANCE, RACINE_SEANCE, RACINE_SEANCE_JETON, schemaConfier, schemaElementsPoser, schemaJournalDemande,
  schemaLotCommandes, schemaLotCommandesJoueur, schemaLotReponseJoueur, schemaRapportElements, schemaScenariosPoser,
  schemaScenesPoser, schemaSeancePoser,
} from './portes.js';

test('les deux portes ont leur racine, sous l\'outil table/seance', () => {
  assert.equal(RACINE_SEANCE, '/api/univers/:id/outils/table/seance');
  assert.equal(RACINE_SEANCE_JETON, '/api/v1/univers/:id/outils/table/seance');
});

test('poser une séance : un titre, et la version lue quand on la modifie', () => {
  assert.equal(schemaSeancePoser.safeParse({ titre: 'La régate d\'hiver' }).success, true);
  assert.equal(schemaSeancePoser.safeParse({ titre: 'La régate d\'hiver', serie: 'Hiver', ouverture: 'participants', version_lue: 3 }).success, true);
  assert.equal(schemaSeancePoser.safeParse({ titre: '' }).success, false);
  assert.equal(schemaSeancePoser.safeParse({ titre: 'x', statut: 'ouverte' }).success, false, 'le statut ne se pose pas : il se joue');
  assert.equal(schemaSeancePoser.safeParse({ titre: 'x', ouverture: 'tous' }).success, false);
});

test('composer : scénarios à préfixe, scènes à clé simple dont fiche et section vont ensemble', () => {
  assert.equal(schemaScenariosPoser.safeParse({ version_lue: 1, scenarios: [{ fiche: 'la-regate' }, { fiche: 'le-retour', prefixe: 'bis' }] }).success, true);
  assert.equal(schemaScenariosPoser.safeParse({ version_lue: 1, scenarios: [{ fiche: 'la-regate', prefixe: 'Bis.' }] }).success, false);
  assert.equal(schemaScenariosPoser.safeParse({ scenarios: [] }).success, false, 'la version lue est requise');
  const scene = { cle: 'port', titre: 'Le port' };
  assert.equal(schemaScenesPoser.safeParse({ version_lue: 1, scenes: [scene, { ...scene, cle: 'large', fiche: 'la-regate', section: 'le-large' }] }).success, true);
  assert.equal(schemaScenesPoser.safeParse({ version_lue: 1, scenes: [{ ...scene, fiche: 'la-regate' }] }).success, false);
  assert.equal(schemaScenesPoser.safeParse({ version_lue: 1, scenes: [{ ...scene, cle: 'le.port' }] }).success, false, 'le point sépare le préfixe');
});

test('confier un participant : un compte, ou personne', () => {
  assert.equal(schemaConfier.safeParse({ compteId: 12 }).success, true);
  assert.equal(schemaConfier.safeParse({ compteId: null }).success, true);
  assert.equal(schemaConfier.safeParse({}).success, false);
  assert.equal(schemaConfier.safeParse({ compteId: 'antor' }).success, false);
});

test('un lot d\'éléments : la forme hors des données, une clé simple, cinq cents au plus', () => {
  const element = { cle: 'vue-du-port', genre: 'image', section: 'le-port', position: 2, forme: 1, donnees: { fichier: 'vue-du-port' } };
  assert.equal(schemaElementsPoser.safeParse({ elements: [element] }).success, true);
  assert.equal(schemaElementsPoser.safeParse({ elements: [] }).success, false);
  assert.equal(schemaElementsPoser.safeParse({ elements: Array(501).fill(element) }).success, false);
  const { forme: _forme, ...sansForme } = element;
  assert.equal(schemaElementsPoser.safeParse({ elements: [sansForme] }).success, false);
  assert.equal(schemaElementsPoser.safeParse({ elements: [{ ...element, cle: 'bis.vue-du-port' }] }).success, false);
  assert.equal(schemaElementsPoser.safeParse({ elements: [{ ...element, version: 2 }] }).success, false);
  const rapport = { creees: 1, mises_a_jour: 0, inchangees: 2, refusees: 1,
    refus: [{ cle: 'sirene', code: 'invalide', champ: 'donnees.son', message: 'Ce son n\'existe pas.' }] };
  assert.equal(schemaRapportElements.safeParse(rapport).success, true);
  assert.equal(schemaRapportElements.safeParse({ ...rapport, supprimees: 0 }).success, false);
});

test('lire le journal : des filtres en texte, tous facultatifs', () => {
  assert.equal(schemaJournalDemande.safeParse({}).success, true);
  assert.equal(schemaJournalDemande.safeParse({ apres: '120', soiree: '2', scene: 'port', episode: 'duel-du-quai', sorte: 'table/fil:lancer' }).success, true);
  assert.equal(schemaJournalDemande.safeParse({ apres: '-1' }).success, false);
  assert.equal(schemaJournalDemande.safeParse({ sorte: 'lancer' }).success, false);
  assert.equal(schemaJournalDemande.safeParse({ compte: '7' }).success, false);
});

test('un lot de commandes : un geste nommé, cent commandes pour le MJ, dix pour un joueur, qui ne reçoit que « ok »', () => {
  const commande = { sorte: 'table/fil:noter', forme: 1, donnees: { texte: 'Ils reviendront.' } };
  const lot = { geste: 'g-0a1b2c3d', attendus: { fil: 4 }, commandes: [commande] };
  assert.equal(schemaLotCommandes.safeParse(lot).success, true);
  assert.equal(schemaLotCommandes.safeParse({ ...lot, commandes: Array(100).fill(commande) }).success, true);
  assert.equal(schemaLotCommandes.safeParse({ ...lot, commandes: Array(101).fill(commande) }).success, false);
  assert.equal(schemaLotCommandes.safeParse({ commandes: [commande] }).success, false, 'sans geste, pas de rejeu sûr');
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: Array(10).fill(commande) }).success, true);
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: Array(11).fill(commande) }).success, false);
  assert.equal(schemaLotCommandesJoueur.safeParse(lot).success, false, 'un joueur n\'attend aucune version');
  assert.equal(schemaLotReponseJoueur.safeParse({ ok: true }).success, true);
  assert.equal(schemaLotReponseJoueur.safeParse({ ok: true, entrees: [] }).success, false);
});

test('les dix outils MCP de la séance sont nommés, sans doublon', () => {
  assert.equal(OUTILS_MCP_SEANCE.length, 10);
  assert.equal(new Set([...OUTILS_MCP_SEANCE]).size, 10);
  for (const nom of OUTILS_MCP_SEANCE) assert.match(nom, /^seance_[a-z_]+$/);
});
