// Review tests — administrator's writes on the agentic library (AD-agentique-7, AD-ajout-3 to 5, B-144, B-148)
//   admin      : POST/GET, two PUT « tous » then PUT « mj » (200), refusal codes + statuses, DELETE cascades
//   non-admin  : MJ, player, no-role: every write verb answers byte for byte an unknown path, database unchanged
//   univers    : deleting a universe removes its imports
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}
const L = '/api/instance/agentique/elements';
const appel = (app: App, h: H | undefined, method: any, url: string, payload?: unknown) =>
  app.inject({ method, url, headers: h, payload: payload as any });
async function univers(app: App, h: H, nom: string): Promise<number> {
  const r = await appel(app, h, 'POST', '/api/univers', { nom });
  assert.equal(r.statusCode, 201);
  return r.json().id;
}
const SKILL = '---\nname: Préparer\ndescription: Aide à préparer.\n---\nCorps du skill.';
const imp = (id: string | number, u: number) => `${L}/${id}/imports/univers/${u}`;
const comptes = (app: App, sql: string) => (app.db.prepare(sql).get() as { n: number }).n;

test('admin : POST puis GET rendent le skill « nulle part » ; deux PUT « tous », un PUT « mj » = 200', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u1 = await univers(app, admin, 'U1');
  const u2 = await univers(app, admin, 'U2');
  const c = await appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL });
  assert.equal(c.statusCode, 201, c.body);
  const id = String(c.json().id);
  const liste = (await appel(app, admin, 'GET', L)).json().elements as any[];
  const e = liste.find((x) => x.id === id);
  assert.ok(e);
  assert.equal(e.nom, 'Préparer');
  assert.equal(e.actifDans, 'Nulle part');
  assert.deepEqual(e.imports, []);

  assert.equal((await appel(app, admin, 'PUT', imp(id, u1), { visibilite: 'tous' })).statusCode, 201);
  assert.equal((await appel(app, admin, 'PUT', imp(id, u2), { visibilite: 'tous' })).statusCode, 201);
  const m = await appel(app, admin, 'PUT', imp(id, u1), { visibilite: 'mj' });
  assert.equal(m.statusCode, 200);
  const nul = await appel(app, admin, 'PUT', imp(id, u1), { visibilite: 'mj' });
  assert.equal(nul.statusCode, 200);
  const e2 = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  const par = Object.fromEntries(e2.imports.map((i: any) => [i.univers.id, i]));
  assert.equal(par[u1].visibilite, 'mj');
  assert.equal(par[u2].visibilite, 'tous');
  assert.equal(par[u1].univers.nom, 'U1');
  assert.deepEqual(Object.keys(par[u1].univers).sort(), ['id', 'nom']);
  assert.notEqual(e2.actifDans, 'Nulle part');
  await app.close();
});

test('admin : chaque refus répond son statut et son code', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u = await univers(app, admin, 'U');
  const id = String((await appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL })).json().id);
  const code = async (r: Promise<any>, st: number, c: string, msg: string) => {
    const x = await r;
    assert.equal(x.statusCode, st, `${msg}: ${x.body}`);
    assert.equal(x.json().code, c, msg);
  };
  await code(appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL }), 409, 'nom_pris', 'nom pris (ajouté)');
  await code(appel(app, admin, 'POST', L, { sorte: 'skill', nom: 'x', description: 'd', contenu: '' }), 400, 'contenu_invalide', 'contenu vide');
  await code(appel(app, admin, 'POST', L, { sorte: 'skill', nom: 'x', description: 'd', contenu: 'c', zzz: 1 }), 400, 'contenu_invalide', 'champ inconnu');
  await code(appel(app, admin, 'POST', L, { sorte: 'inconnue', contenu: 'c', nom: 'a' }), 400, 'contenu_invalide', 'sorte inconnue');
  await code(appel(app, admin, 'PATCH', `${L}/${id}`, { version: 1, nom: 'x'.repeat(81) }), 400, 'contenu_invalide', 'nom trop long');
  await code(appel(app, admin, 'PATCH', `${L}/${id}`, { version: 9, nom: 'Autre' }), 409, 'element_modifie', 'version périmée');
  await code(appel(app, admin, 'PUT', imp(id, u), {}), 400, 'visibilite_invalide', 'sans visibilite');
  await code(appel(app, admin, 'PUT', imp(id, u), { visibilite: 'tous', x: 1 }), 400, 'visibilite_invalide', 'champ inconnu import');
  await code(appel(app, admin, 'PUT', imp(id, u), { visibilite: 'joueurs' }), 400, 'visibilite_invalide', 'valeur inconnue');
  await code(appel(app, admin, 'PUT', imp(id, 99999), { visibilite: 'tous' }), 404, 'introuvable', 'univers absent');
  assert.equal((await appel(app, admin, 'PUT', imp(id, 'abc'), { visibilite: 'tous' })).statusCode, 404, 'univers non numérique');
  await code(appel(app, admin, 'PUT', imp('99999', u), { visibilite: 'tous' }), 404, 'introuvable', 'élément absent');
  await code(appel(app, admin, 'DELETE', imp(id, u)), 404, 'introuvable', 'import absent');
  await code(appel(app, admin, 'DELETE', `${L}/99999`), 404, 'introuvable', 'DELETE élément absent');
  await code(appel(app, admin, 'PATCH', `${L}/99999`, { version: 1, nom: 'z' }), 404, 'introuvable', 'PATCH élément absent');
  await code(appel(app, admin, 'DELETE', imp('99999', u)), 404, 'introuvable', 'DELETE import, élément absent');
  // livré : 403 avant tout autre contrôle, nom livré pris
  await code(appel(app, admin, 'PATCH', `${L}/livre:base`, { version: 1, nom: 'z' }), 403, 'element_livre', 'PATCH livré');
  await code(appel(app, admin, 'DELETE', `${L}/livre:base`), 403, 'element_livre', 'DELETE livré');
  await code(appel(app, admin, 'PUT', imp('livre:base', u), { visibilite: 'tous' }), 403, 'element_livre', 'PUT livré');
  await code(appel(app, admin, 'DELETE', imp('livre:base', u)), 403, 'element_livre', 'DELETE import livré');
  await code(appel(app, admin, 'PUT', imp('livre:inconnu', 99999), { visibilite: 'tous' }), 403, 'element_livre', 'livré avant univers');
  // global / imports
  await appel(app, admin, 'PUT', imp(id, u), { visibilite: 'tous' });
  await code(appel(app, admin, 'PATCH', `${L}/${id}`, { version: 1, global: true }), 409, 'imports_existants', 'global avec imports');
  assert.equal(comptes(app, 'SELECT global AS n FROM elements_agentiques'), 0);
  assert.equal((await appel(app, admin, 'DELETE', imp(id, u))).statusCode, 204);
  const g = await appel(app, admin, 'PATCH', `${L}/${id}`, { version: 1, global: true });
  assert.equal(g.statusCode, 200);
  assert.equal(g.json().version, 2);
  await code(appel(app, admin, 'PUT', imp(id, u), { visibilite: 'tous' }), 409, 'element_global', 'import d’un global');
  const idem = await appel(app, admin, 'PATCH', `${L}/${id}`, { version: 2, global: true });
  assert.equal(idem.statusCode, 200);
  assert.equal(idem.json().version, 2);
  await app.close();
});

test('admin : PATCH sur un élément livré sans version répond element_livre avant la validation du corps', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  // AD-ajout-3: « element_livre … before any other check »
  const p = await appel(app, admin, 'PATCH', `${L}/livre:base`, {});
  assert.equal(p.statusCode, 403, `PATCH sans version: ${p.body}`);
  assert.equal(p.json().code, 'element_livre');
  await app.close();
});

test('admin : PUT sur un élément livré sans visibilite répond element_livre avant la validation du corps', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u = await univers(app, admin, 'U');
  // AD-ajout-4: « a delivered one (element_livre, checked first) »
  const i = await appel(app, admin, 'PUT', imp('livre:base', u), {});
  assert.equal(i.statusCode, 403, `PUT sans visibilite: ${i.body}`);
  assert.equal(i.json().code, 'element_livre');
  await app.close();
});

test('admin : DELETE de l’élément retire ses imports ; la suppression d’un univers retire les siens', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u1 = await univers(app, admin, 'U1');
  const u2 = await univers(app, admin, 'U2');
  const a = String((await appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL })).json().id);
  const b = String((await appel(app, admin, 'POST', L, { sorte: 'instruction', nom: 'Ton', contenu: 'Sois bref.' })).json().id);
  for (const id of [a, b]) for (const u of [u1, u2]) await appel(app, admin, 'PUT', imp(id, u), { visibilite: 'tous' });
  assert.equal(comptes(app, 'SELECT COUNT(*) AS n FROM elements_agentiques_imports'), 4);
  assert.equal((await appel(app, admin, 'DELETE', `${L}/${a}`)).statusCode, 204);
  assert.equal(comptes(app, 'SELECT COUNT(*) AS n FROM elements_agentiques_imports'), 2);
  assert.equal((await appel(app, admin, 'GET', `${L}/${a}`)).statusCode, 404);
  const d = await appel(app, admin, 'DELETE', `/api/univers/${u1}`, { nom: 'U1' });
  assert.equal(d.statusCode, 204, d.body);
  assert.equal(comptes(app, 'SELECT COUNT(*) AS n FROM elements_agentiques_imports'), 1);
  assert.equal(comptes(app, `SELECT COUNT(*) AS n FROM elements_agentiques_imports WHERE univers_id = ${u1}`), 0);
  assert.equal(comptes(app, 'SELECT COUNT(*) AS n FROM elements_agentiques'), 1, 'l’élément survit à l’univers');
  const e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === b);
  assert.deepEqual(e.imports.map((i: any) => i.univers.id), [u2]);
  await app.close();
});

test('MJ, joueur, sans rôle : chaque verbe répond « Page introuvable. » octet pour octet, base inchangée', async () => {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u = await univers(app, admin, 'U');
  const id = String((await appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL })).json().id);
  await appel(app, admin, 'PUT', imp(id, u), { visibilite: 'mj' });
  const instantane = () => JSON.stringify(app.db.prepare('SELECT * FROM elements_agentiques').all()) +
    JSON.stringify(app.db.prepare('SELECT * FROM elements_agentiques_imports').all()) +
    JSON.stringify(app.db.prepare('SELECT id, nom FROM univers').all());
  const avant = instantane();
  const antor = await connecter(app, 'antor');
  await univers(app, antor, 'Autre');
  const apres0 = instantane();
  const inconnu = (m: string) => appel(app, antor, m as any, '/api/adresse-inconnue', { visibilite: 'tous' });
  const requetes: [string, string, unknown][] = [
    ['POST', L, { sorte: 'skill', contenu: SKILL.replace('Préparer', 'Autre') }],
    ['PATCH', `${L}/${id}`, { version: 1, nom: 'Piraté' }],
    ['DELETE', `${L}/${id}`, undefined],
    ['PUT', imp(id, u), { visibilite: 'tous' }],
    ['DELETE', imp(id, u), undefined],
    ['PATCH', `${L}/livre:base`, { version: 1 }],
    ['PUT', imp('livre:base', u), {}],
  ];
  void avant;
  for (const compte of ['antor', 'lea', 'teo', 'mira']) {
    const h = await connecter(app, compte);
    for (const [m, url, body] of requetes) {
      const ref = await inconnu(m);
      assert.equal(ref.statusCode, 404);
      const r = await appel(app, h, m, url, body);
      assert.equal(r.statusCode, 404, `${compte} ${m} ${url}`);
      assert.equal(r.body, ref.body, `${compte} ${m} ${url}`);
      assert.match(r.body, /Page introuvable\./);
      assert.equal(r.headers['content-type'], ref.headers['content-type']);
    }
  }
  assert.equal(instantane(), apres0);
  for (const [m, url, body] of requetes) assert.equal((await appel(app, undefined, m, url, body)).statusCode, 401, `anonyme ${m}`);
  assert.equal(instantane(), apres0);
  await app.close();
});
