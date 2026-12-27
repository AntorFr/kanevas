// Ensemble de kanevas-espace-systeme-acces-api, à la porte de l'effet : GET /api/systemes/:sid/activite-api (B-154, P-41).
// Écrit depuis la fiche (critère de sortie), docs/parcours.md et docs/ecrans.md E-40, pas depuis le code : l'attendu est en dur.
// Les écritures de scripts sont de vraies écritures par jeton sur /api/v1/systemes/:id ; les lignes d'origine « mcp » et les dates sont semées.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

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
const appel = (app: App, h: H, method: 'GET' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers: h, payload });

// Mira est MJ de « Zeta » seule ; Léa joue dans l'univers rattaché ; Teo n'a aucun lien ; Admin n'a aucun rôle.
async function monde() {
  const app = await monterApi();
  const h = {
    antor: await connecter(app, 'antor'),
    lea: await connecter(app, 'lea'),
    mira: await connecter(app, 'mira'),
    teo: await connecter(app, 'teo'),
    admin: await connecter(app, 'admin'),
  };
  const u = (await appel(app, h.antor, 'POST', '/api/univers', { nom: 'Brume' })).json();
  await appel(app, h.antor, 'POST', `/api/univers/${u.id}/membres`, { username: 'lea' });
  const sys = (await appel(app, h.antor, 'POST', `/api/univers/${u.id}/systeme-nouveau`, { nom: 'Zeta' })).json();
  assert.equal((await appel(app, h.admin, 'POST', `/api/instance/systemes/${sys.id}/membres`, { username: 'mira' })).statusCode, 201);
  const j = await appel(app, h.mira, 'POST', '/api/compte/jetons', {
    nom: 'script-forge',
    dureeJours: 30,
    contenu: true,
    acces: { tous: true, niveauTous: 'lecture' },
    systemes: [{ id: sys.id, niveau: 'ecriture' }],
  });
  assert.equal(j.statusCode, 201, j.body);
  const espace = (app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sys.id) as Any).id as number;
  const miraId = (app.db.prepare("SELECT id FROM comptes WHERE username = 'mira'").get() as Any).id as number;
  return { app, h, sys, espace, miraId, valeur: j.json().valeur as string, jetonId: j.json().jeton.id as number };
}
type Monde = Awaited<ReturnType<typeof monde>>;

const ecrireScript = (w: Monde, method: 'POST' | 'PUT', url: string, payload: object) =>
  w.app.inject({ method, url: `/api/v1/systemes/${w.sys.id}${url}`, headers: { authorization: `Bearer ${w.valeur}` }, payload });
const lire = (w: Monde, qui: keyof Monde['h'], id: number = w.sys.id) => appel(w.app, w.h[qui], 'GET', `/api/systemes/${id}/activite-api`);
function semer(w: Monde, o: { titre: string; origine?: string; objet?: string; action?: string; ilYa?: number; jeton?: number | null }) {
  const cree = new Date(Date.now() - (o.ilYa ?? 0)).toISOString();
  w.app.db
    .prepare(
      `INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, cree_le)
       VALUES (?, NULL, 'k', ?, ?, NULL, ?, ?, ?, ?, ?)`,
    )
    .run(w.espace, o.titre, o.objet ?? 'fiche', o.action ?? 'modifiee', w.miraId, o.jeton === undefined ? w.jetonId : o.jeton, o.origine ?? 'mcp', cree);
}
const JOUR = 86_400_000;

test('B-154 vide : un système sans écriture de script rend une liste vide au MJ', async () => {
  const w = await monde();
  const r = await lire(w, 'mira');
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json().lignes, []);
});

test('B-154 nominal : deux écritures par jeton ressortent, la plus récente d’abord, auteur « mira », jeton « script-forge »', async () => {
  const w = await monde();
  const c = await ecrireScript(w, 'POST', '/fiches', { type: 'objet', titre: 'Pistolet' });
  assert.equal(c.statusCode, 201, c.body);
  const s = await ecrireScript(w, 'PUT', `/fiches/${c.json().id}/sections/desc`, { titre: 'Description', contenu: 'Un pistolet', joueursLisent: true });
  assert.equal(s.statusCode, 200, s.body);
  const r = await lire(w, 'mira');
  assert.equal(r.statusCode, 200);
  const l: Any[] = r.json().lignes;
  assert.ok(l.length >= 2, r.body);
  assert.equal(l[0].objet, 'section');
  assert.equal(l[0].ficheTitre, 'Pistolet');
  assert.equal(l[0].sectionTitre, 'Description');
  assert.equal(l[0].compte.username, 'mira');
  assert.equal(l[0].jeton.nom, 'script-forge');
  assert.equal(l[0].jeton.id, w.jetonId);
  assert.equal(l[l.length - 1].objet, 'fiche');
  assert.equal(l[l.length - 1].action, 'creee');
});

test('B-154 : les écritures d’origine mcp comptent comme celles d’origine import', async () => {
  const w = await monde();
  semer(w, { titre: 'par-import', origine: 'import' });
  semer(w, { titre: 'par-mcp', origine: 'mcp' });
  const l: Any[] = (await lire(w, 'mira')).json().lignes;
  assert.deepEqual(l.map((x) => x.ficheTitre).sort(), ['par-import', 'par-mcp']);
});

test('B-154 exclusions : écran, assistant et relation n’y sont pas ; une écriture de l’écran par le MJ non plus', async () => {
  const w = await monde();
  semer(w, { titre: 'garde', origine: 'import' });
  semer(w, { titre: 'x-ecran', origine: 'ecran', jeton: null });
  semer(w, { titre: 'x-assistant', origine: 'assistant', jeton: null });
  semer(w, { titre: 'x-relation', origine: 'import', objet: 'relation' });
  const f = await appel(w.app, w.h.mira, 'POST', `/api/systemes/${w.sys.id}/fiches`, { type: 'objet', titre: 'Écran seulement' });
  assert.equal(f.statusCode, 201, f.body);
  const l: Any[] = (await lire(w, 'mira')).json().lignes;
  assert.deepEqual(l.map((x) => x.ficheTitre), ['garde']);
});

test('B-154 bords : 90 jours (89 j 23 h oui, 91 j non) et 50 lignes au plus, les plus récentes', async () => {
  const w = await monde();
  semer(w, { titre: 'a-91-jours', ilYa: 91 * JOUR });
  semer(w, { titre: 'a-89-jours', ilYa: 89 * JOUR });
  let l: Any[] = (await lire(w, 'mira')).json().lignes;
  assert.deepEqual(l.map((x) => x.ficheTitre), ['a-89-jours']);
  for (let i = 0; i < 55; i++) semer(w, { titre: `n${i}`, ilYa: (60 - i) * 1000 });
  l = (await lire(w, 'mira')).json().lignes;
  assert.equal(l.length, 50);
  assert.equal(l[0].ficheTitre, 'n54');
  assert.equal(l[49].ficheTitre, 'n5');
});

test('B-154 : un jeton révoqué garde son nom dans la ligne', async () => {
  const w = await monde();
  semer(w, { titre: 'avant-revocation' });
  const rev = await w.app.inject({ method: 'DELETE', url: `/api/compte/jetons/${w.jetonId}`, headers: w.h.mira });
  assert.ok(rev.statusCode < 300, rev.body);
  const l: Any[] = (await lire(w, 'mira')).json().lignes;
  assert.equal(l.length, 1);
  assert.equal(l[0].jeton.nom, 'script-forge');
  assert.equal(l[0].jeton.revoque, true);
});

test('B-154 exclusions : lecteur, compte étranger, admin sans rôle et système inconnu reçoivent le même introuvable (404)', async () => {
  const w = await monde();
  semer(w, { titre: 'secret-de-script' });
  const inconnu = await lire(w, 'mira', 987654);
  assert.equal(inconnu.statusCode, 404);
  for (const qui of ['lea', 'teo', 'admin'] as const) {
    const r = await lire(w, qui);
    assert.equal(r.statusCode, 404, qui);
    assert.equal(r.body, inconnu.body, qui);
    assert.ok(!r.body.includes('secret-de-script'), qui);
  }
});

test('B-154 échec : sans session, aucune ligne n’est rendue', async () => {
  const w = await monde();
  semer(w, { titre: 'secret-de-script' });
  const r = await w.app.inject({ method: 'GET', url: `/api/systemes/${w.sys.id}/activite-api` });
  assert.notEqual(r.statusCode, 200);
  assert.ok(!r.body.includes('secret-de-script'));
});
