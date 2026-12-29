// The tabs of the game screen and the registry that fills its shell: pure, no render.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { seanceDuPaquet } from './acces-essai';
import { LIBELLES_ONGLETS, ONGLETS, adresseDeLOnglet, ongletDeLAdresse, ongletsMontres } from './onglets';
import { COQUILLE, aUneCourse, rassemblerCoquille, type PartieSeance } from './registre';

const charger = async () => ({ default: () => null });
const partie = (onglet: PartieSeance['onglet'], presente?: PartieSeance['presente']): PartieSeance => ({ onglet, charger, ...(presente ? { presente } : {}) });
const seance = seanceDuPaquet(SEANCE_EXEMPLE.paquet);
/** As the tool that brings races will say it: the session has a race when its preparation has an element of that genre. */
const aUneCoursePreparee: PartieSeance['presente'] = (s) => s.preparation.elements.some((e) => e.genre === 'swn/course');

test('les onglets : Notes, Personnages, Combat, Vaisseaux, Carte toujours ; Course seulement quand la séance en a une', () => {
  assert.deepEqual(ONGLETS.map((o) => LIBELLES_ONGLETS[o]), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Course', 'Carte']);
  assert.deepEqual(ongletsMontres(false), ['notes', 'personnages', 'combat', 'vaisseaux', 'carte']);
  assert.deepEqual(ongletsMontres(true), ['notes', 'personnages', 'combat', 'vaisseaux', 'course', 'carte']);
});

test('l’onglet suit ?onglet= : celui de l’adresse quand la séance le montre, sinon le premier', () => {
  const cinq = ongletsMontres(false);
  const six = ongletsMontres(true);
  assert.equal(ongletDeLAdresse('', cinq), 'notes');
  assert.equal(ongletDeLAdresse('?onglet=combat', cinq), 'combat');
  assert.equal(ongletDeLAdresse('onglet=carte', cinq), 'carte');
  assert.equal(ongletDeLAdresse('?mode=joueur&onglet=vaisseaux', cinq), 'vaisseaux');
  assert.equal(ongletDeLAdresse('?onglet=course', six), 'course');
  // An unknown tab, a tab the session does not show, a key of `Object.prototype`: the first.
  for (const autre of ['?onglet=course', '?onglet=journal', '?onglet=', '?onglet=toString', '?onglet=Notes']) assert.equal(ongletDeLAdresse(autre, cinq), 'notes', autre);
});

test('l’adresse d’un onglet : les autres paramètres sont gardés, l’onglet de départ ne s’écrit pas', () => {
  assert.equal(adresseDeLOnglet('', 'combat'), '?onglet=combat');
  assert.equal(adresseDeLOnglet('?onglet=combat', 'carte'), '?onglet=carte');
  assert.equal(adresseDeLOnglet('?onglet=combat', 'notes'), '');
  assert.equal(adresseDeLOnglet('?mode=joueur&onglet=combat', 'notes'), '?mode=joueur');
  assert.equal(adresseDeLOnglet('?mode=joueur', 'vaisseaux'), '?mode=joueur&onglet=vaisseaux');
  for (const o of ONGLETS) assert.equal(ongletDeLAdresse(adresseDeLOnglet('?mode=joueur', o), ONGLETS), o);
});

test('le registre de la page : une partie par onglet, les panneaux du socle puis ceux du système de jeu, la scène, la colonne et les messages', () => {
  assert.deepEqual(Object.keys(COQUILLE.parties), ['notes', 'personnages', 'combat', 'vaisseaux', 'course', 'carte']);
  assert.deepEqual(COQUILLE.panneaux.map((p) => [p.cle, p.touche?.nom, p.auMj]), [
    ['notes-scenes', undefined, true], ['notes-texte', undefined, true], ['notes-jet', undefined, true],
    ['journal', 'Dés et journal', true], ['ecran-joueurs', undefined, true],
    ['regie-images', undefined, true], ['regie-clore', undefined, true], ['regie-sons', undefined, true], ['regie-volume', undefined, true], ['regie-enchainer', undefined, true],
    ['report', 'Report sur les fiches', true], ['combat-sol', undefined, true],
  ]);
  assert.deepEqual([typeof COQUILLE.scene, typeof COQUILLE.regie, typeof COQUILLE.messages], ['function', 'function', 'function']);
  // The tab « Course » is shown for a session that has a race: the example session has one.
  assert.equal(aUneCourse(COQUILLE, seance), true);
  assert.equal(aUneCourse(COQUILLE, { ...seance, preparation: { ...seance.preparation, elements: seance.preparation.elements.filter((e) => e.genre !== 'swn/course') }, fil: { ...seance.fil, etat: { ...seance.fil.etat, episodes: {} } } }), false);
});

test('le registre rassemble le socle puis chaque outil : une partie par onglet, les panneaux dans l’ordre, une scène, une colonne, une place pour les messages', () => {
  const des = { cle: 'des-et-journal', charger, touche: { nom: 'Dés et journal', icone: (() => null) as never } };
  const r = rassemblerCoquille(
    { parties: [partie('notes'), partie('carte')], panneaux: [des], scene: charger, regie: charger, messages: charger },
    [{ outil: 'swn/seance', coquille: { parties: [partie('combat'), partie('course', aUneCoursePreparee)], panneaux: [{ cle: 'sons', charger }] } }, { outil: 'autre/seance' }],
  );
  assert.deepEqual(Object.keys(r.parties), ['notes', 'carte', 'combat', 'course']);
  assert.deepEqual(r.panneaux.map((p) => p.cle), ['des-et-journal', 'sons']);
  assert.equal(r.scene, charger);
  assert.equal(r.regie, charger);
  assert.equal(r.messages, charger);
  assert.equal(rassemblerCoquille({}, []).messages, null);
});

test('le registre refuse un onglet rempli deux fois, une clé de panneau fausse ou en double, une deuxième scène, une deuxième colonne, une deuxième place des messages', () => {
  const outil = (coquille: Parameters<typeof rassemblerCoquille>[0]) => [{ outil: 'swn/seance', coquille }];
  assert.throws(() => rassemblerCoquille({ parties: [partie('combat')] }, outil({ parties: [partie('combat')] })), /tab combat is filled twice \(swn\/seance\)/);
  assert.throws(() => rassemblerCoquille({ parties: [partie('journal' as never)] }, []), /« journal » \(core\) is not a tab/);
  assert.throws(() => rassemblerCoquille({ panneaux: [{ cle: 'Sons', charger }] }, []), /« Sons » \(core\) is not a panel key/);
  assert.throws(() => rassemblerCoquille({ panneaux: [{ cle: 'sons', charger }] }, outil({ panneaux: [{ cle: 'sons', charger }] })), /panel sons is registered twice/);
  assert.throws(() => rassemblerCoquille({ scene: charger }, outil({ scene: charger })), /place of the scene is filled twice/);
  assert.throws(() => rassemblerCoquille({ regie: charger }, outil({ regie: charger })), /right-hand column is filled twice/);
  assert.throws(() => rassemblerCoquille({ messages: charger }, outil({ messages: charger })), /place of the messages is filled twice/);
});

test('« Course » : montrée quand une partie la remplit ET dit que la séance a une course ; jamais avant que la séance soit ouverte', () => {
  const avec = rassemblerCoquille({}, [{ outil: 'swn/seance', coquille: { parties: [partie('course', aUneCoursePreparee)] } }]);
  assert.equal(aUneCourse(avec, seance), true);
  assert.equal(aUneCourse(avec, null), false);
  const sansCourse = seanceDuPaquet({ ...SEANCE_EXEMPLE.paquet, elements: SEANCE_EXEMPLE.paquet.elements.filter((e) => e.genre !== 'swn/course') });
  assert.equal(aUneCourse(avec, sansCourse), false);
  // A part that says nothing of the session is always there.
  assert.equal(aUneCourse(rassemblerCoquille({ parties: [partie('course')] }, []), sansCourse), true);
  assert.equal(aUneCourse(rassemblerCoquille({ parties: [partie('combat')] }, []), seance), false);
});

test('la séance d’essai : ce que le paquet porte, lu par un accès qui n’écrit rien', async () => {
  assert.deepEqual([seance.seance.entete.cle, seance.seance.role, seance.seance.bail, seance.fil.module], ['balise-muette-1', 'mj', null, 'table/fil']);
  assert.equal(seance.preparation.scenes.length, SEANCE_EXEMPLE.paquet.scenes.length);
  assert.deepEqual(Object.keys(await seance.acces.lireEtats(['fil', 'episode:absent'])), ['fil']);
  assert.equal(Object.keys(await seance.acces.lireEtats()).length, Object.keys(SEANCE_EXEMPLE.paquet.etats).length);
  await assert.rejects(seance.acces.commander([]), { name: 'ErreurAcces', code: 'indisponible' });
});
