import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review tests of kanevas-agentique-portes-bouchon (AD-portes-3, B-147, AD-55): the administrator stub token.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { buildApp } = await import('../app.js');
const { JETON_BOUCHON, JETON_BOUCHON_ADMIN, semerBouchon, semerJetonAdministrateur } = await import('./depart.js');

const SEPT = ['lister_elements_agentiques', 'lire_element_agentique', 'ajouter_element_agentique', 'modifier_element_agentique',
  'retirer_element_agentique', 'importer_element', 'retirer_import_element'];
const ROUTE = '/api/v1/instance/agentique/elements';

async function monde() {
  const app = await buildApp();
  semerBouchon(app.db);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const get = (jeton: string, url = ROUTE) => app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${jeton}` } });
  const outils = async (jeton: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(base + '/mcp'), { requestInit: { headers: { authorization: `Bearer ${jeton}` } } }));
    try { return (await c.listTools()).tools.map((t) => t.name); } finally { await c.close(); }
  };
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  return { app, get, outils, one };
}

test('critère : JETON_BOUCHON_ADMIN liste l’élément livré et ouvre les sept outils', async () => {
  const w = await monde();
  try {
    const r = await w.get(JETON_BOUCHON_ADMIN);
    assert.equal(r.statusCode, 200, r.body);
    assert.ok(r.json().elements.some((e: any) => e.id === 'livre:base'));
    const noms = await w.outils(JETON_BOUCHON_ADMIN);
    for (const n of SEPT) assert.ok(noms.includes(n), n);
  } finally { await w.app.close(); }
});

test('critère : JETON_BOUCHON est refusé 403 niveau_insuffisant et ne voit aucun des sept outils', async () => {
  const w = await monde();
  try {
    const r = await w.get(JETON_BOUCHON);
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code ?? r.json().erreur, 'niveau_insuffisant', r.body);
    const noms = await w.outils(JETON_BOUCHON);
    for (const n of SEPT) assert.ok(!noms.includes(n), n);
  } finally { await w.app.close(); }
});

test('critère : estampille effacée → 403 et plus aucun outil ; la ligne du jeton reste', async () => {
  const w = await monde();
  try {
    w.app.db.prepare("UPDATE comptes SET admin_vu_le = NULL WHERE username = 'admin'").run();
    assert.equal((await w.get(JETON_BOUCHON_ADMIN)).statusCode, 403);
    const noms = await w.outils(JETON_BOUCHON_ADMIN);
    for (const n of SEPT) assert.ok(!noms.includes(n), n);
    // a stub start does not re-stamp: the token ages like a real one
    semerJetonAdministrateur(w.app.db);
    assert.equal(w.one("SELECT admin_vu_le v FROM comptes WHERE username = 'admin'").v, null);
    assert.equal((await w.get(JETON_BOUCHON_ADMIN)).statusCode, 403);
    // …until the admin signs in at /connexion-bouchon
    const c = await w.app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
    assert.equal(c.statusCode < 400, true);
    assert.equal((await w.get(JETON_BOUCHON_ADMIN)).statusCode, 200);
  } finally { await w.app.close(); }
});

test('semence : jeton, compte, niveau, tous les univers, contenu, 365 jours, estampille — et sur une base déjà semée sans doublon', async () => {
  const w = await monde();
  try {
    const lignes = () => w.app.db.prepare('SELECT * FROM jetons_api WHERE nom = ?').all('Jeton administrateur du bouchon') as any[];
    const verifier = () => {
      const l = lignes();
      assert.equal(l.length, 1);
      assert.equal(l[0].compte_id, w.one("SELECT id FROM comptes WHERE username = 'admin'").id);
      assert.equal(l[0].niveau_tous, 'administrateur');
      assert.equal(l[0].tous, 1);
      assert.equal(l[0].contenu, 1);
      const jours = (Date.parse(l[0].expire_le) - Date.parse(l[0].cree_le)) / 86_400_000;
      assert.ok(Math.abs(jours - 365) < 1, String(jours));
      assert.ok(w.one("SELECT admin_vu_le v FROM comptes WHERE username = 'admin'").v);
    };
    verifier();
    // the other stub token is untouched: write level, one line
    assert.equal(w.one('SELECT count(*) n FROM jetons_api').n, 2);
    // a restart on the seeded base, twice
    assert.equal(semerBouchon(w.app.db), false);
    semerJetonAdministrateur(w.app.db);
    semerJetonAdministrateur(w.app.db);
    verifier();
    assert.equal(w.one('SELECT count(*) n FROM jetons_api').n, 2);
    // a base seeded before the token existed gets it at the next start
    w.app.db.prepare('DELETE FROM jetons_api WHERE nom = ?').run('Jeton administrateur du bouchon');
    assert.equal((await w.get(JETON_BOUCHON_ADMIN)).statusCode, 401);
    semerJetonAdministrateur(w.app.db);
    verifier();
    assert.equal((await w.get(JETON_BOUCHON_ADMIN)).statusCode, 200);
  } finally { await w.app.close(); }
});
