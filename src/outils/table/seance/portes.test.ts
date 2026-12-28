// The bodies and answers of the doors of the session (session model § 7.8, § 10, § 11.5).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  OUTILS_MCP_SEANCE, RACINE_SEANCE, RACINE_SEANCE_JETON, REFUS_ELEMENTS_PERIMES, schemaConfier, schemaElementsLus,
  schemaElementsPoser, schemaJournalAnnexeLu, schemaJournalDemande, schemaJournalDemandeJoueur, schemaJournalJoueur,
  schemaJournalLu, schemaJournalRegler, schemaJournauxAnnexesLus, schemaLigneJournal,
  schemaLotCommandes, schemaLotCommandesJoueur, schemaLotReponseJoueur, schemaRapportElements, schemaScenariosPoser,
  ROUTES_SEANCE, SIGNAUX_FLUX, schemaEtatLu, schemaEtatsDemande, schemaEtatsLus, schemaJeuLu, schemaOrphelinsLus, schemaFichePreparation, schemaParticipantPreparation, schemaPreparation,
  schemaReserveLue, schemaScenePreparation, schemaScenesPoser, schemaSeanceLue, schemaSeancePoser, schemaVersionsLues, schemaVueLue, nomDeSection, sectionEnSeance,
} from './portes.js';

const EMPREINTE = '0123456789abcdef0123456789abcdef';

test('une section a son nom de séance derrière le préfixe de son scénario ; nue dans le principal, ou quand le nom ne tiendrait pas', () => {
  const scenarios = [{ fiche: 'la-regate', prefixe: '' }, { fiche: 'le-retour', prefixe: 'bis' }, { fiche: null, prefixe: 'ter' }];
  const nom = (fiche: string | null, section: string | null) => sectionEnSeance(scenarios, { fiche, section });
  assert.deepEqual([nom('la-regate', 'le-port'), nom('le-retour', 'le-port'), nom('le-retour', null), nom(null, null)], ['le-port', 'bis.le-port', null, null]);
  assert.equal(nomDeSection('bis', 's'.repeat(196)), `bis.${'s'.repeat(196)}`);
  assert.equal(nomDeSection('bis', 's'.repeat(197)), 's'.repeat(197));
});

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
  const duJoueur = { ...commande, pour: 'p4m8x2k7' };
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: Array(10).fill(duJoueur) }).success, true);
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: Array(11).fill(duJoueur) }).success, false);
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: [commande] }).success, false, 'un joueur agit toujours pour un participant');
  assert.equal(schemaLotCommandesJoueur.safeParse({ geste: 'g-0a1b2c3d', commandes: [{ ...duJoueur, espace: 'fil' }] }).success, false);
  assert.equal(schemaLotCommandes.safeParse({ ...lot, commandes: [{ ...commande, espace: 'fil', cause: 'srv.4' }] }).success, true);
  assert.equal(schemaLotCommandesJoueur.safeParse(lot).success, false, 'un joueur n\'attend aucune version');
  assert.equal(schemaLotReponseJoueur.safeParse({ ok: true }).success, true);
  assert.equal(schemaLotReponseJoueur.safeParse({ ok: true, entrees: [] }).success, false);
});

test('les quatorze outils MCP de la séance sont nommés, sans doublon ; aucun ne joue ni ne confie', () => {
  assert.equal(OUTILS_MCP_SEANCE.length, 14);
  assert.equal(new Set([...OUTILS_MCP_SEANCE]).size, 14);
  assert.ok(!OUTILS_MCP_SEANCE.some((nom) => /commande|jouer|confier/.test(nom)));
  for (const nom of OUTILS_MCP_SEANCE) assert.match(nom, /^seance_[a-z_]+$/);
});

test('un élément posé rend la version lue ; le lot rend l\'empreinte de la liste, que la lecture donne', () => {
  const element = { cle: 'vue-du-port', genre: 'image', forme: 1, donnees: { fichier: 'vue-du-port' } };
  assert.equal(schemaElementsPoser.safeParse({ elements: [{ ...element, version_lue: 3 }] }).success, true);
  assert.equal(schemaElementsPoser.safeParse({ elements: [element] }).success, true, 'sans version lue : création, ou lot sans garde');
  assert.equal(schemaElementsPoser.safeParse({ elements: [{ ...element, version_lue: 0 }] }).success, false);
  assert.equal(schemaElementsPoser.safeParse({ elements: [element], empreinte: EMPREINTE }).success, true);
  assert.equal(schemaElementsPoser.safeParse({ elements: [element], empreinte: 'abc' }).success, false);
  const lu = { cle: 'vue-du-port', genre: 'image', section: null, position: 0, forme: 1, version: 3, donnees: {} };
  assert.equal(schemaElementsLus.safeParse({ elements: [lu], empreinte: EMPREINTE }).success, true);
  assert.equal(schemaElementsLus.safeParse({ elements: [lu] }).success, false, 'la lecture rend toujours l\'empreinte de la liste');
  assert.equal(REFUS_ELEMENTS_PERIMES, 'elements_perimes');
});

test('le journal d\'un joueur : sa propre demande, un curseur qui est un ref, des parts reçues', () => {
  assert.equal(schemaJournalDemandeJoueur.safeParse({}).success, true);
  assert.equal(schemaJournalDemandeJoueur.safeParse({ apres: 'k7f2qd9a' }).success, true);
  assert.equal(schemaJournalDemandeJoueur.safeParse({ apres: '120' }).success, false, 'jamais un rang');
  assert.equal(schemaJournalDemandeJoueur.safeParse({ apres: 'k7f2qd9a', episode: 'duel-du-quai' }).success, false, 'aucun filtre');
  assert.equal(schemaJournalDemande.safeParse({ apres: 'k7f2qd9a' }).success, false, 'le MJ garde le rang');
  const part = { modele: 'essai.duel.touche', donnees: { sur: 'p4m8x2k7' } };
  const lu = { parts: [{ v: 1, ref: 'k7f2qd9a', part }, { v: 1, ref: 'm3n4p5q6', annule: ['k7f2qd9a'] }], curseur: 'm3n4p5q6' };
  assert.equal(schemaJournalJoueur.safeParse(lu).success, true);
  assert.equal(schemaJournalJoueur.safeParse({ parts: [], curseur: null }).success, true);
  assert.equal(schemaJournalJoueur.safeParse({ parts: [{ v: 1, ref: 'k7f2qd9a', table: part, soi: { 'j.antor': part } }], curseur: null }).success, false,
    'jamais la part rangée, avec le soi des autres sous leur clé interne');
  assert.equal(schemaJournalJoueur.safeParse({ parts: [{ v: 1, ref: 'k7f2qd9a', table: null }], curseur: null }).success, false,
    'une entrée sans part pour ce lecteur n\'a pas de ligne');
  assert.equal(schemaJournalJoueur.safeParse({ ...lu, curseur: '12' }).success, false);
});

test('les journaux annexes : la liste, la lecture par le paramètre journal, les états gardés, régler une branche', () => {
  assert.equal(schemaJournalDemande.safeParse({ journal: '14', apres: '3' }).success, true);
  assert.equal(schemaJournalDemande.safeParse({ journal: 'branche' }).success, false);
  assert.equal(schemaJournalDemande.safeParse({ journal: '0' }).success, false);
  const branche = { id: 14, genre: 'branche', origine: `regate-d-hiver:a7:${EMPREINTE}`, dernier_rang: 31,
    cree_le: '2031-03-05T08:00:00.000Z', regle_le: null };
  assert.equal(schemaJournauxAnnexesLus.safeParse({ journaux: [branche, { ...branche, id: 15, genre: 'orphelin', regle_le: '2031-03-06T08:00:00.000Z' }] }).success, true);
  assert.equal(schemaJournauxAnnexesLus.safeParse({ journaux: [{ ...branche, genre: 'seance' }] }).success, false, 'le journal de la séance n\'est pas une annexe');
  assert.equal(schemaJournauxAnnexesLus.safeParse({ journaux: [{ ...branche, compte_id: 7 }] }).success, false);
  assert.equal(schemaJournalAnnexeLu.safeParse({ ...branche, etats: { fil: { scene: 'port' }, 'entite:j.antor': '{' } }).success, true, 'tels qu\'ils sont venus');
  assert.equal(schemaJournalAnnexeLu.safeParse({ ...branche, etats: null }).success, true);
  assert.equal(schemaJournalAnnexeLu.safeParse(branche).success, false);
  assert.equal(schemaJournalRegler.safeParse({ regle: true }).success, true);
  assert.equal(schemaJournalRegler.safeParse({ regle: false }).success, true);
  assert.equal(schemaJournalRegler.safeParse({}).success, false);
});

test('une ligne du journal : lisible avec sa phrase, ou illisible avec son refus, sans rien d\'inventé', () => {
  const entree = { v: 1, id: 'a7.12', le: '2031-03-04T20:15:00.000Z', sorte: 'table/fil:noter', forme: 1, regles: 1,
    acteur: { role: 'mj', porte: 'app' }, donnees: { texte: 'x' }, ecarts: [], annulable: 'toujours' };
  const lisible = { rang: 12, entree, compte: true, pourquoi: null, refus: null, noms: {}, phrase: 'Une note.' };
  assert.equal(schemaLigneJournal.safeParse(lisible).success, true);
  assert.equal(schemaLigneJournal.safeParse({ ...lisible, entree: { v: 1 } }).success, false, 'une entrée qui ne tient pas l\'enveloppe n\'est pas une ligne lisible');
  const illisible = { rang: 13, illisible: true, entree: 'pas du json {', refus: 'enveloppe illisible', recu_le: '2031-03-05T08:00:00.000Z' };
  assert.equal(schemaLigneJournal.safeParse(illisible).success, true);
  assert.equal(schemaLigneJournal.safeParse({ ...illisible, entree: { v: 9, quoi: 'x' } }).success, true, 'du JSON hors forme reste lisible tel quel');
  assert.equal(schemaLigneJournal.safeParse({ ...illisible, phrase: '?' }).success, false);
  assert.equal(schemaLigneJournal.safeParse({ ...illisible, compte: true }).success, false, 'elle ne compte jamais');
  const { refus: _refus, ...sansRefus } = illisible;
  assert.equal(schemaLigneJournal.safeParse(sansRefus).success, false);
  assert.equal(schemaJournalLu.safeParse({ lignes: [lisible, illisible], curseur: null }).success, true, 'une entrée illisible n\'arrête pas la lecture');
});

test('la vue lue par un joueur : ce qui est pour lui est indexé par module et pid, jamais par un espace', () => {
  const vue = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };
  assert.equal(schemaVueLue.safeParse({ vue }).success, true);
  assert.equal(schemaVueLue.safeParse({ vue, pour: [{ module: 'essai/heros', qui: 'p4m8x2k7', donnees: { vie: 4 } },
    { module: 'essai/duel', donnees: { a_toi: true } }] }).success, true);
  assert.equal(schemaVueLue.safeParse({ vue, pour: { 'entite:j.antor': { vie: 4 } } }).success, false, 'un espace porte une clé interne');
  assert.equal(schemaVueLue.safeParse({ vue, pour: [{ module: 'essai/heros', qui: 'j.antor', donnees: {} }] }).success, false);
  assert.equal(schemaVueLue.safeParse({ vue, pour: [{ module: 'essai/heros', espace: 'entite:j.antor', donnees: {} }] }).success, false);
  assert.equal(schemaVueLue.safeParse({ vue, pour: [{ module: 'heros', donnees: {} }] }).success, false);
});

test('séance emportée : la séance relue porte l\'appareil et la date du bail', () => {
  const seance = { cle: 'regate-d-hiver', titre: 'La régate d\'hiver', serie: '', statut: 'ouverte', ouverture: 'personne', version: 3,
    ouverte_le: '2031-03-04T19:00:00.000Z', close_le: null,
    bail: { bail: 'a7', appareil: 'Tablette de la table', statut: 'actif', depuis_rang: 12, dernier_n: 0, pris_le: '2031-03-04T19:05:00.000Z', rendu_le: null } };
  const lue = schemaSeanceLue.parse(seance);
  assert.deepEqual([lue.bail?.appareil, lue.bail?.pris_le], ['Tablette de la table', '2031-03-04T19:05:00.000Z']);
  assert.equal(schemaSeanceLue.safeParse({ ...seance, bail: null }).success, true);
});

test('la préparation lue dit la fiche d\'une scène, d\'où vient un participant, qui le tient et son portrait, et porte la réserve', () => {
  const scene = { cle: 'quai', position: 0, titre: 'Le quai 9', fiche: 'la-balise', section: 'le-quai', html: '', sons: [], fichiers: [] };
  assert.equal(schemaScenePreparation.safeParse(scene).success, true);
  assert.equal(schemaScenePreparation.safeParse({ ...scene, fiche: null, section: null }).success, true, 'une scène sans texte');
  const { fiche: _fiche, ...sansFiche } = scene;
  assert.equal(schemaScenePreparation.safeParse(sansFiche).success, false);
  const p = { cle: 'heros.ilse-varn', pid: 'n7x00000001', genre: 'jeu/heros', nom: 'Ilse Varn', source: 'ilse-varn', portrait: null };
  assert.equal(schemaParticipantPreparation.safeParse({ ...p, confie: 12 }).success, true);
  assert.equal(schemaParticipantPreparation.safeParse({ ...p, confie: null }).success, true);
  assert.equal(schemaParticipantPreparation.safeParse(p).success, false, 'personne se dit, il ne se tait pas');
  assert.equal(schemaParticipantPreparation.safeParse({ ...p, confie: 0 }).success, false);
  assert.equal(schemaParticipantPreparation.safeParse({ ...p, confie: null, source: null, portrait: '/api/univers/1/fichiers/7' }).success, true);
  const { source: _source, ...sansSource } = p;
  assert.equal(schemaParticipantPreparation.safeParse({ ...sansSource, confie: null }).success, false, 'sans source se dit aussi');
  assert.equal(schemaFichePreparation.safeParse({ nom: 'Garrick Pell', portrait: null }).success, true);
  assert.equal(schemaFichePreparation.safeParse({ nom: 'Garrick Pell' }).success, false);
  const son = { cle: 'alarme', nom: 'Alarme', adresse: '/sons/alarme', lecture: 'bruitage', boucle: false, gain_db: 0 };
  assert.equal(schemaScenePreparation.safeParse({ ...scene, sons: [son] }).success, true);
  const reserve = [{ genre: 'jeu/heros', source: 'noor-castellan', nom: 'Noor Castellan', amorce: { vie: 10 } }];
  assert.equal(schemaReserveLue.safeParse({ reserve }).success, true);
  assert.equal(schemaReserveLue.safeParse({ reserve: [{ ...reserve[0], nom: '' }] }).success, false);
  assert.deepEqual(Object.keys(schemaPreparation.shape), ['seance', 'scenarios', 'scenes', 'elements', 'participants', 'fiches', 'reserve', 'manques']);
});

test('les états lus ont leur schéma : module, forme, version, état, alerte, par espace', () => {
  const fil = { module: 'table/fil', forme: 1, version: 4, etat: { scene: null }, alerte: null };
  assert.equal(schemaEtatLu.safeParse(fil).success, true);
  assert.equal(schemaEtatLu.safeParse({ ...fil, alerte: 'Le module refuse cet état.' }).success, true);
  assert.equal(schemaEtatLu.safeParse({ ...fil, version: 0 }).success, false);
  assert.equal(schemaEtatLu.safeParse({ ...fil, pli: {} }).success, false, 'ni base du pli, ni départ');
  assert.equal(schemaEtatsLus.safeParse({ etats: { fil, 'entite:j.antor': { ...fil, module: 'essai/heros' } } }).success, true);
  assert.equal(schemaEtatsLus.safeParse({ etats: { ['x'.repeat(129)]: fil } }).success, false, 'un espace tient dans sa colonne');
  assert.equal(schemaEtatsDemande.safeParse({ espaces: 'fil,entite:j.antor' }).success, true);
  assert.equal(schemaEtatsDemande.safeParse({}).success, true);
  assert.equal(schemaEtatsDemande.safeParse({ espace: 'fil' }).success, false);
});

test('une ligne lisible dit le refus qui l\'a mise de côté, ou « null » quand elle a été pliée', () => {
  const entree = { v: 1, id: 'a7.12', le: '2031-03-04T20:15:00.000Z', sorte: 'table/fil:noter', forme: 1, regles: 1,
    acteur: { role: 'mj', porte: 'app' }, donnees: { texte: 'x' }, ecarts: [], annulable: 'toujours' };
  const ligne = { rang: 12, entree, compte: false, pourquoi: null, refus: 'The space entite:j.personne does not exist.', noms: {}, phrase: 'Une note.' };
  assert.equal(schemaLigneJournal.safeParse(ligne).success, true);
  assert.equal(schemaLigneJournal.safeParse({ ...ligne, refus: null, compte: true }).success, true);
  const { refus: _refus, ...sans } = ligne;
  assert.equal(schemaLigneJournal.safeParse(sans).success, false);
  assert.equal(schemaLigneJournal.safeParse({ ...ligne, refus: 'x'.repeat(501) }).success, false);
});

test('ce qui change, ce qui ouvre l\'écran de jeu et les orphelins de l\'univers ont leur forme', () => {
  const versions = { versions: { fil: 4, 'episode:quai': 0 }, seance: 2, bail: 'b3', preparation: 'a1' };
  assert.equal(schemaVersionsLues.safeParse(versions).success, true);
  assert.equal(schemaVersionsLues.safeParse({ ...versions, bail: null }).success, true);
  assert.equal(schemaVersionsLues.safeParse({ ...versions, seance: 0 }).success, false);
  const seance = { cle: 'soir', titre: 'Le soir', serie: '', statut: 'ouverte', ouverture: 'participants', version: 2, ouverte_le: '2030-01-09T20:00:00.000Z', close_le: null, bail: null };
  const jeu = { role: 'mj', seance, scenarios: [{ position: 0, fiche: 'la-balise', prefixe: '' }], modules: [{ cle: 'table/fil', regles: 1, forme: 1 }] };
  assert.equal(schemaSeanceLue.safeParse(seance).success, true);
  assert.equal(schemaJeuLu.safeParse(jeu).success, true);
  assert.equal(schemaJeuLu.safeParse({ ...jeu, role: 'affichage' }).success, false);
  const orphelin = { id: 4, genre: 'orphelin', origine: 'seance-inconnue:c4:' + 'a'.repeat(32), dernier_rang: 3, cree_le: '2030-01-10T09:00:00.000Z', regle_le: null };
  assert.equal(schemaOrphelinsLus.safeParse({ journaux: [orphelin] }).success, true);
  assert.equal(schemaOrphelinsLus.safeParse({ orphelins: [orphelin] }).success, false);
  assert.deepEqual([...SIGNAUX_FLUX], ['maj', 'battement']);
});

test('les routes de la séance sont nommées une fois chacune, la réserve et les orphelins compris', () => {
  const noms = ROUTES_SEANCE.map((r) => `${r.methode} ${r.chemin}`);
  assert.equal(new Set(noms).size, noms.length);
  for (const attendue of ['GET /seances/:cle/reserve', 'GET /orphelins', 'GET /seances/:cle/jeu', 'GET /seances/:cle/etats', 'GET /seances/:cle/versions', 'GET /seances/:cle/flux',
    'GET /seances/:cle/vue/medias/:jeton', 'GET /seances/:cle/vue/artefacts/:artefact/*', 'GET /artefacts/:cle/fichiers/*',
    'DELETE /seances/:cle/elements/:element', 'DELETE /scenarios/:fiche/elements/:element', 'DELETE /artefacts/:cle']) {
    assert.ok(noms.includes(attendue), attendue);
  }
  for (const r of ROUTES_SEANCE) assert.match(r.chemin, /^\/(seances|scenarios|artefacts|orphelins)(\/|$)/);
});
