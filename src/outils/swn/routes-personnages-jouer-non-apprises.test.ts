import assert from 'node:assert/strict';
import { test } from 'node:test';

// B-178, E-45 « Skills »: the list holds every skill of the catalogue, the ones not learnt included (the page rolls them at −1).
// A psychic skill not learnt cannot be used, so it is not offered; a hidden element is never named to a player (V-3).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('B-178 : la vue nomme à part les compétences non apprises ; avec les acquises, elles couvrent le catalogue non psychique', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const univers = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = un("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const cookie = `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: un("SELECT id FROM comptes WHERE username = 'lea'").id, groups: [] }))}`;
  const lire = async (chemin: string) => (await app.inject({ method: 'GET', url: `/api/univers/${univers}/outils/swn/personnages${chemin}`, headers: { cookie } })).json() as any;

  const vue = await lire(`/${marta}`);
  const catalogue = (await lire('/catalogue')).natures.competences as any[];
  const acquises = vue.fiche.competences.map((c: any) => c.cle);
  assert.deepEqual(
    vue.non_apprises.map((c: any) => c.cle).sort(),
    catalogue.filter((c) => !c.donnees?.psychique && !acquises.includes(c.cle)).map((c) => c.cle).sort(),
  );
  assert.ok(vue.non_apprises.length > 0, 'Marta n’a pas tout appris');
  assert.deepEqual([...new Set(vue.non_apprises.map((c: any) => c.niveau))], [-1]);
  await app.close();
});

// V-3 and « a psychic skill not learnt cannot be used »: what the list must never offer, and to whom.
test('B-178 : une compétence masquée non apprise ne sort que pour le MJ hors mode joueur ; une psychique non apprise, pour personne ; l’écriture du jeu répond la même liste', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const univers = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = un("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const compte = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const appel = (u: string, method: 'GET' | 'PUT', suffixe = '', payload?: object) => app.inject({
    method, url: `/api/univers/${univers}/outils/swn/personnages/${marta}${suffixe}`, payload,
    headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: compte(u), groups: [] }))}` },
  });
  const cles = (v: any) => (v.non_apprises as any[]).map((c) => c.cle);
  const lire = async (u: string, q = '') => (await appel(u, 'GET', q)).json() as any;

  assert.ok(cles(await lire('lea')).includes('bagarre'), 'sans masque, offerte');
  app.db.prepare("UPDATE swn_catalogue_competences SET masque = 1, description = 'Secret du MJ' WHERE univers_id = ? AND cle = 'bagarre'").run(univers);
  const lea = await appel('lea', 'GET');
  assert.equal(lea.statusCode, 200);
  assert.ok(!cles(lea.json()).includes('bagarre'), 'joueuse');
  assert.ok(cles(lea.json()).length > 0, 'les autres restent');
  assert.ok(!/Secret du MJ/.test(lea.body));
  assert.ok(cles(await lire('mira')).includes('bagarre'), 'MJ hors mode joueur');

  const ecrit = await appel('lea', 'PUT', '/jeu', { version_jeu: (lea.json() as any).version_jeu, etat_jeu: { pv_actuels: 3 } });
  assert.equal(ecrit.statusCode, 200);
  assert.deepEqual(cles(ecrit.json()), cles(lea.json()), 'la réponse de l’écriture garde la liste, sans la masquée');

  // Mira linked to Marta and reading in player mode is a player.
  app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(compte('mira'), marta);
  assert.ok(!cles(await lire('mira', '?mode=joueur')).includes('bagarre'), 'MJ en mode joueur');

  // A psychic skill not learnt is offered to nobody.
  const restante = cles(await lire('mira'))[0]!;
  const ligne = un('SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = ?', univers, restante);
  app.db.prepare('UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = ?')
    .run(JSON.stringify({ ...JSON.parse(ligne.donnees), psychique: true }), univers, restante);
  assert.ok(!cles(await lire('mira')).includes(restante), 'psychique non apprise');
  await app.close();
});
