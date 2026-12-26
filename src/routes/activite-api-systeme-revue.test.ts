// Revue de la route GET /api/systemes/:sid/activite-api (B-154) : écrite depuis la fiche, pas depuis le code.
// Monde : Antor MJ de « Lame » et du système « Zeta », Mira MJ de « Zeta » seule, Léa joueuse de « Lame » (lit Zeta), Téo sans lien, admin sans rôle.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { activiteApiSysteme } = await import('../services/historique.js');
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
const appel = (app: App, h: H, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
  app.inject({ method, url, headers: h, payload });

async function monde() {
  const app = await monterApi();
  const h = {
    antor: await connecter(app, 'antor'),
    lea: await connecter(app, 'lea'),
    mira: await connecter(app, 'mira'),
    teo: await connecter(app, 'teo'),
    admin: await connecter(app, 'admin'),
  };
  const lame = (await appel(app, h.antor, 'POST', '/api/univers', { nom: 'Lame' })).json();
  await appel(app, h.antor, 'POST', `/api/univers/${lame.id}/membres`, { username: 'lea' });
  const sys = (await appel(app, h.antor, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'Zeta' })).json();
  for (const u of ['antor', 'mira']) {
    const r = await appel(app, h.admin, 'POST', `/api/instance/systemes/${sys.id}/membres`, { username: u });
    assert.equal(r.statusCode, 201, r.body);
  }
  const espace = (app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sys.id) as Any).id as number;
  const compte = (nom: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(nom) as Any).id as number;
  return { app, h, lame, sys, espace, compte };
}
type Monde = Awaited<ReturnType<typeof monde>>;

async function jeton(w: Monde, nom: string) {
  const r = await appel(w.app, w.h.antor, 'POST', '/api/compte/jetons', {
    nom,
    dureeJours: 30,
    contenu: true,
    acces: { tous: true, niveauTous: 'lecture' },
    systemes: [{ id: w.sys.id, niveau: 'ecriture' }],
  });
  assert.equal(r.statusCode, 201, r.body);
  return { valeur: r.json().valeur as string, id: r.json().jeton.id as number };
}
const ecrire = (w: Monde, valeur: string, method: 'POST' | 'PUT', url: string, payload: object) =>
  w.app.inject({ method, url: `/api/v1/systemes/${w.sys.id}${url}`, headers: { authorization: `Bearer ${valeur}` }, payload });

function ligne(w: Monde, o: { objet?: string; action?: string; origine?: string; cree_le?: string; jeton?: number | null; cle?: string | null; titre?: string; fiche?: number | null; espace?: number }) {
  w.app.db
    .prepare(
      `INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, cree_le)
       VALUES (?, ?, 'k', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(o.espace ?? w.espace, o.fiche ?? null, o.titre ?? 'Elt', o.objet ?? 'fiche', o.cle ?? null, o.action ?? 'modifiee', w.compte('antor'), o.jeton ?? null, o.origine ?? 'import', o.cree_le ?? new Date().toISOString());
}
const get = (w: Monde, qui: keyof Monde['h'], id: number | string = w.sys.id) => appel(w.app, w.h[qui], 'GET', `/api/systemes/${id}/activite-api`);

test('le MJ voit les écritures de jeton (import) avec auteur et nom du jeton, plus récentes d’abord', async () => {
  const w = await monde();
  const t = await jeton(w, 'script-forge');
  const c = await ecrire(w, t.valeur, 'POST', '/fiches', { type: 'objet', titre: 'Pistolet' });
  assert.equal(c.statusCode, 201, c.body);
  const id = c.json().id;
  const s = await ecrire(w, t.valeur, 'PUT', `/fiches/${id}/sections/desc`, { titre: 'Description', contenu: 'x', joueursLisent: true });
  assert.equal(s.statusCode, 200, s.body);
  for (const qui of ['antor', 'mira'] as const) {
    const r = await get(w, qui);
    assert.equal(r.statusCode, 200);
    const l: Any[] = r.json().lignes;
    assert.ok(l.length >= 2, JSON.stringify(l));
    assert.deepEqual(
      l.map((x) => x.id),
      [...l.map((x) => x.id)].sort((a, b) => b - a),
    );
    for (const x of l) {
      assert.equal(x.origine, 'import');
      assert.equal(x.jeton.nom, 'script-forge');
      assert.equal(x.jeton.id, t.id);
      assert.equal(x.jeton.revoque, false);
      assert.equal(x.compte.username, 'antor');
      assert.ok(['fiche', 'section', 'entete'].includes(x.objet));
    }
    assert.ok(l.some((x) => x.objet === 'section' && x.sectionTitre === 'Description'));
    assert.ok(l.some((x) => x.objet === 'fiche' && x.ficheTitre === 'Pistolet'));
  }
});

test('lecteur, compte étranger, admin sans rôle, système inconnu : le même introuvable', async () => {
  const w = await monde();
  const ref = await get(w, 'teo', 999999);
  assert.equal(ref.statusCode, 404);
  for (const qui of ['lea', 'teo', 'admin'] as const) {
    const r = await get(w, qui);
    assert.equal(r.statusCode, 404, qui);
    assert.equal(r.body, ref.body, qui);
  }
  assert.equal((await get(w, 'antor', 999999)).body, ref.body);
  // l'id de l'univers-espace n'est pas celui d'un système (quand ils diffèrent)
  if (w.espace !== w.sys.id) assert.equal((await get(w, 'antor', w.espace)).statusCode, 404);
  const sansSession = await w.app.inject({ method: 'GET', url: `/api/systemes/${w.sys.id}/activite-api` });
  assert.notEqual(sansSession.statusCode, 200);
});

test('filtres : ni écran, ni assistant, ni relation, ni détachement ; pas les lignes d’un autre espace', async () => {
  const w = await monde();
  ligne(w, { titre: 'garde-import', origine: 'import' });
  ligne(w, { titre: 'garde-mcp', origine: 'mcp', objet: 'entete', cle: 'titre' });
  ligne(w, { titre: 'x-ecran', origine: 'ecran' });
  ligne(w, { titre: 'x-assistant', origine: 'assistant' });
  ligne(w, { titre: 'x-outil', origine: 'outil' });
  ligne(w, { titre: 'x-relation', objet: 'relation', origine: 'import', cle: '1' });
  ligne(w, { titre: 'x-detachee', action: 'detachee', origine: 'import' });
  ligne(w, { titre: 'x-autre-espace', espace: w.lame.id });
  const l: Any[] = (await get(w, 'antor')).json().lignes;
  assert.deepEqual(l.map((x) => x.ficheTitre).sort(), ['garde-import', 'garde-mcp']);
  assert.deepEqual(l.map((x) => x.origine).sort(), ['import', 'mcp']);
});

test('90 jours (frontière) et 50 lignes, les plus récentes', async () => {
  const w = await monde();
  const maintenant = new Date('2026-12-05T12:00:00.000Z');
  const il = (jours: number, ms = 0) => new Date(maintenant.getTime() - jours * 86400000 + ms).toISOString();
  ligne(w, { titre: 'trop-vieille', cree_le: il(90, -1) });
  ligne(w, { titre: 'limite', cree_le: il(90) });
  ligne(w, { titre: 'recente', cree_le: il(1) });
  let l = activiteApiSysteme(w.app.db, { compteId: w.compte('antor') }, w.sys.id, maintenant);
  assert.deepEqual(l.map((x) => x.ficheTitre).sort(), ['limite', 'recente']);
  for (let i = 0; i < 60; i++) ligne(w, { titre: `n${i}`, cree_le: il(0, -(60 - i) * 1000) });
  l = activiteApiSysteme(w.app.db, { compteId: w.compte('antor') }, w.sys.id, maintenant);
  assert.equal(l.length, 50);
  assert.equal(l[0]!.ficheTitre, 'n59');
  assert.equal(l[49]!.ficheTitre, 'n10');
});

test('jeton révoqué : le nom reste, revoque vrai ; sans jeton : null ; section supprimée : « une section »', async () => {
  const w = await monde();
  const t = await jeton(w, 'vieux-script');
  const c = await ecrire(w, t.valeur, 'POST', '/fiches', { type: 'objet', titre: 'Arme' });
  const id = c.json().id;
  await ecrire(w, t.valeur, 'PUT', `/fiches/${id}/sections/desc`, { titre: 'Description', contenu: 'x' });
  ligne(w, { titre: 'sans-jeton', jeton: null });
  ligne(w, { titre: 'orpheline', objet: 'section', cle: 'zzzz', jeton: t.id });
  const rev = await appel(w.app, w.h.antor, 'DELETE', `/api/compte/jetons/${t.id}`);
  assert.ok(rev.statusCode < 300, rev.body);
  const l: Any[] = (await get(w, 'mira')).json().lignes;
  const duJeton = l.filter((x) => x.jeton);
  assert.ok(duJeton.length >= 3);
  for (const x of duJeton) {
    assert.equal(x.jeton.nom, 'vieux-script');
    assert.equal(x.jeton.revoque, true);
  }
  assert.equal(l.find((x) => x.ficheTitre === 'sans-jeton').jeton, null);
  assert.equal(l.find((x) => x.ficheTitre === 'orpheline').sectionTitre, 'une section');
  assert.equal(l.find((x) => x.objet === 'section' && x.ficheTitre === 'Arme').sectionTitre, 'Description');
});

test('pas de fuite : le corps ne porte ni valeur avant ni empreinte', async () => {
  const w = await monde();
  const t = await jeton(w, 's');
  await ecrire(w, t.valeur, 'POST', '/fiches', { type: 'objet', titre: 'A' });
  const corps = (await get(w, 'antor')).body;
  assert.ok(!/valeur_avant|valeurAvant|empreinte|restaurable|kvs_/.test(corps), corps);
});
