// Review tests — administrator's session routes for the import of an element into a game system
// (AD-sourcesys-2, B-142, B-144, B-146, P-37 steps 6-8).
//   admin      : PUT « tous » → GET rend {systeme: {id, nom, nbUnivers}, visibilite}; second PUT « mj » = 200; same PUT = 200
//   refus      : sans visibilite / valeur inconnue / champ en trop 400; système ou élément inconnu, DELETE absent 404;
//                livré 403; global 409; id non numérique 404
//   DELETE     : 204, l'élément reste
//   cascade    : ligne du système supprimée (univers détachés d'abord, FK actives) → plus d'import, l'élément reste
//   non-admin  : MJ, joueur, sans rôle, anonyme → « Page introuvable. » octet pour octet / 401, base inchangée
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
const SKILL = '---\nname: Rappel\ndescription: Rappelle.\n---\nCorps.';
const imp = (id: string | number, s: number | string) => `${L}/${id}/imports/systemes/${s}`;
const n = (app: App, sql: string) => (app.db.prepare(sql).get() as { n: number }).n;

async function monde() {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const u1 = (await appel(app, admin, 'POST', '/api/univers', { nom: 'U1' })).json().id as number;
  const u2 = (await appel(app, admin, 'POST', '/api/univers', { nom: 'U2' })).json().id as number;
  const { creerEtRattacherSysteme, rattacherSysteme } = await import('../services/systemes.js');
  const { assurerCompte } = await import('../services/comptes.js');
  const adm = assurerCompte(app.db, 'admin').id;
  const s = creerEtRattacherSysteme(app.db, adm, u1, { nom: 'Mon système' });
  rattacherSysteme(app.db, adm, u2, s.id);
  const id = String((await appel(app, admin, 'POST', L, { sorte: 'skill', contenu: SKILL })).json().id);
  return { app, admin, adm, u1, u2, s: s.id, id, rattacherSysteme };
}

test('admin : PUT « tous » puis GET rend l’import avec le nombre d’univers ; PUT « mj » = 200 ; même PUT = 200', async () => {
  const { app, admin, s, id } = await monde();
  const a = await appel(app, admin, 'PUT', imp(id, s), { visibilite: 'tous' });
  assert.equal(a.statusCode, 201, a.body);
  const get = async () => ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  let e = await get();
  assert.deepEqual(e.importsSysteme, [{ systeme: { id: s, nom: 'Mon système', nbUnivers: 2 }, visibilite: 'tous' }]);
  assert.deepEqual(e.imports, []);
  assert.notEqual(e.actifDans, 'Nulle part');
  assert.match(JSON.stringify(e.actifDans), /Mon système/);
  const b = await appel(app, admin, 'PUT', imp(id, s), { visibilite: 'mj' });
  assert.equal(b.statusCode, 200);
  assert.equal((await appel(app, admin, 'PUT', imp(id, s), { visibilite: 'mj' })).statusCode, 200);
  e = await get();
  assert.equal(e.importsSysteme.length, 1);
  assert.equal(e.importsSysteme[0].visibilite, 'mj');
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques_imports'), 1);
  await app.close();
});

test('admin : chaque refus répond son statut et son code', async () => {
  const { app, admin, s, id } = await monde();
  const code = async (r: Promise<any>, st: number, c: string, msg: string) => {
    const x = await r;
    assert.equal(x.statusCode, st, `${msg}: ${x.body}`);
    assert.equal(x.json().code, c, msg);
  };
  await code(appel(app, admin, 'PUT', imp(id, s), {}), 400, 'visibilite_invalide', 'sans visibilite');
  await code(appel(app, admin, 'PUT', imp(id, s), { visibilite: 'joueurs' }), 400, 'visibilite_invalide', 'valeur inconnue');
  await code(appel(app, admin, 'PUT', imp(id, s), { visibilite: 'tous', x: 1 }), 400, 'visibilite_invalide', 'champ en trop');
  await code(appel(app, admin, 'PUT', imp(id, 99999), { visibilite: 'tous' }), 404, 'introuvable', 'système inconnu');
  await code(appel(app, admin, 'PUT', imp('99999', s), { visibilite: 'tous' }), 404, 'introuvable', 'élément inconnu');
  assert.equal((await appel(app, admin, 'PUT', imp(id, 'abc'), { visibilite: 'tous' })).statusCode, 404);
  assert.equal((await appel(app, admin, 'DELETE', imp(id, 'abc'))).statusCode, 404);
  await code(appel(app, admin, 'DELETE', imp(id, s)), 404, 'introuvable', 'DELETE import absent');
  await code(appel(app, admin, 'DELETE', imp(id, 99999)), 404, 'introuvable', 'DELETE système inconnu');
  await code(appel(app, admin, 'PUT', imp('livre:base', s), { visibilite: 'tous' }), 403, 'element_livre', 'PUT livré');
  await code(appel(app, admin, 'PUT', imp('livre:base', s), {}), 403, 'element_livre', 'livré avant la validation');
  await code(appel(app, admin, 'DELETE', imp('livre:base', s)), 403, 'element_livre', 'DELETE livré');
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques_imports'), 0);
  assert.equal((await appel(app, admin, 'PATCH', `${L}/${id}`, { version: 1, global: true })).statusCode, 200);
  await code(appel(app, admin, 'PUT', imp(id, s), { visibilite: 'tous' }), 409, 'element_global', 'global');
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques_imports'), 0);
  await app.close();
});

test('DELETE retire l’import, l’élément reste ; un import d’univers n’est pas touché', async () => {
  const { app, admin, u1, s, id } = await monde();
  await appel(app, admin, 'PUT', imp(id, s), { visibilite: 'tous' });
  await appel(app, admin, 'PUT', `${L}/${id}/imports/univers/${u1}`, { visibilite: 'mj' });
  assert.equal((await appel(app, admin, 'DELETE', imp(id, s))).statusCode, 204);
  const e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  assert.deepEqual(e.importsSysteme, []);
  assert.equal(e.imports.length, 1);
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques'), 1);
  await app.close();
});

test('suppression directe de la ligne du système : plus d’import ni de chip, l’élément reste', async () => {
  const { app, admin, u1, u2, id } = await monde();
  // a system made by the service owns a system-space universe: the cascade is proved on a bare row, as `main` has it
  const nu = Number(app.db.prepare("INSERT INTO systemes_jeu (nom, cree_le) VALUES ('Nu', '2026-01-01')").run().lastInsertRowid);
  app.db.prepare('UPDATE univers SET systeme_id = ? WHERE id IN (?, ?)').run(nu, u1, u2);
  assert.equal((await appel(app, admin, 'PUT', imp(id, nu), { visibilite: 'tous' })).statusCode, 201);
  let e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  assert.equal(e.importsSysteme[0].systeme.nbUnivers, 2);
  assert.equal(app.db.pragma('foreign_keys', { simple: true }), 1);
  app.db.prepare('UPDATE univers SET systeme_id = NULL WHERE id IN (?, ?)').run(u1, u2);
  app.db.prepare('DELETE FROM systemes_jeu WHERE id = ?').run(nu);
  e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  assert.ok(e);
  assert.deepEqual(e.importsSysteme ?? [], []);
  assert.equal(e.actifDans, 'Nulle part');
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques_imports'), 0);
  assert.equal(n(app, 'SELECT COUNT(*) n FROM elements_agentiques'), 1);
  await app.close();
});

test('nbUnivers suit le rattachement relu à chaque GET', async () => {
  const { app, admin, adm, u2, s, id, rattacherSysteme } = await monde();
  await appel(app, admin, 'PUT', imp(id, s), { visibilite: 'tous' });
  rattacherSysteme(app.db, adm, u2, null);
  const e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.id === id);
  assert.equal(e.importsSysteme[0].systeme.nbUnivers, 1);
  await app.close();
});

test('MJ, joueur, sans rôle, anonyme : « Page introuvable. » octet pour octet, base inchangée', async () => {
  const { app, s, id } = await monde();
  const instantane = () => JSON.stringify(app.db.prepare('SELECT * FROM elements_agentiques_imports').all()) +
    JSON.stringify(app.db.prepare('SELECT * FROM elements_agentiques').all());
  const avant = instantane();
  const requetes: [string, string, unknown][] = [
    ['PUT', imp(id, s), { visibilite: 'tous' }],
    ['PUT', imp(id, s), {}],
    ['PUT', imp('livre:base', s), { visibilite: 'tous' }],
    ['PUT', imp(id, 99999), { visibilite: 'tous' }],
    ['DELETE', imp(id, s), undefined],
    ['DELETE', imp('livre:base', s), undefined],
  ];
  for (const compte of ['antor', 'lea', 'teo', 'mira']) {
    const h = await connecter(app, compte);
    for (const [m, url, body] of requetes) {
      const ref = await appel(app, h, m, '/api/adresse-inconnue', { visibilite: 'tous' });
      const r = await appel(app, h, m, url, body);
      assert.equal(r.statusCode, 404, `${compte} ${m} ${url}`);
      assert.equal(r.body, ref.body, `${compte} ${m} ${url}`);
      assert.match(r.body, /Page introuvable\./);
    }
  }
  for (const [m, url, body] of requetes) assert.equal((await appel(app, undefined, m, url, body)).statusCode, 401, `anonyme ${m}`);
  assert.equal(instantane(), avant);
  await app.close();
});

test('bouchon : « Rappel du système » importée « pour tous » dans « Système d’essai » seulement, pas dans Essai Kanka', async () => {
  const app = await monterApi();
  const { semerMondeApi } = await import('./monde-routes-api.js');
  assert.equal(semerMondeApi(app.db), true);
  const admin = await connecter(app, 'admin');
  const e = ((await appel(app, admin, 'GET', L)).json().elements as any[]).find((x) => x.nom === 'Rappel du système');
  assert.ok(e);
  assert.equal(e.origine, 'ajoute');
  assert.equal(e.globale, false);
  assert.deepEqual(e.imports, []);
  assert.equal(e.importsSysteme.length, 1);
  assert.equal(e.importsSysteme[0].systeme.nom, "Système d'essai");
  assert.equal(e.importsSysteme[0].systeme.nbUnivers, 2);
  assert.equal(e.importsSysteme[0].visibilite, 'tous');
  const rattaches = app.db.prepare("SELECT u.nom FROM univers u JOIN systemes_jeu s ON s.id = u.systeme_id WHERE s.nom = ? ORDER BY u.nom").all("Système d'essai") as { nom: string }[];
  assert.ok(rattaches.some((r) => r.nom === "Éneria d'essai") && rattaches.some((r) => r.nom === 'Univers voisin'));
  assert.equal(rattaches.some((r) => r.nom === 'Essai Kanka'), false);
  await app.close();
});
