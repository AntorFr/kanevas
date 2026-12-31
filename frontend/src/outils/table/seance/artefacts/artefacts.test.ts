// What a field of a display may follow, in which order its fields are shown, and with which settings a key shows it. Played by the
// real engine of the page on the example session, with a race that publishes a ranking.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { course } from '../../../../../../src/outils/swn/seance/course';
import { espace } from '../../../../../../src/outils/swn/seance/espace';
import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { ARTEFACT_EXEMPLE as CLE, MANIFESTE_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import { modulePj } from '../../../../../../src/outils/swn/seance/pj';
import { pnj } from '../../../../../../src/outils/swn/seance/pnj';
import { sol } from '../../../../../../src/outils/swn/seance/sol';
import { vaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import type { ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { depotMemoire } from '../donnees/depot-memoire';
import { monterJeu } from '../donnees/jeu';
import { accesMoteur } from '../donnees/moteur';
import { commandeFil } from '../joueurs/gestes';
import { champsDe } from '../joueurs/reglages';
import type { OutilSeance, ReglesOutil } from '../modules';
import { reglagesPrepares } from './montrer';
import { convient, lirePublications } from './publications';

/** The rules of the example session, as its tool gives them to the page. */
const REGLES: ReglesOutil = {
  modules: () => [modulePj, pnj, vaisseau, sol, espace, course] as unknown as ModuleSeance[], mesures: [], contexte: (part) => part,
  genresParticipant: [{ genre: 'swn/pj', module: 'swn/pj', libelle: 'Personnage', joueurs: true }, { genre: 'swn/pnj', module: 'swn/pnj', libelle: 'PNJ' }, { genre: 'swn/vaisseau', module: 'swn/vaisseau', libelle: 'Vaisseau' }],
};
const OUTILS: OutilSeance[] = [{ outil: 'swn/seance', modules: {}, regles: async () => REGLES }];
const ouvrir = (paquet = S.paquet) => accesMoteur({ depot: depotMemoire({ univers: S.univers, paquet, bail: S.bail }), monter: (lu) => monterJeu(lu, OUTILS) });

const COURSE = 'course-des-epaves';
const champ = (nom: 'classement' | 'tour' | 'note_mj') => MANIFESTE_EXEMPLE.etat!.properties[nom]!;

test('les données publiées sont celles des règles de la séance, avec leur forme ; un outil sans règles ne publie rien', async () => {
  const lues = await lirePublications([...OUTILS, {}]);
  const duCourse = lues.filter((d) => d.module === 'swn/course');
  assert.deepEqual(duCourse.map((d) => d.donnee), ['classement', 'etape']);
  assert.equal(duCourse[0]!.schema.type, 'array', 'an order that counts is a list');
  assert.deepEqual(await lirePublications([{}]), []);
});

test('une donnée n’est proposée qu’à un champ de sa forme ; ce qui ne se juge pas est proposé', async () => {
  const lues = await lirePublications(OUTILS);
  const de = (donnee: string) => lues.find((d) => d.module === 'swn/course' && d.donnee === donnee)!.schema;
  assert.deepEqual([convient(champ('classement'), de('classement')), convient(champ('tour'), de('etape'))], [true, true]);
  assert.deepEqual([convient(champ('classement'), de('etape')), convient(champ('tour'), de('classement')), convient(champ('note_mj'), de('etape'))], [false, false, false]);
  const rang = (props: object, plus: object = {}) => ({ type: 'array', items: { type: 'object', additionalProperties: false, properties: props, ...plus } });
  assert.equal(convient(rang({ nom: { type: 'string' } }), de('classement')), false, 'the display refuses the points');
  assert.equal(convient(rang({ nom: { type: 'string' }, points: { type: 'number' }, equipe: { type: 'string' } }, { required: ['equipe'] }), de('classement')), false, 'nobody gives the team');
  assert.equal(convient(rang({ nom: { type: 'string' }, points: { type: 'number' }, equipe: { type: 'string' } }), de('classement')), true);
  assert.equal(convient({ enum: ['calme', 'alerte'] }, { type: 'string' }), false);
  assert.equal(convient({ enum: ['calme', 'alerte'] }, { enum: ['calme'] }), true);
  assert.equal(convient({ anyOf: [{ type: 'string' }, { type: 'null' }] }, { type: 'integer' }), true);
});

test('le classement de la course se débranche et se rebranche d’une touche, et suit la course dans l’ordre', async () => {
  const acces = ouvrir();
  const publiees = await lirePublications(OUTILS);
  const lire = async () => {
    const [p, fil, { vue }] = [await acces.lirePreparation(), (await acces.lireFil()).etat as EtatFil, await acces.lireVue()];
    assert.ok(vue.vue.genre === 'artefact');
    return { etat: vue.vue.etat, champ: champsDe(p, fil, CLE, vue.vue, publiees).find((c) => c.champ === 'classement')! };
  };
  const branche = { episode: COURSE, donnee: 'classement' };
  const avant = await lire();
  assert.deepEqual([avant.champ.suit?.branche, avant.champ.sources.map((s) => s.nom)], [branche, ['La course des épaves (Classement)']]);
  const classement = avant.etat.classement as { nom: string; points: number }[];
  assert.ok(classement.length >= 2);
  assert.deepEqual(classement, [...classement].sort((a, b) => b.points - a.points), 'the first is the first');

  await acces.commander([commandeFil('artefact', { artefact: CLE, branches: { classement: null } })]);
  assert.deepEqual([(await lire()).champ.suit, (await lire()).etat.classement], [null, []]);
  await acces.commander([commandeFil('artefact', { artefact: CLE, branches: { classement: avant.champ.sources[0]!.branche } })]);
  assert.deepEqual((await lire()).etat.classement, classement);
});

test('les champs gardent l’ordre de la liste, même quand un objet a perdu le sien en route', async () => {
  const paquet = structuredClone(S.paquet);
  const etat = (paquet.artefacts[0]!.manifeste as unknown as typeof MANIFESTE_EXEMPLE).etat!;
  etat.properties = Object.fromEntries(Object.entries(etat.properties).sort(([a], [b]) => (a < b ? -1 : 1)));
  const acces = ouvrir(paquet);
  const noms = async () => champsDe(await acces.lirePreparation(), (await acces.lireFil()).etat as EtatFil, CLE, (await acces.lireVue()).vue.vue).map((c) => c.champ);
  assert.deepEqual(await noms(), ['classement', 'note_mj', 'tour']);
  etat.ordre = ['tour', 'classement'];
  const suite = ouvrir(paquet);
  assert.deepEqual(champsDe(await suite.lirePreparation(), (await suite.lireFil()).etat as EtatFil, CLE, (await suite.lireVue()).vue.vue).map((c) => c.champ), ['tour', 'classement', 'note_mj']);
});

test('un affichage se montre avec les réglages préparés, ceux de la scène d’abord ; sans action, sans réglage', () => {
  const action = (cle: string, section: string | null, position: number, titre: string) => ({
    cle, section, position, genre: 'action', forme: 1, donnees: { libelle: cle, effets: [{ effet: 'sons_couper', lectures: ['fond'] }, { effet: 'montrer', vue: { genre: 'artefact', artefact: CLE, reglages: { titre } } }] },
  });
  const p = {
    scenes: [{ cle: 'quai', section: 'le-quai' }, { cle: 'sillage', section: 'le-sillage' }],
    elements: [action('b', 'le-quai', 2, 'Au quai, plus tard'), action('a', 'le-quai', 1, 'Au quai'), action('c', 'le-sillage', 1, 'Au sillage')],
  } as unknown as Parameters<typeof reglagesPrepares>[0];
  assert.deepEqual(reglagesPrepares(p, CLE, 'sillage'), { titre: 'Au sillage' });
  assert.deepEqual(reglagesPrepares(p, CLE, 'quai'), { titre: 'Au quai' });
  assert.deepEqual(reglagesPrepares(p, CLE, null), { titre: 'Au quai' });
  assert.deepEqual(reglagesPrepares(p, 'autre', 'quai'), {});
});
