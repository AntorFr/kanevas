import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review tests of kanevas-agentique-portes-mcp (AD-portes-1, AD-portes-4, B-144 MCP, B-147): the seven library tools on
// bare /mcp for an administrator token only. Real app (stub mode), real MCP client, real database.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { monterApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
const { catalogueDe } = await import('../services/assistant/catalogue.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

const SKILL = '---\nname: Rappel\ndescription: Rappelle.\n---\nCorps.';
const SEPT = ['lister_elements_agentiques', 'lire_element_agentique', 'ajouter_element_agentique', 'modifier_element_agentique',
  'retirer_element_agentique', 'importer_element', 'retirer_import_element'];

type App = Awaited<ReturnType<typeof monterApi>>;
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterApi();
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const cx = async (compte: string) => {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${r.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const admin = await cx('admin');
  const antor = await cx('antor');
  await cx('lea');
  const jeton = async (niveauTous: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin, payload: { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous } } });
    assert.equal(r.statusCode, 201, r.body);
    return r.json().valeur as string;
  };
  const U: number[] = [];
  for (const nom of ['U1', 'U2', 'U3']) {
    const r = await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom } });
    U.push(r.json().id);
    await app.inject({ method: 'POST', url: `/api/univers/${r.json().id}/membres`, headers: antor, payload: { username: 'lea', role: 'joueur' } });
  }
  const sys = await app.inject({ method: 'POST', url: `/api/univers/${U[0]}/systeme-nouveau`, headers: antor, payload: { nom: 'Sys' } });
  const sid = sys.json().id as number;
  const compte = (n: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', n).id as number;
  const vue = async (c: string, u: number): Promise<DemandeAgent> => {
    let v: DemandeAgent | undefined;
    await repondre(app.db, compte(c), u, 'Bonjour', [], { config: { KANEVAS_STUB: '1' } as any, transport: { nom: 'e', repondre: async (d) => ((v = d), 'ok') } });
    return v!;
  };
  const client = async (chemin: string, valeur: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(base + chemin), { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
    return c;
  };
  const texte = (r: unknown) => (r as { content: { text: string }[] }).content[0]!.text;
  const appel = async (c: any, name: string, args: unknown) => {
    const r = await c.callTool({ name, arguments: args });
    return { err: !!r.isError, t: texte(r), j: (() => { try { return JSON.parse(texte(r)); } catch { return null; } })() };
  };
  return { app, admin, U, sid, vue, client, jeton, compte, appel };
}

test('critère : ajout non global, imports (deux univers, pas le troisième), système mj, livré, version périmée, retraits', async () => {
  const w = await monde();
  try {
    const c = await w.client('/mcp', await w.jeton('administrateur'));
    const noms = (await c.listTools()).tools.map((t) => t.name);
    for (const n of SEPT) assert.ok(noms.includes(n), n);
    assert.ok(noms.includes('lister_univers'));

    const a = await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL, global: false });
    assert.equal(a.err, false, a.t);
    const id = String(a.j.id);
    const lu = async () => (await w.appel(c, 'lister_elements_agentiques', {})).j.elements.find((e: any) => e.id === id);
    assert.equal((await lu()).actifDans, 'Nulle part');
    assert.equal((await w.appel(c, 'lire_element_agentique', { id })).j.id, id);

    for (const u of [w.U[0], w.U[1]]) {
      const r = await w.appel(c, 'importer_element', { id, cible: { univers: u }, visibilite: 'tous' });
      assert.equal(r.err, false, r.t);
    }
    assert.ok((await w.vue('antor', w.U[0])).systeme.includes('Rappel'));
    assert.ok((await w.vue('antor', w.U[1])).systeme.includes('Rappel'));
    assert.equal((await w.vue('antor', w.U[2])).systeme.includes('Rappel'), false);

    // retirer_import_element
    assert.equal((await w.appel(c, 'retirer_import_element', { id, cible: { univers: w.U[1] } })).err, false);
    assert.equal((await w.vue('antor', w.U[1])).systeme.includes('Rappel'), false);

    // système, visibilité mj : hors prompt du joueur, dans celui du MJ
    const s = await w.appel(c, 'importer_element', { id, cible: { systeme: w.sid }, visibilite: 'mj' });
    assert.equal(s.err, false, s.t);
    assert.ok((await w.vue('antor', w.U[0])).systeme.includes('Rappel'));
    // le MJ lit aussi par l'import univers ; on retire celui-ci pour isoler le système
    await w.appel(c, 'retirer_import_element', { id, cible: { univers: w.U[0] } });
    assert.ok((await w.vue('antor', w.U[0])).systeme.includes('Rappel'), 'MJ via le système');
    assert.equal((await w.vue('lea', w.U[0])).systeme.includes('Rappel'), false, 'joueur : pas via un import mj');

    // livré et version périmée
    const livres = (await w.appel(c, 'lister_elements_agentiques', { sorte: 'instruction' })).j.elements.filter((e: any) => String(e.id).startsWith('livre:'));
    assert.ok(livres.length > 0);
    const l = await w.appel(c, 'modifier_element_agentique', { id: livres[0].id, version: 1, nom: 'x' });
    assert.equal(l.err, true);
    assert.match(l.t, /element_livre/);
    const m = await w.appel(c, 'modifier_element_agentique', { id, version: 9999, nom: 'Autre' });
    assert.equal(m.err, true);
    assert.match(m.t, /element_modifie/);
    const v = (await w.appel(c, 'lire_element_agentique', { id })).j.version;
    assert.equal((await w.appel(c, 'modifier_element_agentique', { id, version: v, nom: 'Autre' })).err, false);

    // retirer : l'élément et ses imports partent
    assert.equal((await w.appel(c, 'retirer_element_agentique', { id })).err, false);
    assert.equal(await lu(), undefined);
    assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Rappel'), false);
    assert.equal((await w.appel(c, 'lire_element_agentique', { id })).err, true);
    await c.close();
  } finally { await w.app.close(); }
});

test('exclusions : jeton ecriture, compte plus administrateur, /mcp/:univers, catalogues', async () => {
  const w = await monde();
  try {
    const adm = await w.jeton('administrateur');
    const ecr = await w.jeton('ecriture');
    const c = await w.client('/mcp', ecr);
    const noms = (await c.listTools()).tools.map((t) => t.name);
    for (const n of SEPT) assert.ok(!noms.includes(n), n);
    for (const n of SEPT) {
      const r = await w.appel(c, n, {});
      assert.equal(r.err, true, n);
      assert.equal(r.t, 'Introuvable.', n);
    }
    await c.close();

    // sur /mcp/:univers, même un jeton administrateur
    const own = (await w.app.inject({ method: 'POST', url: '/api/univers', headers: w.admin, payload: { nom: 'Mien' } })).json().id as number;
    const cu = await w.client(`/mcp/${own}`, adm);
    const nu = (await cu.listTools()).tools.map((t) => t.name);
    for (const n of SEPT) assert.ok(!nu.includes(n), n);
    assert.equal((await w.appel(cu, 'importer_element', { id: 'x', cible: { univers: own }, visibilite: 'tous' })).t, 'Introuvable.');
    await cu.close();

    // compte qui a cessé d'être administrateur, relu à chaque requête
    const ca = await w.client('/mcp', adm);
    assert.ok((await ca.listTools()).tools.some((t) => t.name === 'importer_element'));
    w.app.db.prepare("UPDATE comptes SET admin_vu_le = NULL WHERE username = 'admin'").run();
    const apres = (await ca.listTools()).tools.map((t) => t.name);
    for (const n of SEPT) assert.ok(!apres.includes(n), n);
    const r = await w.appel(ca, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL });
    assert.equal(r.err, true);
    assert.equal(r.t, 'Introuvable.');
    await ca.close();

    for (const compte of ['antor', 'admin']) {
      for (const porte of ['mcp', 'assistant'] as const) {
        const cat = catalogueDe(w.app.db, w.compte(compte), compte === 'admin' ? own : w.U[0], porte === 'mcp' ? { porte: 'mcp', niveau: 'ecriture' } : ({} as any));
        const n = cat.outils.map((o) => o.nom);
        for (const s of SEPT) assert.ok(!n.includes(s), `${compte}/${porte}/${s}`);
      }
    }
  } finally { await w.app.close(); }
});
