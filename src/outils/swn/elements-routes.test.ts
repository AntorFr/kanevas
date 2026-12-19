import assert from 'node:assert/strict';
import { test } from 'node:test';

// Exit criterion of kanevas-carte-spatiale-elements-service (B-96, AD-elements-1): the routes under …/interieur/:q/:r/elements,
// under the tool's guard, cookie only; each write answers the system as the read gives it.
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
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const PUIS = '42/43';
async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea', 'teo']) h[c] = await connecter(app, c);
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
  const req = (who: string | null, method: 'GET' | 'PUT' | 'DELETE' | 'POST' | 'PATCH', path: string, payload?: unknown) =>
    app.inject({ method, url: `${base}/${path}`, headers: who ? h[who] : {}, ...(payload === undefined ? {} : { payload: payload as object }) });
  const lire = async (who: string) => { const r = await req(who, 'GET', `interieur/${PUIS}`); assert.equal(r.statusCode, 200, who + ' ' + r.body.slice(0, 200)); return r.json(); };
  return { app, E, g, req, lire, ouvert };
}

test('élément : ajout 201, déplacement, réservation, retrait ; chaque réponse est le système relu', async () => {
  const w = await monde();
  let v = await w.lire('antor');
  const jv = v.versionSysteme;
  const add = await w.req('antor', 'POST', `interieur/${PUIS}/elements`, { genre: 'vaisseau', nom: 'Aube-Brisée', sur: 'mere', versionSysteme: jv });
  assert.equal(add.statusCode, 201, add.body);
  v = await w.lire('antor');
  assert.deepEqual(add.json(), v);
  const el = () => v.elements[0];
  assert.deepEqual([el().nom, el().sur, el().orbite, el().heure, el().reserve], ['Aube-Brisée', 'mere', 2, 4, false]);
  assert.equal(one(w.app, 'SELECT orbite o FROM swn_elements').o, null);
  const etape = async (res: any) => { assert.equal(res.statusCode, 200, res.body); const relu = await w.lire('antor'); assert.deepEqual(res.json(), relu); v = relu; };
  const c = el().cle;
  await etape(await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/place`, { orbite: 5, heure: 6, version: el().version, versionSysteme: v.versionSysteme }));
  assert.deepEqual([el().sur, el().orbite, el().heure], [null, 5, 6]);
  await etape(await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/secret`, { secret: true, version: el().version, versionSysteme: v.versionSysteme }));
  assert.equal(el().reserve, true);
  assert.deepEqual((await w.lire('lea')).elements, []);
  await etape(await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/${c}`, { nom: 'Renommée', version: el().version, versionSysteme: v.versionSysteme }));
  assert.equal(el().nom, 'Renommée');
  const stale = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/${c}`, { nom: 'Z', version: 1, versionSysteme: v.versionSysteme });
  assert.deepEqual([stale.statusCode, stale.json().code], [409, 'a_change']);
  const bad = await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/place`, { orbite: 1, heure: 12, version: el().version, versionSysteme: v.versionSysteme });
  assert.deepEqual([bad.statusCode, bad.json().code], [400, 'orbite_invalide']);
  const sur = await w.req('antor', 'PUT', `interieur/${PUIS}/elements/${c}/place`, { sur: c, version: el().version, versionSysteme: v.versionSysteme });
  assert.deepEqual([sur.statusCode, sur.json().code], [404, 'astre_inconnu']);
  const rm = await w.req('antor', 'DELETE', `interieur/${PUIS}/elements/${c}?version=${el().version}&versionSysteme=${v.versionSysteme}`);
  assert.equal(rm.statusCode, 200, rm.body);
  assert.equal(one(w.app, 'SELECT count(*) n FROM swn_elements').n, 0);
});

test('élément : la joueuse, le MJ sans cookie et un outil inconnu n’écrivent pas ; l’aperçu du retrait est au MJ seul', async () => {
  const w = await monde();
  const v = await w.lire('antor');
  const add = await w.req('antor', 'POST', `interieur/${PUIS}/elements`, { genre: 'ville', nom: 'Port', sur: 'mere', versionSysteme: v.versionSysteme });
  assert.equal(add.statusCode, 201);
  await w.req('antor', 'POST', `interieur/${PUIS}/elements`, { genre: 'base', nom: 'Cache', sur: 'mere', secret: true });
  const compte = async (who: string | null) => (await w.req(who, 'GET', `interieur/${PUIS}/astres/mere/elements`));
  const mj = await compte('antor');
  assert.deepEqual([mj.statusCode, mj.json()], [200, { elements: 2 }]);
  assert.equal((await compte('lea')).statusCode, 403);
  assert.notEqual((await compte(null)).statusCode, 200);
  assert.equal((await w.req('antor', 'GET', `interieur/${PUIS}/astres/fantome/elements`)).statusCode, 404);
  const avant = one(w.app, 'SELECT count(*) n FROM swn_elements').n;
  for (const who of ['lea', null]) {
    const r = await w.req(who, 'POST', `interieur/${PUIS}/elements`, { genre: 'ville', nom: 'Pirate' });
    assert.ok([401, 403, 404].includes(r.statusCode), String(r.statusCode));
  }
  assert.equal(one(w.app, 'SELECT count(*) n FROM swn_elements').n, avant);
  // the lists the screen reads
  const cat = await w.req('antor', 'GET', 'elements/aspects');
  assert.equal(cat.statusCode, 200);
  assert.deepEqual(cat.json().genres, ['vaisseau', 'ville', 'station', 'base', 'autre', 'amas']);
  assert.ok(cat.json().icones.includes('vaisseau') && cat.json().couleurs.length > 0);
});

// kanevas-element-modifier-aspect-formulaire (AD-modifier-aspect-1): the body a « Modifier… » sends, built by the screen's own
// `aspectEnvoye` from the aspect the screen read, keeps a field's materials and photo, and drops them for another kind.
const { aspectEnvoye } = await import('../../../frontend/src/outils/swn/galaxie/aspect-envoye.js');
test('« Modifier… » d’un champ d’astéroïdes : le nom change, les matières et la photo restent ; passé à « vaisseau », 200 et ni l’un ni l’autre', async () => {
  const w = await monde();
  const materiaux = [['glace', 3], ['roche', 1]];
  const photo = { genre: 'asteroides', mode: 'amas', nombre: 40, eclat: 1.5, couleurs: ['#aa8866', '#554433'] };
  const mere = one(w.app, "SELECT id FROM swn_astres WHERE cle = 'mere'").id as number;
  w.app.db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect, secret) VALUES (?,?,?,?,?,?,?,?,0)')
    .run(w.ouvert, 'champ', 'amas', 'Champ', mere, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent', materiaux, photo }));
  const champ = (v: any) => v.elements.find((e: any) => e.cle === 'champ');
  const v0 = await w.lire('antor');
  const premier = champ(v0).aspect;
  assert.deepEqual([premier.materiaux, premier.photo], [materiaux, photo], 'le semis se relit tel quel');

  const r1 = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/champ`, {
    nom: 'Champ neuf', genre: 'amas', aspect: aspectEnvoye(premier, 'amas', premier.icone, premier.couleur), version: champ(v0).version, versionSysteme: v0.versionSysteme });
  assert.equal(r1.statusCode, 200, r1.body);
  const v1 = await w.lire('antor');
  assert.equal(champ(v1).nom, 'Champ neuf');
  assert.deepEqual(champ(v1).aspect.materiaux, premier.materiaux);
  assert.deepEqual(champ(v1).aspect.photo, premier.photo);

  // icon and colour changed too: still kept
  const a1 = champ(v1).aspect;
  const r2 = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/champ`, {
    nom: 'Champ neuf', genre: 'amas', aspect: aspectEnvoye(a1, 'amas', 'balise', 'ambre'), version: champ(v1).version, versionSysteme: v1.versionSysteme });
  assert.equal(r2.statusCode, 200, r2.body);
  const v2 = await w.lire('antor');
  assert.deepEqual([champ(v2).aspect.icone, champ(v2).aspect.couleur], ['balise', 'ambre']);
  assert.deepEqual([champ(v2).aspect.materiaux, champ(v2).aspect.photo], [premier.materiaux, premier.photo]);

  // another kind: the screen sends neither key, the server accepts, and neither is left
  const r3 = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/champ`, {
    nom: 'Champ neuf', genre: 'vaisseau', aspect: aspectEnvoye(champ(v2).aspect, 'vaisseau', 'vaisseau', 'ambre'), version: champ(v2).version, versionSysteme: v2.versionSysteme });
  assert.equal(r3.statusCode, 200, r3.body);
  const v3 = await w.lire('antor');
  assert.equal(champ(v3).genre, 'vaisseau');
  assert.equal('materiaux' in champ(v3).aspect, false);
  assert.equal('photo' in champ(v3).aspect, false);
  assert.equal(JSON.parse(one(w.app, "SELECT aspect FROM swn_elements WHERE cle = 'champ'").aspect).photo, undefined);

  // the reason of the correction: the old body (icon and colour only) loses both, the server replaces the aspect
  const v4 = await w.lire('antor');
  const r4 = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/champ`, { genre: 'amas', aspect: { icone: 'amas', couleur: 'ambre', materiaux, photo }, version: champ(v4).version, versionSysteme: v4.versionSysteme });
  assert.equal(r4.statusCode, 200, r4.body);
  const r5 = await w.req('antor', 'PATCH', `interieur/${PUIS}/elements/champ`, { genre: 'vaisseau', aspect: { icone: 'vaisseau', couleur: 'ambre', materiaux, photo }, version: champ(await w.lire('antor')).version, versionSysteme: (await w.lire('antor')).versionSysteme });
  assert.equal(r5.statusCode >= 400, true, 'renvoyer matières et photo à un autre genre est refusé : la fonction ne doit pas le faire');
});
