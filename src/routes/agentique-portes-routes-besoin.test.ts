import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review tests of kanevas-agentique-portes-routes (B-144 API, B-147, AD-agentique-6, AD-agentique-7, AD-portes-2),
// written from the fiche's exit criterion: the nine routes of the library under /api/v1/instance/agentique, opened by
// an administrator token only. Real app (stub mode), real routes, real database.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterApi } = await import('./monde-routes-api.js');
const { repondre } = await import('../services/assistant/repondre.js');
import type { DemandeAgent } from '../services/assistant/transport.js';

type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
const J = '/api/v1/instance/agentique/elements';
const S = '/api/instance/agentique/elements';
const SKILL = '---\nname: Rappel\ndescription: Rappelle.\n---\nCorps.';

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterApi();
  const admin = await connecter(app, 'admin');
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const creerJeton = async (acces: unknown) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin, payload: { nom: 'T', dureeJours: 30, acces } });
    assert.equal(r.statusCode, 201, r.body);
    return { authorization: `Bearer ${r.json().valeur}` };
  };
  const adm = await creerJeton({ tous: true, niveauTous: 'administrateur' });
  const ecr = await creerJeton({ tous: true, niveauTous: 'ecriture' });
  const U: number[] = [];
  for (const nom of ['U1', 'U2', 'U3']) {
    const r = await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom } });
    U.push(r.json().id);
    await app.inject({ method: 'POST', url: `/api/univers/${r.json().id}/membres`, headers: antor, payload: { username: 'lea', role: 'joueur' } });
  }
  const sys = await app.inject({ method: 'POST', url: `/api/univers/${U[0]}/systeme-nouveau`, headers: antor, payload: { nom: 'Sys' } });
  assert.equal(sys.statusCode, 201, sys.body);
  const sid = sys.json().id as number;
  const compte = (n: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', n).id as number;
  const vue = async (c: string, u: number): Promise<DemandeAgent> => {
    let v: DemandeAgent | undefined;
    await repondre(app.db, compte(c), u, 'Bonjour', [], { config: { KANEVAS_STUB: '1' } as any, transport: { nom: 'e', repondre: async (d) => ((v = d), 'ok') } });
    return v!;
  };
  const req = (h: any, method: any, url: string, payload?: unknown) => app.inject({ method, url, headers: h, payload: payload as any });
  return { app, admin, antor, lea, adm, ecr, U, sid, vue, req };
}

test('nominal : ajout non global → actifDans vide ; imports dans deux univers ; système mj ; prompt MJ oui, joueur non ; retraits', async () => {
  const w = await monde();
  const a = await w.req(w.adm, 'POST', J, { sorte: 'skill', contenu: SKILL, global: false });
  assert.equal(a.statusCode, 201, a.body);
  const id = String(a.json().id);
  const lister = async () => ((await w.req(w.adm, 'GET', J)).json().elements as any[]).find((e) => e.id === id);
  assert.equal((await lister()).actifDans, 'Nulle part');
  assert.equal((await w.req(w.adm, 'PUT', `${J}/${id}/imports/univers/${w.U[1]}`, { visibilite: 'tous' })).statusCode, 201);
  assert.equal((await w.req(w.adm, 'PUT', `${J}/${id}/imports/univers/${w.U[2]}`, { visibilite: 'mj' })).statusCode, 201);
  assert.equal((await lister()).imports.length, 2);
  assert.equal((await w.req(w.adm, 'DELETE', `${J}/${id}/imports/univers/${w.U[1]}`)).statusCode, 204);
  assert.equal((await w.req(w.adm, 'DELETE', `${J}/${id}/imports/univers/${w.U[2]}`)).statusCode, 204);
  assert.equal((await lister()).imports.length, 0);

  assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Rappel'), false);
  const p = await w.req(w.adm, 'PUT', `${J}/${id}/imports/systemes/${w.sid}`, { visibilite: 'mj' });
  assert.equal(p.statusCode, 201, p.body);
  const lu = (await w.req(w.adm, 'GET', `${J}/${id}`)).json();
  assert.equal(lu.importsSysteme[0].systeme.id, w.sid);
  assert.equal(lu.importsSysteme[0].visibilite, 'mj');
  assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Rappel'), true, 'MJ');
  assert.equal((await w.vue('lea', w.U[0])).systeme.includes('Rappel'), false, 'joueur');
  assert.equal((await w.req(w.adm, 'DELETE', `${J}/${id}/imports/systemes/${w.sid}`)).statusCode, 204);
  assert.equal((await w.vue('antor', w.U[0])).systeme.includes('Rappel'), false);
  const m = await w.req(w.adm, 'PATCH', `${J}/${id}`, { version: lu.version, nom: 'Autre' });
  assert.equal(m.statusCode, 200, m.body);
  assert.equal((await w.req(w.adm, 'DELETE', `${J}/${id}`)).statusCode, 204);
  assert.equal((await w.req(w.adm, 'GET', `${J}/${id}`)).statusCode, 404);
  await w.app.close();
});

test('un jeton ecriture : 403 niveau_insuffisant sur chacune des neuf routes, base inchangée', async () => {
  const w = await monde();
  const id = String((await w.req(w.adm, 'POST', J, { sorte: 'skill', contenu: SKILL })).json().id);
  const avant = one(w.app, 'SELECT COUNT(*) n FROM elements_agentiques').n;
  const neuf: [string, string, unknown?][] = [
    ['GET', J], ['GET', `${J}/${id}`], ['POST', J, { sorte: 'skill', contenu: SKILL }], ['PATCH', `${J}/${id}`, { version: 1, nom: 'x' }],
    ['DELETE', `${J}/${id}`], ['PUT', `${J}/${id}/imports/univers/${w.U[0]}`, { visibilite: 'tous' }], ['DELETE', `${J}/${id}/imports/univers/${w.U[0]}`],
    ['PUT', `${J}/${id}/imports/systemes/${w.sid}`, { visibilite: 'tous' }], ['DELETE', `${J}/${id}/imports/systemes/${w.sid}`],
  ];
  for (const [m, u, p] of neuf) {
    const r = await w.req(w.ecr, m, u, p);
    assert.equal(r.statusCode, 403, `${m} ${u}: ${r.body}`);
    assert.equal(r.json().code, 'niveau_insuffisant', `${m} ${u}`);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM elements_agentiques').n, avant);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM elements_agentiques_imports').n, 0);
  // Neither the cookie of the admin, nor no credentials, opens the token door.
  assert.equal((await w.req(w.admin, 'GET', J)).statusCode, 401);
  assert.equal((await w.req(undefined, 'GET', J)).statusCode, 401);
  await w.app.close();
});

test('un compte qui a cessé d’être administrateur : 403 niveau_insuffisant, écriture refusée', async () => {
  const w = await monde();
  w.app.db.prepare("UPDATE comptes SET admin_vu_le = NULL WHERE username = 'admin'").run();
  const r = await w.req(w.adm, 'POST', J, { sorte: 'skill', contenu: SKILL });
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().code, 'niveau_insuffisant');
  assert.equal((await w.req(w.adm, 'GET', J)).statusCode, 403);
  await w.app.close();
});

test('mêmes statut et code des refus de gestionnaire sur /api/instance et /api/v1/instance ; refus de garde propres à chaque porte', async () => {
  const w = await monde();
  const refus: [string, (p: string, h: any) => Promise<any>][] = [
    ['element_livre PATCH', (p, h) => w.req(h, 'PATCH', `${p}/livre:x`, { version: 1, nom: 'x' })],
    ['element_livre PUT', (p, h) => w.req(h, 'PUT', `${p}/livre:x/imports/univers/${w.U[0]}`, { visibilite: 'tous' })],
    ['introuvable GET', (p, h) => w.req(h, 'GET', `${p}/inconnu`)],
    ['introuvable PUT systeme', (p, h) => w.req(h, 'PUT', `${p}/inconnu/imports/systemes/${w.sid}`, { visibilite: 'tous' })],
    ['visibilite manquante', async (p, h) => {
      const id = (await w.req(h, 'POST', p, { sorte: 'skill', nom: `n${Math.random()}`, contenu: SKILL })).json().id;
      return w.req(h, 'PUT', `${p}/${id}/imports/systemes/${w.sid}`, {});
    }],
    ['champ en trop', (p, h) => w.req(h, 'POST', p, { sorte: 'skill', contenu: SKILL, extra: 1 })],
    ['sorte inconnue', (p, h) => w.req(h, 'POST', p, { sorte: 'zzz', contenu: SKILL })],
    ['modif sans version', async (p, h) => {
      const id = (await w.req(h, 'POST', p, { sorte: 'skill', nom: `m${Math.random()}`, contenu: SKILL })).json().id;
      return w.req(h, 'PATCH', `${p}/${id}`, { nom: 'y' });
    }],
    ['element_modifie', async (p, h) => {
      const id = (await w.req(h, 'POST', p, { sorte: 'skill', nom: `v${Math.random()}`, contenu: SKILL })).json().id;
      return w.req(h, 'PATCH', `${p}/${id}`, { version: 999, nom: 'z' });
    }],
  ];
  for (const [nom, f] of refus) {
    const a = await f(S, w.admin), b = await f(J, w.adm);
    assert.equal(b.statusCode, a.statusCode, `${nom}: ${a.body} / ${b.body}`);
    assert.equal(b.json().code, a.json().code, nom);
    assert.ok(a.statusCode >= 400, nom);
  }
  // nom_pris: the same name a second time, on each door (the first 201, the second 409 `nom_pris` on both)
  const pris = async (p: string, h: any, nom: string) => {
    assert.equal((await w.req(h, 'POST', p, { sorte: 'skill', nom, contenu: SKILL })).statusCode, 201);
    return w.req(h, 'POST', p, { sorte: 'skill', nom, contenu: SKILL });
  };
  const n1 = await pris(S, w.admin, 'Pris A'), n2 = await pris(J, w.adm, 'Pris B');
  assert.equal(n1.statusCode, 409, n1.body);
  assert.equal(n2.statusCode, n1.statusCode);
  assert.equal(n2.json().code, n1.json().code);
  // Guard refusals differ: a non-admin session is « introuvable » (404) on /api/instance, an ecriture token 403.
  for (const h of [w.antor, w.lea]) assert.equal((await w.req(h, 'GET', S)).statusCode, 404);
  assert.equal((await w.req(w.ecr, 'GET', J)).statusCode, 403);
  await w.app.close();
});

test('la session administrateur garde son porte : écrit sous son compte, lisible aussi par le jeton (même bibliothèque)', async () => {
  const w = await monde();
  const a = await w.req(w.admin, 'POST', S, { sorte: 'skill', contenu: SKILL });
  assert.equal(a.statusCode, 201, a.body);
  const l = (await w.req(w.adm, 'GET', J)).json().elements as any[];
  assert.ok(l.some((e) => e.id === String(a.json().id)));
  await w.app.close();
});
