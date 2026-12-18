import assert from 'node:assert/strict';
import { test } from 'node:test';

// Exit criterion of kanevas-carte-spatiale-liens-illustrer, route side: POST …/interieur/:q/:r/astres/:cle/illustrer-fiche {cote}.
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
async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, Record<string, string>> = {};
  for (const c of ['antor', 'lea', 'teo']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  const fiche = app.db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES ('k' || hex(randomblob(6)), 'ecran', ?, 'lieu', 'Port', '{}', 1, 1)").run(E).lastInsertRowid as number;
  app.db.prepare("INSERT INTO sections (cle, fiche_id, titre, ordre, contenu, modifie_le, joueurs_lisent) VALUES ('texte', ?, 'Texte', 1, '', '2026-01-01', 1)").run(fiche);
  const sid = app.db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'s','S',62,63,0.75,'#8b9bf0','',0,0)").run(g, E).lastInsertRowid as number;
  const astre = (cle: string, f: number | null) => app.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, nom, fiche_id) VALUES (?,?,'planete','rocheux',2,4,0.1,?,?)").run(sid, cle, cle, f);
  astre('lie', fiche); astre('libre', null);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}/interieur`;
  const post = (who: string, path: string, payload: unknown) => app.inject({ method: 'POST', url: `${base}/${path}`, headers: { ...(h[who] ?? {}), 'content-type': 'application/json' }, payload: payload as never });
  const get = (who: string, path: string) => app.inject({ method: 'GET', url: `${base}/${path}`, headers: h[who] });
  return { app, E, fiche, post, get, h };
}

test('MJ : 200 {ficheId, titre}, aucun fichier, la fiche porte la paire ; la route d\'illustration répond à l\'adresse lue', async () => {
  const w = await monde();
  const fichiers = one(w.app, 'SELECT count(*) n FROM fichiers').n;
  const r = await w.post('antor', '62/63/astres/lie/illustrer-fiche', { cote: 256 });
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json(), { ficheId: w.fiche, titre: 'Port' });
  assert.equal(one(w.app, 'SELECT count(*) n FROM fichiers').n, fichiers);
  const ligne = one(w.app, 'SELECT illustration_fichier_id i, illustration_outil o, illustration_ref r FROM fiches WHERE id = ?', w.fiche);
  assert.deepEqual(ligne, { i: null, o: 'swn/galaxie', r: String(one(w.app, "SELECT id FROM swn_astres WHERE cle = 'lie'").id) });
  const lu = await w.app.inject({ method: 'GET', url: `/api/univers/${w.E}/fiches/${w.fiche}`, headers: w.h.antor });
  const vue = lu.json().illustration;
  assert.equal(vue.vivante, true);
  assert.equal(vue.nom, 'lie');
  const hd = await w.app.inject({ method: 'GET', url: `${vue.adresse}?cote=256`, headers: w.h.lea });
  assert.equal(hd.statusCode, 200);
  assert.equal(hd.headers['content-type'], 'image/webp');
}, { timeout: 60_000 });

test('corps non lié : 400 invalide code non_liee, aucun fichier', async () => {
  const w = await monde();
  const n = one(w.app, 'SELECT count(*) n FROM fichiers').n;
  const r = await w.post('antor', '62/63/astres/libre/illustrer-fiche', { cote: 256 });
  assert.equal(r.statusCode, 400);
  assert.equal(r.json().code, 'non_liee');
  assert.equal(one(w.app, 'SELECT count(*) n FROM fichiers').n, n);
});

test('joueuse : 403 ; non membre : 404 ; clé inconnue : 404 ; sans session refusée ; aucun fichier', async () => {
  const w = await monde();
  const n = one(w.app, 'SELECT count(*) n FROM fichiers').n;
  assert.equal((await w.post('lea', '62/63/astres/lie/illustrer-fiche', { cote: 256 })).statusCode, 403);
  assert.equal((await w.post('antor', '62/63/astres/inconnu/illustrer-fiche', { cote: 256 })).statusCode, 404);
  assert.equal((await w.post('antor', '5/5/astres/lie/illustrer-fiche', { cote: 256 })).statusCode, 404);
  const s = await w.post('personne', '62/63/astres/lie/illustrer-fiche', { cote: 256 });
  assert.ok([401, 302, 403].includes(s.statusCode), String(s.statusCode));
  assert.equal(one(w.app, 'SELECT count(*) n FROM fichiers').n, n);
});

test('cote : ignoré — absent, hors bornes ou non numérique, la réponse est la même 200 et rien n\'est écrit en plus', async () => {
  const w = await monde();
  const n = one(w.app, 'SELECT count(*) n FROM fichiers').n;
  for (const body of [{}, { cote: 63 }, { cote: 2049 }, { cote: '256' }, { cote: null }]) {
    const r = await w.post('antor', '62/63/astres/lie/illustrer-fiche', body);
    assert.equal(r.statusCode, 200, JSON.stringify(body));
    assert.deepEqual(r.json(), { ficheId: w.fiche, titre: 'Port' });
  }
  assert.equal(one(w.app, 'SELECT count(*) n FROM fichiers').n, n);
});
