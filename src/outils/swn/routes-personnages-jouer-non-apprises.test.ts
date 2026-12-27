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
