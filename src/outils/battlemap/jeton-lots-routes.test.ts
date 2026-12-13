// Review tests of kanevas-battlemap-api-generation: the generation batches by token (`/api/v1`), same bodies as the screen.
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
const { accessible } = await import('../../services/outils.js');
const { executeurEnCours } = await import('../../services/battlemap-generation.js');
const { env } = await import('../../config/env.js');

type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const ligne = (nom: string) => ({ nom, categorie: 'objet', largeur: 1, hauteur: 1, indice: '' });
const SANS_ID = (o: any) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' || k === 'jeton' || k === 'fichierId' || k === 'assetId' || k === 'creeLe' ? undefined : v)));

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  await semerIllustrations(app.db, mkdtempSync(join(tmpdir(), 'bm-jeton-lots-')));
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'mira', 'lea', 'teo']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    h[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const S = one(app, 'SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
  const id = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  poserActivation(app.db, id('antor'), { niveau: 'systeme', id: S }, 'battlemap/generation', true);
  const jeton = (compte: string, niveau: 'lecture' | 'ecriture', outils: string[] = ['battlemap/generation']) =>
    creerJeton(app.db, id(compte), { nom: `t-${compte}-${niveau}`, dureeJours: 30, ...(outils.length ? { outils } : { contenu: true }),
      acces: { tous: false, univers: [{ universId: E, niveau }] } }).valeur;
  const S_R = `/api/univers/${E}/outils/battlemap/lots`;
  const T_R = `/api/v1/univers/${E}/outils/battlemap/lots`;
  const tok = (t: string | null, method: M, url: string, payload?: any) =>
    app.inject({ method, url, headers: t ? { authorization: `Bearer ${t}` } : {}, payload });
  const ses = (who: string, method: M, url: string, payload?: any) => app.inject({ method, url, headers: h[who], payload });
  return { app, E, S, id, jeton, S_R, T_R, tok, ses };
}

test('parcours d’un jeton MJ en écriture : lignes, lancer, brouillons, accepter, régénérer, écarter, réessayer, arrêter, reprendre', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const R = w.T_R;
  // GET without a batch: same body as the screen
  const g0 = await w.tok(t, 'GET', R);
  assert.equal(g0.statusCode, 200, g0.body);
  assert.deepEqual(g0.json(), (await w.ses('antor', 'GET', w.S_R)).json());
  assert.equal(g0.json().lot, null);
  assert.equal(g0.json().moteurOccupe, false);

  // PUT: same refusal body as the screen, nothing written
  const bad = await w.tok(t, 'PUT', R, { lignes: [] });
  assert.equal(bad.statusCode, 400, bad.body);
  assert.deepEqual(bad.json(), (await w.ses('antor', 'PUT', w.S_R, { lignes: [] })).json());
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots').n, 0);
  const trop = await w.tok(t, 'PUT', R, { lignes: Array.from({ length: 21 }, (_, i) => ligne(`L${i}`)) });
  assert.equal(trop.statusCode, 400);
  assert.equal(trop.json().code, 'lignes_invalides');

  const put = await w.tok(t, 'PUT', R, { lignes: [ligne('Tonneau rouge'), ligne('Caisse'), ligne('échec')] });
  assert.equal(put.statusCode, 200, put.body);
  assert.equal(put.json().lot.etat, 'prepare');
  assert.deepEqual(put.json().lot.lignes.map((x: any) => x.nom), ['Tonneau rouge', 'Caisse', 'échec']);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots_lignes').n, 3);

  // launch
  const lan = await w.tok(t, 'POST', R + '/lancer');
  assert.equal(lan.statusCode, 200, lan.body);
  const lanAgain = await w.tok(t, 'POST', R + '/lancer');
  assert.equal(lanAgain.statusCode, 409, lanAgain.body);
  await executeurEnCours();
  const g = await w.tok(t, 'GET', R);
  assert.deepEqual(g.json().lot.lignes.map((x: any) => x.etat), ['brouillon', 'brouillon', 'echec']);
  assert.equal(g.json().lot.lignes[2].motEchec, "Échec : le moteur d'image n'a pas répondu.");
  assert.deepEqual(SANS_ID(g.json()), SANS_ID((await w.ses('antor', 'GET', w.S_R)).json()), 'même corps que la session');
  const [a, b, c] = g.json().lot.lignes;

  // no file served
  for (const u of [`${R}/lignes/${a.id}`, `${R}/lignes/${a.id}/image`, `${R}/lignes/${a.id}/fichier`]) {
    const r = await w.tok(t, 'GET', u);
    assert.equal(r.statusCode, 404, u);
  }

  // accept → asset in the library, visible to a player of the screen
  const acc = await w.tok(t, 'POST', `${R}/lignes/${a.id}/accepter`);
  assert.equal(acc.statusCode, 200, acc.body);
  assert.equal(one(w.app, "SELECT COUNT(*) n FROM bm_assets WHERE nom = 'Tonneau rouge' AND etat = 'valide'").n, 1);
  const lib = await w.ses('antor', 'GET', `/api/univers/${w.E}/outils/battlemap/assets`);
  assert.equal(JSON.stringify(lib.json()).includes('Tonneau rouge'), true);
  const again = await w.tok(t, 'POST', `${R}/lignes/${a.id}/accepter`);
  assert.equal(again.statusCode, 409);
  assert.equal(again.json().code ?? again.json().detail, 'etat_ligne');
  // a failed line cannot be accepted, nor can a draft be retried
  assert.equal((await w.tok(t, 'POST', `${R}/lignes/${c.id}/accepter`)).statusCode, 409);
  assert.equal((await w.tok(t, 'POST', `${R}/lignes/${b.id}/reessayer`)).statusCode, 409);

  // regenerate with a remark
  assert.equal((await w.tok(t, 'POST', `${R}/lignes/${b.id}/regenerer`, { remarque: 'x'.repeat(501) })).statusCode, 400);
  const rg = await w.tok(t, 'POST', `${R}/lignes/${b.id}/regenerer`, { remarque: 'plus usé' });
  assert.equal(rg.statusCode, 200, rg.body);
  await executeurEnCours();
  const apres = (await w.tok(t, 'GET', R)).json().lot.lignes;
  assert.equal(apres[1].remarque, 'plus usé');
  assert.equal(apres[1].etat, 'brouillon');

  // retry the failed line (fails again, by name), then discard it
  const re = await w.tok(t, 'POST', `${R}/lignes/${c.id}/reessayer`);
  assert.equal(re.statusCode, 200, re.body);
  await executeurEnCours();
  assert.equal((await w.tok(t, 'GET', R)).json().lot.lignes[2].etat, 'echec');
  assert.equal((await w.tok(t, 'POST', `${R}/lignes/${c.id}/ecarter`)).statusCode, 200);
  assert.equal((await w.tok(t, 'POST', `${R}/lignes/99999/ecarter`)).statusCode >= 400, true);

  // stop then resume: interrupted line
  w.app.db.prepare("UPDATE bm_lots_lignes SET etat = 'interrompu', asset_id = NULL WHERE id = ?").run(b.id);
  const rep = await w.tok(t, 'POST', `${R}/reprendre`);
  assert.equal(rep.statusCode, 200, rep.body);
  await executeurEnCours();
  assert.equal((await w.tok(t, 'GET', R)).json().lot.lignes.find((x: any) => x.id === b.id).etat, 'brouillon');
  assert.equal((await w.tok(t, 'POST', `${R}/reprendre`)).statusCode, 409, 'rien à reprendre');
  const arr = await w.tok(t, 'POST', `${R}/arreter`);
  assert.equal(arr.statusCode, 200, arr.body);
  assert.equal((await w.tok(t, 'GET', R)).json().lot, null);
  assert.equal((await w.tok(t, 'POST', `${R}/arreter`)).statusCode >= 400, true);
  assert.equal(one(w.app, "SELECT COUNT(*) n FROM bm_assets WHERE nom = 'Tonneau rouge' AND etat = 'valide'").n, 1, 'l’accepté survit');
});

test('moteurOccupe par jeton : même réponse que l’écran quand le verrou est tenu', async () => {
  const w = await monde();
  const V = await import('../../services/images/verrou.js');
  const t = w.jeton('antor', 'lecture');
  let lacher!: () => void;
  const tenu = new Promise<void>((r) => { lacher = r; });
  let pris!: () => void;
  const entre = new Promise<void>((r) => { pris = r; });
  const tache = V.sousOrigine('assistant', () => V.sousVerrou(undefined, async () => { pris(); await tenu; }));
  await entre;
  assert.equal((await w.tok(t, 'GET', w.T_R)).json().moteurOccupe, true);
  lacher();
  await tache;
  assert.equal((await w.tok(t, 'GET', w.T_R)).json().moteurOccupe, false);
});

test('portes : sans l’outil 401 jeton_invalide, lecture 403 sur chaque écriture et lecture permise, hors portée 404', async () => {
  const w = await monde();
  const R = w.T_R;
  const sansOutil = w.jeton('antor', 'ecriture', []);
  const autre = w.jeton('antor', 'ecriture', ['battlemap/assets']);
  const toutes: [M, string, any?][] = [['GET', R], ['PUT', R, { lignes: [ligne('A')] }], ['POST', `${R}/lancer`], ['POST', `${R}/reprendre`],
    ['POST', `${R}/arreter`], ['POST', `${R}/lignes/1/accepter`], ['POST', `${R}/lignes/1/regenerer`, { remarque: 'x' }],
    ['POST', `${R}/lignes/1/ecarter`], ['POST', `${R}/lignes/1/reessayer`]];
  for (const t of [sansOutil, autre]) {
    for (const [m, u, p] of toutes) {
      const r = await w.tok(t, m, u, p);
      assert.equal(r.statusCode, 401, `${m} ${u} ${r.body}`);
      assert.equal(r.json().code, 'jeton_invalide');
    }
  }
  for (const [m, u, p] of toutes) {
    assert.equal((await w.tok(null, m, u, p)).statusCode, 401, `${m} ${u}`);
    assert.equal((await w.app.inject({ method: m, url: u, headers: { cookie: 'kanevas_session=x' }, payload: p })).statusCode, 401, 'cookie');
  }
  // seed a prepared batch through the screen: a read-only token must change nothing
  await w.ses('antor', 'PUT', w.S_R, { lignes: [ligne('A')] });
  const avant = JSON.stringify(one(w.app, 'SELECT * FROM bm_lots'));
  const lecture = w.jeton('antor', 'lecture');
  const lu = await w.tok(lecture, 'GET', R);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.deepEqual(lu.json(), (await w.ses('antor', 'GET', w.S_R)).json());
  for (const [m, u, p] of toutes.slice(1)) {
    const r = await w.tok(lecture, m, u, p);
    assert.equal(r.statusCode, 403, `${m} ${u} ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  assert.equal(JSON.stringify(one(w.app, 'SELECT * FROM bm_lots')), avant);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots_lignes').n, 1);
  // out of reach
  const autreU = one(w.app, 'SELECT id FROM univers WHERE id <> ? AND espace_systeme_id IS NULL ORDER BY id', w.E).id;
  assert.equal((await w.tok(w.jeton('antor', 'ecriture'), 'GET', `/api/v1/univers/${autreU}/outils/battlemap/lots`)).statusCode, 404);
  assert.equal((await w.tok(w.jeton('antor', 'ecriture'), 'GET', `/api/import/v1/univers/${w.E}/outils/battlemap/lots`)).statusCode, 404);
});

test('jeton de joueur : 404 d’un chemin inconnu sur chaque route (fermé par défaut) ; ouvert aux joueurs : le refus introuvable de l’écran', async () => {
  const w = await monde();
  const R = w.T_R;
  // a player cannot mint a token carrying the tool: the GM's token, its owner now a player
  const lea = w.jeton('antor', 'ecriture');
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const inconnu = await w.tok(lea, 'GET', `${R}/nexiste-pas`);
  assert.equal(inconnu.statusCode, 404);
  const toutes: [M, string, any?][] = [['GET', R], ['PUT', R, { lignes: [ligne('A')] }], ['POST', `${R}/lancer`], ['POST', `${R}/reprendre`],
    ['POST', `${R}/arreter`], ['POST', `${R}/lignes/1/accepter`], ['POST', `${R}/lignes/1/regenerer`, { remarque: 'x' }],
    ['POST', `${R}/lignes/1/ecarter`], ['POST', `${R}/lignes/1/reessayer`]];
  for (const [m, u, p] of toutes) {
    const r = await w.tok(lea, m, u, p);
    assert.equal(r.statusCode, 404, `${m} ${u} ${r.body}`);
    assert.equal(r.body, inconnu.body, `${m} ${u}`);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots').n, 0);
  // the GM opens generation to players
  w.app.db.prepare("UPDATE membres SET role = 'mj' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  poserVisibilite(w.app.db, w.id('antor'), { niveau: 'systeme', id: w.S }, 'battlemap/generation', { mj: true, joueur: true });
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ? AND univers_id = ?").run(w.id('antor'), w.E);
  const sesLea = await w.ses('antor', 'GET', w.S_R);
  const r = await w.tok(lea, 'GET', R);
  assert.equal(r.statusCode, sesLea.statusCode, r.body);
  assert.equal(r.body, sesLea.body, 'le refus introuvable du service, comme à l’écran');
  assert.ok(accessible(w.app.db, { compteId: w.id('antor') } as any, w.E, 'battlemap/generation'), 'ouverte aux joueurs');
  for (const [m, u, p] of toutes) {
    const rt = await w.tok(lea, m, u, p);
    const rs = await w.ses('antor', m, u.replace('/api/v1/', '/api/'), p);
    assert.equal(rt.statusCode, rs.statusCode, `${m} ${u} ${rt.body} / ${rs.body.slice(0, 80)}`);
    assert.equal(rt.body, rs.body, `${m} ${u}`);
  }
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots').n, 0, 'un joueur n’écrit aucun lot');
});

test('sans moteur d’image : 404 d’un chemin inconnu octet pour octet sur chaque route, outil non offrable, même avec un jeton qui le portait', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  assert.ok(outilsOffrables(w.app.db, w.id('antor')).some((o) => o.cle === 'battlemap/generation'));
  const R = w.T_R;
  const avant = env.KANEVAS_STUB;
  const path = process.env.PATH;
  (env as any).KANEVAS_STUB = undefined;
  process.env.PATH = '/nonexistent';
  try {
    const inconnu = await w.tok(t, 'GET', `/api/v1/univers/${w.E}/outils/battlemap/inexistant`);
    assert.equal(inconnu.statusCode, 404);
    for (const [m, u, p] of [['GET', R], ['PUT', R, { lignes: [ligne('A')] }], ['POST', `${R}/lancer`], ['POST', `${R}/reprendre`],
      ['POST', `${R}/arreter`], ['POST', `${R}/lignes/1/accepter`], ['POST', `${R}/lignes/1/regenerer`, { remarque: 'x' }],
      ['POST', `${R}/lignes/1/ecarter`], ['POST', `${R}/lignes/1/reessayer`]] as [M, string, any?][]) {
      const r = await w.tok(t, m, u, p);
      assert.equal(r.statusCode, 404, `${m} ${u} ${r.body}`);
      assert.equal(r.body, inconnu.body, `${m} ${u}`);
    }
    assert.equal(one(w.app, 'SELECT COUNT(*) n FROM bm_lots').n, 0);
    assert.equal(outilsOffrables(w.app.db, w.id('antor')).some((o) => o.cle === 'battlemap/generation'), false);
    // the library by the same token family stays open
    const lib = await w.tok(w.jeton('antor', 'ecriture', ['battlemap/assets']), 'GET', `/api/v1/univers/${w.E}/outils/battlemap/assets`);
    assert.equal(lib.statusCode, 200);
  } finally {
    (env as any).KANEVAS_STUB = avant;
    process.env.PATH = path;
  }
});

test('un lot en cours est lisible par jeton après redémarrage : une ligne en cours devient interrompue, reprendre la relance', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  await w.tok(t, 'PUT', w.T_R, { lignes: [ligne('A'), ligne('B')] });
  await w.tok(t, 'POST', w.T_R + '/lancer');
  await executeurEnCours();
  w.app.db.prepare("UPDATE bm_lots_lignes SET etat = 'interrompu', asset_id = NULL WHERE rang = 2").run();
  const lu = (await w.tok(t, 'GET', w.T_R)).json().lot;
  assert.equal(lu.interrompu, true);
  assert.equal((await w.tok(t, 'POST', w.T_R + '/reprendre')).statusCode, 200);
  await executeurEnCours();
  assert.deepEqual((await w.tok(t, 'GET', w.T_R)).json().lot.lignes.map((x: any) => x.etat), ['brouillon', 'brouillon']);
});
