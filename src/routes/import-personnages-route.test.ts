import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Review of kanevas-personnages-import-route (B-186, P-56, AD-personnages-import-2, 3, 6, K-6, C-5): the characters import door, by `inject`.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { poserActivation } = await import('../services/outils.js');

const T = 'swn/personnages';
const ex = (nom: string) => JSON.parse(readFileSync(new URL(`../outils/swn/exemples/${nom}`, import.meta.url), 'utf8'));

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const antor = trouverCompte(app.db, 'antor')!.id;
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const K = un('SELECT id FROM univers WHERE nom = ?', 'Univers voisin').id as number;
  poserActivation(app.db, antor, { niveau: 'univers', id: E }, T, true);
  const tok = (outils?: string[], univers = E) => creerJeton(app.db, antor, univers, { nom: 'T', dureeJours: 30, outils }, app.horloge());
  const t = tok([T]).valeur;
  const req = (valeur: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown, univers = E, prefixe = '/api/import/v1') =>
    app.inject({ method, url: `${prefixe}/univers/${univers}${url}`, headers: { authorization: `Bearer ${valeur}` }, payload: payload as any });
  const ouvrir = async (valeur = t) => (await req(valeur, 'POST', `/lots?outil=${T}`)).json().lotId as number;
  const put = (valeur: string, corps: unknown, lot?: number, prefixe = '/api/import/v1', univers = E) =>
    req(valeur, 'PUT', `/outils/${T}/personnages${lot ? `?lot=${lot}` : ''}`, corps, univers, prefixe);
  const catalogue = (lot?: number, corps: unknown = ex('catalogue-essai-personnages.json'), valeur = t) =>
    req(valeur, 'PUT', `/outils/${T}/catalogue?niveau=univers${lot ? `&lot=${lot}` : ''}`, corps);
  const nb = (s: string) => un(`SELECT COUNT(*) n FROM ${s}`).n as number;
  const base = nb('swn_personnages');
  return { app, antor, E, K, t, tok, req, put, ouvrir, catalogue, nb, un, base };
}

test('catalogue (8 natures, rejeu 0/0) puis 2 personnages créés ; rejeu 2 inchangées, etat_jeu intact ; fiches et sections inchangées', async () => {
  const w = await monde();
  const fiches = w.nb('fiches'), sections = w.nb('sections');
  const lot = await w.ouvrir();
  // The stub already carries this catalogue (bouchon/depart.ts): a first push is all « inchanges », a new element is « ajoutes ».
  const f = ex('catalogue-essai-personnages.json');
  const c = await w.catalogue(lot);
  assert.equal(c.statusCode, 200, c.body);
  assert.equal(Object.keys(c.json().natures).length, 8, c.body);
  for (const n of Object.keys(c.json().natures)) assert.deepEqual(c.json().natures[n], { ajoutes: 0, modifies: 0, inchanges: f[n].length, refuses: 0 }, n);
  const plus = { ...f, competences: [...f.competences, { cle: 'nouvelle-d-essai', nom: 'Nouvelle', donnees: {} }] };
  const c1 = await w.catalogue(lot, plus);
  assert.equal(c1.json().natures.competences.ajoutes, 1, c1.body);
  const c2 = await w.catalogue(lot, plus);
  for (const n of Object.keys(c2.json().natures)) assert.deepEqual([c2.json().natures[n].ajoutes, c2.json().natures[n].modifies], [0, 0], n);
  const r = await w.put(w.t, ex('personnages-essai.json'), lot);
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().natures.personnages, { creees: 2, mises_a_jour: 0, inchangees: 0, refusees: 0 });
  const etat = w.un("SELECT etat_jeu FROM swn_personnages WHERE cle = 'maelle-d-essai'");
  assert.ok(etat.etat_jeu.includes('charges_restantes'));
  const avantEtat = JSON.stringify(w.app.db.prepare('SELECT * FROM swn_personnages ORDER BY cle').all());
  const r2 = await w.put(w.t, ex('personnages-essai.json'), lot, '/api/v1');
  assert.deepEqual(r2.json().natures.personnages, { creees: 0, mises_a_jour: 0, inchangees: 2, refusees: 0 });
  assert.equal(JSON.stringify(w.app.db.prepare('SELECT * FROM swn_personnages ORDER BY cle').all()), avantEtat);
  assert.equal(w.nb('swn_personnages'), w.base + 2);
  const l = (await w.req(w.t, 'GET', `/lots/${lot}`)).json();
  assert.deepEqual(l.compteurs.personnages, { creees: 2, mises_a_jour: 0, inchangees: 2, refusees: 0 });
  assert.equal(w.nb('fiches'), fiches); assert.equal(w.nb('sections'), sections);
});

test('élément fautif du catalogue : refusé avec sa clé et son champ', async () => {
  const w = await monde();
  const f = ex('catalogue-essai-personnages.json');
  const mauvais = { ...f, competences: [...f.competences, { cle: 'cassee', donnees: {} }] };
  const r = await w.catalogue(undefined, mauvais);
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().natures.competences.refuses, 1, r.body);
  assert.ok(r.body.includes('cassee') && r.body.includes('nom'), r.body);
});

test('compétence inconnue : refusée avec son chemin, le lot la compte ; les autres passent', async () => {
  const w = await monde();
  const lot = await w.ouvrir();
  await w.catalogue(lot);
  const f = ex('personnages-essai.json');
  const mauvais = JSON.parse(JSON.stringify(f.personnages[1]));
  mauvais.cle = 'fautive';
  mauvais.histoire.creation.instantane.competences = { 'COMPETENCE-INCONNUE': 1 };
  const r = await w.put(w.t, { personnages: [mauvais, f.personnages[0]] }, lot);
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().natures.personnages, { creees: 1, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(r.json().refus[0].cle, 'fautive');
  assert.match(r.json().refus[0].raison, /COMPETENCE-INCONNUE/);
  const l = (await w.req(w.t, 'GET', `/lots/${lot}`)).json();
  assert.equal(l.compteurs.personnages.refusees, 1);
  assert.ok(JSON.stringify(l).includes('fautive'));
  assert.equal(w.nb("swn_personnages WHERE cle = 'fautive'"), 0);
});

test('jeton de MJ dont le compte devient joueur : 403 refuse, le lot ne compte rien', async () => {
  const w = await monde();
  const lot = await w.ouvrir();
  await w.catalogue(lot);
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.antor, w.E);
  const r = await w.put(w.t, ex('personnages-essai.json'), lot);
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().code, 'refuse');
  assert.equal(w.nb('swn_personnages'), w.base);
  const l = (await w.req(w.t, 'GET', `/lots/${lot}`));
  assert.ok(!l.json().compteurs?.personnages || Object.values(l.json().compteurs.personnages).every((v) => v === 0), l.body);
});

test('jeton de contenu, jeton swn/vaisseaux, révoqué : 401 jeton_invalide, aucun lot ouvert, rien écrit', async () => {
  const w = await monde();
  const lots0 = w.nb('lots_import');
  for (const v of [w.tok().valeur, w.tok(['swn/vaisseaux']).valeur]) {
    for (const p of ['/api/import/v1', '/api/v1']) {
      const x = await w.put(v, ex('personnages-essai.json'), undefined, p);
      assert.equal(x.statusCode, 401);
      assert.equal(x.json().code, 'jeton_invalide');
    }
    assert.equal((await w.req(v, 'POST', `/lots?outil=${T}`)).statusCode, 401);
  }
  assert.equal(w.nb('lots_import'), lots0);
  assert.equal(w.nb('swn_personnages'), w.base);
});

test('autre univers 404 ; lot clos 409 ; lot d\'un autre outil 400 ; > 100 éléments 400 sans écriture ; sans lot rien compté', async () => {
  const w = await monde();
  const lot = await w.ouvrir();
  await w.catalogue(lot);
  assert.equal((await w.put(w.t, ex('personnages-essai.json'), undefined, '/api/import/v1', w.K)).statusCode, 404);
  const gros = { personnages: Array.from({ length: 101 }, (_, i) => ({ ...ex('personnages-essai.json').personnages[1], cle: `g-${i}` })) };
  const g = await w.put(w.t, gros, lot);
  assert.equal(g.statusCode, 400, g.body);
  assert.equal(w.nb('swn_personnages'), w.base);
  const sans = await w.put(w.t, ex('personnages-essai.json'));
  assert.equal(sans.statusCode, 200, sans.body);
  assert.equal(sans.json().natures.personnages.creees, 2);
  const l0 = (await w.req(w.t, 'GET', `/lots/${lot}`)).json();
  assert.equal(l0.compteurs.personnages?.creees ?? 0, 0);
  assert.equal((await w.req(w.t, 'POST', `/lots/${lot}/clore`)).statusCode, 200);
  const clos = await w.put(w.t, ex('personnages-essai.json'), lot);
  assert.equal(clos.statusCode, 409);
  assert.equal(clos.json().code, 'lot_clos');
});

test('outil désactivé et autre outil : octet pour octet comme une route inconnue', async () => {
  const w = await monde();
  const inconnu = await w.req(w.t, 'PUT', `/outils/${T}/nimportequoi`, {});
  poserActivation(w.app.db, w.antor, { niveau: 'univers', id: w.E }, T, false);
  const off = await w.put(w.t, ex('personnages-essai.json'));
  assert.equal(off.statusCode, 404);
  assert.equal(off.body, inconnu.body);
  const tt = w.tok([T, 'swn/vaisseaux']).valeur;
  const autre = await w.req(tt, 'PUT', '/outils/swn/vaisseaux/personnages', ex('personnages-essai.json'));
  assert.equal(autre.statusCode, 404);
  assert.equal(w.nb('swn_personnages'), w.base);
});
