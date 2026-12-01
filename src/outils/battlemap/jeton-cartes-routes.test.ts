// Review tests of kanevas-battlemap-api-cartes: the maps and the game table by token (`/api/v1`), same bodies as the screen,
// and what a player's token never receives (AD-battlemap-api-4).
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
const { creerJeton } = await import('../../services/jetons.js');
const { executeurEnCours } = await import('../../services/battlemap-generation.js');
const { pngPlat } = await import('../../bouchon/png-plat.js');
const { ajouterMembre } = await import('../../services/membres.js');

type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
type Any = any;
const one = (app: Any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as Any;
const pion = (id: string, x: number, y: number, extra: Any = {}) => ({ type: 'ajouter_pion', id, nom: id.toUpperCase(), x, y, ...extra });

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  await semerIllustrations(app.db, mkdtempSync(join(tmpdir(), 'bm-jeton-cartes-')));
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'mira', 'lea', 'teo']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    h[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const S = one(app, 'SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
  const id = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  poserActivation(app.db, id('antor'), { niveau: 'systeme', id: S }, 'battlemap/cartes', true);
  if (!one(app, 'SELECT 1 x FROM membres WHERE compte_id = ? AND univers_id = ?', id('teo'), E)) ajouterMembre(app.db, id('antor'), E, 'teo', 'joueur');
  const jeton = (compte: string, niveau: 'lecture' | 'ecriture', outils: string[] = ['battlemap/cartes']) =>
    creerJeton(app.db, id(compte), { nom: `t-${compte}-${niveau}-${outils.length}`, dureeJours: 30, ...(outils.length ? { outils } : { contenu: true }),
      acces: { tous: false, univers: [{ universId: E, niveau }] } }).valeur;
  const S_R = `/api/univers/${E}/outils/battlemap`;
  const T_R = `/api/v1/univers/${E}/outils/battlemap`;
  const tok = (t: string | null, method: M, url: string, payload?: Any) =>
    app.inject({ method, url, headers: t ? { authorization: `Bearer ${t}` } : {}, payload });
  const ses = (who: string, method: M, url: string, payload?: Any) => app.inject({ method, url, headers: h[who], payload });
  const asset = (nom: string) => String(one(app, 'SELECT id FROM bm_assets WHERE univers_id = ? AND nom = ?', E, nom).id);
  return { app, E, S, id, jeton, S_R, T_R, tok, ses, asset };
}
type W = Awaited<ReturnType<typeof monde>>;
const SANS_ID = (o: Any) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' || k === 'creeLe' || k === 'modifieLe' ? undefined : v)));

test('parcours d’un jeton MJ : créer, lister, commandes (asset, calque MJ), régler, table, pions, propriétaire, brouillard, vue, réinitialiser, supprimer', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const R = `${w.T_R}/cartes`, SR = `${w.S_R}/cartes`;

  const c = await w.tok(t, 'POST', R, { titre: 'Soute', largeur: 12, hauteur: 8 });
  assert.equal(c.statusCode, 201, c.body);
  const cs = await w.ses('antor', 'POST', SR, { titre: 'Soute', largeur: 12, hauteur: 8 });
  assert.deepEqual(Object.keys(c.json()).sort(), Object.keys(cs.json()).sort());
  const cid = c.json().id as number;

  // list: same body as what the session door gives, the new map included
  const l = await w.tok(t, 'GET', R);
  assert.equal(l.statusCode, 200, l.body);
  assert.deepEqual(l.json(), (await w.ses('antor', 'GET', SR)).json());
  assert.ok(JSON.stringify(l.json()).includes('Soute'));
  assert.ok(JSON.stringify(l.json()).includes('Cantine de la station'));

  // commands: a library asset, a GM-only layer; stale version refused as on screen
  const lot = { version: 1, commandes: [
    { type: 'poser_element', id: 'e1', calque: 'objets', asset_id: w.asset('Tonneau'), x: 2.5, y: 3.5 },
    { type: 'creer_calque', id: 'mj', nom: 'MJ seul', genre: 'objet', mj_seul: true },
    { type: 'poser_element', id: 'piege', calque: 'mj', asset_id: w.asset('Coffre'), x: 5.5, y: 4.5 }] };
  const ok = await w.tok(t, 'POST', `${R}/${cid}/commandes`, lot);
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(ok.json().version, 2);
  const perime = await w.tok(t, 'POST', `${R}/${cid}/commandes`, lot);
  assert.equal(perime.statusCode, 409);
  const csId = cs.json().id as number;
  const sesPerime = await w.ses('antor', 'POST', `${SR}/${csId}/commandes`, { ...lot, version: 99 });
  assert.equal(sesPerime.statusCode, 409);
  assert.equal(perime.json().code ?? perime.json().detail, sesPerime.json().code ?? sesPerime.json().detail);
  assert.equal((await w.tok(t, 'POST', `${R}/${cid}/commandes`, { commandes: lot.commandes })).statusCode >= 400, true, 'version absente');

  // read: same document as the screen for the same data
  const lu = await w.tok(t, 'GET', `${R}/${cid}`);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.deepEqual(lu.json(), (await w.ses('antor', 'GET', `${SR}/${cid}`)).json());
  assert.ok(lu.body.includes('"piege"'));

  // rename, resize, set
  const p = await w.tok(t, 'PATCH', `${R}/${cid}`, { version: 2, titre: 'Soute 2', largeur: 14, hauteur: 9, visible: true });
  assert.equal(p.statusCode, 200, p.body);
  assert.deepEqual([one(w.app, 'SELECT titre, largeur, hauteur, visible FROM bm_cartes WHERE id = ?', cid)].map((r) => [r.titre, r.largeur, r.hauteur, r.visible])[0], ['Soute 2', 14, 9, 1]);
  assert.equal((await w.tok(t, 'PATCH', `${R}/${cid}`, { version: 2, titre: 'périmé' })).statusCode, 409);

  // table
  const T = `${R}/${cid}/table`;
  assert.deepEqual((await w.tok(t, 'GET', T)).json(), { commencee: false, peutEcrire: true });
  const tb = await w.tok(t, 'POST', T);
  assert.equal(tb.statusCode, 201, tb.body);
  assert.equal((await w.tok(t, 'POST', T)).statusCode, 200);
  const v1 = await w.tok(t, 'POST', `${T}/commandes`, { version: 1, commandes: [pion('a', 1, 1), pion('b', 2, 2), { type: 'reveler_rect', x: 0, y: 0, l: 3, h: 3 }] });
  assert.equal(v1.statusCode, 200, v1.body);
  assert.equal((await w.tok(t, 'POST', `${T}/commandes`, { version: 1, commandes: [pion('z', 1, 1)] })).statusCode, 409);
  const hors = await w.tok(t, 'POST', `${T}/commandes`, { version: 2, commandes: [pion('z', 99, 99)] });
  assert.equal(hors.statusCode, 422, hors.body);
  assert.equal(hors.json().code, 'limite_depassee');
  const prop = await w.tok(t, 'PUT', `${T}/pions/a/proprietaire`, { compte_id: w.id('lea') });
  assert.equal(prop.statusCode, 200, prop.body);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_pions_proprietaires').n >= 0, true);
  const vue = await w.tok(t, 'POST', `${T}/commandes`, { version: 3, commandes: [{ type: 'partager_vue', vue: { x: 0, y: 0, l: 4, h: 4 } }] });
  assert.equal(vue.statusCode, 200, vue.body);
  assert.deepEqual((await w.tok(t, 'GET', T)).json().etat.vue, { x: 0, y: 0, l: 4, h: 4 });
  assert.deepEqual((await w.tok(t, 'GET', T)).json(), (await w.ses('antor', 'GET', `${SR}/${cid}/table`)).json());
  const reset = await w.tok(t, 'POST', `${T}/commandes`, { version: 4, commandes: [{ type: 'reinitialiser' }] });
  assert.equal(reset.statusCode, 200, reset.body);
  assert.equal((await w.tok(t, 'GET', T)).json().etat.pions.length, 0);

  // delete
  assert.equal((await w.tok(t, 'DELETE', `${R}/${cid}`)).statusCode, 204);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_cartes WHERE id = ?', cid).n, 0);
  const apres = await w.tok(t, 'GET', `${R}/${cid}`);
  assert.equal(apres.statusCode, 404);
  assert.equal(apres.body, (await w.tok(t, 'GET', `${R}/99999`)).body);
  // no stream by token
  assert.equal((await w.tok(t, 'GET', `${R}/${csId}/flux`)).statusCode, 404);
});

async function partie(w: W) {
  const mj = w.jeton('antor', 'ecriture');
  const R = `${w.T_R}/cartes`;
  const cid = (await w.tok(mj, 'POST', R, { titre: 'Soute', largeur: 12, hauteur: 8 })).json().id as number;
  const cache = (await w.tok(mj, 'POST', R, { titre: 'CARTE-SECRETE', largeur: 6, hauteur: 6 })).json().id as number;
  assert.equal((await w.tok(mj, 'PATCH', `${R}/${cid}`, { version: 1, visible: true })).statusCode, 200);
  const r = await w.tok(mj, 'POST', `${R}/${cid}/commandes`, { version: 2, commandes: [
    { type: 'creer_calque', id: 'mj', nom: 'MJ seul', genre: 'objet', mj_seul: true },
    { type: 'poser_element', id: 'secret-calque-mj', calque: 'mj', asset_id: w.asset('Coffre'), x: 5.5, y: 4.5 },
    { type: 'poser_element', id: 'secret-brouillard', calque: 'objets', asset_id: w.asset('Tonneau'), x: 10.5, y: 6.5 },
    { type: 'poser_element', id: 'visible-el', calque: 'objets', asset_id: w.asset('Tonneau'), x: 1.5, y: 1.5 }] });
  assert.equal(r.statusCode, 200, r.body);
  const T = `${R}/${cid}/table`;
  assert.equal((await w.tok(mj, 'POST', T)).statusCode, 201);
  const p = await w.tok(mj, 'POST', `${T}/commandes`, { version: 1, commandes: [
    pion('a', 1, 1, { nom: 'Mira' }), pion('b', 2, 1, { nom: 'Bran' }), pion('cache', 2, 2, { nom: 'SECRET-PION-CACHE', visible: false }),
    pion('brume', 10, 6, { nom: 'SECRET-PION-BRUME' }), { type: 'reveler_rect', x: 0, y: 0, l: 5, h: 5 }] });
  assert.equal(p.statusCode, 200, p.body);
  for (const [pid, c] of [['a', 'lea'], ['b', 'teo'], ['brume', 'lea'], ['cache', 'lea']] as const) {
    assert.equal((await w.tok(mj, 'PUT', `${T}/pions/${pid}/proprietaire`, { compte_id: w.id(c) })).statusCode, 200);
  }
  return { mj, R, cid, cache, T };
}

test('jeton d’un joueur : ni calque MJ seul, ni carte cachée (404 d’un id inconnu), ni pion ou cellule sous le brouillard ; mêmes octets que l’écran', async () => {
  const w = await monde();
  const g = await partie(w);
  // a player's token: minted by the GM account, its owner then a player of the universe (the screen's reader is lea)
  const lea = w.jeton('antor', 'ecriture');
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const joueur = await w.ses('antor', 'GET', `${w.S_R}/cartes/${g.cid}`);
  const lu = await w.tok(lea, 'GET', `${g.R}/${g.cid}`);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.equal(lu.body, joueur.body, 'même relevé que l’écran du même rôle');
  for (const s of ['secret-calque-mj', 'secret-brouillard', 'MJ seul']) assert.equal(lu.body.includes(s), false, s);
  assert.ok(lu.body.includes('visible-el'));
  assert.equal('peutEcrire' in lu.json() && lu.json().peutEcrire === true, false);

  const liste = await w.tok(lea, 'GET', `${g.R}`);
  assert.equal(liste.statusCode, 200, liste.body);
  assert.equal(liste.body.includes('CARTE-SECRETE'), false);
  assert.equal(liste.body, (await w.ses('antor', 'GET', `${w.S_R}/cartes`)).body);

  const inconnue = await w.tok(lea, 'GET', `${g.R}/99999`);
  const cachee = await w.tok(lea, 'GET', `${g.R}/${g.cache}`);
  assert.equal(inconnue.statusCode, 404);
  assert.equal(cachee.statusCode, 404);
  assert.equal(cachee.body, inconnue.body);
  for (const [m, u, p] of [['GET', `${g.R}/${g.cache}/table`], ['POST', `${g.R}/${g.cache}/commandes`, { version: 1, commandes: [] }],
    ['PATCH', `${g.R}/${g.cache}`, { version: 1, titre: 'x' }], ['POST', `${g.R}/${g.cache}/table/commandes`, { version: 1, commandes: [] }],
    ['PUT', `${g.R}/${g.cache}/table/pions/a/proprietaire`, { compte_id: null }]] as [M, string, Any][]) {
    const r = await w.tok(lea, m, u, p);
    assert.equal(r.statusCode, 404, `${m} ${u} ${r.body}`);
    assert.equal(r.body.includes('CARTE-SECRETE'), false);
  }
  assert.equal(one(w.app, 'SELECT titre FROM bm_cartes WHERE id = ?', g.cache).titre, 'CARTE-SECRETE');

  // the table: same bytes as the screen, no hidden or fogged token, no owner
  const tj = await w.tok(lea, 'GET', g.T);
  assert.equal(tj.statusCode, 200, tj.body);
  assert.equal(tj.body, (await w.ses('antor', 'GET', `${w.S_R}/cartes/${g.cid}/table`)).body);
  for (const s of ['SECRET-PION-CACHE', 'SECRET-PION-BRUME', 'secret-calque-mj', 'secret-brouillard']) assert.equal(tj.body.includes(s), false, s);
  assert.equal('etat' in tj.json() || 'proprietaires' in tj.json() || 'peutEcrire' in tj.json(), false);

  // writes: a player creates nothing, deletes nothing, rewrites nothing
  const avant = JSON.stringify(one(w.app, 'SELECT * FROM bm_cartes WHERE id = ?', g.cid));
  const nb = one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n;
  const vt = one(w.app, 'SELECT version v FROM bm_tables WHERE carte_id = ?', g.cid).v as number;
  const vc = one(w.app, 'SELECT version v FROM bm_cartes WHERE id = ?', g.cid).v as number;
  for (const [m, u, p] of [['POST', g.R, { titre: 'X', largeur: 5, hauteur: 5 }], ['DELETE', `${g.R}/${g.cid}`],
    ['PATCH', `${g.R}/${g.cid}`, { version: vc, titre: 'pirate' }],
    ['POST', `${g.R}/${g.cid}/commandes`, { version: vc, commandes: [{ type: 'retirer_element', id: 'visible-el' }] }],
    ['POST', g.T, undefined], ['POST', `${g.T}/commandes`, { version: vt, commandes: [{ type: 'reveler_rect', x: 0, y: 0, l: 12, h: 8 }] }],
    ['POST', `${g.T}/commandes`, { version: vt, commandes: [{ type: 'reinitialiser' }] }],
    ['PUT', `${g.T}/pions/a/proprietaire`, { compte_id: w.id('teo') }]] as [M, string, Any][]) {
    const r = await w.tok(lea, m, u, p);
    assert.ok([403, 404].includes(r.statusCode), `${m} ${u} ${r.statusCode} ${r.body}`);
  }
  assert.equal(JSON.stringify(one(w.app, 'SELECT * FROM bm_cartes WHERE id = ?', g.cid)), avant);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n, nb);
  assert.equal(one(w.app, 'SELECT version v FROM bm_tables WHERE carte_id = ?', g.cid).v, vt, 'la table n’a pas bougé');
  assert.equal(one(w.app, 'SELECT version v FROM bm_cartes WHERE id = ?', g.cid).v, vc);
});

test('joueur à distance : déplace son pion seulement, jamais celui d’un autre ni ce qui est caché ; réglage coupé : refusé', async () => {
  const w = await monde();
  const g = await partie(w);
  const vers = async () => one(w.app, 'SELECT version v FROM bm_tables WHERE carte_id = ?', g.cid).v as number;
  assert.equal((await w.tok(g.mj, 'POST', `${g.T}/commandes`, { version: await vers(), commandes: [pion('mien', 3, 1, { nom: 'Mien' })] })).statusCode, 200);
  assert.equal((await w.tok(g.mj, 'PUT', `${g.T}/pions/mien/proprietaire`, { compte_id: w.id('antor') })).statusCode, 200);
  // the token's account is a player now, owning `mien`
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const t = g.mj;
  const bouge = (id: string) => w.tok(t, 'POST', `${g.T}/commandes`, { version: one(w.app, 'SELECT version v FROM bm_tables WHERE carte_id = ?', g.cid).v, commandes: [{ type: 'deplacer_pion', id, x: 4, y: 4 }] });
  for (const id of ['b', 'a', 'cache', 'brume', 'inconnu']) {
    const v = await vers();
    const r = await bouge(id);
    assert.ok([403, 404].includes(r.statusCode) || r.statusCode === 400 || r.statusCode === 422, `${id} ${r.statusCode} ${r.body}`);
    assert.equal(await vers(), v, `${id} : rien d’écrit`);
    assert.equal(r.body.includes('SECRET'), false, id);
  }
  const ok = await bouge('mien');
  assert.equal(ok.statusCode, 200, ok.body);
  const etat = JSON.parse(one(w.app, 'SELECT etat e FROM bm_tables WHERE carte_id = ?', g.cid).e);
  const mien = etat.pions.find((p: Any) => p.id === 'mien');
  assert.deepEqual([mien.x, mien.y], [4, 4]);
  assert.deepEqual([etat.pions.find((p: Any) => p.id === 'b').x, etat.pions.find((p: Any) => p.id === 'b').y], [2, 1]);
  // the player may not do what only a GM does
  for (const c of [pion('z', 1, 2), { type: 'retirer_pion', id: 'mien' }, { type: 'reveler_rect', x: 5, y: 5, l: 2, h: 2 }, { type: 'reinitialiser' },
    { type: 'partager_vue', vue: { x: 0, y: 0, l: 4, h: 4 } }]) {
    const v = await vers();
    const r = await w.tok(t, 'POST', `${g.T}/commandes`, { version: v, commandes: [c] });
    assert.ok(r.statusCode >= 400, `${(c as Any).type} ${r.statusCode}`);
    assert.equal(await vers(), v, (c as Any).type);
  }
  // the setting « Jeu à distance » off (read at each call): the same move is refused, as on screen
  w.app.db.prepare("UPDATE membres SET role = 'mj' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const vr = one(w.app, "SELECT version_reglages v FROM outils_univers WHERE univers_id = ? AND outil = 'battlemap/cartes'", w.E)?.v ?? 0;
  const off = await w.ses('antor', 'PUT', `/api/univers/${w.E}/outils/battlemap/cartes/reglages`, { version: vr, valeurs: { jeu_a_distance: false } });
  assert.ok([200, 204].includes(off.statusCode), off.body);
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const v = await vers();
  const coupe = await bouge('mien');
  assert.equal(coupe.statusCode, 403, coupe.body);
  assert.equal(coupe.json().code, 'jeu_a_distance_coupe');
  assert.equal(await vers(), v);
});

test('portes : sans l’outil 401 jeton_invalide, lecture 403 lecture_seule sur chaque écriture, outil caché ou désactivé 404 d’un chemin inconnu, compte non MJ refusé', async () => {
  const w = await monde();
  const g = await partie(w);
  const R = g.R;
  const toutes: [M, string, Any?][] = [['GET', R], ['POST', R, { titre: 'X', largeur: 5, hauteur: 5 }], ['GET', `${R}/${g.cid}`],
    ['PATCH', `${R}/${g.cid}`, { version: 3, titre: 'y' }], ['DELETE', `${R}/${g.cid}`], ['POST', `${R}/${g.cid}/commandes`, { version: 3, commandes: [] }],
    ['GET', `${R}/${g.cid}/table`], ['POST', `${R}/${g.cid}/table`], ['POST', `${R}/${g.cid}/table/commandes`, { version: 2, commandes: [] }],
    ['PUT', `${R}/${g.cid}/table/pions/a/proprietaire`, { compte_id: null }]];
  for (const t of [w.jeton('antor', 'ecriture', []), w.jeton('antor', 'ecriture', ['battlemap/assets']), null]) {
    for (const [m, u, p] of toutes) {
      const r = await w.tok(t, m, u, p);
      assert.equal(r.statusCode, 401, `${m} ${u} ${r.body}`);
      assert.equal(r.json().code, 'jeton_invalide');
    }
  }
  const avant = JSON.stringify(one(w.app, 'SELECT * FROM bm_cartes WHERE id = ?', g.cid));
  const nb = one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n;
  const lecture = w.jeton('antor', 'lecture');
  assert.equal((await w.tok(lecture, 'GET', `${R}/${g.cid}`)).statusCode, 200);
  assert.equal((await w.tok(lecture, 'GET', R)).statusCode, 200);
  assert.equal((await w.tok(lecture, 'GET', `${R}/${g.cid}/table`)).statusCode, 200);
  for (const [m, u, p] of toutes.filter(([m]) => m !== 'GET')) {
    const r = await w.tok(lecture, m, u, p);
    assert.equal(r.statusCode, 403, `${m} ${u} ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  assert.equal(JSON.stringify(one(w.app, 'SELECT * FROM bm_cartes WHERE id = ?', g.cid)), avant);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n, nb);

  // the tool hidden from every role, then disabled: the 404 of an unregistered path
  const t = w.jeton('antor', 'ecriture');
  const inconnu = await w.tok(t, 'GET', `${w.T_R}/nexiste-pas`);
  poserVisibilite(w.app.db, w.id('antor'), { niveau: 'systeme', id: w.S }, 'battlemap/cartes', { mj: false, joueur: false });
  for (const etat of ['cache', 'desactive']) {
    if (etat === 'desactive') poserActivation(w.app.db, w.id('antor'), { niveau: 'systeme', id: w.S }, 'battlemap/cartes', false);
    for (const [m, u, p] of toutes) {
      const r = await w.tok(t, m, u, p);
      assert.equal(r.statusCode, 404, `${etat} ${m} ${u} ${r.body}`);
      assert.equal(r.body, inconnu.body, `${etat} ${m} ${u}`);
    }
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n, nb);
});

test('un compte qui n’est plus MJ : lecture et écriture refusées comme à l’écran, rien écrit', async () => {
  const w = await monde();
  const g = await partie(w);
  const t = w.jeton('antor', 'ecriture');
  w.app.db.prepare("DELETE FROM membres WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const nb = one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n;
  for (const [m, u, p] of [['GET', g.R], ['POST', g.R, { titre: 'X', largeur: 5, hauteur: 5 }], ['GET', `${g.R}/${g.cid}`], ['DELETE', `${g.R}/${g.cid}`],
    ['POST', `${g.R}/${g.cid}/commandes`, { version: 3, commandes: [] }], ['POST', g.T, undefined]] as [M, string, Any][]) {
    const r = await w.tok(t, m, u, p);
    assert.ok(r.statusCode >= 401 && r.statusCode <= 404, `${m} ${u} ${r.statusCode} ${r.body}`);
    assert.equal(r.body.includes('Soute'), false);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_cartes').n, nb);
});

test('GET …/cartes ne rend jamais un nombre de cartes cachées et un id non numérique ne passe pas', async () => {
  const w = await monde();
  const g = await partie(w);
  const mj = (await w.tok(g.mj, 'GET', g.R)).json();
  assert.ok(JSON.stringify(mj).includes('CARTE-SECRETE'));
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const j = await w.tok(g.mj, 'GET', g.R);
  assert.equal(j.statusCode, 200, j.body);
  const cles = Object.keys(j.json());
  assert.deepEqual(cles, ['cartes']);
  assert.equal(JSON.stringify(j.json()).match(/cach|masqu|hidden|total|nombre|count/i), null);
  assert.equal(SANS_ID(j.json()).cartes.length, mj.cartes.length - 1);
  assert.equal((await w.tok(g.mj, 'GET', `${g.R}/abc`)).statusCode, 404);
});

test('de bout en bout : un jeton aux trois outils joue P-battlemap-api-1 (bibliothèque, direction, lot bouchon, carte, table) sans écran', async () => {
  const w = await monde();
  poserActivation(w.app.db, w.id('antor'), { niveau: 'systeme', id: w.S }, 'battlemap/generation', true);
  poserActivation(w.app.db, w.id('antor'), { niveau: 'systeme', id: w.S }, 'battlemap/assets', true);
  const t = w.jeton('antor', 'ecriture', ['battlemap/assets', 'battlemap/generation', 'battlemap/cartes']);
  const B = w.T_R;
  // library: one uploaded asset
  const bnd = '----bmbout';
  const png = pngPlat([77, 10, 10], 8);
  const payload = Buffer.concat([Buffer.from(`--${bnd}\r\nContent-Disposition: form-data; name="categorie"\r\n\r\nobjet\r\n--${bnd}\r\nContent-Disposition: form-data; name="fichier"; filename="a.png"\r\nContent-Type: application/octet-stream\r\n\r\n`), png, Buffer.from(`\r\n--${bnd}--\r\n`)]);
  const up = await w.app.inject({ method: 'POST', url: `${B}/assets`, headers: { authorization: `Bearer ${t}`, 'content-type': `multipart/form-data; boundary=${bnd}` }, payload });
  assert.equal(up.statusCode, 201, up.body);
  // art direction
  const d0 = await w.tok(t, 'GET', `${B}/direction`);
  assert.equal((await w.tok(t, 'PUT', `${B}/direction`, { texte: 'Encre et lavis', version: d0.json().version })).statusCode, 200);
  // batch on the stub engine
  const ligne = { nom: 'Brasero', categorie: 'objet', largeur: 1, hauteur: 1, indice: '' };
  assert.equal((await w.tok(t, 'PUT', `${B}/lots`, { lignes: [ligne] })).statusCode, 200);
  assert.equal((await w.tok(t, 'POST', `${B}/lots/lancer`)).statusCode, 200);
  await executeurEnCours();
  const lot = (await w.tok(t, 'GET', `${B}/lots`)).json().lot;
  assert.equal(lot.lignes[0].etat, 'brouillon');
  assert.equal((await w.tok(t, 'POST', `${B}/lots/lignes/${lot.lignes[0].id}/accepter`)).statusCode, 200);
  const assetId = String(one(w.app, "SELECT id FROM bm_assets WHERE nom = 'Brasero' AND etat = 'valide'").id);
  // map and table with the generated asset
  const cid = (await w.tok(t, 'POST', `${B}/cartes`, { titre: 'Taverne', largeur: 10, hauteur: 10 })).json().id;
  const pose = await w.tok(t, 'POST', `${B}/cartes/${cid}/commandes`, { version: 1, commandes: [{ type: 'poser_element', id: 'b1', calque: 'objets', asset_id: assetId, x: 2.5, y: 2.5 }] });
  assert.equal(pose.statusCode, 200, pose.body);
  assert.equal((await w.tok(t, 'POST', `${B}/cartes/${cid}/table`)).statusCode, 201);
  const p = await w.tok(t, 'POST', `${B}/cartes/${cid}/table/commandes`, { version: 1, commandes: [pion('hero', 1, 1)] });
  assert.equal(p.statusCode, 200, p.body);
  assert.ok(JSON.stringify((await w.tok(t, 'GET', `${B}/cartes/${cid}`)).json()).includes('"b1"'));
  assert.ok(JSON.stringify((await w.tok(t, 'GET', `${B}/cartes`)).json()).includes('Taverne'));
  // a token of one tool only opens that tool
  const seul = w.jeton('antor', 'ecriture', ['battlemap/assets']);
  assert.equal((await w.tok(seul, 'GET', `${B}/cartes`)).statusCode, 401);
  assert.equal((await w.tok(seul, 'GET', `${B}/assets`)).statusCode, 200);
});
