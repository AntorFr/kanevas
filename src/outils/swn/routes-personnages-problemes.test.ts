import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// B-197 by the route (fiche kanevas-personnages-monter-conformite): the view of GET /:pid carries `problemes`, recomputed at each read.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { poserPersonnage } = await import('../../services/swn/personnages.js');
const { appliquerCatalogue } = await import('../../services/catalogues.js');

test('B-197 : [] sur Marta et Orlan ; un niveau 3 rompu par un catalogue réimporté est nommé, lu par la joueuse liée, et le jeu s’écrit', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const univers = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const compte = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const id = (cle: string) => un('SELECT id FROM swn_personnages WHERE cle = ?', cle).id as number;
  const appel = (u: string, method: 'GET' | 'PUT', chemin: string, payload?: object) => app.inject({
    method, url: `/api/univers/${univers}/outils/swn/personnages${chemin}`, payload,
    headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: compte(u), groups: [] }))}` },
  });
  const lire = async (u: string, pid: number) => (await appel(u, 'GET', `/${pid}`)).json() as any;

  assert.deepEqual((await lire('lea', id('marta-venn'))).problemes, []);
  assert.deepEqual((await lire('mira', id('orlan-pike'))).problemes, []);

  const marta = JSON.parse(un("SELECT histoire FROM swn_personnages WHERE cle = 'marta-venn'").histoire);
  const { id: rompu } = poserPersonnage(app.db, { compteId: compte('antor') }, univers, {
    nom: 'Sile Varo', xp: 7, compteId: compte('lea'),
    histoire: {
      ...marta,
      niveaux: [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
      ],
    },
  });
  assert.deepEqual((await lire('lea', rompu)).problemes, []);

  const exemple = JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));
  exemple.competences.find((c: any) => c.cle === 'bagarre').donnees.psychique = true;
  appliquerCatalogue(app.db, { compteId: compte('antor') }, { niveau: 'univers', id: univers }, 'swn/personnages', exemple);

  const ligne = ["Le niveau 3 achète Bagarre-0, qui n'est plus possible."];
  const vue = await lire('lea', rompu);
  assert.deepEqual(vue.problemes, ligne);
  assert.deepEqual((await lire('mira', rompu)).problemes, ligne);
  assert.ok(!/problemes/.test(un('SELECT resultat FROM swn_personnages WHERE id = ?', rompu).resultat), 'never stored');

  const ecrit = await appel('lea', 'PUT', `/${rompu}/jeu`, { version_jeu: vue.version_jeu, etat_jeu: { pv_actuels: 3 } });
  assert.equal(ecrit.statusCode, 200);
  assert.equal((ecrit.json() as any).etat_jeu.pv_actuels, 3);
  assert.deepEqual((ecrit.json() as any).problemes, ligne);
  assert.ok(!/problemes/.test(un('SELECT resultat FROM swn_personnages WHERE id = ?', rompu).resultat), 'never stored, after a write');
  await app.close();
});
