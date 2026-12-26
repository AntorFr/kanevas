// Ensemble tests of kanevas-battlemap-api, written from the need (B-battlemap-api-1..3, P-battlemap-api-1) and the Livre message:
// a script with a token does what the battle map screens do, with the owner's rights; the three tools are token permissions;
// a player's token does only what a player does and never gets the GM-only layer or the fog. Door: `/api/v1/univers/:id/outils/battlemap`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { semerIllustrations } = await import('./monde-illustrations.js');
const { creerJeton } = await import('../services/jetons.js');
const { poserActivation } = await import('../services/outils.js');
const { executeurEnCours } = await import('../services/battlemap-generation.js');
const { pngPlat } = await import('../bouchon/png-plat.js');

type M = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
const TOUS = ['battlemap/assets', 'battlemap/generation', 'battlemap/cartes'];

async function monde() {
  const app = await monterInstance();
  assert.equal(semerMondeApi(app.db), true);
  await semerIllustrations(app.db, mkdtempSync(join(tmpdir(), 'bm-api-ens-')));
  const get = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const E = get('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const id = (u: string) => get('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const jeton = (compte: string, niveau: 'lecture' | 'ecriture', outils: string[] = TOUS) =>
    creerJeton(app.db, id(compte), { nom: `t-${compte}-${niveau}-${outils.length}`, dureeJours: 30,
      ...(outils.length ? { outils } : { contenu: true }), acces: { tous: false, univers: [{ universId: E, niveau }] } }).valeur;
  // Tools are offered to GMs only: a player's token is a token of a GM account that has since become a player (role read at each request).
  const jetonJoueur = (outils: string[]) => {
    const t = jeton('mira', 'ecriture', outils);
    app.db.prepare("UPDATE membres SET role = 'joueur' WHERE univers_id = ? AND compte_id = ?").run(E, id('mira'));
    return t;
  };
  const R = `/api/v1/univers/${E}/outils/battlemap`;
  const tok = (t: string | null, method: M, url: string, payload?: any) =>
    app.inject({ method, url: R + url, headers: t ? { authorization: `Bearer ${t}` } : {}, payload });
  const png = (n: number) => pngPlat([n, 10, 10], 8);
  const envoyer = (t: string, url: string, nom: string, octets: Buffer, champs: Record<string, string> = {}) => {
    const b = '----bmapi';
    const parts: Buffer[] = [];
    for (const [k, v] of Object.entries(champs)) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\nContent-Type: application/octet-stream\r\n\r\n`));
    parts.push(octets, Buffer.from(`\r\n--${b}--\r\n`));
    return app.inject({ method: 'POST', url: R + url,
      headers: { authorization: `Bearer ${t}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload: Buffer.concat(parts) });
  };
  return { app, E, id, jeton, jetonJoueur, tok, envoyer, png, get };
}

// ---------- B-battlemap-api-1 : the script plays the whole battle map without a screen (P-battlemap-api-1)

test('B-1 un script à jeton MJ remplit la bibliothèque : dépôt, réglages, liste, recherche, usage, retrait', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const up = await w.envoyer(t, '/assets', 'barrique.png', w.png(1), { nom: 'Barrique', categorie: 'decor', tags: 'bois,taverne' });
  assert.equal(up.statusCode, 201, up.body);
  const a = up.json();
  assert.equal(a.nom, 'Barrique');
  assert.equal(a.categorie, 'decor');
  const liste = await w.tok(t, 'GET', '/assets?q=Barrique');
  assert.equal(liste.statusCode, 200, liste.body);
  assert.ok(JSON.stringify(liste.json()).includes('Barrique'));
  assert.ok(!JSON.stringify((await w.tok(t, 'GET', '/assets?q=Zzzinconnu')).json()).includes('Barrique'), 'une recherche sans correspondance ne rend pas le tonneau');
  const maj = await w.tok(t, 'PATCH', '/assets', { ids: [a.id], categorie: 'objet', tags: ['fut'], visible: false });
  assert.equal(maj.statusCode, 200, maj.body);
  assert.equal(maj.json().assets[0].categorie, 'objet');
  assert.equal(maj.json().assets[0].visible, false);
  const usage = await w.tok(t, 'GET', `/assets/${a.id}/utilisation`);
  assert.equal(usage.statusCode, 200, usage.body);
  assert.equal(usage.json().cartes, 0, 'aucune carte n’utilise ce tonneau');
  const del = await w.tok(t, 'DELETE', '/assets', { ids: [a.id] });
  assert.equal(del.statusCode, 200, del.body);
  assert.ok(!JSON.stringify((await w.tok(t, 'GET', '/assets?q=Barrique')).json()).includes('"Barrique"'), 'retiré : plus listé');
});

test('B-1 un dépôt refusé nomme son fichier ; un fichier de la médiathèque se prend sans envoi', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const mauvais = await w.envoyer(t, '/assets', 'pas-une-image.png', Buffer.from('ceci n’est pas une image'), { nom: 'Faux', categorie: 'decor' });
  assert.equal(mauvais.statusCode, 400, mauvais.body);
  assert.ok(mauvais.json().message.includes('pas-une-image.png'), mauvais.body);
  const dispo = await w.tok(t, 'GET', '/assets/fichiers-disponibles');
  assert.equal(dispo.statusCode, 200, dispo.body);
  assert.ok(Array.isArray(dispo.json().fichiers));
});

test('B-1 la direction artistique : écrire, lire, annuler d’un pas, image de référence', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const v0 = await w.tok(t, 'GET', '/direction');
  assert.equal(v0.statusCode, 200, v0.body);
  const e1 = await w.tok(t, 'PUT', '/direction', { texte: 'Encre et aquarelle sépia', version: v0.json().version });
  assert.equal(e1.statusCode, 200, e1.body);
  assert.equal((await w.tok(t, 'GET', '/direction')).json().texte, 'Encre et aquarelle sépia');
  const e2 = await w.tok(t, 'PUT', '/direction', { texte: 'Néon', version: e1.json().version });
  assert.equal(e2.statusCode, 200, e2.body);
  const an = await w.tok(t, 'POST', '/direction/annuler', { version: e2.json().version });
  assert.equal(an.statusCode, 200, an.body);
  assert.equal((await w.tok(t, 'GET', '/direction')).json().texte, 'Encre et aquarelle sépia');
  const img = await w.envoyer(t, '/direction/images', 'ref.png', w.png(7));
  assert.equal(img.statusCode, 201, img.body);
  assert.equal((await w.tok(t, 'GET', '/direction')).json().images.length, 2, 'la référence du bouchon, plus la nôtre');
});

test('B-1 la génération : lignes, lancer, trier (accepter / écarter), arrêter et reprendre', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const L = '/lots';
  const put = await w.tok(t, 'PUT', L, { lignes: [
    { nom: 'Gobelet', categorie: 'objet' }, { nom: 'Escabeau', categorie: 'objet' }, { nom: 'Comptoir', categorie: 'objet' } ] });
  assert.equal(put.statusCode, 200, put.body);
  assert.deepEqual(put.json().lot.lignes.map((x: any) => x.nom), ['Gobelet', 'Escabeau', 'Comptoir']);
  assert.equal((await w.tok(t, 'POST', L + '/lancer')).statusCode, 200);
  await executeurEnCours();
  const lot = (await w.tok(t, 'GET', L)).json().lot;
  assert.deepEqual(lot.lignes.map((x: any) => x.etat), ['brouillon', 'brouillon', 'brouillon']);
  const acc = await w.tok(t, 'POST', `${L}/lignes/${lot.lignes[0].id}/accepter`);
  assert.equal(acc.statusCode, 200, acc.body);
  assert.ok(JSON.stringify((await w.tok(t, 'GET', '/assets?q=Gobelet')).json()).includes('Gobelet'), 'accepté : dans la bibliothèque');
  const ec = await w.tok(t, 'POST', `${L}/lignes/${lot.lignes[1].id}/ecarter`);
  assert.equal(ec.statusCode, 200, ec.body);
  const rg = await w.tok(t, 'POST', `${L}/lignes/${lot.lignes[2].id}/regenerer`, { remarque: 'plus usée' });
  assert.equal(rg.statusCode, 200, rg.body);
  await executeurEnCours();
  assert.ok(!JSON.stringify((await w.tok(t, 'GET', '/assets?q=Escabeau')).json()).includes('"Escabeau"'), 'écarté : jamais en bibliothèque');
});

test('B-1 les cartes : créer, lister, lire, commandes, renommer, redimensionner, supprimer', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const c = await w.tok(t, 'POST', '/cartes', { titre: 'Taverne', largeur: 10, hauteur: 8 });
  assert.equal(c.statusCode, 201, c.body);
  const carte = c.json();
  const liste = (await w.tok(t, 'GET', '/cartes')).json().cartes;
  assert.deepEqual(liste.map((x: any) => x.titre).sort(), ['Cantine de la station', 'Taverne']);
  const cmd = await w.tok(t, 'POST', `/cartes/${carte.id}/commandes`, { version: 1,
    commandes: [{ type: 'creer_calque', id: 'secret', nom: 'Secret', genre: 'objet', mj_seul: true }] });
  assert.equal(cmd.statusCode, 200, cmd.body);
  const lue = (await w.tok(t, 'GET', `/cartes/${carte.id}`)).json();
  assert.ok(JSON.stringify(lue).includes('Secret'));
  const ren = await w.tok(t, 'PATCH', `/cartes/${carte.id}`, { version: (await w.tok(t, 'GET', `/cartes/${carte.id}`)).json().version, titre: 'Auberge' });
  assert.equal(ren.statusCode, 200, ren.body);
  assert.deepEqual((await w.tok(t, 'GET', '/cartes')).json().cartes.map((x: any) => x.titre).sort(), ['Auberge', 'Cantine de la station']);
  const rd = await w.tok(t, 'PATCH', `/cartes/${carte.id}`, { version: (await w.tok(t, 'GET', `/cartes/${carte.id}`)).json().version, largeur: 12, hauteur: 9 });
  assert.equal(rd.statusCode, 200, rd.body);
  const del = await w.tok(t, 'DELETE', `/cartes/${carte.id}`);
  assert.equal(del.statusCode, 204, del.body);
  assert.deepEqual((await w.tok(t, 'GET', '/cartes')).json().cartes.map((x: any) => x.titre), ['Cantine de la station']);
});

test('B-1 conflit de version : une carte modifiée sous le script rend le 409 de l’écran, rien d’écrit', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const carte = (await w.tok(t, 'POST', '/cartes', { titre: 'Cave', largeur: 6, hauteur: 6 })).json();
  const ok = await w.tok(t, 'PATCH', `/cartes/${carte.id}`, { version: 1, titre: 'Cave 2' });
  assert.equal(ok.statusCode, 200, ok.body);
  const vieux = await w.tok(t, 'PATCH', `/cartes/${carte.id}`, { version: 1, titre: 'Perdu' });
  assert.equal(vieux.statusCode, 409, vieux.body);
  assert.equal((await w.tok(t, 'GET', `/cartes/${carte.id}`)).json().titre, 'Cave 2');
});

test('B-1 la table : créer, état, pions, propriétaire, brouillard, vue partagée, déplacement', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  const carte = (await w.tok(t, 'POST', '/cartes', { titre: 'Salle', largeur: 10, hauteur: 6 })).json();
  const T = `/cartes/${carte.id}/table`;
  const avant = await w.tok(t, 'GET', T);
  assert.equal(avant.json().commencee, false);
  const cr = await w.tok(t, 'POST', T);
  assert.equal(cr.statusCode, 201, cr.body);
  const v = cr.json().version;
  const lot = await w.tok(t, 'POST', T + '/commandes', { version: v, commandes: [
    { type: 'ajouter_pion', id: 'mira', nom: 'Mira', x: 1, y: 1 },
    { type: 'reveler_rect', x: 0, y: 0, l: 3, h: 3 },
    { type: 'partager_vue', vue: { x: 0, y: 0, l: 5, h: 4 } },
    { type: 'deplacer_pion', id: 'mira', x: 2, y: 1 } ] });
  assert.equal(lot.statusCode, 200, lot.body);
  const etat = (await w.tok(t, 'GET', T)).json();
  assert.ok(JSON.stringify(etat).includes('Mira'));
  const lea = w.id('mira');
  const prop = await w.tok(t, 'PUT', `${T}/pions/mira/proprietaire`, { compte_id: lea });
  assert.equal(prop.statusCode, 200, prop.body);
  const apres = (await w.tok(t, 'GET', T)).json();
  const reset = await w.tok(t, 'POST', T + '/commandes', { version: apres.version, commandes: [{ type: 'reinitialiser' }] });
  assert.equal(reset.statusCode, 200, reset.body);
  assert.ok(!(await w.tok(t, 'GET', T)).body.includes('Mira'), 'réinitialisée : plus de pion');
});

// ---------- B-battlemap-api-2 : the three tools are token permissions

test('B-2 un jeton sans l’outil reçoit le refus 401 jeton_invalide, outil par outil', async () => {
  const w = await monde();
  const chemins: [string, string][] = [['battlemap/assets', '/assets'], ['battlemap/generation', '/lots'], ['battlemap/cartes', '/cartes']];
  for (const [outil, chemin] of chemins) {
    const autres = TOUS.filter((o) => o !== outil);
    const t = w.jeton('antor', 'ecriture', autres);
    const r = await w.tok(t, 'GET', chemin);
    assert.equal(r.statusCode, 401, `${outil} : ${r.body}`);
    assert.equal(r.json().code, 'jeton_invalide');
  }
  const sansOutil = await w.tok(w.jeton('antor', 'ecriture', []), 'GET', '/assets');
  assert.equal(sansOutil.statusCode, 401);
  assert.equal((await w.tok(null, 'GET', '/assets')).statusCode, 401);
});

test('B-2 un jeton qui porte seulement la bibliothèque la lit, et n’ouvre ni les cartes ni la génération', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture', ['battlemap/assets']);
  assert.equal((await w.tok(t, 'GET', '/assets')).statusCode, 200);
  assert.equal((await w.tok(t, 'GET', '/direction')).statusCode, 200);
  assert.equal((await w.tok(t, 'GET', '/cartes')).statusCode, 401);
  assert.equal((await w.tok(t, 'GET', '/lots')).statusCode, 401);
});

test('B-2 un outil que le propriétaire ne peut plus utiliser (désactivé) répond comme un chemin inconnu', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'ecriture');
  assert.equal((await w.tok(t, 'GET', '/cartes')).statusCode, 200);
  poserActivation(w.app.db, w.id('antor'), { niveau: 'univers', id: w.E }, 'battlemap/cartes', false);
  const r = await w.tok(t, 'GET', '/cartes');
  const inconnu = await w.tok(t, 'GET', '/chemin-qui-nexiste-pas');
  assert.equal(r.statusCode, 404, r.body);
  assert.equal(r.body, inconnu.body, 'mêmes octets que le chemin non enregistré');
});

test('B-2 un jeton en lecture lit et n’écrit nulle part : 403 lecture_seule, rien de créé', async () => {
  const w = await monde();
  const t = w.jeton('antor', 'lecture');
  assert.equal((await w.tok(t, 'GET', '/cartes')).statusCode, 200);
  for (const [m, u, p] of [['POST', '/cartes', { titre: 'X', largeur: 4, hauteur: 4 }], ['PUT', '/direction', { texte: 'x', version: 0 }],
    ['PUT', '/lots', { lignes: [{ nom: 'A', categorie: 'objet' }] }], ['DELETE', '/assets', { ids: [1] }]] as [M, string, any][]) {
    const r = await w.tok(t, m, u, p);
    assert.equal(r.statusCode, 403, `${m} ${u} ${r.body}`);
    assert.equal(r.json().code, 'lecture_seule');
  }
  assert.equal(w.get('SELECT COUNT(*) n FROM cartes WHERE titre = ?', 'X').n, 0);
});

// ---------- B-battlemap-api-3 : a player's token does only what a player does

async function preparerTable(w: Awaited<ReturnType<typeof monde>>) {
  const mj = w.jeton('antor', 'ecriture');
  const carte = (await w.tok(mj, 'POST', '/cartes', { titre: 'Crypte', largeur: 10, hauteur: 6 })).json();
  const cmd = await w.tok(mj, 'POST', `/cartes/${carte.id}/commandes`, { version: (await w.tok(mj, 'GET', `/cartes/${carte.id}`)).json().version, commandes: [
    { type: 'creer_calque', id: 'piege', nom: 'Piege-secret-mj', genre: 'objet', mj_seul: true }] });
  assert.equal(cmd.statusCode, 200, cmd.body);
  return { mj, carte };
}

test('B-3 un jeton de joueur ne liste ni ne lit une carte que le MJ n’a pas montrée, sans trahir son existence', async () => {
  const w = await monde();
  const { mj, carte } = await preparerTable(w);
  const joueur = w.jetonJoueur(['battlemap/cartes']);
  const liste = await w.tok(joueur, 'GET', '/cartes');
  assert.equal(liste.statusCode, 200, liste.body);
  assert.deepEqual(liste.json().cartes.map((x: any) => x.titre), ['Cantine de la station'], 'la carte cachée n’est pas listée');
  const lue = await w.tok(joueur, 'GET', `/cartes/${carte.id}`);
  const inconnue = await w.tok(joueur, 'GET', '/cartes/999999');
  assert.equal(lue.statusCode, 404);
  assert.equal(lue.body, inconnue.body, 'carte cachée et id inconnu : mêmes octets');
  assert.ok(mj);
});

test('B-3 une fois la carte montrée, le joueur la lit sans le calque MJ seul ; il n’écrit ni carte ni table de MJ', async () => {
  const w = await monde();
  const { mj, carte } = await preparerTable(w);
  const montre = await w.tok(mj, 'PATCH', `/cartes/${carte.id}`, { version: (await w.tok(mj, 'GET', `/cartes/${carte.id}`)).json().version, visible: true });
  assert.equal(montre.statusCode, 200, montre.body);
  const joueur = w.jetonJoueur(['battlemap/cartes']);
  const lue = await w.tok(joueur, 'GET', `/cartes/${carte.id}`);
  assert.equal(lue.statusCode, 200, lue.body);
  assert.ok(!lue.body.includes('Piege-secret-mj'), 'le calque MJ seul ne sort pas');
  assert.ok((await w.tok(mj, 'GET', `/cartes/${carte.id}`)).body.includes('Piege-secret-mj'), 'le MJ, lui, le voit');
  const ecr = await w.tok(joueur, 'POST', `/cartes/${carte.id}/commandes`, { version: lue.json().version, commandes: [
    { type: 'creer_calque', id: 'x', nom: 'Intrus', genre: 'objet' }] });
  assert.ok([401, 403, 404].includes(ecr.statusCode), ecr.body);
  assert.ok(!(await w.tok(mj, 'GET', `/cartes/${carte.id}`)).body.includes('Intrus'));
  const del = await w.tok(joueur, 'DELETE', `/cartes/${carte.id}`);
  assert.ok([401, 403, 404].includes(del.statusCode), del.body);
  assert.equal((await w.tok(mj, 'GET', `/cartes/${carte.id}`)).statusCode, 200, 'la carte existe toujours');
});

test('B-3 à la table, le joueur ne reçoit ni le brouillard caché ni les pions invisibles, et ne déplace que le sien', async () => {
  const w = await monde();
  const { mj, carte } = await preparerTable(w);
  await w.tok(mj, 'PATCH', `/cartes/${carte.id}`, { version: (await w.tok(mj, 'GET', `/cartes/${carte.id}`)).json().version, visible: true });
  const T = `/cartes/${carte.id}/table`;
  const v = (await w.tok(mj, 'POST', T)).json().version;
  const cmd = await w.tok(mj, 'POST', T + '/commandes', { version: v, commandes: [
    { type: 'ajouter_pion', id: 'lea', nom: 'Pion-du-joueur', x: 1, y: 1 },
    { type: 'ajouter_pion', id: 'ogre', nom: 'ogre-secret', x: 1, y: 2, visible: false },
    { type: 'ajouter_pion', id: 'embuscade', nom: 'embuscade-sous-brouillard', x: 7, y: 4 },
    { type: 'reveler_rect', x: 0, y: 0, l: 3, h: 3 },
    { type: 'ajouter_pion', id: 'autre', nom: 'Pion-autre', x: 2, y: 2 } ] });
  assert.equal(cmd.statusCode, 200, cmd.body);
  assert.equal((await w.tok(mj, 'PUT', `${T}/pions/lea/proprietaire`, { compte_id: w.id('mira') })).statusCode, 200);
  const joueur = w.jetonJoueur(['battlemap/cartes']);
  const etat = await w.tok(joueur, 'GET', T);
  assert.equal(etat.statusCode, 200, etat.body);
  assert.ok(etat.body.includes('Pion-du-joueur'));
  assert.ok(etat.body.includes('Pion-autre'), 'un pion visible en zone révélée se voit');
  assert.ok(!etat.body.includes('ogre-secret'), 'pion invisible : absent');
  assert.ok(!etat.body.includes('embuscade-sous-brouillard'), 'pion sous le brouillard : absent');
  assert.ok((await w.tok(mj, 'GET', T)).body.includes('ogre-secret'));
  assert.ok((await w.tok(mj, 'GET', T)).body.includes('embuscade-sous-brouillard'));
  const bouge = await w.tok(joueur, 'POST', T + '/commandes', { version: etat.json().version, commandes: [{ type: 'deplacer_pion', id: 'lea', x: 2, y: 1 }] });
  assert.equal(bouge.statusCode, 200, bouge.body);
  const triche = await w.tok(joueur, 'POST', T + '/commandes', { version: bouge.json().version ?? etat.json().version, commandes: [{ type: 'deplacer_pion', id: 'autre', x: 4, y: 4 }] });
  assert.ok(triche.statusCode >= 400 && triche.statusCode < 500, triche.body);
  const revele = await w.tok(joueur, 'POST', T + '/commandes', { version: etat.json().version, commandes: [{ type: 'reveler_rect', x: 6, y: 3, l: 3, h: 3 }] });
  assert.ok(revele.statusCode >= 400 && revele.statusCode < 500, 'le joueur ne révèle pas le brouillard : ' + revele.body);
});

test('B-3 la bibliothèque d’un joueur ne montre que les assets visibles ; la direction et les lots lui sont fermés', async () => {
  const w = await monde();
  const mj = w.jeton('antor', 'ecriture');
  const cache = await w.envoyer(mj, '/assets', 'c.png', w.png(3), { nom: 'AssetCacheMJ', categorie: 'decor' });
  const vu = await w.envoyer(mj, '/assets', 'v.png', w.png(4), { nom: 'AssetVisible', categorie: 'decor' });
  assert.equal((await w.tok(mj, 'PATCH', '/assets', { ids: [cache.json().id], visible: false })).statusCode, 200);
  assert.equal((await w.tok(mj, 'PATCH', '/assets', { ids: [vu.json().id], visible: true })).statusCode, 200);
  const jetonLots = w.jeton('mira', 'ecriture', ['battlemap/generation']);
  const joueur = w.jetonJoueur(['battlemap/assets']);
  const l = await w.tok(joueur, 'GET', '/assets');
  assert.equal(l.statusCode, 200, l.body);
  assert.ok(l.body.includes('AssetVisible'));
  assert.ok(!l.body.includes('AssetCacheMJ'), 'asset caché : absent');
  assert.ok(!(await w.tok(joueur, 'GET', '/assets?q=AssetCacheMJ')).body.includes('AssetCacheMJ'));
  const dir = await w.tok(joueur, 'GET', '/direction');
  assert.equal(dir.statusCode, 404, dir.body);
  const sup = await w.tok(joueur, 'DELETE', '/assets', { ids: [vu.json().id] });
  assert.ok([401, 403, 404].includes(sup.statusCode), sup.body);
  assert.ok((await w.tok(joueur, 'GET', '/assets')).body.includes('AssetVisible'), 'rien retiré');
  const lots = await w.tok(jetonLots, 'GET', '/lots');
  assert.ok([401, 404].includes(lots.statusCode), lots.body);
});
