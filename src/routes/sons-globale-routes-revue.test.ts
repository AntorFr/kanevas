// Review of kanevas-sons-globale-routes, written from the exit criterion: the global sound library through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-globale-routes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const surDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const zero = surDisque();
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor'); // MJ of Lame d'Ébène and Essai Kanka
  const mira = await co('mira'); // MJ of Les Landes grises only
  const lea = await co('lea'); // player, a GM nowhere
  const univ = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const lame = univ("Lame d'Ébène");
  const essai = univ('Essai Kanka');
  const landes = univ('Les Landes grises');
  const brut = (h: H, method: 'POST' | 'PUT', url: string, corps: Buffer) =>
    app.inject({ method, url, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  const json = (h: H, method: 'PATCH' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: h, payload: payload as never });
  const get = (h: H, url: string, extra: H = {}) => app.inject({ method: 'GET', url, headers: { ...h, ...extra } });
  const deposer = async (univers: number, nom: string, n = 2000, graine = 1) => {
    const r = await brut(antor, 'POST', `/api/univers/${univers}/sons?nom=${encodeURIComponent(nom)}&type=fond`, audio(n, graine));
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  return { app, antor, mira, lea, lame, essai, landes, brut, json, get, deposer, fichiers: () => surDisque() - zero };
}

test('un son importé dans deux univers : description corrigée par PATCH /api/sons/:cle lue dans l’autre, Notes non, une ligne d’octets, un fichier', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  const n = await m.json(m.antor, 'PATCH', `/api/univers/${m.lame}/sons/${s.cle}/bibliotheque`, { notes: 'NOTE-SECRETE-DE-LAME' });
  assert.equal(n.statusCode, 200, n.body);
  const imp = await m.json(m.antor, 'POST', `/api/univers/${m.essai}/sons/${s.cle}/importer`);
  assert.equal(imp.statusCode, 200, imp.body);
  const p = await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { version: s.version, description: 'Corrigée depuis la globale' });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().description, 'Corrigée depuis la globale');
  const autre = await m.get(m.antor, `/api/univers/${m.essai}/sons/${s.cle}`);
  assert.equal(autre.json().description, 'Corrigée depuis la globale');
  assert.ok(!autre.body.includes('NOTE-SECRETE-DE-LAME'));
  assert.ok(!p.body.includes('NOTE-SECRETE-DE-LAME'));
  const g = await m.get(m.antor, `/api/sons/${s.cle}`);
  assert.ok(!g.body.includes('NOTE-SECRETE-DE-LAME'));
  assert.equal((m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_octets').get() as { n: number }).n, 1);
  assert.equal(m.fichiers(), 1);
});

test('PATCH avec une version périmée : 409 ; sans version : invalide', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  assert.equal((await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { version: s.version, nom: 'Un' })).statusCode, 200);
  const perime = await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { version: s.version, nom: 'Deux' });
  assert.equal(perime.statusCode, 409, perime.body);
  const sans = await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { nom: 'Trois' });
  assert.equal(sans.statusCode, 400, sans.body);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().nom, 'Un');
});

test('PATCH d’un champ de bibliothèque : invalide avec champ, rien n’est écrit', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  for (const champ of ['visibilite', 'notes', 'etiquettesPropres']) {
    const valeur = champ === 'visibilite' ? 'joueurs' : champ === 'notes' ? 'x' : ['a'];
    const r = await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { version: s.version, [champ]: valeur });
    assert.equal(r.statusCode, 400, `${champ} ${r.body}`);
    assert.equal(r.json().champ, champ);
  }
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().version, s.version);
});

test('son privé d’un univers étranger : 404 de clé inconnue pour un MJ qui ne le tient pas (liste, fiche, fichier, PATCH, PUT, import) ; le MJ qui le tient le rend public', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Cachot');
  const pr = await m.json(m.antor, 'PATCH', `/api/univers/${m.lame}/sons/${s.cle}`, { version: s.version, prive: true });
  assert.equal(pr.statusCode, 200, pr.body);
  const v = (pr.json().version ?? s.version + 1) as number;
  const faux = 'inconnu-xyz';
  const paires: [string, () => Promise<{ statusCode: number; body: string; headers: Record<string, unknown> }>, () => Promise<{ statusCode: number; body: string; headers: Record<string, unknown> }>][] = [
    ['fiche', () => m.get(m.mira, `/api/sons/${s.cle}`), () => m.get(m.mira, `/api/sons/${faux}`)],
    ['fichier', () => m.get(m.mira, `/api/sons/${s.cle}/fichier`), () => m.get(m.mira, `/api/sons/${faux}/fichier`)],
    ['PATCH', () => m.json(m.mira, 'PATCH', `/api/sons/${s.cle}`, { version: v, nom: 'X' }), () => m.json(m.mira, 'PATCH', `/api/sons/${faux}`, { version: v, nom: 'X' })],
    ['PUT', () => m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier?version=${v}`, audio(300, 9)), () => m.brut(m.mira, 'PUT', `/api/sons/${faux}/fichier?version=${v}`, audio(300, 9))],
    ['import', () => m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${s.cle}/importer`), () => m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${faux}/importer`)],
  ];
  for (const [nom, cache, inconnu] of paires) {
    const a = await cache();
    const b = await inconnu();
    assert.equal(a.statusCode, 404, `${nom}: ${a.body}`);
    assert.equal(a.statusCode, b.statusCode, nom);
    assert.equal(a.body, b.body, nom);
    assert.equal(a.headers['content-type'], b.headers['content-type'], nom);
  }
  const l = await m.get(m.mira, '/api/sons');
  assert.equal(l.statusCode, 200);
  assert.deepEqual(l.json().sons, []);
  assert.ok(!l.body.includes(s.cle));
  assert.equal(m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_bibliotheques WHERE univers_id = ?').get(m.landes) && (m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_bibliotheques WHERE univers_id = ?').get(m.landes) as { n: number }).n, 0);
  // the holder reads it, and makes it public
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).statusCode, 200);
  assert.deepEqual((await m.get(m.antor, '/api/sons')).json().sons.map((x: { cle: string }) => x.cle), [s.cle]);
  const pub = await m.json(m.antor, 'PATCH', `/api/sons/${s.cle}`, { version: v, prive: false });
  assert.equal(pub.statusCode, 200, pub.body);
  assert.equal(pub.json().prive, false);
  assert.equal((await m.get(m.mira, `/api/sons/${s.cle}`)).statusCode, 200);
  assert.deepEqual((await m.get(m.mira, '/api/sons')).json().sons.map((x: { cle: string }) => x.cle), [s.cle]);
});

test('un MJ qui voit le son sans le tenir ne le rend pas privé (prive_reserve)', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Public');
  const r = await m.json(m.mira, 'PATCH', `/api/sons/${s.cle}`, { version: s.version, prive: true });
  assert.equal(r.statusCode, 403, r.body);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().prive, false);
});

test('un compte sans rôle de MJ reçoit sur /api/sons le 404 d’un chemin non enregistré, octet pour octet', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  const ref = (url: string, method: 'GET' | 'PATCH' | 'PUT' | 'POST' = 'GET') => m.app.inject({ method, url, headers: m.lea, payload: method === 'GET' ? undefined : ({} as never) });
  const cas: [string, 'GET' | 'PATCH' | 'PUT', string][] = [
    ['/api/sons', 'GET', '/api/sons-pas-enregistre'],
    [`/api/sons/${s.cle}`, 'GET', '/api/sons-pas-enregistre/x'],
    [`/api/sons/${s.cle}/fichier`, 'GET', '/api/sons-pas-enregistre/x/fichier'],
    [`/api/sons/${s.cle}`, 'PATCH', '/api/sons-pas-enregistre/x'],
    [`/api/sons/${s.cle}/fichier`, 'PUT', '/api/sons-pas-enregistre/x/fichier'],
  ];
  for (const [url, method, inconnu] of cas) {
    const a = await ref(url, method);
    const b = await ref(inconnu, method);
    assert.equal(a.statusCode, 404, `${method} ${url}`);
    assert.equal(a.body, b.body, `${method} ${url}`);
    assert.equal(a.headers['content-type'], b.headers['content-type'], `${method} ${url}`);
    assert.ok(!a.body.includes('introuvable'.toUpperCase()));
  }
  // an account with no session at all is still turned away by the session guard, not served
  const sans = await m.app.inject({ method: 'GET', url: '/api/sons' });
  assert.notEqual(sans.statusCode, 200);
});

test('Range : 206 et 1 024 octets sur /api/sons/:cle/fichier ; 200 sans ; 416 hors bornes ; ETag, Accept-Ranges, private ; 304', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Long', 5000, 3);
  const u = `/api/sons/${s.cle}/fichier`;
  const r = await m.get(m.mira, u, { range: 'bytes=0-1023' });
  assert.equal(r.statusCode, 206);
  assert.equal(r.rawPayload.length, 1024);
  assert.equal(r.headers['content-range'], 'bytes 0-1023/5000');
  assert.equal(r.headers['accept-ranges'], 'bytes');
  assert.match(String(r.headers['cache-control']), /private/);
  assert.match(String(r.headers['content-type']), /audio\/ogg/);
  assert.ok(r.headers.etag);
  const fin = await m.get(m.mira, u, { range: 'bytes=-5' });
  assert.equal(fin.statusCode, 206);
  assert.equal(fin.rawPayload.length, 5);
  assert.equal((await m.get(m.mira, u, { range: 'bytes=5000-' })).statusCode, 416);
  const plein = await m.get(m.mira, u);
  assert.equal(plein.statusCode, 200);
  assert.equal(plein.rawPayload.length, 5000);
  assert.equal((await m.get(m.mira, u, { 'if-none-match': String(r.headers.etag) })).statusCode, 304);
});

test('le son retiré de toutes les bibliothèques se trouve dans /api/sons et s’importe de nouveau', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Orphelin');
  const d = await m.json(m.antor, 'DELETE', `/api/univers/${m.lame}/sons/${s.cle}`);
  assert.ok(d.statusCode === 200 || d.statusCode === 204, d.body);
  assert.equal(m.fichiers(), 1);
  const l = await m.get(m.mira, '/api/sons');
  const ligne = (l.json().sons as { cle: string; dejaDans: unknown[] }[]).find((x) => x.cle === s.cle);
  assert.ok(ligne, l.body);
  assert.deepEqual(ligne.dejaDans, []);
  const imp = await m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${s.cle}/importer`);
  assert.equal(imp.statusCode, 200, imp.body);
  const apres = (await m.get(m.mira, '/api/sons')).json().sons.find((x: { cle: string }) => x.cle === s.cle);
  assert.deepEqual(apres.dejaDans.map((x: { id: number }) => x.id), [m.landes]);
  assert.equal(m.fichiers(), 1);
});

test('import : visibilité facultative (mj par défaut, joueurs si dite, inconnue = invalide) ; dejaDans ne compte que les bibliothèques écrites', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  const defaut = await m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${s.cle}/importer`);
  assert.equal(defaut.statusCode, 200, defaut.body);
  assert.equal(defaut.json().visibilite, 'mj');
  const t = await m.deposer(m.lame, 'Autre', 900, 4);
  const mauvaise = await m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${t.cle}/importer`, { visibilite: 'tous' });
  assert.equal(mauvaise.statusCode, 400, mauvaise.body);
  assert.equal(mauvaise.json().champ, 'visibilite');
  const ok = await m.json(m.mira, 'POST', `/api/univers/${m.landes}/sons/${t.cle}/importer`, { visibilite: 'joueurs' });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(ok.json().visibilite, 'joueurs');
  // Mira writes only Landes: the sound is also held by Lame, which she does not write — it stays unnamed.
  const fiche = (await m.get(m.mira, `/api/sons/${s.cle}`)).json();
  assert.deepEqual(fiche.dejaDans.map((x: { id: number }) => x.id), [m.landes]);
  // a player cannot import
  assert.notEqual((await m.json(m.lea, 'POST', `/api/univers/${m.lame}/sons/${s.cle}/importer`)).statusCode, 200);
});

test('PUT /api/sons/:cle/fichier : un MJ qui voit sans tenir remplace le fichier pour les deux univers ; mêmes octets = inchange ; version périmée = 409 ; caché = 404 de clé inconnue', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne', 1500, 5);
  await m.json(m.antor, 'POST', `/api/univers/${m.essai}/sons/${s.cle}/importer`);
  const nouveau = audio(2500, 8);
  const r = await m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier?version=${s.version}`, nouveau);
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().inchange, false);
  assert.equal(r.json().taille, 2500);
  for (const u of [m.lame, m.essai]) {
    const f = await m.get(m.antor, `/api/univers/${u}/sons/${s.cle}/fichier`);
    assert.deepEqual(f.rawPayload, nouveau, `univers ${u}`);
  }
  // One row of octets serves the sound for both libraries; the former row and file wait for the purge (donnees.md, AD-sons-2).
  assert.equal((m.app.db.prepare('SELECT COUNT(DISTINCT octets_id) AS n FROM sons').get() as { n: number }).n, 1);
  assert.equal((m.app.db.prepare('SELECT COUNT(*) AS n FROM sons_bibliotheques').get() as { n: number }).n, 2);
  const apresRemplacement = m.fichiers();
  const v = (await m.get(m.antor, `/api/sons/${s.cle}`)).json().version as number;
  const meme = await m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier?version=${v}`, nouveau);
  assert.equal(meme.statusCode, 200, meme.body);
  assert.equal(meme.json().inchange, true);
  assert.equal((await m.get(m.antor, `/api/sons/${s.cle}`)).json().version, v);
  const vieux = await m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier?version=${s.version}`, audio(100, 2));
  assert.equal(vieux.statusCode, 409, vieux.body);
  const sansVersion = await m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier`, audio(100, 2));
  assert.equal(sansVersion.statusCode, 400, sansVersion.body);
  assert.equal(m.fichiers(), apresRemplacement);
  // hidden sound
  await m.json(m.antor, 'PATCH', `/api/univers/${m.lame}/sons/${s.cle}`, { version: v, prive: true });
  const cache = await m.brut(m.mira, 'PUT', `/api/sons/${s.cle}/fichier?version=${v + 1}`, audio(100, 2));
  const inconnu = await m.brut(m.mira, 'PUT', `/api/sons/zzz/fichier?version=${v + 1}`, audio(100, 2));
  assert.equal(cache.statusCode, 404);
  assert.equal(cache.body, inconnu.body);
  assert.equal(m.fichiers(), apresRemplacement);
});

test('PUT : un format non audio est refusé sans rien changer', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne', 1500, 5);
  const r = await m.brut(m.antor, 'PUT', `/api/sons/${s.cle}/fichier?version=${s.version}`, Buffer.from('du texte, pas de l’audio'));
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(r.json().code, 'format_inconnu');
  assert.equal(m.fichiers(), 1);
});

test('liste : filtres q, type, tags, sans, pagination apres/limite ; la clé ancienne se résout', async () => {
  const m = await monter();
  const a = await m.deposer(m.lame, 'Alpha pluie', 800, 1);
  const b = await m.deposer(m.lame, 'Beta feu', 800, 2);
  const c = await m.deposer(m.lame, 'Gamma vent', 800, 3);
  await m.json(m.antor, 'PATCH', `/api/sons/${b.cle}`, { version: b.version, type: 'musique' });
  const cles = async (q: string) => ((await m.get(m.antor, `/api/sons${q}`)).json().sons as { cle: string }[]).map((x) => x.cle);
  assert.deepEqual(await cles(''), [a.cle, b.cle, c.cle]);
  assert.deepEqual(await cles('?type=musique'), [b.cle]);
  assert.deepEqual(await cles('?q=pluie'), [a.cle]);
  assert.deepEqual(await cles('?q=zzzabsent'), []);
  const p1 = (await m.get(m.antor, '/api/sons?limite=2')).json();
  assert.equal(p1.sons.length, 2);
  assert.ok(p1.suivant);
  const p2 = (await m.get(m.antor, `/api/sons?limite=2&apres=${p1.suivant}`)).json();
  assert.deepEqual(p2.sons.map((x: { cle: string }) => x.cle), [c.cle]);
  assert.equal(p2.suivant, null);
  assert.equal((await m.get(m.antor, '/api/sons?apres=pas-un-curseur')).statusCode, 400);
  assert.equal((await m.get(m.antor, '/api/sons?tags=Inconnue:x')).statusCode >= 400, true);
  assert.equal((await m.get(m.antor, '/api/sons?tags=sansdeuxpoints')).statusCode, 400);
  assert.equal((await m.get(m.antor, '/api/sons?type=nimporte')).statusCode, 400);
  // former key
  const ren = await m.json(m.antor, 'PATCH', `/api/sons/${a.cle}`, { version: a.version, cle: 'nouvelle-cle' });
  assert.equal(ren.statusCode, 200, ren.body);
  assert.equal((await m.get(m.antor, `/api/sons/${a.cle}`)).json().cle, 'nouvelle-cle');
});

test('/api/moi : mjQuelquePart vrai pour un MJ, faux pour un joueur', async () => {
  const m = await monter();
  assert.equal((await m.get(m.antor, '/api/moi')).json().mjQuelquePart, true);
  assert.equal((await m.get(m.mira, '/api/moi')).json().mjQuelquePart, true);
  assert.equal((await m.get(m.lea, '/api/moi')).json().mjQuelquePart, false);
});

test('B-122 : importer deux fois est sans effet — 200 inchange:true, la ligne de bibliothèque intacte, rien dupliqué', async () => {
  const m = await monter();
  const s = await m.deposer(m.lame, 'Taverne');
  const url = `/api/univers/${m.essai}/sons/${s.cle}/importer`;
  const un = await m.json(m.antor, 'POST', url, { visibilite: 'joueurs' });
  assert.equal(un.statusCode, 200, un.body);
  assert.equal(un.json().inchange, false);
  await m.json(m.antor, 'PATCH', `/api/univers/${m.essai}/sons/${s.cle}/bibliotheque`, { notes: 'MES-NOTES' });
  const avant = m.app.db.prepare('SELECT * FROM sons_bibliotheques WHERE univers_id = ?').all(m.essai);
  const deux = await m.json(m.antor, 'POST', url, { visibilite: 'mj' });
  assert.equal(deux.statusCode, 200, deux.body);
  assert.equal(deux.json().inchange, true);
  assert.equal(deux.json().cle, s.cle);
  assert.deepEqual(m.app.db.prepare('SELECT * FROM sons_bibliotheques WHERE univers_id = ?').all(m.essai), avant);
  assert.equal(m.fichiers(), 1);
});
