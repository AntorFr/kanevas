// B-jeton-2 (kanevas-jeton-permissions) : tests d'ensemble à la porte, écrits depuis le besoin (fiche : « Livre » et critère de
// sortie ; docs/parcours.md B-jeton-2, P-25 ; docs/ecrans.md E-23, E-5), pas depuis le code. Les attendus sont des littéraux.
// Monde : le bouchon (antor MJ d'« Éneria d'essai » et de « Lame d'Ébène » ; lea joueuse de « Lame d'Ébène » ; admin).
//
// PLAN
//   nominal   : jeton « Contenu » seul + PATCH {contenu, outils:[galaxie]} -> la même valeur importe une galaxie (401 avant, 200 après)
//               et lit encore le contenu ; la liste dit les nouvelles permissions ; valeur/nom/expiration inchangés
//               retirer « Contenu » -> 401 jeton_invalide sur une route de contenu et sur /mcp dès la requête suivante ; l'outil reste ouvert
//               l'administrateur change les permissions par /api/instance/jetons/:jid
//   bords     : aucune permission -> 400 invalide, champ permissions, et le jeton garde ses permissions ; contenu sans outils -> idem ;
//               acces seul garde les permissions ; un corps qui porte nom/expiration/valeur ne les change pas ; ensemble identique accepté
//   échec     : outil inconnu -> 400 invalide, champ outils ; outil non offrable (joueuse) -> idem ; jeton révoqué -> 409 ;
//               jeton d'un autre -> 404 ; jeton déjà permissionné à une valeur fausse (contenu non booléen) -> 400
//   exclusion : un non-administrateur ne modifie pas par la route d'instance ; un jeton retiré ne se réactive pas par un PATCH de acces seul
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerGalaxie } = await import('../services/swn/galaxies.js');

const G = 'swn/galaxie';
type App = Awaited<ReturnType<typeof monterApi>>;

async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}

async function monde() {
  const app = await monterApi(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const antor = await connecter(app, 'antor');
  const admin = await connecter(app, 'admin');
  const lea = await connecter(app, 'lea');
  const id = trouverCompte(app.db, 'antor')!.id;
  const univers = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const E = univers("Éneria d'essai");
  const L = univers("Lame d'Ébène");
  const gal = creerGalaxie(app.db, id, E, { titre: 'Galaxie du bord' }).id;
  const acces = { tous: false, univers: [{ universId: E, niveau: 'ecriture' }] };
  const creer = async (corps: Record<string, unknown>, headers = antor, nom = 'Import Éneria') => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers,
      payload: { nom, dureeJours: 30, acces, ...corps } });
    assert.equal(r.statusCode, 201, r.body);
    return { valeur: r.json().valeur as string, id: r.json().jeton.id as number, jeton: r.json().jeton };
  };
  const patch = (jid: number, payload: unknown, headers = antor, base = '/api/compte/jetons') =>
    app.inject({ method: 'PATCH', url: `${base}/${jid}`, headers, payload: payload as never });
  const liste = async (headers = antor) => ((await app.inject({ method: 'GET', url: '/api/compte/jetons', headers })).json().jetons as
    { id: number; nom: string; contenu: boolean; outils: string[]; expireLe: string }[]);
  const lecture = (valeur: string) => app.inject({ method: 'GET', url: `/api/v1/univers/${E}`, headers: { authorization: `Bearer ${valeur}` } });
  const mcp = (valeur: string) => app.inject({ method: 'POST', url: '/mcp',
    headers: { authorization: `Bearer ${valeur}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
  const fichier = { systemes: [{ cle: 'vael', nom: 'Vael', q: 0, r: 0 }, { cle: 'oran', nom: 'Oran', q: 3, r: 0 }], zones: [],
    routes: [{ depuis: 'vael', vers: 'oran' }] };
  const importer = (valeur: string) => app.inject({ method: 'PUT', url: `/api/v1/univers/${E}/outils/swn/galaxie/galaxies/${gal}`,
    headers: { authorization: `Bearer ${valeur}` }, payload: fichier });
  return { app, antor, admin, lea, id, E, L, acces, creer, patch, liste, lecture, mcp, importer };
}

test('jeton « Contenu » seul : après PATCH {contenu, outils:[galaxie]}, la même valeur importe une galaxie et lit encore le contenu', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    assert.equal((await w.importer(t.valeur)).statusCode, 401, 'avant : refusé');
    assert.equal((await w.lecture(t.valeur)).statusCode, 200);
    const r = await w.patch(t.id, { contenu: true, outils: [G] });
    assert.equal(r.statusCode, 200, r.body);
    assert.equal((await w.importer(t.valeur)).statusCode, 200, 'après : la même valeur importe');
    assert.equal((await w.lecture(t.valeur)).statusCode, 200, 'le contenu reste ouvert');
    assert.equal(r.body.includes(t.valeur), false, 'la valeur ne revient pas');
    const ligne = (await w.liste()).find((j) => j.id === t.id)!;
    assert.equal(ligne.contenu, true);
    assert.deepEqual(ligne.outils, [G]);
    assert.equal(ligne.nom, 'Import Éneria');
    assert.equal(ligne.expireLe, t.jeton.expireLe);
  } finally { await w.app.close(); }
});

test('retirer « Contenu » : 401 jeton_invalide sur une route de contenu et sur /mcp dès la requête suivante, l’outil reste ouvert', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    assert.equal((await w.lecture(t.valeur)).statusCode, 200);
    assert.equal((await w.mcp(t.valeur)).statusCode, 200);
    assert.equal((await w.patch(t.id, { contenu: false, outils: [G] })).statusCode, 200);
    const c = await w.lecture(t.valeur);
    assert.equal(c.statusCode, 401);
    assert.equal(c.json().code, 'jeton_invalide');
    const m = await w.mcp(t.valeur);
    assert.equal(m.statusCode, 401);
    assert.equal(m.json().code, 'jeton_invalide');
    assert.equal((await w.importer(t.valeur)).statusCode, 200, 'l’outil reste ouvert');
    const ligne = (await w.liste()).find((j) => j.id === t.id)!;
    assert.equal(ligne.contenu, false);
    assert.deepEqual(ligne.outils, [G]);
  } finally { await w.app.close(); }
});

test('retirer l’outil d’un jeton cumulé : l’import est refusé (401) dès la requête suivante, le contenu reste ouvert', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    assert.equal((await w.importer(t.valeur)).statusCode, 200);
    assert.equal((await w.patch(t.id, { contenu: true, outils: [] })).statusCode, 200);
    assert.equal((await w.importer(t.valeur)).statusCode, 401);
    assert.equal((await w.lecture(t.valeur)).statusCode, 200);
  } finally { await w.app.close(); }
});

test('l’administrateur change les permissions par la route d’instance ; valeur, nom, expiration inchangés, le propriétaire voit la marque', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    const r = await w.patch(t.id, { contenu: true, outils: [G] }, w.admin, '/api/instance/jetons');
    assert.equal(r.statusCode, 200, r.body);
    assert.equal((await w.importer(t.valeur)).statusCode, 200);
    const ligne = (await w.liste()).find((j) => j.id === t.id)! as Record<string, unknown>;
    assert.deepEqual(ligne.outils, [G]);
    assert.equal(ligne.nom, 'Import Éneria');
    assert.equal(ligne.expireLe, t.jeton.expireLe);
    assert.notEqual(ligne.modifieParAdmin, null, 'marque « Modifié par l’admin »');
  } finally { await w.app.close(); }
});

test('aucune permission : 400 invalide champ permissions, et le jeton garde ses permissions', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    const r = await w.patch(t.id, { contenu: false, outils: [] });
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().code, 'invalide');
    assert.equal(r.json().champ, 'permissions');
    assert.equal((await w.lecture(t.valeur)).statusCode, 200);
    assert.equal((await w.importer(t.valeur)).statusCode, 200);
  } finally { await w.app.close(); }
});

test('contenu sans outils, ou outils sans contenu : 400 invalide champ permissions', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    for (const corps of [{ contenu: true }, { outils: [G] }]) {
      const r = await w.patch(t.id, corps);
      assert.equal(r.statusCode, 400, JSON.stringify(corps) + r.body);
      assert.equal(r.json().champ, 'permissions', JSON.stringify(corps));
    }
    assert.equal((await w.importer(t.valeur)).statusCode, 401, 'rien n’a changé');
  } finally { await w.app.close(); }
});

test('un PATCH de acces seul garde les permissions ; un corps qui porte nom, expiration et valeur ne les change pas', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: false, outils: [G] });
    const r = await w.patch(t.id, { acces: { tous: false, univers: [{ universId: w.E, niveau: 'lecture' }] }, nom: 'Autre', dureeJours: 365, expireLe: '2099-01-01T00:00:00.000Z', valeur: 'kv_x' });
    assert.equal(r.statusCode, 200, r.body);
    const ligne = (await w.liste()).find((j) => j.id === t.id)!;
    assert.equal(ligne.contenu, false);
    assert.deepEqual(ligne.outils, [G]);
    assert.equal(ligne.nom, 'Import Éneria');
    assert.equal(ligne.expireLe, t.jeton.expireLe);
    assert.equal((await w.lecture(t.valeur)).statusCode, 401, 'toujours sans contenu');
  } finally { await w.app.close(); }
});

test('outil inconnu : 400 invalide champ outils, permissions inchangées', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    const r = await w.patch(t.id, { contenu: true, outils: ['nimporte/quoi'] });
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().code, 'invalide');
    assert.equal(r.json().champ, 'outils');
    assert.deepEqual((await w.liste()).find((j) => j.id === t.id)!.outils, []);
  } finally { await w.app.close(); }
});

test('outil non offrable au propriétaire (une joueuse) : 400 invalide champ outils', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] }, w.lea, 'Jeton de Léa');
    const r = await w.patch(t.id, { contenu: true, outils: [G] }, w.lea);
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().champ, 'outils');
  } finally { await w.app.close(); }
});

test('jeton révoqué : le PATCH de permissions répond 409 et ne le réactive pas', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    assert.equal((await w.app.inject({ method: 'DELETE', url: `/api/compte/jetons/${t.id}`, headers: w.antor })).statusCode, 200);
    const r = await w.patch(t.id, { contenu: true, outils: [G] });
    assert.equal(r.statusCode, 409, r.body);
    assert.equal((await w.lecture(t.valeur)).statusCode, 401);
  } finally { await w.app.close(); }
});

test('le jeton d’un autre compte : 404 par la route du compte, et aucune permission ne bouge', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    const r = await w.patch(t.id, { contenu: true, outils: [G] }, w.lea);
    assert.equal(r.statusCode, 404, r.body);
    assert.deepEqual((await w.liste()).find((j) => j.id === t.id)!.outils, []);
  } finally { await w.app.close(); }
});

test('un non-administrateur ne modifie pas les permissions par la route d’instance (404, rien ne bouge)', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [] });
    const r = await w.patch(t.id, { contenu: true, outils: [G] }, w.antor, '/api/instance/jetons');
    assert.equal(r.statusCode, 404, r.body);
    assert.deepEqual((await w.liste()).find((j) => j.id === t.id)!.outils, []);
  } finally { await w.app.close(); }
});
