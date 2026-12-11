// Review tests of kanevas-battlemap-api-bibliotheque: the library and the art direction by token (`/api/v1`), same bodies as the screen.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon, semerIllustrations } = await import('../../bouchon/depart.js');
const { poserActivation, poserVisibilite } = await import('../../services/outils.js');
const { creerJeton, outilsOffrables } = await import('../../services/jetons.js');
const { pngPlat } = await import('../../bouchon/png-plat.js');

type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const png = (n: number) => pngPlat([n, 10, 10], 8);

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  await semerIllustrations(app.db, mkdtempSync(join(tmpdir(), 'bm-jeton-')));
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'mira', 'lea', 'teo']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    h[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const S = one(app, 'SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
  const id = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const jeton = (compte: string, niveau: 'lecture' | 'ecriture', outils: string[] = ['battlemap/assets'], univers = E) =>
    creerJeton(app.db, id(compte), { nom: `t-${compte}-${niveau}`, dureeJours: 30, ...(outils.length ? { outils } : { contenu: true }),
      acces: { tous: false, univers: [{ universId: univers, niveau }] } }).valeur;
  const S_R = `/api/univers/${E}/outils/battlemap`;
  const T_R = `/api/v1/univers/${E}/outils/battlemap`;
  const tok = (t: string | null, method: M, url: string, payload?: any, headers: Record<string, string> = {}) =>
    app.inject({ method, url, headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...headers }, payload });
  const ses = (who: string, method: M, url: string, payload?: any) => app.inject({ method, url, headers: h[who], payload });
  const multi = (nom: string, octets: Buffer, champs: Record<string, string> = {}) => {
    const b = '----bmjeton';
    const parts: Buffer[] = [];
    for (const [k, v] of Object.entries(champs)) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\nContent-Type: application/octet-stream\r\n\r\n`));
    parts.push(octets, Buffer.from(`\r\n--${b}--\r\n`));
    return { payload: Buffer.concat(parts), headers: { 'content-type': `multipart/form-data; boundary=${b}` } };
  };
  const envoyerTok = (t: string, url: string, nom: string, octets: Buffer, champs?: Record<string, string>) => {
    const m = multi(nom, octets, champs);
    return app.inject({ method: 'POST', url, headers: { authorization: `Bearer ${t}`, ...m.headers }, payload: m.payload });
  };
  const envoyerSes = (who: string, url: string, nom: string, octets: Buffer, champs?: Record<string, string>) => {
    const m = multi(nom, octets, champs);
    return app.inject({ method: 'POST', url, headers: { ...h[who], ...m.headers }, payload: m.payload });
  };
  return { app, E, S, id, jeton, S_R, T_R, tok, ses, h, envoyerTok, envoyerSes };
}

test('parcours d’un jeton MJ en écriture : bibliothèque et direction, mêmes corps que l’écran', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const R = w.T_R;
  // two requests, the second refused names its file
  const a = await w.envoyerTok(t, `${R}/assets`, 'a.png', png(201), { categorie: 'objet' });
  assert.equal(a.statusCode, 201, a.body);
  const mauvais = await w.envoyerTok(t, `${R}/assets`, 'plan.pdf', Buffer.from('%PDF-1.4 rien'), { categorie: 'objet' });
  assert.equal(mauvais.statusCode, 400, mauvais.body);
  assert.match(mauvais.body, /plan\.pdf/);
  const sesMauvais = await w.envoyerSes('antor', `${w.S_R}/assets`, 'plan.pdf', Buffer.from('%PDF-1.4 rien'), { categorie: 'objet' });
  assert.equal(sesMauvais.statusCode, 400);
  assert.deepEqual(mauvais.json(), sesMauvais.json());
  const b = await w.envoyerTok(t, `${R}/assets`, 'b.png', png(202), { categorie: 'objet' });
  assert.equal(b.statusCode, 201, b.body);
  assert.deepEqual(Object.keys(a.json()).sort(), Object.keys((await w.envoyerSes('antor', `${w.S_R}/assets`, 'c.png', png(203), { categorie: 'objet' })).json()).sort());

  // a file already in the universe (fichiers-disponibles)
  const dispo = await w.tok(t, 'GET', `${R}/assets/fichiers-disponibles`);
  assert.equal(dispo.statusCode, 200, dispo.body);
  assert.deepEqual(dispo.json(), (await w.ses('antor', 'GET', `${w.S_R}/assets/fichiers-disponibles`)).json());
  const fichiers = dispo.json().fichiers as { id: number }[];
  assert.ok(fichiers.length > 0);
  const depuis = await w.tok(t, 'POST', `${R}/assets/depuis-fichier`, { fichierId: fichiers[0]!.id, categorie: 'sol' });
  assert.equal(depuis.statusCode, 201, depuis.body);

  // several assets in one request
  const ids = [a.json().id, b.json().id];
  const p = await w.tok(t, 'PATCH', `${R}/assets`, { ids, categorie: 'objet', largeur: 2, hauteur: 1, tags: ['x', 'y'], visible: false });
  assert.equal(p.statusCode, 200, p.body);
  for (const i of ids) {
    const r = one(w.app, 'SELECT categorie, largeur, hauteur, tags FROM bm_assets WHERE id = ?', i);
    assert.deepEqual([r.categorie, r.largeur, r.hauteur, JSON.parse(r.tags)], ['objet', 2, 1, ['x', 'y']]);
    assert.equal(one(w.app, 'SELECT f.visibilite v FROM bm_assets a JOIN fichiers f ON f.id=a.fichier_id WHERE a.id = ?', i).v, 'mj');
  }
  const badP = await w.tok(t, 'PATCH', `${R}/assets`, { ids: [], largeur: 2 });
  assert.equal(badP.statusCode, 400);
  assert.deepEqual(badP.json(), (await w.ses('antor', 'PATCH', `${w.S_R}/assets`, { ids: [], largeur: 2 })).json());

  // list filters
  const liste = async (q: string) => (await w.tok(t, 'GET', `${R}/assets${q}`)).json().assets.map((x: any) => x.id) as number[];
  const sesListe = async (q: string) => (await w.ses('antor', 'GET', `${w.S_R}/assets${q}`)).json();
  for (const q of ['', '?categorie=objet', '?categorie=sol', '?tags=x', '?tags=x,y', '?tags=zzz', '?q=a']) {
    assert.deepEqual((await w.tok(t, 'GET', `${R}/assets${q}`)).json(), await sesListe(q), q);
  }
  const objets = await liste('?categorie=objet');
  assert.ok(ids.every((i: number) => objets.includes(i)));
  assert.deepEqual((await liste('?tags=x,y')).sort(), [...ids].sort());
  assert.deepEqual(await liste('?tags=absent'), []);

  // utilisation on a map, then removal
  const carte = await w.ses('antor', 'POST', `${w.S_R}/cartes`, { titre: 'C', largeur: 20, hauteur: 20 });
  assert.equal(carte.statusCode, 201, carte.body);
  const cid = carte.json().id ?? carte.json().carte?.id;
  const poser = await w.ses('antor', 'POST', `${w.S_R}/cartes/${cid}/commandes`, { version: 1, commandes: [{ type: 'poser_element', id: 'e1', calque: 'objets', asset_id: String(ids[0]), x: 2.5, y: 3.5 }] });
  assert.equal(poser.statusCode, 200, poser.body);
  const util = await w.tok(t, 'GET', `${R}/assets/${ids[0]}/utilisation`);
  assert.equal(util.statusCode, 200, util.body);
  assert.deepEqual(util.json(), (await w.ses('antor', 'GET', `${w.S_R}/assets/${ids[0]}/utilisation`)).json());
  assert.equal(util.json().cartes, 1);
  const libre = one(w.app, 'SELECT fichier_id f FROM bm_assets WHERE id = ?', ids[1]).f as number; // the file outlives its asset
  const del = await w.tok(t, 'DELETE', `${R}/assets`, { ids: [ids[1]] });
  assert.equal(del.statusCode, 200, del.body);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_assets WHERE id = ?', ids[1]).n, 0);

  // art direction
  const d0 = await w.tok(t, 'GET', `${R}/direction`);
  assert.equal(d0.statusCode, 200, d0.body);
  assert.deepEqual(d0.json(), (await w.ses('antor', 'GET', `${w.S_R}/direction`)).json());
  const d1 = await w.tok(t, 'PUT', `${R}/direction`, { texte: 'Encre et lavis', version: d0.json().version });
  assert.equal(d1.statusCode, 200, d1.body);
  assert.equal(one(w.app, 'SELECT texte FROM bm_direction WHERE univers_id = ?', w.E).texte, 'Encre et lavis');
  const stale = await w.tok(t, 'PUT', `${R}/direction`, { texte: 'périmé', version: d0.json().version });
  assert.equal(stale.statusCode, 409, stale.body);
  assert.equal(stale.statusCode, (await w.ses('antor', 'PUT', `${w.S_R}/direction`, { texte: 'périmé', version: d0.json().version })).statusCode);
  const an = await w.tok(t, 'POST', `${R}/direction/annuler`, { version: d1.json().version });
  assert.equal(an.statusCode, 200, an.body);
  assert.equal(one(w.app, 'SELECT texte FROM bm_direction WHERE univers_id = ?', w.E).texte, d0.json().texte ?? '');
  // reference images
  const avantRefs = one(w.app, 'SELECT COUNT(*) n FROM bm_direction_images WHERE univers_id = ?', w.E).n;
  const ref = await w.envoyerTok(t, `${R}/direction/images`, 'ref.png', png(210));
  assert.equal(ref.statusCode, 201, ref.body);
  const refBad = await w.envoyerTok(t, `${R}/direction/images`, 'ref.pdf', Buffer.from('%PDF-1.4 rien'));
  assert.equal(refBad.statusCode, 400);
  assert.match(refBad.body, /ref\.pdf/);
  const fid = (one(w.app, 'SELECT fichier_id f FROM bm_direction_images WHERE univers_id = ? ORDER BY rowid DESC', w.E)).f as number;
  const leg = await w.tok(t, 'PATCH', `${R}/direction/images/${fid}`, { legende: 'Ruelle' });
  assert.equal(leg.statusCode, 200, leg.body);
  const rm = await w.tok(t, 'DELETE', `${R}/direction/images/${fid}`);
  assert.equal(rm.statusCode, 200, rm.body);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_direction_images WHERE univers_id = ?', w.E).n, avantRefs);
  const dff = await w.tok(t, 'POST', `${R}/direction/images/depuis-fichier`, { fichierId: libre });
  assert.equal(dff.statusCode, 201, dff.body);
  const rm2 = await w.tok(t, 'DELETE', `${R}/direction/images`, { fichierId: libre });
  assert.equal(rm2.statusCode, 200, rm2.body);
});

test('portes : sans outil 401, lecture 403 sur chaque écriture, hors portée 404, sans jeton 401, alias absent', async () => {
  const w = await monde();
  const R = w.T_R;
  const sansOutil = creerJeton(w.app.db, w.id('antor'), { nom: 'contenu', dureeJours: 30, contenu: true,
    acces: { tous: false, univers: [{ universId: w.E, niveau: 'ecriture' }] } }).valeur;
  const autreOutil = w.jeton('antor', 'ecriture', ['battlemap/cartes']);
  for (const t of [sansOutil, autreOutil]) {
    for (const [m, u] of [['GET', `${R}/assets`], ['GET', `${R}/direction`], ['PUT', `${R}/direction`]] as [M, string][]) {
      const r = await w.tok(t, m, u, m === 'PUT' ? { texte: 'x', version: 0 } : undefined);
      assert.equal(r.statusCode, 401, `${m} ${u} ${r.body}`);
      assert.equal(r.json().code, 'jeton_invalide');
    }
  }
  assert.equal((await w.tok(null, 'GET', `${R}/assets`)).statusCode, 401);
  assert.equal((await w.tok('kvs_nope', 'GET', `${R}/assets`)).statusCode, 401);
  // the session cookie opens nothing under /api/v1
  assert.equal((await w.app.inject({ method: 'GET', url: `${R}/assets`, headers: w.h.antor })).statusCode, 401);
  // no alias
  const tt = w.jeton('antor', 'ecriture');
  assert.equal((await w.tok(tt, 'GET', `/api/import/v1/univers/${w.E}/outils/battlemap/assets`)).statusCode, 404);

  const lecture = w.jeton('antor', 'lecture');
  const avant = one(w.app, 'SELECT COUNT(*) n FROM bm_assets').n;
  assert.equal((await w.tok(lecture, 'GET', `${R}/assets`)).statusCode, 200);
  assert.equal((await w.tok(lecture, 'GET', `${R}/direction`)).statusCode, 200);
  assert.equal((await w.tok(lecture, 'GET', `${R}/assets/fichiers-disponibles`)).statusCode, 200);
  const ecritures: [M, string, any][] = [
    ['POST', `${R}/assets/depuis-fichier`, { fichierId: 1 }], ['PATCH', `${R}/assets`, { ids: [1], categorie: 'mur' }],
    ['DELETE', `${R}/assets`, { ids: [1] }], ['PUT', `${R}/direction`, { texte: 'x', version: 0 }],
    ['POST', `${R}/direction/annuler`, { version: 1 }], ['POST', `${R}/direction/images/depuis-fichier`, { fichierId: 1 }],
    ['PATCH', `${R}/direction/images/1`, { legende: 'x' }], ['DELETE', `${R}/direction/images/1`, undefined],
    ['DELETE', `${R}/direction/images`, { fichierId: 1 }],
  ];
  for (const [m, u, b] of ecritures) {
    const r = await w.tok(lecture, m, u, b);
    assert.equal(r.statusCode, 403, `${m} ${u} ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  for (const u of [`${R}/assets`, `${R}/direction/images`]) {
    const m = multi_(w, lecture, u);
    assert.equal((await m).statusCode, 403, u);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_assets').n, avant);

  // universe out of reach / unknown
  const autreU = one(w.app, "SELECT id FROM univers WHERE id <> ? AND espace_systeme_id IS NULL ORDER BY id", w.E).id;
  assert.equal((await w.tok(tt, 'GET', `/api/v1/univers/${autreU}/outils/battlemap/assets`)).statusCode, 404);
  assert.equal((await w.tok(tt, 'GET', `/api/v1/univers/999999/outils/battlemap/assets`)).statusCode, 404);
});
async function multi_(w: Awaited<ReturnType<typeof monde>>, t: string, url: string) {
  return w.envoyerTok(t, url, 'x.png', png(9));
}

test('comptes et disponibilité : plus MJ, outil désactivé, outil caché au rôle, jeton de joueur', async () => {
  const w = await monde();
  const R = w.T_R;
  const antor = w.id('antor');
  const t = w.jeton('antor', 'ecriture');
  const inconnu = await w.tok(t, 'GET', `${R}/nexiste-pas`);
  // an account no longer GM: its token (carrying the tool) reads what a player reads, nothing else, like the screen
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(antor, w.E);
  const avant = one(w.app, 'SELECT COUNT(*) n FROM bm_assets').n;
  const lisibles = await w.tok(t, 'GET', `${R}/assets`);
  assert.equal(lisibles.statusCode, 200, lisibles.body);
  assert.deepEqual(lisibles.json(), (await w.ses('antor', 'GET', `${w.S_R}/assets`)).json());
  assert.ok(!lisibles.json().assets.some((x: any) => x.nom === 'Coffre piégé'));
  const dirJ = await w.tok(t, 'GET', `${R}/direction`);
  assert.equal(dirJ.statusCode, (await w.ses('antor', 'GET', `${w.S_R}/direction`)).statusCode);
  assert.ok(dirJ.statusCode >= 400, 'a player never reads the direction');
  for (const [m, u, b] of [['PATCH', `${R}/assets`, { ids: [1], categorie: 'objet' }], ['DELETE', `${R}/assets`, { ids: [1] }],
    ['PUT', `${R}/direction`, { texte: 'x', version: 0 }], ['POST', `${R}/assets/depuis-fichier`, { fichierId: 1 }]] as [M, string, any][]) {
    const r = await w.tok(t, m, u, b);
    assert.ok(r.statusCode === 403 || r.statusCode === 404, `${m} ${u} ${r.statusCode}`);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_assets').n, avant);
  w.app.db.prepare("UPDATE membres SET role = 'mj' WHERE compte_id = ? AND univers_id = ?").run(antor, w.E);

  // disabled in the universe's system
  poserActivation(w.app.db, antor, { niveau: 'systeme', id: w.S }, 'battlemap/generation', false);
  poserActivation(w.app.db, antor, { niveau: 'systeme', id: w.S }, 'battlemap/assets', false);
  for (const [m, u, b] of [['GET', `${R}/assets`], ['GET', `${R}/direction`], ['PUT', `${R}/direction`, { texte: 'x', version: 0 }]] as [M, string, any?][]) {
    const r = await w.tok(t, m, u, b);
    assert.equal(r.statusCode, 404, `${m} ${u} ${r.body}`);
    assert.equal(r.body, inconnu.body, 'same bytes as an unregistered path');
  }
  poserActivation(w.app.db, antor, { niveau: 'systeme', id: w.S }, 'battlemap/assets', true);
  assert.equal((await w.tok(t, 'GET', `${R}/assets`)).statusCode, 200);
  // hidden from the GM role
  poserVisibilite(w.app.db, antor, { niveau: 'univers', id: w.E }, 'battlemap/assets', { mj: false });
  const cache = await w.tok(t, 'GET', `${R}/assets`);
  assert.equal(cache.statusCode, 404, cache.body);
  assert.equal(cache.body, inconnu.body);
});

test('outilsOffrables propose les outils battlemap à un MJ', async () => {
  const w = await monde();
  const cles = outilsOffrables(w.app.db, w.id('antor')).map((o) => o.cle);
  assert.ok(cles.includes('battlemap/assets'));
  assert.ok(cles.includes('battlemap/cartes'));
  assert.ok(cles.includes('battlemap/generation'), 'avec le moteur d’image du bouchon');
  // a player has nothing to offer
  assert.deepEqual(outilsOffrables(w.app.db, w.id('lea')).filter((o) => o.cle.startsWith('battlemap/')), []);
});
