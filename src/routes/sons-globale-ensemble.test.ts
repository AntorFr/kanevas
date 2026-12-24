// Ensemble tests of kanevas-sons-globale, written from the card (« Livre », exit criterion) and docs/parcours.md
// (B-122, B-128, B-129, B-131, P-31) without reading the diff: the global sound library through its doors,
// real routes, base and rights, stub mode (only the login is replaced).
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-globale-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichiersSurDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

// antor: GM of « Lame d'Ébène » and « Essai Kanka ». mira: GM of two universes antor is not a member of.
// (compte ids of the stub world: antor 1, lea 2, mira 4). lea: player everywhere, GM nowhere.
async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const mira = await co('mira');
  const id = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const u = id("Lame d'Ébène");
  const k = id('Essai Kanka');
  const e = (
    app.db
      .prepare(
        `SELECT m.univers_id AS id FROM membres m
         WHERE m.compte_id = 4 AND m.role = 'mj'
           AND m.univers_id NOT IN (SELECT m2.univers_id FROM membres m2 WHERE m2.compte_id = 1)
         ORDER BY m.univers_id`,
      )
      .get() as { id: number } | undefined
  )?.id;
  assert.ok(e, 'le monde bouchon doit avoir un univers dont Mira seule est MJ');
  const cat = (nom: string) => (app.db.prepare('SELECT id FROM sons_categories WHERE nom = ?').get(nom) as { id: number }).id;
  const val = app.db.prepare('INSERT OR IGNORE INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)');
  val.run(cat('Émotion'), 'Calme', 1);
  val.run(cat('Émotion'), 'Tendu', 2);
  const U = (x: number) => `/api/univers/${x}/sons`;
  const depose = async (nom: string, graine: number, h: H = antor, univers = u) => {
    const r = await app.inject({ method: 'POST', url: `${U(univers)}?nom=${encodeURIComponent(nom)}&type=fond`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: audio(400, graine) });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  const get = (h: H, url: string, extra: H = {}) => app.inject({ method: 'GET', url, headers: { ...h, ...extra } });
  const patchG = (h: H, cle: string, payload: object) => app.inject({ method: 'PATCH', url: `/api/sons/${cle}`, headers: h, payload });
  const patchB = (h: H, univers: number, cle: string, payload: object) => app.inject({ method: 'PATCH', url: `${U(univers)}/${cle}/bibliotheque`, headers: h, payload });
  const importer = (h: H, univers: number, cle: string) => app.inject({ method: 'POST', url: `${U(univers)}/${cle}/importer`, headers: h, payload: {} });
  const retirer = (h: H, univers: number, cle: string) => app.inject({ method: 'DELETE', url: `${U(univers)}/${cle}`, headers: h });
  const globale = async (h: H, requete = '') => {
    const r = await get(h, `/api/sons${requete}`);
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sons as { cle: string; nom: string }[]).map((s) => s.nom);
  };
  return { app, antor, lea, mira, u, k, e, depose, get, patchG, patchB, importer, retirer, globale, U };
}

// ---------- B-122 : un son, deux bibliothèques ----------

test('B-122 : un son importé dans deux univers, la description corrigée dans l’un se lit dans l’autre', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  assert.equal((await m.importer(m.antor, m.k, s.cle)).statusCode, 200);
  const r = await m.patchG(m.antor, s.cle, { version: s.version, description: 'Pluie battante' });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal((await m.get(m.antor, `${m.U(m.k)}/${s.cle}`)).json().description, 'Pluie battante');
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).json().description, 'Pluie battante');
});

test('B-122 : les Notes d’un univers ne se lisent pas dans l’autre ni dans la globale', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  await m.importer(m.antor, m.k, s.cle);
  assert.equal((await m.patchB(m.antor, m.u, s.cle, { notes: 'Secret de Lame' })).statusCode, 200);
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).json().notes, 'Secret de Lame');
  assert.equal((await m.get(m.antor, `${m.U(m.k)}/${s.cle}`)).json().notes, '');
  const g = await m.get(m.antor, `/api/sons/${s.cle}`);
  assert.ok(!g.body.includes('Secret de Lame'), g.body);
  assert.ok(!(await m.get(m.antor, '/api/sons')).body.includes('Secret de Lame'));
});

test('B-122 : l’import ne copie aucun octet, un seul fichier sur le disque', async () => {
  const m = await monter();
  const avant = fichiersSurDisque();
  const s = await m.depose('Pluie', 1);
  const apresDepot = fichiersSurDisque();
  assert.equal(apresDepot, avant + 1);
  assert.equal((await m.importer(m.antor, m.k, s.cle)).statusCode, 200);
  assert.equal(fichiersSurDisque(), apresDepot);
  assert.equal((m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_octets').get() as { n: number }).n, 1);
});

test('B-122 : importer deux fois est sans effet (200, inchangé) et ne duplique rien', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  assert.equal((await m.importer(m.antor, m.k, s.cle)).statusCode, 200);
  const r = await m.importer(m.antor, m.k, s.cle);
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().inchange, true);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().dejaDans.length, 2);
});

test('B-122 : une version périmée sur PATCH /api/sons/:cle répond 409 son_modifie, rien ne change', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  assert.equal((await m.patchG(m.antor, s.cle, { version: s.version, description: 'Première' })).statusCode, 200);
  const r = await m.patchG(m.antor, s.cle, { version: s.version, description: 'Seconde' });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'son_modifie');
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().description, 'Première');
});

test('B-122 : PATCH /api/sons/:cle refuse un champ de la partie bibliothèque (notes) et n’écrit rien', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  const r = await m.patchG(m.antor, s.cle, { version: s.version, notes: 'Piratées' });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).json().notes, '');
});

test('B-122 : remplacer le fichier par la globale garde le nom, et un seul fichier reste référencé par le son', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  await m.importer(m.antor, m.k, s.cle);
  const r = await m.app.inject({ method: 'PUT', url: `/api/sons/${s.cle}/fichier?version=${s.version}`, headers: { ...m.antor, 'content-type': 'application/octet-stream' }, payload: audio(900, 7) });
  assert.equal(r.statusCode, 200, r.body);
  const l = (await m.get(m.antor, `${m.U(m.k)}/${s.cle}`)).json();
  assert.equal(l.nom, 'Pluie');
  assert.equal(l.taille, 900);
});

test('B-122 : le fichier lu par la globale est celui déposé, et un Range rend 206 avec les octets demandés', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 5);
  const plein = await m.get(m.antor, `/api/sons/${s.cle}/fichier`);
  assert.equal(plein.statusCode, 200);
  assert.equal(plein.rawPayload.length, 400);
  const part = await m.get(m.antor, `/api/sons/${s.cle}/fichier`, { range: 'bytes=0-9' });
  assert.equal(part.statusCode, 206);
  assert.equal(part.rawPayload.length, 10);
  assert.equal(part.rawPayload.subarray(0, 4).toString(), 'OggS');
});

// ---------- B-128 : la globale ----------

test('B-128 : un MJ voit dans la globale les sons des autres univers, pas seulement les siens', async () => {
  const m = await monter();
  await m.depose('Taverne', 2, m.mira, m.e);
  assert.deepEqual(await m.globale(m.antor), ['Taverne']);
});

test('B-128 : la recherche par une étiquette générique ne rend que les sons qui la portent', async () => {
  const m = await monter();
  const a = await m.depose('Berceuse', 1);
  await m.depose('Tocsin', 2);
  assert.equal((await m.patchG(m.antor, a.cle, { version: a.version, etiquettes: { Émotion: ['Calme'] } })).statusCode, 200);
  assert.deepEqual(await m.globale(m.antor, `?tags=${encodeURIComponent('Émotion:Calme')}`), ['Berceuse']);
  assert.deepEqual(await m.globale(m.antor, `?tags=${encodeURIComponent('Émotion:Tendu')}`), []);
});

test('B-128 : la recherche par le texte trouve par la description, jamais par les Notes d’une bibliothèque', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  assert.equal((await m.patchG(m.antor, s.cle, { version: s.version, description: 'Gouttes sur ardoise' })).statusCode, 200);
  assert.equal((await m.patchB(m.antor, m.u, s.cle, { notes: 'Dragonnade cachée' })).statusCode, 200);
  assert.deepEqual(await m.globale(m.antor, `?q=ardoise`), ['Pluie']);
  assert.deepEqual(await m.globale(m.antor, `?q=Dragonnade`), []);
});

test('B-128 : la liste ne nomme que les bibliothèques que le compte écrit (« Déjà dans »)', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  // Mira writes none of the libraries that hold it: she sees the sound (public) but no library name nor count.
  const r = await m.get(m.mira, '/api/sons');
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().sons.map((x: { nom: string; dejaDans: unknown[] }) => [x.nom, x.dejaDans]), [['Pluie', []]]);
  assert.ok(!r.body.includes("Lame d'Ébène"), r.body);
  const a = (await m.get(m.antor, '/api/sons')).json().sons[0];
  assert.deepEqual(a.dejaDans.map((x: { nom: string }) => x.nom), ["Lame d'Ébène"]);
  void s;
});

test('B-128 : un MJ importe dans son univers un son d’un autre univers, et il s’y lit', async () => {
  const m = await monter();
  const s = await m.depose('Taverne', 2, m.mira, m.e);
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).statusCode, 404);
  assert.equal((await m.importer(m.antor, m.u, s.cle)).statusCode, 200);
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).statusCode, 200);
});

test('B-128 : un MJ n’importe pas dans un univers qu’il n’écrit pas (joueur chez lui)', async () => {
  const m = await monter();
  const s = await m.depose('Taverne', 2, m.mira, m.e);
  // antor is a player (not a GM) in the universe of compte 5 (« id 3 »)
  const joueur = (m.app.db.prepare("SELECT univers_id AS id FROM membres WHERE compte_id = 1 AND role = 'joueur'").get() as { id: number }).id;
  const r = await m.importer(m.antor, joueur, s.cle);
  assert.ok(r.statusCode >= 400, `${r.statusCode} ${r.body}`);
  assert.equal((await m.get(m.mira, `/api/sons/${s.cle}`)).json().dejaDans.length, 1);
});

test('B-128 : un compte sans rôle de MJ n’ouvre ni la liste, ni la fiche, ni le fichier, ni les écritures de /api/sons', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  for (const [methode, url] of [
    ['GET', '/api/sons'],
    ['GET', `/api/sons/${s.cle}`],
    ['GET', `/api/sons/${s.cle}/fichier`],
    ['PATCH', `/api/sons/${s.cle}`],
    ['PUT', `/api/sons/${s.cle}/fichier?version=1`],
  ] as const) {
    const put = methode === 'PUT';
    const r = await m.app.inject({
      method: methode,
      url,
      headers: { ...m.lea, 'content-type': put ? 'application/octet-stream' : 'application/json' },
      payload: put ? audio(400, 9) : methode === 'PATCH' ? { version: 1, description: 'x' } : undefined,
    });
    assert.equal(r.statusCode, 404, `${methode} ${url} → ${r.statusCode}`);
  }
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().description, '');
});

test('B-128 : sans session, la globale ne répond pas la liste', async () => {
  const m = await monter();
  await m.depose('Pluie', 1);
  const r = await m.app.inject({ method: 'GET', url: '/api/sons' });
  assert.ok(r.statusCode === 401 || r.statusCode === 403 || r.statusCode === 404, String(r.statusCode));
  assert.ok(!r.body.includes('Pluie'));
});

test('B-128 : /api/moi dit mjQuelquePart vrai pour un MJ, faux pour un joueur seul', async () => {
  const m = await monter();
  assert.equal((await m.get(m.antor, '/api/moi')).json().mjQuelquePart, true);
  assert.equal((await m.get(m.lea, '/api/moi')).json().mjQuelquePart, false);
});

test('B-128 : la liste est paginée par 50 et la suite se demande', async () => {
  const m = await monter();
  for (let i = 0; i < 51; i++) await m.depose(`Son ${String(i).padStart(2, '0')}`, (i % 200) + 1);
  const p1 = (await m.get(m.antor, '/api/sons')).json();
  assert.equal(p1.sons.length, 50);
  assert.ok(p1.suivant);
  const p2 = (await m.get(m.antor, `/api/sons?apres=${encodeURIComponent(p1.suivant)}`)).json();
  assert.equal(p2.sons.length, 1);
  assert.equal(p2.sons[0].nom, 'Son 50');
  assert.equal(p2.suivant, null);
});

// ---------- B-129 : « Privé » ----------

test('B-129 : un son privé d’un univers étranger répond à un MJ qui ne le tient pas le 404 d’une clé inconnue, octet pour octet', async () => {
  const m = await monter();
  const s = await m.depose('Chuchotis', 1);
  assert.equal((await m.patchG(m.antor, s.cle, { version: s.version, prive: true })).statusCode, 200);
  const inconnue = await m.get(m.mira, '/api/sons/une-cle-inconnue');
  assert.equal(inconnue.statusCode, 404);
  for (const url of [`/api/sons/${s.cle}`, `/api/sons/${s.cle}/fichier`]) {
    const r = await m.get(m.mira, url);
    assert.equal(r.statusCode, 404, url);
    assert.equal(r.body, (await m.get(m.mira, url.replace(s.cle, 'une-cle-inconnue'))).body);
  }
  assert.deepEqual(await m.globale(m.mira), []);
  assert.equal((await m.patchG(m.mira, s.cle, { version: 2, description: 'vol' })).statusCode, 404);
  assert.equal((await m.importer(m.mira, m.e, s.cle)).statusCode, 404);
});

test('B-129 : le MJ qui tient le son privé le lit, le voit dans la liste et le rend public', async () => {
  const m = await monter();
  const s = await m.depose('Chuchotis', 1);
  const p = await m.patchG(m.antor, s.cle, { version: s.version, prive: true });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).statusCode, 200);
  assert.deepEqual(await m.globale(m.antor), ['Chuchotis']);
  const v = (await m.get(m.antor, `/api/sons/${s.cle}`)).json().version;
  assert.equal((await m.patchG(m.antor, s.cle, { version: v, prive: false })).statusCode, 200);
  assert.equal((await m.get(m.mira, `/api/sons/${s.cle}`)).statusCode, 200);
  assert.deepEqual(await m.globale(m.mira), ['Chuchotis']);
});

test('B-129 : un MJ qui voit le son sans le tenir ne peut ni le rendre privé ni public (prive_reserve)', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  const r = await m.patchG(m.mira, s.cle, { version: s.version, prive: true });
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().detail ?? r.json().code, r.json().detail ? 'prive_reserve' : r.json().code);
  assert.ok(JSON.stringify(r.json()).includes('prive_reserve'), r.body);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().prive, false);
});

test('B-129 : n’importe quel MJ qui tient le son (pas un propriétaire) le rend privé ou public', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  await m.importer(m.mira, m.e, s.cle); // Mira now holds it too
  assert.equal((await m.patchG(m.mira, s.cle, { version: s.version, prive: true })).statusCode, 200);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().prive, true);
});

test('B-129 : un son privé ne se laisse pas importer par un MJ qui ne le tient pas', async () => {
  const m = await monter();
  const s = await m.depose('Chuchotis', 1);
  await m.patchG(m.antor, s.cle, { version: s.version, prive: true });
  assert.equal((await m.importer(m.mira, m.e, s.cle)).statusCode, 404);
  assert.equal((await m.get(m.mira, `${m.U(m.e)}/${s.cle}`)).statusCode, 404);
});

// ---------- B-131 : un son sans bibliothèque ----------

test('B-131 : le son retiré de toutes les bibliothèques se trouve encore dans la globale et s’importe de nouveau', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  await m.importer(m.antor, m.k, s.cle);
  assert.equal((await m.retirer(m.antor, m.u, s.cle)).statusCode, 204);
  assert.equal((await m.retirer(m.antor, m.k, s.cle)).statusCode, 204);
  assert.deepEqual(await m.globale(m.antor), ['Pluie']);
  assert.deepEqual((await m.get(m.antor, `/api/sons/${s.cle}`)).json().dejaDans, []);
  assert.equal((await m.importer(m.antor, m.k, s.cle)).statusCode, 200);
  assert.equal((await m.get(m.antor, `${m.U(m.k)}/${s.cle}`)).statusCode, 200);
  assert.equal((await m.get(m.antor, `${m.U(m.k)}/${s.cle}/fichier`)).rawPayload.length, 400);
});

test('B-131 : retiré d’une bibliothèque seulement, le son reste dans l’autre', async () => {
  const m = await monter();
  const s = await m.depose('Pluie', 1);
  await m.importer(m.antor, m.k, s.cle);
  await m.retirer(m.antor, m.u, s.cle);
  assert.equal((await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).statusCode, 404);
  assert.equal((await m.get(m.antor, `${m.U(m.k)}/${s.cle}`)).statusCode, 200);
});

test('B-131 : un son privé retiré de la dernière bibliothèque n’est vu de personne, comme une clé inconnue', async () => {
  const m = await monter();
  const s = await m.depose('Chuchotis', 1);
  await m.patchG(m.antor, s.cle, { version: s.version, prive: true });
  await m.retirer(m.antor, m.u, s.cle);
  for (const h of [m.antor, m.mira]) {
    const r = await m.get(h, `/api/sons/${s.cle}`);
    assert.equal(r.statusCode, 404);
    assert.equal(r.body, (await m.get(h, '/api/sons/une-cle-inconnue')).body);
    assert.deepEqual(await m.globale(h), []);
  }
});

test('B-131 : la globale sans aucun son rend une liste vide, pas une erreur', async () => {
  const m = await monter();
  assert.deepEqual(await m.globale(m.antor), []);
});

// ---------- P-31 : le MJ importe depuis la globale ----------

test('P-31 : le MJ importe visible « MJ seul » par défaut, ses Notes ne sont qu’à lui', async () => {
  const m = await monter();
  const s = await m.depose('Taverne', 2, m.mira, m.e);
  assert.equal((await m.importer(m.antor, m.u, s.cle)).statusCode, 200);
  const l = (await m.get(m.antor, `${m.U(m.u)}/${s.cle}`)).json();
  assert.equal(l.visibilite, 'mj');
  assert.equal((await m.patchB(m.antor, m.u, s.cle, { notes: 'À moi' })).statusCode, 200);
  assert.equal((await m.get(m.mira, `${m.U(m.e)}/${s.cle}`)).json().notes, '');
  // the player of the importing universe does not read a GM-only sound
  assert.equal((await m.get(m.lea, `${m.U(m.u)}/${s.cle}`)).statusCode, 404);
});
