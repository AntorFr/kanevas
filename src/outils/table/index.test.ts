// The two tools of the session of play, as they are registered (AD-seance-1, session model § 9.1): the core, and what the
// game system brings to it (its three entities, the two natures of its catalogue).
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { verifierDeclaration } = await import('../declaration.js');
const { swn } = await import('../swn/index.js');
const { brancherLectureCombats } = await import('../swn/seance/index.js');
const { jetsSwn } = await import('../swn/seance/jets.js');
const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../../services/comptes.js');
const { creerUnivers } = await import('../../services/univers.js');
const { NATURE_ELEMENTS, table } = await import('./index.js');
const { NATURE_LOT_ELEMENTS } = await import('../../services/table/elements.js');
const { enregistrerTable, porteSession } = await import('./routes.js');

test('le module table porte un seul outil, table/seance : une aide pour tout système, sans dépendance, offerte à un jeton', () => {
  verifierDeclaration(table);
  assert.equal(table.nom, 'table');
  assert.deepEqual(table.outils.map((o) => o.cle), ['table/seance']);
  const socle = table.outils[0]!;
  assert.deepEqual([socle.type, socle.portee, socle.dependances, socle.parJeton], ['aide', 'tous', [], true]);
  assert.deepEqual(socle.visibiliteParDefaut, { mj: true, joueur: false });
  assert.equal(socle.seance, undefined, 'le socle ne contribue pas : il reçoit');
  assert.equal(socle.catalogue, undefined);
  // What the services of the session hand to the declaration: its data, the leaving of a member, the nature of a batch.
  assert.deepEqual([typeof socle.donnees?.compter, typeof socle.donnees?.effacer, typeof socle.membreRetire], ['function', 'function', 'function']);
  assert.deepEqual(socle.importation?.natures.map((n) => n.nom), [NATURE_ELEMENTS]);
  assert.equal(NATURE_ELEMENTS, NATURE_LOT_ELEMENTS, 'la nature déclarée est celle que le service des éléments compte dans un lot');
});

test('swn/seance dépend des personnages et des vaisseaux, et apporte ses trois entités, ses trois épisodes et les deux natures de son catalogue', () => {
  verifierDeclaration(swn);
  const regles = swn.outils.find((o) => o.cle === 'swn/seance')!;
  assert.deepEqual([regles.type, regles.portee, regles.dependances], ['aide', 'avec-systeme', ['swn/personnages', 'swn/vaisseaux']]);
  assert.deepEqual(swn.outils.filter((o) => o.seance).map((o) => o.cle), ['swn/seance']);
  const s = regles.seance!;
  assert.deepEqual(s.modules().map((m) => [m.cle, m.role]), [
    ['swn/pj', 'entite'], ['swn/pnj', 'entite'], ['swn/vaisseau', 'entite'], ['swn/sol', 'episode'], ['swn/espace', 'episode'], ['swn/course', 'episode'],
  ]);
  // The hit points lost and given back serve a character and an NPC: one declaration, no measure twice.
  assert.deepEqual(s.mesures.map((m) => m.nom), [
    'swn.pv_perdus', 'swn.pv_rendus', 'swn.effort_engage', 'swn.effort_rendu',
    'swn.vaisseau.coque_perdue', 'swn.vaisseau.coque_rendue', 'swn.vaisseau.coque_reglee',
    'swn.course.pv_perdus', 'swn.course.pv_rendus', 'swn.course.points', 'swn.course.points_chauffe',
  ]);
  // Only the characters are the players' own kind: a ship is theirs or their opponents'.
  assert.deepEqual(s.genresParticipant.map((g) => [g.genre, g.module, g.joueurs]), [['swn/pj', 'swn/pj', true], ['swn/pnj', 'swn/pnj', undefined], ['swn/vaisseau', 'swn/vaisseau', undefined]]);
  // Each episode is born of its own genre of element.
  assert.deepEqual(s.genresElement.map((g) => g.genre), ['swn/rencontre', 'swn/engagement', 'swn/course']);
  assert.deepEqual([s.genresEffet, s.jets], [undefined, jetsSwn]);
  assert.deepEqual(regles.catalogue?.natures.map((n) => n.nom), ['profils', 'vaisseaux_combat']);
  assert.deepEqual([typeof regles.donnees?.compter, typeof regles.donnees?.effacer], ['function', 'function']);
  // A kind it does not bring starts nothing, and reports nothing.
  assert.equal(s.amorcer(undefined as never, { compteId: 1 }, 1, { genre: 'swn/inconnu', source: 'x' }), null);
  assert.equal(swn.outils.at(-1)!.cle, 'swn/seance', 'inscrit après les outils dont il dépend');
});

test('SWN dit d’un vaisseau s’il est celui des joueurs par son camp, et relit les fiches des personnages et des vaisseaux', () => {
  const s = swn.outils.find((o) => o.cle === 'swn/seance')!.seance!;
  const cote = (genre: string, etat: unknown) => s.joueurs!({ cle: 'x', genre, etat });
  assert.deepEqual([cote('swn/vaisseau', { camp: 'joueurs' }), cote('swn/vaisseau', { camp: 'adversaires' }), cote('swn/vaisseau', undefined)], [true, false, false]);
  assert.deepEqual([cote('swn/pj', {}), cote('swn/pnj', {})], [undefined, undefined], 'pour eux, la marque du genre');
  // A frozen profile is never read again; a kind it does not bring neither.
  const relu = (genre: string) => s.rafraichir!({ cle: 'x', genre, espace: 'entite:x', etat: {}, amorce: {} }, undefined);
  assert.deepEqual([relu('swn/pnj'), relu('swn/inconnu')], [[], []]);
  assert.throws(() => relu('swn/vaisseau'), 'une amorce de vaisseau qui ne tient pas son schéma est une faute');
});

test('un vaisseau ne s’amorce qu’une fois le lecteur des fiches de combat posé, et c’est lui qui est appelé', () => {
  const s = swn.outils.find((o) => o.cle === 'swn/seance')!.seance!;
  const db = openDb(':memory:');
  migrate(db);
  const mj = { compteId: assurerCompte(db, 'antor').id };
  const u = creerUnivers(db, mj.compteId, { nom: 'Les confins' }).id;
  const amorcer = () => s.amorcer(db, mj, u, { genre: 'swn/vaisseau', source: 'le-colibri' });
  // Before the routes of the module are registered nothing reads a combat sheet: a developer error, said as such.
  assert.throws(amorcer, /reader of the combat sheets is not laid/);
  const demandes: (readonly string[] | undefined)[] = [];
  brancherLectureCombats((_db, _acteur, _univers, cles) => { demandes.push(cles); return { combats: [] }; });
  assert.throws(amorcer, (e: { code?: string }) => e.code === 'introuvable');
  assert.deepEqual(demandes, [['le-colibri']]);
});

test('les routes du module table sont chargées par import différé, et toutes sous l’adresse de la séance', () => {
  assert.equal(typeof table.routes, 'function');
  const adresses: string[] = [];
  const noter = (url: string) => { adresses.push(url); };
  const app = { route: ({ url }: { url: string }) => noter(url), get: noter, post: noter, put: noter, delete: noter, addHook: () => {} };
  const garde = () => async () => {};
  const porte = porteSession(garde as never);
  assert.equal(porte.racine, '/api/univers/:id/outils/table');
  enregistrerTable(app as never, porte);
  assert.ok(adresses.length > 0);
  assert.deepEqual(adresses.filter((a) => !a.startsWith('/api/univers/:id/outils/table/seance/')), []);
});
