import assert from 'node:assert/strict';
import { test } from 'node:test';

// Exit criterion of kanevas-carte-rendu-modes-edition (AD-modes-4): « Annuler le déplacement » is the same write as the move,
// through the same route, with the version the move returned. The mode is never read by the server; the player's guard stays.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');

type App = Awaited<ReturnType<typeof buildApp>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const PUIS = '42/43';
async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  app.db.prepare('UPDATE swn_galaxies SET visible = 1 WHERE id = ?').run(g);
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) app.db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  const ouvert = app.db.prepare(
    "INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
    .run(g, E, 'int-ouvert', 'Ouvert', 42, 43).lastInsertRowid as number;
  const astre = (cle: string, genre: string, type: string, orbite: number, heure: number) =>
    app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille) VALUES (?,?,?,?,?,?,?)').run(ouvert, cle, genre, type, orbite, heure, 1);
  astre('etoile', 'etoile', 'naine_jaune', 0, 0); astre('mere', 'planete', 'rocheux', 2, 4);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}`;
  const req = (who: string, method: 'GET' | 'PUT' | 'PATCH' | 'POST', path: string, payload?: unknown) =>
    app.inject({ method, url: `${base}/${path}`, headers: h[who], ...(payload === undefined ? {} : { payload: payload as object }) });
  const lire = async (who: string) => { const r = await req(who, 'GET', `interieur/${PUIS}`); assert.equal(r.statusCode, 200); return r.json(); };
  return { app, req, lire };
}

test('un astre déplacé puis annulé retrouve sa position, de version en version, par la même route', async () => {
  const w = await monde();
  let v = await w.lire('antor');
  const mere = () => v.astres.find((a: { cle: string }) => a.cle === 'mere');
  const avant = { orbite: mere().orbite, heure: mere().heure, version: mere().version };
  assert.deepEqual([avant.orbite, avant.heure], [2, 4]);
  const move = await w.req('antor', 'PATCH', `interieur/${PUIS}/astres/mere`, { orbite: 5, heure: 9, version: avant.version, versionSysteme: v.versionSysteme });
  assert.equal(move.statusCode, 200, move.body);
  v = move.json();
  assert.deepEqual([mere().orbite, mere().heure], [5, 9]);
  const apres = mere().version;
  assert.ok(apres > avant.version);
  const undo = await w.req('antor', 'PATCH', `interieur/${PUIS}/astres/mere`, { orbite: avant.orbite, heure: avant.heure, version: apres, versionSysteme: v.versionSysteme });
  assert.equal(undo.statusCode, 200, undo.body);
  v = undo.json();
  assert.deepEqual([mere().orbite, mere().heure], [2, 4]);
  assert.deepEqual(v, await w.lire('antor'));
});

test('un élément déplacé puis annulé retrouve son astre porteur, par la même route', async () => {
  const w = await monde();
  let v = await w.lire('antor');
  const add = await w.req('antor', 'POST', `interieur/${PUIS}/elements`, { genre: 'vaisseau', nom: 'Aube-Brisée', sur: 'mere', versionSysteme: v.versionSysteme });
  assert.equal(add.statusCode, 201, add.body);
  v = await w.lire('antor');
  const el = () => v.elements[0];
  const c = el().cle;
  const move = await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/place`, { orbite: 5, heure: 6, version: el().version, versionSysteme: v.versionSysteme });
  assert.equal(move.statusCode, 200, move.body);
  v = move.json();
  assert.deepEqual([el().sur, el().orbite, el().heure], [null, 5, 6]);
  const undo = await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/place`, { sur: 'mere', version: el().version, versionSysteme: v.versionSysteme });
  assert.equal(undo.statusCode, 200, undo.body);
  v = undo.json();
  assert.deepEqual([el().sur, el().orbite, el().heure], ['mere', 2, 4]);
});

test('une annulation sur une version périmée rend le conflit et laisse la position', async () => {
  const w = await monde();
  let v = await w.lire('antor');
  const mere = () => v.astres.find((a: { cle: string }) => a.cle === 'mere');
  const v0 = mere().version;
  const move = await w.req('antor', 'PATCH', `interieur/${PUIS}/astres/mere`, { orbite: 5, heure: 9, version: v0, versionSysteme: v.versionSysteme });
  v = move.json();
  const perime = await w.req('antor', 'PATCH', `interieur/${PUIS}/astres/mere`, { orbite: 2, heure: 4, version: v0, versionSysteme: v.versionSysteme });
  assert.deepEqual([perime.statusCode, perime.json().code], [409, 'a_change']);
  assert.deepEqual([mere().orbite, mere().heure], [5, 9]);
  const relu = await w.lire('antor');
  assert.deepEqual(relu.astres.find((a: { cle: string }) => a.cle === 'mere').orbite, 5);
});

test('la joueuse qui force un déplacement ou une annulation reçoit le refus de la garde, rien ne bouge', async () => {
  const w = await monde();
  const v = await w.lire('antor');
  const m = v.astres.find((a: { cle: string }) => a.cle === 'mere');
  const r = await w.req('lea', 'PATCH', `interieur/${PUIS}/astres/mere`, { orbite: 5, heure: 9, version: m.version });
  assert.equal(r.statusCode, 403, r.body);
  const e = await w.req('lea', 'PUT', `interieur/${PUIS}/elements/x/place`, { orbite: 5, heure: 9, version: 1 });
  assert.ok([403, 404].includes(e.statusCode), String(e.statusCode));
  const relu = await w.lire('antor');
  assert.deepEqual([relu.astres.find((a: { cle: string }) => a.cle === 'mere').orbite, relu.astres.find((a: { cle: string }) => a.cle === 'mere').heure], [2, 4]);
});
