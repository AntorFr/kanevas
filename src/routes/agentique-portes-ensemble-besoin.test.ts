import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Ensemble tests of kanevas-agentique-portes, written from the fiche's exit criterion and docs/mcp.md (B-144, B-147,
// P-37 step 1 and failure paths): the administrator token drives the library through the MCP door, with the stub's
// administrator token (JETON_BOUCHON_ADMIN) as well. Real app (stub mode), real MCP client, real database.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { monterApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

const BOUCHON_ADMIN = 'kvs_bouchon_admin_Tn5Wq8RcZ2mLx7Vb4HsJd9KpYf3Ga6Ue';
const SEPT = ['lister_elements_agentiques', 'lire_element_agentique', 'ajouter_element_agentique', 'modifier_element_agentique',
  'retirer_element_agentique', 'importer_element', 'retirer_import_element'];
const SKILL = '---\nname: Preparation de seance\ndescription: Prepare la seance du samedi.\n---\nProcedure en trois temps.';

const ouverts: { close(): Promise<unknown> }[] = [];
after(async () => { for (const a of ouverts) await a.close(); });

async function monde() {
  const app = await monterApi();
  ouverts.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const cx = async (compte: string) => {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${r.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const admin = await cx('admin');
  const antor = await cx('antor');
  const jeton = async (niveauTous: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin, payload: { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous } } });
    assert.equal(r.statusCode, 201, r.body);
    return r.json().valeur as string;
  };
  const U: number[] = [];
  for (const nom of ['Lame', 'Landes', 'Brume']) {
    const r = await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom } });
    U.push(r.json().id);
  }
  const sys = await app.inject({ method: 'POST', url: `/api/univers/${U[0]}/systeme-nouveau`, headers: antor, payload: { nom: 'SysTest' } });
  const sid = sys.json().id as number;
  const mj = async (u: number): Promise<string> => {
    const row = app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('antor') as { id: number };
    let v: DemandeAgent | undefined;
    await repondre(app.db, row.id, u, 'Bonjour', [], { config: { KANEVAS_STUB: '1' } as any, transport: { nom: 'e', repondre: async (d) => ((v = d), 'ok') } });
    return v!.systeme;
  };
  const client = async (chemin: string, valeur: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(base + chemin), { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
    return c;
  };
  const appel = async (c: Client, name: string, args: unknown) => {
    const r = (await c.callTool({ name, arguments: args as any })) as { isError?: boolean; content: { text: string }[] };
    const t = r.content[0]!.text;
    return { err: !!r.isError, t, j: (() => { try { return JSON.parse(t); } catch { return null; } })() };
  };
  const noms = async (c: Client) => (await c.listTools()).tools.map((t) => t.name);
  return { app, antorH: antor, U, sid, mj, client, jeton, appel, noms, admin };
}

test('P-37 : l’administrateur ajoute un skill non global, l’importe dans deux univers : le MJ de chacun le liste, celui du troisième non', async () => {
  const w = await monde();
  const c = await w.client('/mcp', await w.jeton('administrateur'));
  const a = await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL, global: false });
  assert.equal(a.err, false, a.t);
  const id = String(a.j.id ?? a.j.element?.id);
  assert.notEqual(id, 'undefined', a.t);
  for (const u of w.U) assert.equal((await w.mj(u)).includes('Preparation de seance'), false, 'actif nulle part');
  for (const u of [w.U[0]!, w.U[1]!]) {
    const r = await w.appel(c, 'importer_element', { id, cible: { univers: u }, visibilite: 'tous' });
    assert.equal(r.err, false, r.t);
  }
  assert.equal((await w.mj(w.U[0]!)).includes('Preparation de seance'), true);
  assert.equal((await w.mj(w.U[1]!)).includes('Preparation de seance'), true);
  assert.equal((await w.mj(w.U[2]!)).includes('Preparation de seance'), false);
  const rr = await w.appel(c, 'retirer_import_element', { id, cible: { univers: w.U[1]! } });
  assert.equal(rr.err, false, rr.t);
  assert.equal((await w.mj(w.U[1]!)).includes('Preparation de seance'), false);
  await c.close();
});

test('importer_element vers un système : le MJ d’un univers rattaché liste le skill, celui d’un univers non rattaché non', async () => {
  const w = await monde();
  const c = await w.client('/mcp', await w.jeton('administrateur'));
  const a = await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL });
  const id = String(a.j.id ?? a.j.element?.id);
  const r = await w.appel(c, 'importer_element', { id, cible: { systeme: w.sid }, visibilite: 'mj' });
  assert.equal(r.err, false, r.t);
  assert.equal((await w.mj(w.U[0]!)).includes('Preparation de seance'), true);
  assert.equal((await w.mj(w.U[2]!)).includes('Preparation de seance'), false);
  await c.close();
});

test('une instruction livrée modifiée ou retirée par l’outil est refusée element_livre', async () => {
  const w = await monde();
  const c = await w.client('/mcp', await w.jeton('administrateur'));
  const l = await w.appel(c, 'lister_elements_agentiques', { sorte: 'instruction' });
  assert.equal(l.err, false, l.t);
  const livre = (l.j.elements as any[]).find((e) => /liv/i.test(JSON.stringify(e)) || e.origine === 'livre');
  assert.ok(livre, l.t);
  const m = await w.appel(c, 'modifier_element_agentique', { id: String(livre.id), version: livre.version ?? 1, contenu: 'Autre texte' });
  assert.equal(m.err, true);
  assert.match(m.t, /element_livre/);
  const d = await w.appel(c, 'retirer_element_agentique', { id: String(livre.id) });
  assert.equal(d.err, true);
  assert.match(d.t, /element_livre/);
  await c.close();
});

test('un nom déjà pris et un SKILL.md sans nom sont refusés nom_pris et contenu_invalide', async () => {
  const w = await monde();
  const c = await w.client('/mcp', await w.jeton('administrateur'));
  assert.equal((await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL })).err, false);
  const dup = await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: SKILL });
  assert.equal(dup.err, true);
  assert.match(dup.t, /nom_pris/);
  const sans = await w.appel(c, 'ajouter_element_agentique', { sorte: 'skill', contenu: '---\ndescription: Sans nom.\n---\nCorps.' });
  assert.equal(sans.err, true);
  assert.match(sans.t, /contenu_invalide/);
  await c.close();
});

test('un jeton ecriture ne liste aucun des sept outils, ne les appelle pas, et reçoit 403 niveau_insuffisant sur les routes ; l’administrateur les liste', async () => {
  const w = await monde();
  const ecr = await w.jeton('ecriture');
  const ce = await w.client('/mcp', ecr);
  const vus = await w.noms(ce);
  for (const o of SEPT) assert.equal(vus.includes(o), false, o);
  for (const o of SEPT) {
    const r = await w.appel(ce, o, { id: '1', sorte: 'skill', contenu: SKILL, cible: { univers: w.U[0] }, visibilite: 'tous', version: 1 }).catch((e: Error) => ({ err: true, t: String(e.message) }));
    assert.equal(r.err, true, o);
    assert.match(r.t, /Introuvable|not found|Unknown|unknown|introuvable/i, o);
  }
  const route = await w.app.inject({ method: 'GET', url: '/api/v1/instance/agentique/elements', headers: { authorization: `Bearer ${ecr}` } });
  assert.equal(route.statusCode, 403);
  assert.equal(route.json().erreur ?? route.json().code, 'niveau_insuffisant');
  const ca = await w.client('/mcp', await w.jeton('administrateur'));
  const vusAdm = await w.noms(ca);
  for (const o of SEPT) assert.equal(vusAdm.includes(o), true, o);
  await ce.close(); await ca.close();
});

test('les sept outils ne sont pas servis sur /mcp/:univers, même au jeton administrateur d’un compte membre', async () => {
  const w = await monde();
  const u = await w.app.inject({ method: 'POST', url: '/api/univers', headers: w.admin, payload: { nom: 'DeAdmin' } });
  const c = await w.client(`/mcp/${u.json().id}`, await w.jeton('administrateur'));
  const vus = await w.noms(c);
  assert.ok(vus.length > 0);
  for (const o of SEPT) assert.equal(vus.includes(o), false, o);
  await c.close();
});

test('bouchon d’Essai Kanka : le serveur lancé en KANEVAS_STUB=1 ouvre routes et outils de /mcp avec JETON_BOUCHON_ADMIN', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'portes-'));
  const port = 3900 + Math.floor(Math.random() * 90);
  const env = { ...process.env, NODE_ENV: 'development', KANEVAS_STUB: '1', PORT: String(port), DB_PATH: join(dir, 'k.db') } as NodeJS.ProcessEnv;
  const p = spawn('node', ['--import', 'tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  try {
    const base = `http://127.0.0.1:${port}`;
    let ok = false;
    for (let i = 0; i < 100 && !ok; i++) {
      await new Promise((r) => setTimeout(r, 300));
      ok = await fetch(base + '/api/v1/instance/agentique/elements', { headers: { authorization: `Bearer ${BOUCHON_ADMIN}` } }).then(async (r) => {
        if (r.status !== 200) return false;
        const j = (await r.json()) as { elements: unknown[] };
        assert.ok(Array.isArray(j.elements));
        return true;
      }).catch(() => false);
    }
    assert.ok(ok, 'les routes jumelles ne répondent pas 200 au jeton bouchon');
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(base + '/mcp'), { requestInit: { headers: { authorization: `Bearer ${BOUCHON_ADMIN}` } } }));
    const vus = (await c.listTools()).tools.map((t) => t.name);
    for (const o of SEPT) assert.equal(vus.includes(o), true, o);
    await c.close();
  } finally { p.kill(); rmSync(dir, { recursive: true, force: true }); }
});

test('un compte qui a cessé d’être administrateur : son jeton administrateur répond 403 niveau_insuffisant', async () => {
  const w = await monde();
  const tok = await w.jeton('administrateur');
  const avant = await w.app.inject({ method: 'GET', url: '/api/v1/instance/agentique/elements', headers: { authorization: `Bearer ${tok}` } });
  assert.equal(avant.statusCode, 200, avant.body);
  w.app.db.prepare("UPDATE comptes SET admin_vu_le = NULL WHERE username = 'admin'").run();
  const apres = await w.app.inject({ method: 'GET', url: '/api/v1/instance/agentique/elements', headers: { authorization: `Bearer ${tok}` } });
  assert.equal(apres.statusCode, 403);
  assert.equal(apres.json().code, 'niveau_insuffisant');
});
