// Review tests — GET /api/instance/agentique/elements[/:id] (AD-agentique-6/7, B-144, B-146)
//   admin    : list = base (global, « Partout ») + « Trajet dans la galaxie » (tool swn/galaxie); no date, never invented
//   détail   : livre:base carries contenu + html (rendered), cree/modifie null; unknown / foreign-shaped ids = « Introuvable. »
//   accès    : MJ, player, no-role account, anonymous: byte-for-byte the answer of an unknown path (anonymous: 401); with or without a valid id
//   lecture  : read-only, no write verb answers for admin
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../app.js');
type App = Awaited<ReturnType<typeof buildApp>>;

async function connecter(app: App, compte: string) {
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
const get = (app: App, h: { cookie: string } | undefined, url: string) => app.inject({ method: 'GET', url, headers: h });
const LISTE = '/api/instance/agentique/elements';

test('admin : la liste porte base (Partout) et le trajet galaxie, sans date', async () => {
  const app = await buildApp();
  const admin = await connecter(app, 'admin');
  const r = await get(app, admin, LISTE);
  assert.equal(r.statusCode, 200);
  const els = r.json().elements as any[];
  const base = els.find((e) => e.id === 'livre:base');
  assert.ok(base);
  assert.equal(base.globale, true);
  assert.equal(base.actifDans, 'Partout');
  assert.equal(base.origine, 'livre');
  assert.equal(base.cree, null);
  assert.equal(base.modifie, null);
  assert.equal('contenu' in base, false);
  const trajet = els.find((e) => e.nom === 'Trajet dans la galaxie');
  assert.ok(trajet);
  assert.equal(trajet.globale, false);
  assert.equal(trajet.origine, 'livre');
  assert.match(trajet.actifDans, /Galaxie/);
  assert.equal(trajet.cree, null);
  assert.equal(trajet.modifie, null);
  assert.equal(new Set(els.map((e) => e.id)).size, els.length);
  for (const e of els) assert.match(e.id, /^livre:./);
  await app.close();
});

test('admin : le détail de livre:base porte le corps rendu ; l’id du trajet se relit', async () => {
  const app = await buildApp();
  const admin = await connecter(app, 'admin');
  const r = await get(app, admin, `${LISTE}/livre:base`);
  assert.equal(r.statusCode, 200);
  const d = r.json();
  assert.equal(d.id, 'livre:base');
  assert.equal(d.cree, null);
  assert.equal(d.modifie, null);
  assert.ok(d.contenu.length > 0);
  assert.equal(typeof d.html, 'string');
  assert.ok(d.html.length > 0);
  const { rendreMarkdown } = await import('../services/markdown.js');
  assert.equal(d.html, rendreMarkdown(d.contenu, { nature: 'texte' }));
  const liste = (await get(app, admin, LISTE)).json().elements as any[];
  const t = liste.find((e) => e.nom === 'Trajet dans la galaxie');
  const dt = await get(app, admin, `${LISTE}/${encodeURIComponent(t.id)}`);
  assert.equal(dt.statusCode, 200);
  assert.equal(dt.json().nom, 'Trajet dans la galaxie');
  assert.deepEqual(dt.json().outils, t.outils);
  await app.close();
});

test('admin : un id inconnu ou mal formé est « Introuvable. » (404), jamais une erreur serveur', async () => {
  const app = await buildApp();
  const admin = await connecter(app, 'admin');
  for (const id of ['livre:nexistepas', 'base', 'livre:', 'livre', '1', 'systeme:base', 'livre:base%20', 'LIVRE:BASE', "livre:'%20OR%201=1"]) {
    const r = await get(app, admin, `${LISTE}/${id}`);
    assert.equal(r.statusCode, 404, id);
    assert.match(r.body, /Introuvable\./, id);
  }
  await app.close();
});

test('admin : lecture seule — aucun verbe d’écriture ne répond', async () => {
  const app = await buildApp();
  const admin = await connecter(app, 'admin');
  const ref = await get(app, admin, '/api/instance/agentique/inconnu');
  for (const method of ['POST', 'PATCH', 'PUT', 'DELETE'] as const) {
    for (const url of [LISTE, `${LISTE}/livre:base`]) {
      const r = await app.inject({ method, url, headers: admin, payload: { nom: 'x' } });
      assert.equal(r.statusCode, 404, `${method} ${url}`);
    }
  }
  assert.equal(ref.statusCode, 404);
  await app.close();
});

test('non-administrateur : MJ, joueur, sans rôle, octet pour octet un chemin inconnu ; anonyme 401', async () => {
  const app = await buildApp();
  const antor = await connecter(app, 'antor');
  await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'U' } });
  const ref = await get(app, antor, '/api/instance/agentique/inconnu');
  const refGlobal = await get(app, antor, '/api/adresse-inconnue');
  assert.equal(ref.statusCode, 404);
  assert.equal(ref.body, refGlobal.body);
  const urls = [LISTE, `${LISTE}/livre:base`, `${LISTE}/livre:inconnu`, `${LISTE}/n-importe-quoi`];
  for (const compte of ['antor', 'lea', 'teo', 'mira']) {
    const h = await connecter(app, compte);
    for (const url of urls) {
      const r = await get(app, h, url);
      assert.equal(r.statusCode, 404, `${compte} ${url}`);
      assert.equal(r.body, refGlobal.body, `${compte} ${url}`);
      assert.equal(r.headers['content-type'], refGlobal.headers['content-type'], `${compte} ${url}`);
      assert.equal(/livre:|base|Introuvable|Trajet/.test(r.body), false);
    }
  }
  for (const url of urls) assert.equal((await get(app, undefined, url)).statusCode, 401, url);
  await app.close();
});
