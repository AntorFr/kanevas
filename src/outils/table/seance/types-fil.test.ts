// The state of the thread (session model § 8.1), its commands, and the view built for the players' screen (§ 8.2).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifierModuleSeance, type ModuleSeance } from './contrat.js';
import { COMMANDES_FIL } from './entree.js';
import {
  GENRES_CALQUE, GENRES_VUE, LANCEURS_JET_CITE, schemaCalque, schemaEtatFil, schemaJetAttente, schemaOrdreSon, schemaParticipantFil,
  schemaSonDemande,
  schemaVue, schemaVueTable, schemasCommandesFil,
} from './types-fil.js';

const etat = (plus: object = {}) => ({
  sel: 'k7f2qd9a', scene: 'port', scenes_lancees: ['port'],
  soirees: { 1: { ouverte_le: '2031-03-04T19:00:00.000Z', fermee_le: null } },
  participants: {
    'j.antor': { nom: 'Antor Gram', genre: 'essai/heros', pid: 'p4m8x2k7', portee: 'seance', episode: null,
      source: { outil: 'essai/heros', cle: 'antor-gram', id: 12 }, retire: false, sorti: null },
    'g.vigiles-a': { nom: 'Vigiles', genre: 'essai/figurant', pid: 'q9w3e7r5', portee: 'episode', episode: 'duel-du-quai',
      source: null, retire: false, sorti: { motif: 'hors_jeu' } },
  },
  episodes: { 'duel-du-quai': { module: 'essai/duel', titre: 'Sur le quai', scene: 'port', statut: 'en_cours', element: 'duel-du-quai',
    alias: { 'g.vigiles-a': 'a1b2c3d4' } } },
  ecran: { vue: { genre: 'image', image: 'vue-du-port' }, calques: { alerte: { genre: 'alerte', teinte: 'rouge' } },
    garde: null, vus: { 'vue-du-port': true } },
  son: { musique: { son: 'port-de-nuit', gain_db: -6 }, fonds: { 'foule-des-quais': { gain_db: -12 } } },
  suivis: { traversee: { jalon: 'mi-chemin' } },
  compteurs: { mefiance: { valeur: 2, par: {} }, fatigue: { valeur: 0, par: { 'j.antor': 1 } } },
  marques: { grille: { forcer: 'rate' } },
  trouvailles: { 'cle-rouillee': { par: 'j.antor' }, levier: { par: null } },
  notes: { n1a2b3c4: { texte: 'Ils ont promis de revenir.', scene: 'port', soiree: 1 } },
  artefacts: { 'tableau-des-scores': { etat: { manche: 2 }, branches: { classement: { episode: 'regate', donnee: 'classement' } } } },
  jets_attente: { a1b2c3d4: { jet: { cle: 'forcer-une-porte', seuil: 9, libelle: 'Forcer une porte' }, sujet: 'j.antor', lance: 'table' } },
  ...plus,
});

test('un état du fil complet passe le zod ; un champ inconnu ou manquant est refusé', () => {
  assert.deepEqual(schemaEtatFil.parse(etat()), etat());
  assert.equal(schemaEtatFil.safeParse(etat({ meteo: 'pluie' })).success, false);
  const { son: _son, ...sans } = etat();
  assert.equal(schemaEtatFil.safeParse(sans).success, false);
  assert.equal(schemaEtatFil.safeParse(etat({ soirees: { 0: { ouverte_le: '2031-03-04T19:00:00.000Z', fermee_le: null } } })).success, false);
  assert.equal(schemaEtatFil.safeParse(etat({ marques: { grille: { forcer: 'peut-etre' } } })).success, false);
  assert.equal(schemaEtatFil.safeParse(etat({ ecran: { vue: { genre: 'rien' }, calques: {}, garde: { vue: { genre: 'rien' }, calques: {} }, vus: {} } })).success, true);
});

test('le son demandé : une musique au plus, des fonds par clé, des gains bornés', () => {
  assert.equal(schemaSonDemande.safeParse({ musique: null, fonds: {} }).success, true);
  assert.equal(schemaSonDemande.safeParse({ musique: { son: 'port-de-nuit', gain_db: 13 }, fonds: {} }).success, false);
  assert.equal(schemaSonDemande.safeParse({ musique: null, fonds: { vent: { gain_db: -25 } } }).success, false);
  assert.equal(schemaSonDemande.safeParse({ musique: null, fonds: {}, bruitages: [] }).success, false, 'un bruitage ne dure pas : il n\'est pas dans l\'état');
});

test('la vue demandée, par genre : un exemple accepté et un refusé', () => {
  const cas: Record<(typeof GENRES_VUE)[number], [object, object]> = {
    rien: [{ genre: 'rien' }, { genre: 'rien', image: 'x' }],
    image: [{ genre: 'image', image: 'vue-du-port', titre: 'Le port' }, { genre: 'image' }],
    portrait: [{ genre: 'portrait', participant: 'g.vigiles-a' }, { genre: 'portrait', participant: 'g.vigiles-a', fiche: 'la-capitaine' }],
    titre: [{ genre: 'titre', texte: 'Acte II', sous_titre: 'Le chenal' }, { genre: 'titre' }],
    compteur: [{ genre: 'compteur', sur: 'mefiance' }, { genre: 'compteur' }],
    carte: [{ genre: 'carte', carte: 'plan-du-port' }, { genre: 'carte', carte: '' }],
    episode: [{ genre: 'episode', episode: 'duel-du-quai' }, { genre: 'episode', module: 'essai/duel' }],
    artefact: [{ genre: 'artefact', artefact: 'tableau-des-scores', reglages: { titre: 'Régate' } }, { genre: 'artefact', artefact: 'tableau-des-scores' }],
    outil: [{ genre: 'outil', module: 'essai/plan', reglages: { lieu: 'le-quai' } }, { genre: 'outil', module: 'essai', reglages: {} }],
  };
  for (const genre of GENRES_VUE) {
    assert.equal(schemaVue.safeParse(cas[genre][0]).success, true, genre);
    assert.equal(schemaVue.safeParse(cas[genre][1]).success, false, genre);
  }
  assert.equal(schemaVue.safeParse({ genre: 'portrait', fiche: 'la-capitaine' }).success, true);
  assert.equal(schemaVue.safeParse({ genre: 'portrait' }).success, false);
  assert.equal(schemaVue.safeParse({ genre: 'video', fichier: 'x' }).success, false);
});

test('un calque, par genre : un exemple accepté et un refusé', () => {
  const cas: Record<(typeof GENRES_CALQUE)[number], [object, object]> = {
    suivi: [{ genre: 'suivi', suivi: 'traversee' }, { genre: 'suivi' }],
    compteur: [{ genre: 'compteur', sur: 'mefiance' }, { genre: 'compteur', sur: 'mefiance', valeur: 3 }],
    alerte: [{ genre: 'alerte', teinte: 'rouge', clignote: true }, { genre: 'alerte', teinte: 'vert' }],
    annonce: [{ genre: 'annonce', texte: 'La marée monte.' }, { genre: 'annonce', texte: '' }],
    episode: [{ genre: 'episode', episode: 'duel-du-quai' }, { genre: 'episode' }],
  };
  for (const genre of GENRES_CALQUE) {
    assert.equal(schemaCalque.safeParse(cas[genre][0]).success, true, genre);
    assert.equal(schemaCalque.safeParse(cas[genre][1]).success, false, genre);
  }
});

test('le fil a un schéma strict pour chacune de ses dix-huit commandes, et ils tiennent le contrat d\'un module', () => {
  assert.deepEqual(Object.keys(schemasCommandesFil), [...COMMANDES_FIL]);
  const commandes = Object.fromEntries(Object.entries(schemasCommandesFil).map(([nom, schema]) => [nom, { forme: 1, schema }]));
  const fil = { cle: 'table/fil', role: 'fil', regles: 1, forme: 1, commandes, chemins: [],
    vide: () => ({}), valider: () => ({ etat: {} }), migrer: (e: unknown) => e, decider: () => ({ entrees: [] }),
    vue: () => ({}), dire: () => '' } as unknown as ModuleSeance;
  assert.deepEqual(verifierModuleSeance(fil), []);
});

test('les commandes du fil : lancer et sa mise en place, compteur, trouvaille, artefact, jets', () => {
  const c = schemasCommandesFil;
  for (const mise_en_place of ['tout', 'sans_ecran', 'rien']) assert.equal(c.lancer.safeParse({ scene: 'port', mise_en_place }).success, true);
  assert.equal(c.lancer.safeParse({ scene: 'port' }).success, false, 'la mise en place se dit toujours');
  assert.equal(c.lancer.safeParse({ scene: 'port', mise_en_place: 'ecran' }).success, false);
  assert.equal(c.masquer.safeParse({}).success, true);
  assert.equal(c.masquer.safeParse({ tout: true }).success, false);
  assert.equal(c.compteur.safeParse({ sur: 'mefiance', delta: -1 }).success, true);
  assert.equal(c.compteur.safeParse({ sur: 'mefiance' }).success, false);
  assert.equal(c.trouvaille.safeParse({ trouvaille: 'levier', par: null }).success, true);
  assert.equal(c.trouvaille.safeParse({ trouvaille: 'levier' }).success, false);
  assert.equal(c.marque.safeParse({ element: 'grille', approche: 'forcer', marque: null }).success, true);
  assert.equal(c.artefact.safeParse({ artefact: 'tableau-des-scores', etat: { manche: 3 }, branches: { chrono: null } }).success, true);
  assert.equal(c.son.safeParse({ lecture: 'fond', son: 'vent', actif: false }).success, true);
  assert.equal(c.jet_libre.safeParse({ formule: '2d6+1', sujet: 'j.antor' }).success, true);
  assert.equal(c.jet_libre.safeParse({ total: 9 }).success, true, 'un total dicté, lancé sur la table');
  assert.equal(c.jet_libre.safeParse({ formule: '2d6', total: 9 }).success, false);
  assert.equal(c.jet_cite.safeParse({ jet: { cle: 'forcer-une-porte', seuil: 9 }, sujet: 'j.antor', lance: 'app' }).success, true);
  assert.equal(c.jet_cite.safeParse({ jet: { cle: 'forcer-une-porte', seuil: 9 }, lance: 'app' }).success, false, 'un jet cité a un lanceur');
});

test('la vue de l\'écran des joueurs est construite : jetons de média, annuaire par référence visible, rien d\'autre', () => {
  const vue = { v: 1, vue: { genre: 'image', media: 'm-3f9a', titre: null },
    calques: { alerte: { genre: 'alerte', teinte: 'rouge', clignote: true },
      jauge: { genre: 'compteur', nom: 'Marée', presentation: 'jauge', valeur: 3, par: { p4m8x2k7: 1 } },
      duel: { genre: 'episode', module: 'essai/duel', donnees: { tour: 'p4m8x2k7' } } },
    annuaire: { p4m8x2k7: { nom: 'Antor Gram', media: 'm-77c1' }, q9w3e7r5: { nom: null, media: null } },
    efface: ['k7f2qd9a'], calme: false };
  assert.deepEqual(schemaVueTable.parse(vue), vue);
  assert.equal(schemaVueTable.safeParse({ ...vue, vue: { genre: 'image', image: 'vue-du-port', titre: null } }).success, false, 'jamais une clé d\'élément');
  assert.equal(schemaVueTable.safeParse({ ...vue, annuaire: { 'j.antor': { nom: 'Antor Gram', media: null } } }).success, false, 'jamais une clé de participant');
  assert.equal(schemaVueTable.safeParse({ ...vue, son: { musique: null, fonds: {} } }).success, false, 'les sons ne passent pas par la vue');
  for (const v of [{ genre: 'rien' }, { genre: 'portrait', media: 'm-77c1' }, { genre: 'titre', texte: 'Acte II', sous_titre: null },
    { genre: 'compteur', nom: 'Marée', presentation: 'texte', valeur: 3 }, { genre: 'carte', carte: 'plan-du-port' },
    { genre: 'episode', module: 'essai/duel', donnees: null },
    { genre: 'artefact', artefact: 'tableau-des-scores', reglages: {}, etat: { manche: 2 } }]) {
    assert.equal(schemaVueTable.safeParse({ ...vue, vue: v }).success, true, JSON.stringify(v));
  }
});

test('un jet cité dit qui lance : l\'app, ou le joueur sur la table, avec son total ou en attente', () => {
  const c = schemasCommandesFil;
  const jet = { jet: { cle: 'forcer-une-porte', seuil: 9 }, sujet: 'j.antor' };
  assert.deepEqual([...LANCEURS_JET_CITE], ['app', 'table']);
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'app' }).success, true, 'l\'app lance les dés');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'table', total: 11 }).success, true, 'lancé sur la table, total dicté');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'table' }).success, true, 'lancé sur la table, en attente de son total');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'app', total: 11 }).success, false, 'un total ne se donne que pour un jet de table');
  assert.equal(c.jet_cite.safeParse(jet).success, false, 'sans lance, on ne sait pas qui lance');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'app', choix: { attribut: 'DEX' } }).success, true, 'ce qui se choisit avant les dés');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'table', total: 11, choix: { attribut: 'DEX' } }).success, false, 'un total dicté comprend tout');
  assert.equal(c.jet_cite.safeParse({ ...jet, lance: 'serveur' }).success, false);
});

test('compléter un jet le désigne par son nom tiré, jamais par un identifiant d\'entrée', () => {
  const c = schemasCommandesFil;
  assert.equal(c.jet_completer.safeParse({ jet: 'a1b2c3d4', total: 11 }).success, true);
  assert.equal(c.jet_completer.safeParse({ jet: 'a1b2c3d4', bonus: 1, sys: { attribut: 'adresse' } }).success, true);
  assert.equal(c.jet_completer.safeParse({ jet: 'a7.12', total: 11 }).success, false);
  assert.equal(c.jet_completer.safeParse({ total: 11 }).success, false);
});

test('un jet cité en attente a sa place dans l\'état du fil, sous le nom tiré que jet_completer rendra', () => {
  const attente = { jet: { cle: 'forcer-une-porte', seuil: 9 }, sujet: 'j.antor', lance: 'table' };
  const NOM = 'a1b2c3d4';
  assert.deepEqual(schemaJetAttente.parse(attente), attente);
  assert.equal(schemaEtatFil.safeParse(etat({ jets_attente: { [NOM]: attente } })).success, true);
  assert.equal(schemasCommandesFil.jet_completer.safeParse({ jet: NOM, total: 11 }).success, true, 'le même nom désigne le jet à compléter');
  assert.equal(schemaEtatFil.safeParse(etat({ jets_attente: {} })).success, true, 'aucun jet n\'attend : la collection est vide');
  const { jets_attente: _attente, ...sans } = etat();
  assert.equal(schemaEtatFil.safeParse(sans).success, false, 'la place existe toujours, même vide : un état n\'a qu\'une écriture');
  assert.equal(schemaEtatFil.safeParse(etat({ jets_attente: { 'a7.12': attente } })).success, false, 'jamais sous un identifiant d\'entrée');
  assert.equal(schemaEtatFil.safeParse(etat({ jets_attente: { 'jet-1': attente } })).success, false, 'un nom tiré, pas un nom choisi');
  assert.equal(schemaJetAttente.safeParse({ ...attente, total: 11 }).success, false, 'un jet qui a son total n\'attend plus');
  assert.equal(schemaJetAttente.safeParse({ ...attente, entree: 'a7.12' }).success, false, 'ni identifiant d\'entrée');
  assert.equal(schemaJetAttente.safeParse({ ...attente, sujet: 'p4m8x2k7' }).success, false, 'le sujet est une clé de participant, pas une référence');
  assert.equal(schemaJetAttente.safeParse({ ...attente, lance: 'serveur' }).success, false);
  for (const champ of ['jet', 'sujet', 'lance'] as const) {
    const { [champ]: _retire, ...reste } = attente;
    assert.equal(schemaJetAttente.safeParse(reste).success, false, `sans ${champ}`);
  }
});

test('l\'ordre d\'un bruitage : le son et, au besoin, son gain, rien d\'autre', () => {
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: { son: 'coup-sourd' } }).success, true);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: { son: 'coup-sourd', gain_db: -6 } }).success, true);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: { son: 'coup-sourd', gain_db: 13 } }).success, false);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: { son: 'coup-sourd', boucle: true } }).success, false);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: {} }).success, false);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'image', donnees: { son: 'coup-sourd' } }).success, false);
  assert.equal(schemaOrdreSon.safeParse({ genre: 'son', donnees: { son: 'coup-sourd' }, lecture: 'bruitage' }).success, false);
});

test('dans le fil, un pid a au moins huit caractères et un participant est rangé sous une clé de participant', () => {
  const p = etat().participants['j.antor'];
  assert.equal(schemaParticipantFil.safeParse(p).success, true);
  assert.equal(schemaParticipantFil.safeParse({ ...p, pid: 'k7f2qd' }).success, false, 'les exemples à six caractères sont périmés');
  assert.equal(schemaEtatFil.safeParse(etat({ participants: { 'j/antor': p } })).success, false);
  assert.equal(schemaEtatFil.safeParse(etat({ participants: { antor: p } })).success, false);
  assert.equal(schemaEtatFil.safeParse(etat({ trouvailles: { levier: { par: 'p4m8x2k7' } } })).success, false, 'celui qui trouve est nommé par sa clé');
  assert.equal(schemaVueTable.safeParse({ v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: { k7f2qd: { nom: null, media: null } }, efface: [], calme: true }).success, false);
});
