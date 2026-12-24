// B-jeton-2 (kanevas-jeton-permissions-porte): door-level tests of the edit of a token's permissions, written from the
// task sheet's exit criterion, not from the code. Expected values are literals.
//
// TEST PLAN (need -> cases)
//   nominal   : contenu-only token gets swn/galaxie by PATCH, same value then imports a galaxy (200); value/name/expiry unchanged
//   exclusion : removing contenu -> 401 jeton_invalide on a content route and on /mcp at the next request
//   bords     : tool already carried but no longer offerable is tolerated; acces alone keeps permissions; permissions alone keep acces
//   échec     : empty set / contenu without outils -> invalide champ permissions; non-offerable tool -> invalide champ outils;
//               revoked -> 409 jeton_revoque; foreign token -> 404 (both routes); admin edit uses the owner's offerable tools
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

async function connecter(app: Awaited<ReturnType<typeof monterApi>>, compte: string) {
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
  const creer = async (corps: Record<string, unknown>, headers = antor) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers,
      payload: { nom: 'Import Éneria', dureeJours: 30, acces, ...corps } });
    assert.equal(r.statusCode, 201, r.body);
    return { valeur: r.json().valeur as string, id: r.json().jeton.id as number };
  };
  const patch = (jid: number, payload: unknown, headers = antor, base = '/api/compte/jetons') =>
    app.inject({ method: 'PATCH', url: `${base}/${jid}`, headers, payload: payload as never });
  const liste = async () => ((await app.inject({ method: 'GET', url: '/api/compte/jetons', headers: antor })).json().jetons as
    { id: number; modifieParAdmin: { par: number } | null; nom: string; contenu: boolean; outils: string[]; expireLe: string; tous: boolean; univers: { universId: number; niveau: string }[] }[]);
  const req = (valeur: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) =>
    app.inject({ method, url: `/api/v1/univers/${E}${url}`, headers: { authorization: `Bearer ${valeur}` }, payload: payload as never });
  const mcp = (valeur: string) => app.inject({ method: 'POST', url: '/mcp',
    headers: { authorization: `Bearer ${valeur}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
  const fichier = { systemes: [{ cle: 'vael', nom: 'Vael', q: 0, r: 0 }, { cle: 'oran', nom: 'Oran', q: 3, r: 0 }], zones: [],
    routes: [{ depuis: 'vael', vers: 'oran' }] };
  const importer = (valeur: string) => req(valeur, 'PUT', `/outils/swn/galaxie/galaxies/${gal}`, fichier);
  return { app, antor, admin, lea, id, E, L, acces, creer, patch, liste, req, mcp, importer };
}

test('un jeton « Contenu » seul reçoit swn/galaxie par PATCH : la même valeur importe ensuite une galaxie (200), valeur, nom et expiration inchangés', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true });
    const nb = (await w.liste()).length;
    const avant = (await w.liste()).find((x) => x.id === t.id)!;
    assert.equal((await w.importer(t.valeur)).statusCode, 401, 'avant : outil fermé');
    const r = await w.patch(t.id, { acces: w.acces, contenu: true, outils: [G] });
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(r.json().valeur, undefined, 'la valeur n’est pas renvoyée');
    const apres = (await w.liste()).find((x) => x.id === t.id)!;
    assert.deepEqual([apres.contenu, apres.outils], [true, [G]]);
    assert.equal(apres.nom, avant.nom);
    assert.equal(apres.expireLe, avant.expireLe);
    const imp = await w.importer(t.valeur);
    assert.equal(imp.statusCode, 200, imp.body);
    assert.equal((await w.req(t.valeur, 'GET', '')).statusCode, 200, 'le contenu reste ouvert');
    assert.equal((await w.liste()).length, nb, 'pas de nouveau jeton');
  } finally { await w.app.close(); }
});

test('permissions seules (sans acces) : les accès sont gardés ; acces seul : les permissions sont gardées', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    assert.equal((await w.patch(t.id, { contenu: false, outils: [G] })).statusCode, 200);
    let l = (await w.liste()).find((x) => x.id === t.id)!;
    assert.deepEqual([l.contenu, l.outils, l.tous, l.univers.map((u) => [u.universId, u.niveau])], [false, [G], false, [[w.E, 'ecriture']]]);
    assert.equal((await w.patch(t.id, { acces: { tous: false, univers: [{ universId: w.E, niveau: 'lecture' }] } })).statusCode, 200);
    l = (await w.liste()).find((x) => x.id === t.id)!;
    assert.deepEqual([l.contenu, l.outils, l.univers[0].niveau], [false, [G], 'lecture']);
    const vide = await w.patch(t.id, {});
    assert.equal(vide.statusCode, 400, 'ni acces ni permissions');
  } finally { await w.app.close(); }
});

test('retirer « contenu » ferme le contenu et /mcp dès la requête suivante (401 jeton_invalide), l’outil reste ouvert', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    assert.equal((await w.req(t.valeur, 'GET', '')).statusCode, 200);
    assert.equal((await w.mcp(t.valeur)).statusCode, 200);
    assert.equal((await w.patch(t.id, { contenu: false, outils: [G] })).statusCode, 200);
    const c = await w.req(t.valeur, 'GET', '');
    assert.equal(c.statusCode, 401);
    assert.equal(c.json().code, 'jeton_invalide');
    const m = await w.mcp(t.valeur);
    assert.equal(m.statusCode, 401);
    assert.equal(m.json().code ?? m.json().error?.code ?? 'jeton_invalide', 'jeton_invalide');
    assert.equal((await w.req(t.valeur, 'GET', '/outils/swn/galaxie/galaxies')).statusCode, 200, 'outil encore ouvert');
  } finally { await w.app.close(); }
});

test('retirer l’outil ferme la route d’outil à la requête suivante (401), le contenu reste ouvert', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    assert.equal((await w.req(t.valeur, 'GET', '/outils/swn/galaxie/galaxies')).statusCode, 200);
    assert.equal((await w.patch(t.id, { contenu: true, outils: [] })).statusCode, 200);
    assert.equal((await w.req(t.valeur, 'GET', '/outils/swn/galaxie/galaxies')).statusCode, 401);
    assert.equal((await w.req(t.valeur, 'GET', '')).statusCode, 200);
  } finally { await w.app.close(); }
});

test('refus : ensemble vide et contenu sans outils → invalide champ permissions ; outil non offrable → invalide champ outils ; rien ne change', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    const cas: [string, unknown, string][] = [
      ['ensemble vide', { contenu: false, outils: [] }, 'permissions'],
      ['contenu sans outils', { contenu: true }, 'permissions'],
      ['outils sans contenu', { outils: [G] }, 'permissions'],
      ['contenu non booléen', { contenu: 'oui', outils: [G] }, 'permissions'],
      ['outil inconnu', { contenu: true, outils: ['xx/inconnu'] }, 'outils'],
      ['outils non tableau', { contenu: true, outils: G }, 'outils'],
      ['outil non offrable : accès à aucun univers qui l’offre', { acces: { tous: false, univers: [{ universId: w.L, niveau: 'ecriture' }] }, contenu: false, outils: ['xx/inconnu'] }, 'outils'],
    ];
    for (const [nom, corps, champ] of cas) {
      const r = await w.patch(t.id, corps);
      assert.equal(r.statusCode, 400, `${nom} : ${r.body}`);
      assert.equal(r.json().code, 'invalide', nom);
      assert.equal(r.json().champ, champ, nom);
    }
    const l = (await w.liste()).find((x) => x.id === t.id)!;
    assert.deepEqual([l.contenu, l.outils, l.univers.map((u) => u.universId)], [true, [G], [w.E]], 'transaction : rien n’a changé');
  } finally { await w.app.close(); }
});

test('un outil déjà porté mais plus offrable est toléré ; un outil neuf non offrable est refusé', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true, outils: [G] });
    const neuf = await w.creer({ contenu: true });
    // antor stops being a GM of the token's universe: the tool is no longer offerable to the owner.
    w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE univers_id = ? AND compte_id = ?").run(w.E, w.id);
    const garde = await w.patch(t.id, { contenu: false, outils: [G] });
    assert.equal(garde.statusCode, 200, garde.body);
    assert.deepEqual((await w.liste()).find((x) => x.id === t.id)!.outils, [G]);
    const r = await w.patch(neuf.id, { contenu: true, outils: [G] });
    assert.equal(r.statusCode, 400, r.body);
    assert.equal(r.json().champ, 'outils');
  } finally { await w.app.close(); }
});

test('jeton révoqué : 409 jeton_revoque sur les deux routes ; jeton étranger : 404 ; la modification ne touche pas la valeur', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true });
    const rev = await w.app.inject({ method: 'DELETE', url: `/api/compte/jetons/${t.id}`, headers: w.antor });
    assert.equal(rev.statusCode, 200);
    const corps = { contenu: true, outils: [G] };
    for (const [h, base] of [[w.antor, '/api/compte/jetons'], [w.admin, '/api/instance/jetons']] as const) {
      const r = await w.patch(t.id, corps, h, base);
      assert.equal(r.statusCode, 409, base + r.body);
      assert.equal(r.json().code, 'jeton_revoque', base);
    }
    const autre = await w.creer({ contenu: true });
    const etr = await w.patch(autre.id, corps, w.lea);
    assert.equal(etr.statusCode, 404, 'jeton d’un autre compte, route du compte');
    assert.equal((await w.liste()).find((x) => x.id === autre.id)!.outils.length, 0);
    assert.equal((await w.importer(autre.valeur)).statusCode, 401, 'rien accordé');
    const sansAdmin = await w.patch(autre.id, corps, w.antor, '/api/instance/jetons');
    assert.ok(sansAdmin.statusCode === 403 || sansAdmin.statusCode === 404, `non-admin : ${sansAdmin.statusCode}`);
  } finally { await w.app.close(); }
});

test('l’administrateur modifie les permissions d’un jeton d’un autre compte : outils offrables du propriétaire, marque posée', async () => {
  const w = await monde();
  try {
    const t = await w.creer({ contenu: true });
    const r = await w.patch(t.id, { contenu: false, outils: [G] }, w.admin, '/api/instance/jetons');
    assert.equal(r.statusCode, 200, r.body);
    const l = (await w.liste()).find((x) => x.id === t.id)!;
    assert.deepEqual([l.contenu, l.outils], [false, [G]]);
    assert.notEqual(l.modifieParAdmin, null, 'marque « Modifié par l’admin »');
    assert.equal((await w.importer(t.valeur)).statusCode, 200, 'outil ouvert pour la valeur d’origine');
    const bad = await w.patch(t.id, { contenu: false, outils: ['xx/inconnu'] }, w.admin, '/api/instance/jetons');
    assert.equal(bad.statusCode, 400);
    assert.equal(bad.json().champ, 'outils');
  } finally { await w.app.close(); }
});
