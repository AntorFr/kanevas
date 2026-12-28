// kanevas-outils-sans-systeme-creer-systeme (B-sans-systeme-3, AD-sans-systeme-3), through the routes: the creator of a
// system reads it while no universe has it, and gets nothing else.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };
type Any = Record<string, any>;
type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}

async function monde() {
  const app = await monterApi();
  const [antor, lea, mira, admin] = [await connecter(app, 'antor'), await connecter(app, 'lea'),
    await connecter(app, 'mira'), await connecter(app, 'admin')];
  const appel = (h: H, method: M, url: string, payload?: object) => app.inject({ method, url, headers: h, payload });
  const brume = (await appel(antor, 'POST', '/api/univers', { nom: 'Brume' })).json();
  assert.equal((await appel(antor, 'POST', `/api/univers/${brume.id}/membres`, { username: 'lea' })).statusCode, 201);
  const landes = (await appel(mira, 'POST', '/api/univers', { nom: 'Landes' })).json();
  const cree = await appel(antor, 'POST', '/api/systemes', { nom: 'Dés & Dragons' });
  assert.equal(cree.statusCode, 201, cree.body);
  const sid = cree.json().id as number;
  const liste = async (h: H) => (await appel(h, 'GET', '/api/systemes')).json() as Any[];
  const univers = async (h: H, id: number) => (await appel(h, 'GET', `/api/univers/${id}`)).json() as Any;
  return { app, antor, lea, mira, admin, appel, brume, landes, sid, liste, univers };
}

test('créé : rattaché à rien, le créateur le lit en lecture seule, le catalogue le propose, aucun univers n’a changé', async () => {
  const w = await monde();
  assert.deepEqual(await w.liste(w.antor), [{ id: w.sid, nom: 'Dés & Dragons', nbUnivers: 0, mesUnivers: [], peutEcrire: false }]);
  const s = await w.appel(w.antor, 'GET', `/api/systemes/${w.sid}`);
  assert.equal(s.statusCode, 200, s.body);
  assert.equal(s.json().peutEcrire, false);
  assert.ok(s.json().fiches !== undefined, 'le lecteur a les éléments');
  assert.equal((await w.univers(w.antor, w.brume.id)).systeme, null);
  assert.equal((await w.univers(w.mira, w.landes.id)).systeme, null);
  const cat = (await w.appel(w.antor, 'GET', '/api/systemes/catalogue')).json() as Any[];
  assert.ok(cat.some((c) => c.id === w.sid && c.nom === 'Dés & Dragons'));
  await w.app.close();
});

test('un autre MJ, une joueuse et l’admin sans rôle ne le lisent pas : 404 comme un inconnu, absent de leur liste', async () => {
  const w = await monde();
  const inconnu = await w.appel(w.mira, 'GET', '/api/systemes/99999');
  for (const h of [w.mira, w.lea, w.admin]) {
    assert.deepEqual(await w.liste(h), []);
    const fiches = await w.appel(h, 'GET', `/api/systemes/${w.sid}/fiches?type=regle`);
    assert.equal(fiches.statusCode, 404, fiches.body);
  }
  for (const h of [w.mira, w.lea]) {
    const r = await w.appel(h, 'GET', `/api/systemes/${w.sid}`);
    assert.equal(r.statusCode, 404);
    assert.equal(r.body, inconnu.body);
  }
  await w.app.close();
});

test('une joueuse ne crée pas : 403, rien n’est créé', async () => {
  const w = await monde();
  const r = await w.appel(w.lea, 'POST', '/api/systemes', { nom: 'Pirate' });
  assert.equal(r.statusCode, 403, r.body);
  const n = w.app.db.prepare("SELECT COUNT(*) AS n FROM systemes_jeu WHERE nom = 'Pirate'").get() as { n: number };
  assert.equal(n.n, 0);
  await w.app.close();
});

test('nom vide, trop long ou déjà pris : refusé, 80 caractères acceptés', async () => {
  const w = await monde();
  assert.equal((await w.appel(w.antor, 'POST', '/api/systemes', { nom: '   ' })).statusCode, 400);
  assert.equal((await w.appel(w.antor, 'POST', '/api/systemes', { nom: 'x'.repeat(81) })).statusCode, 400);
  assert.equal((await w.appel(w.antor, 'POST', '/api/systemes', { nom: '  Dés & Dragons  ' })).statusCode, 409);
  assert.equal((await w.appel(w.antor, 'POST', '/api/systemes', { nom: 'y'.repeat(80) })).statusCode, 201);
  await w.app.close();
});

test('le créateur n’écrit rien : élément, section, type, MJ, responsabilité, outils — et l’espace pris pour un univers non plus', async () => {
  const w = await monde();
  const base = `/api/systemes/${w.sid}`;
  assert.equal((await w.appel(w.antor, 'POST', `${base}/fiches`, { type: 'regle', titre: 'Intrus' })).statusCode, 403);
  assert.equal((await w.appel(w.antor, 'PUT', `${base}/types/regle`, { active: false })).statusCode, 403);
  const nomme = await w.appel(w.antor, 'POST', `/api/instance/systemes/${w.sid}/membres`, { username: 'antor' });
  assert.ok([403, 404].includes(nomme.statusCode), `${nomme.statusCode}`);
  const outils = await w.appel(w.antor, 'GET', `${base}/outils`);
  assert.equal(outils.statusCode, 404, outils.body);

  const espace = (w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(w.sid) as { id: number }).id;
  const etat = () => JSON.stringify([
    w.app.db.prepare('SELECT * FROM univers WHERE id = ?').get(espace),
    w.app.db.prepare('SELECT * FROM membres WHERE univers_id = ?').all(espace),
    w.app.db.prepare('SELECT COUNT(*) AS n FROM fiches WHERE univers_id = ?').get(espace),
  ]);
  const avant = etat();
  const u = `/api/univers/${espace}`;
  const essais: [M, string, object?][] = [
    ['POST', `${u}/fiches`, { type: 'regle', titre: 'Intrus' }],
    ['PATCH', u, { nom: 'Volé', description: '' }],
    ['DELETE', u],
    ['POST', `${u}/membres`, { username: 'lea' }],
    ['PUT', `${u}/systeme`, { systemeId: null }],
    ['PUT', `${u}/types/regle`, { etat: 'desactive' }],
    ['POST', `${u}/comptes-rendus`, { campagneId: 1, titre: 'Intrus' }],
  ];
  for (const [m, url, payload] of essais) {
    const r = await w.appel(w.antor, m, url, payload);
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${m} ${url} → ${r.statusCode} ${r.body}`);
  }
  assert.equal(etat(), avant);
  await w.app.close();
});

test('rattaché puis détaché : le créateur non membre ne le voit plus, puis relit les seules sections des joueurs sans écrire', async () => {
  const w = await monde();
  const base = `/api/systemes/${w.sid}`;
  assert.equal((await w.appel(w.mira, 'PUT', `/api/univers/${w.landes.id}/systeme`, { systemeId: w.sid })).statusCode, 204);
  assert.deepEqual(await w.liste(w.antor), []);
  assert.equal((await w.appel(w.antor, 'GET', base)).statusCode, 404);
  assert.equal((await w.appel(w.antor, 'GET', `${base}/fiches?type=regle`)).statusCode, 404);

  assert.equal((await w.appel(w.admin, 'POST', `/api/instance/systemes/${w.sid}/membres`, { username: 'mira' })).statusCode, 201);
  const fiche = await w.appel(w.mira, 'POST', `${base}/fiches`, {
    type: 'regle', titre: 'Initiative',
    sections: [{ titre: 'Publique', joueursLisent: true }, { titre: 'Coulisses', joueursLisent: false }],
  });
  assert.equal(fiche.statusCode, 201, fiche.body);
  const fid = fiche.json().id as number;
  assert.equal((await w.appel(w.antor, 'GET', `${base}/fiches/${fid}`)).statusCode, 404, 'encore rattaché');

  assert.equal((await w.appel(w.mira, 'PUT', `/api/univers/${w.landes.id}/systeme`, { systemeId: null })).statusCode, 204);
  assert.deepEqual((await w.liste(w.antor)).map((s) => [s.nom, s.nbUnivers, s.peutEcrire]), [['Dés & Dragons', 0, false]]);
  const lu = await w.appel(w.antor, 'GET', `${base}/fiches/${fid}`);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.deepEqual((lu.json().sections as Any[]).map((s) => s.titre), ['Publique']);
  assert.ok(!lu.body.includes('Coulisses'));
  const sec = (lu.json().sections as Any[])[0]!.id;
  const essais: [M, string, object?][] = [
    ['PATCH', `${base}/fiches/${fid}`, { titre: 'Volé' }],
    ['DELETE', `${base}/fiches/${fid}`],
    ['POST', `${base}/fiches/${fid}/sections`, { titre: 'Intrus' }],
    ['PUT', `${base}/fiches/${fid}/sections/${sec}/contenu`, { contenu: 'Volé', version: 1 }],
    ['DELETE', `${base}/fiches/${fid}/sections/${sec}`],
  ];
  for (const [m, url, payload] of essais) {
    const r = await w.appel(w.antor, m, url, payload);
    assert.equal(r.statusCode, 403, `${m} ${url} → ${r.body}`);
  }
  await w.app.close();
});

test('jeton : le responsable peut donner la lecture du système détaché, jamais l’écriture', async () => {
  const w = await monde();
  const creer = (niveau: string) => w.appel(w.antor, 'POST', '/api/compte/jetons', {
    nom: `j-${niveau}`, dureeJours: 30, acces: { tous: true, niveauTous: 'lecture' }, systemes: [{ id: w.sid, niveau }],
  });
  assert.equal((await creer('ecriture')).statusCode, 400);
  const r = await creer('lecture');
  assert.equal(r.statusCode, 201, r.body);
  await w.app.close();
});

test('« Créer et rattacher » depuis les paramètres rattache toujours le système créé', async () => {
  const w = await monde();
  const r = await w.appel(w.antor, 'POST', `/api/univers/${w.brume.id}/systeme-nouveau`, { nom: 'Rattaché' });
  assert.equal(r.statusCode, 201, r.body);
  assert.equal((await w.univers(w.antor, w.brume.id)).systeme.nom, 'Rattaché');
  const s = (await w.liste(w.antor)).find((x) => x.nom === 'Rattaché')!;
  assert.equal(s.nbUnivers, 1);
  await w.app.close();
});
