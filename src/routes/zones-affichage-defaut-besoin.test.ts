import assert from 'node:assert/strict';
import { test } from 'node:test';

// Exit criterion of kanevas-carte-rendu-zones-routes-porte (B-118, AD-zonesroutes-1, T-5, T-9): the zone's `affichage_defaut`
// by the zone routes, the import and the reads. Expected values are written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerGalaxie, rendreVisibleGalaxie } = await import('../services/swn/galaxies.js');

const G = 'swn/galaxie';
const CARRE = [[0, 0], [2, 0], [2, 2], [0, 2]];

async function monde() {
  const app = await monterInstance(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const id = (n: string) => trouverCompte(app.db, n)!.id;
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const gal = creerGalaxie(app.db, id('antor'), E, { titre: 'Galaxie des zones' }).id;
  rendreVisibleGalaxie(app.db, id('antor'), E, gal, true, 1);
  const t = creerJeton(app.db, id('antor'), E, { nom: 'T', dureeJours: 30, outils: [G] }, app.horloge()).valeur;
  const cookies = new Map<string, string>();
  const cookie = async (compte: string) => {
    if (!cookies.has(compte)) {
      const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
      cookies.set(compte, `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}`);
    }
    return cookies.get(compte)!;
  };
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${gal}`;
  const api = async (compte: string, method: 'GET' | 'POST' | 'PATCH', suite: string, payload?: unknown) =>
    app.inject({ method, url: base + suite, headers: { cookie: await cookie(compte) }, payload: payload as any });
  const put = (corps: unknown) => app.inject({ method: 'PUT', url: `/api/import/v1/univers/${E}/outils/swn/galaxie/galaxies/${gal}`,
    headers: { authorization: `Bearer ${t}` }, payload: corps as any });
  const blocs = async (compte: string) => (await api(compte, 'GET', '/blocs?de=-4,-4&a=4,4')).json().zones as any[];
  return { app, un, api, put, blocs };
}
const nouvelle = (extra: object = {}) => ({ nom: 'Marches', contour: CARRE, ...extra });

test('POST sans le champ relit vrai, avec false relit false ; lecture des blocs et de la zone', async () => {
  const w = await monde();
  const a = await w.api('antor', 'POST', '/zones', nouvelle());
  assert.equal(a.statusCode, 201, a.body);
  assert.equal(a.json().affichage_defaut, true);
  const b = await w.api('antor', 'POST', '/zones', nouvelle({ nom: 'Vides', affichage_defaut: false }));
  assert.equal(b.statusCode, 201, b.body);
  assert.equal(b.json().affichage_defaut, false);
  const vues = await w.blocs('antor');
  assert.equal(vues.find((z) => z.nom === 'Marches').affichage_defaut, true);
  assert.equal(vues.find((z) => z.nom === 'Vides').affichage_defaut, false);
  assert.equal(w.un("SELECT affichage_defaut a FROM swn_zones WHERE nom = 'Vides'").a, 0);
});

test('PATCH change la valeur, monte la version ; version périmée = conflit ; non-booléen = invalide avec le champ', async () => {
  const w = await monde();
  const z = (await w.api('antor', 'POST', '/zones', nouvelle())).json();
  assert.equal(z.version, 1);
  const p = await w.api('antor', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: false, version: 1 });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().affichage_defaut, false);
  assert.equal(p.json().version, 2);
  const perime = await w.api('antor', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: true, version: 1 });
  assert.equal(perime.statusCode, 409, perime.body);
  assert.equal(w.un('SELECT affichage_defaut a FROM swn_zones WHERE cle = ?', z.cle).a, 0);
  for (const mauvais of ['true', 'non', 1, 0, null, [], {}]) {
    const r = await w.api('antor', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: mauvais, version: 2 });
    assert.equal(r.statusCode, 400, `${JSON.stringify(mauvais)} : ${r.body}`);
    assert.equal(r.json().champ, 'affichage_defaut');
  }
  const crea = await w.api('antor', 'POST', '/zones', nouvelle({ nom: 'Autre', affichage_defaut: 'oui' }));
  assert.equal(crea.statusCode, 400, crea.body);
  assert.equal(crea.json().champ, 'affichage_defaut');
  assert.equal(w.un('SELECT affichage_defaut a, version v FROM swn_zones WHERE cle = ?', z.cle).v, 2);
  const retour = await w.api('antor', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: true, version: 2 });
  assert.equal(retour.json().affichage_defaut, true);
  assert.equal(retour.json().version, 3);
});

test('un joueur n\'écrit pas ; une zone secrète lui est absente, une zone publique porte la clé', async () => {
  const w = await monde();
  const z = (await w.api('antor', 'POST', '/zones', nouvelle({ affichage_defaut: false }))).json();
  const s = (await w.api('antor', 'POST', '/zones', nouvelle({ nom: 'Cachée', secret: true, affichage_defaut: false }))).json();
  const refus = await w.api('lea', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: true, version: 1 });
  assert.ok(refus.statusCode === 403 || refus.statusCode === 404, refus.body);
  assert.equal(w.un('SELECT affichage_defaut a FROM swn_zones WHERE cle = ?', z.cle).a, 0);
  const postJoueur = await w.api('lea', 'POST', '/zones', nouvelle({ nom: 'Pirate' }));
  assert.ok(postJoueur.statusCode === 403 || postJoueur.statusCode === 404, postJoueur.body);
  const vuesJoueur = await w.blocs('lea');
  assert.deepEqual(vuesJoueur.map((v) => v.nom), ['Marches']);
  assert.equal(vuesJoueur[0].affichage_defaut, false);
  assert.equal(vuesJoueur[0].secret, undefined);
  const secrete = await w.api('lea', 'GET', `/zones/${s.cle}`);
  assert.equal(secrete.statusCode, 404, secrete.body);
  const mj = await w.blocs('antor');
  assert.equal(mj.length, 2);
});

test('import : valeur donnée écrite ; rejeu identique inchangé ; autre valeur modifiée ; clé absente = valeur gardée, vrai à la création', async () => {
  const w = await monde();
  const zone = (extra: object = {}) => ({ cle: 'marches', nom: 'Marches', contour: CARRE, ...extra });
  const envoi = (z: object) => w.put({ systemes: [], routes: [], zones: [z] });
  const stats = (r: any) => r.json().natures.zones;
  const valeur = () => w.un("SELECT affichage_defaut a, version v FROM swn_zones WHERE cle = 'marches'");

  // absent at creation: true
  let r = await envoi(zone());
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(stats(r).creees, 1);
  assert.deepEqual(valeur(), { a: 1, v: 1 });
  // replay without the key: nothing changes
  r = await envoi(zone());
  assert.equal(stats(r).inchangees, 1, r.body);
  assert.deepEqual(valeur(), { a: 1, v: 1 });
  // another value: modified
  r = await envoi(zone({ affichage_defaut: false }));
  assert.equal(stats(r).mises_a_jour, 1, r.body);
  assert.deepEqual(valeur(), { a: 0, v: 2 });
  // same value: unchanged
  r = await envoi(zone({ affichage_defaut: false }));
  assert.equal(stats(r).inchangees, 1, r.body);
  assert.deepEqual(valeur(), { a: 0, v: 2 });
  // key absent on an existing zone with false: kept false, unchanged
  r = await envoi(zone());
  assert.equal(stats(r).inchangees, 1, r.body);
  assert.deepEqual(valeur(), { a: 0, v: 2 });
  // key absent while another field changes: the switch stays false
  r = await envoi(zone({ nom: 'Marches du nord' }));
  assert.equal(stats(r).mises_a_jour, 1, r.body);
  assert.deepEqual(valeur(), { a: 0, v: 3 });
  // back to true
  r = await envoi(zone({ nom: 'Marches du nord', affichage_defaut: true }));
  assert.equal(stats(r).mises_a_jour, 1, r.body);
  assert.deepEqual(valeur(), { a: 1, v: 4 });
  // created with false
  r = await envoi({ cle: 'vides', nom: 'Vides', contour: CARRE, affichage_defaut: false });
  assert.equal(stats(r).creees, 1, r.body);
  assert.equal(w.un("SELECT affichage_defaut a FROM swn_zones WHERE cle = 'vides'").a, 0);
  // non-boolean: refused, nothing written
  r = await envoi({ cle: 'vides', nom: 'Vides', contour: CARRE, affichage_defaut: 'faux' });
  assert.equal(stats(r).refusees, 1, r.body);
  assert.equal(stats(r).mises_a_jour, 0, r.body);
  assert.equal(w.un("SELECT affichage_defaut a FROM swn_zones WHERE cle = 'vides'").a, 0);
});
