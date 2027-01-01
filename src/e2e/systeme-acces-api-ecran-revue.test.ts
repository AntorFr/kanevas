// ecrans: systeme-acces-api, systeme, systeme-parametres, systeme-membres
// temoin: systeme-acces-api
// Revue de kanevas-espace-systeme-acces-api-ecran, écrite depuis le critère de la fiche (docs/ecrans.md, E-40) :
// l'adresse à copier et les écritures de scripts d'un système, chaque état et cas de la matrice.
// L'effet côté serveur (qui lit la route, quelles lignes) a sa porte dans src/routes/activite-api-systeme-revue.test.ts ;
// ici, ce que l'utilisateur voit. Les lignes de cas limites (50 lignes, jeton révoqué…) sont semées dans `historique`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import Database from 'better-sqlite3';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-acces-api-ecran : « Accès par API » d’un système (E-40)', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let db: Any;
  let dir = '';
  let mira: Any, lea: Any, admin: Any, antor: Any, teo: Any;
  let uid = 0;
  let sid = 0;
  let espace = 0;
  let sidVide = 0;
  let fid = 0;

  const compte = (nom: string): number => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(nom) as Any).id;
  const semer = (o: { titre?: string; objet?: string; action?: string; jeton?: number | null; fiche?: number | null; cle?: string | null; origine?: string; cree_le?: string; compte?: string }) =>
    db
      .prepare(
        `INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, cree_le)
         VALUES (?, ?, 'k', ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(espace, o.fiche ?? null, o.titre ?? 'Élément', o.objet ?? 'fiche', o.cle ?? null, o.action ?? 'modifiee', compte(o.compte ?? 'mira'), o.jeton ?? null, o.origine ?? 'import', o.cree_le ?? new Date().toISOString()).lastInsertRowid as number;

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'kanevas-e2e-api-'));
    s = await startServer({ DB_PATH: join(dir, 'k.db') });
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    lea = await connecte(browser, s.base, 'Léa');
    mira = await connecte(browser, s.base, 'Mira');
    admin = await connecte(browser, s.base, 'Admin');
    teo = await connecte(browser, s.base, 'Teo');
    for (const c of [antor, lea, mira, admin, teo]) c.page.setDefaultTimeout(30000);
    db = new Database(join(dir, 'k.db'));
    const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
    uid = (await u.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${uid}/membres`, { data: { username: 'lea' } })).status(), 201);
    for (const nom of ['Zeta', 'Vide']) {
      const r = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom } });
      assert.equal(r.status(), 201);
      const id = (await r.json()).id;
      if (nom === 'Zeta') sid = id;
      else sidVide = id;
      assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${id}/membres`, { data: { username: 'mira' } })).status(), 201);
    }
    espace = (db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sid) as Any).id;
    const f = await mira.ctx.request.post(`/api/systemes/${sid}/fiches`, { data: { type: 'objet', titre: 'Épée d’aube' } });
    fid = (await f.json()).id;
    // the writes of the screen origin must not show in the panel
    db.prepare("DELETE FROM historique WHERE univers_id = ?").run(espace);
  }, { timeout: 180000 });
  after(async () => {
    db?.close();
    await browser?.close();
    s?.stop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
  const panneau = (p: Any) => p.locator('section.bloc-ecritures');
  async function va(p: Any, adresse: string): Promise<void> {
    await p.goto(adresse);
    await attendre(p);
  }

  it('système sans écriture : texte vide, adresse, introduction et lien « Mes jetons d’API » ; l’entrée est la dernière de « Système de jeu »', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await va(p, `/systemes/${sidVide}/acces-api`);
    await p.getByText('Aucune écriture de script ces 90 derniers jours.').waitFor();
    await p.getByRole('heading', { level: 2, name: 'Accès par API' }).waitFor();
    const corps = await p.locator('body').innerText();
    assert.ok(corps.includes(`${s.base}/api/v1/systemes/${sidVide}`), 'l’adresse porte l’id du système');
    assert.match(corps, /Un jeton permet à un script d’écrire dans ce système avec vos droits, par l’API\./);
    assert.equal(await p.getByRole('link', { name: 'Mes jetons d’API' }).getAttribute('href'), '/compte/jetons');
    assert.equal(await p.getByText(/Les 50 écritures/).count(), 0);
    const entrees = await barre(p).locator('a').allInnerTexts();
    const i = entrees.findIndex((t: string) => /Accès par API/.test(t));
    assert.ok(i > 0 && i === entrees.length - 1, `dernière entrée : ${entrees.join(' | ')}`);
    assert.ok(entrees.findIndex((t: string) => /Paramètres/.test(t)) < i);
    assert.equal(await barre(p).getByRole('link', { name: 'Accès par API' }).getAttribute('aria-current'), 'page');
    await p.screenshot({ path: '/tmp/kanevas-acces-api-vide.png' });
  });

  it('une vraie écriture de script : la ligne montre l’auteur via le jeton, l’origine, l’élément en lien et « Section « … » réécrite »', { timeout: 120000 }, async () => {
    const t = await mira.ctx.request.post('/api/compte/jetons', {
      data: { nom: 'script-forge', dureeJours: 30, contenu: true, acces: { tous: true, niveauTous: 'lecture' }, systemes: [{ id: sid, niveau: 'ecriture' }] },
    });
    assert.equal(t.status(), 201);
    const valeur = (await t.json()).valeur as string;
    const h = { authorization: `Bearer ${valeur}` };
    const c = await fetch(`${s.base}/api/v1/systemes/${sid}/fiches`, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'objet', titre: 'Pistolet' }) });
    assert.equal(c.status, 201);
    const pid = (await c.json()).id;
    const w = await fetch(`${s.base}/api/v1/systemes/${sid}/fiches/${pid}/sections/desc`, { method: 'PUT', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ titre: 'Description', contenu: 'x', joueursLisent: true }) });
    assert.equal(w.status, 200);
    const p: Any = mira.page;
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Section « Description » réécrite').first().waitFor();
    const ligne = panneau(p).locator('li.ligne-historique').first();
    const t1 = await ligne.innerText();
    assert.match(t1, /mira/i);
    assert.match(t1, /via script-forge/);
    assert.doesNotMatch(t1, /révoqué/);
    assert.match(t1, /import/);
    assert.equal(await ligne.getByRole('link', { name: 'Pistolet' }).getAttribute('href'), `/systemes/${sid}/fiches/${pid}`);
    assert.equal(await ligne.locator('a.ligne-historique-detail').count(), 0, 'pas de lien de détail : un <span>');
    assert.equal(await ligne.locator('span.ligne-historique-detail').count(), 1);
    assert.equal(await panneau(p).locator('li.ligne-historique').count() >= 2, true);
    await p.screenshot({ path: '/tmp/kanevas-acces-api-ligne.png' });
    // the screen's own write (Mira's fiche « Épée d’aube » by session) is no script write
    assert.equal(await p.getByText('Épée d’aube').count(), 0);
  });

  it('jeton révoqué, ligne sans jeton, élément supprimé, noms longs tronqués avec title, ?mode=joueur porté dans les liens', { timeout: 120000 }, async () => {
    const tokenId = (db.prepare("SELECT id FROM jetons_api WHERE nom = 'script-forge'").get() as Any).id;
    const long = 'Jeton-au-nom-excessivement-long-'.repeat(2).trim();
    const titreLong = 'Un titre d’élément bien trop long pour tenir sur la ligne '.repeat(3).trim();
    db.prepare("INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, revoque_le, expire_le) SELECT compte_id, ?, 'zz' || id, cree_le, ?, expire_le FROM jetons_api WHERE id = ?").run(long, new Date().toISOString(), tokenId);
    const revoque = (db.prepare('SELECT id FROM jetons_api WHERE nom = ?').get(long) as Any).id;
    semer({ titre: titreLong, fiche: fid, jeton: revoque, action: 'creee', objet: 'fiche' });
    semer({ titre: 'Sans jeton', fiche: fid, jeton: null, objet: 'entete', origine: 'mcp' });
    semer({ titre: 'Fiche disparue', fiche: null, jeton: tokenId, objet: 'fiche', action: 'supprimee' });
    const p: Any = mira.page;
    await va(p, `/systemes/${sid}/acces-api?mode=joueur`);
    await p.getByText('Fiche supprimée').waitFor();
    const lignes = panneau(p).locator('li.ligne-historique');
    const texte = async (sous: string) => (await lignes.filter({ hasText: sous }).first().innerText()).replace(/\s+/g, ' ');
    const rev = await texte('Jeton-au-nom');
    assert.match(rev, /\(révoqué\)/);
    assert.equal(await lignes.filter({ hasText: 'Jeton-au-nom' }).first().locator('.ligne-historique-via').getAttribute('title'), `via ${long} (révoqué)`);
    const lien = lignes.filter({ hasText: 'Jeton-au-nom' }).first().locator('a.ligne-historique-fiche');
    assert.equal(await lien.getAttribute('title'), titreLong);
    assert.equal(await lien.getAttribute('href'), `/systemes/${sid}/fiches/${fid}?mode=joueur`);
    const trop = await lien.evaluate((e: Any) => e.scrollWidth > e.clientWidth);
    assert.equal(trop, true, 'le titre long est coupé (ellipse)');
    const sans = await texte('Sans jeton');
    assert.doesNotMatch(sans, /via/);
    assert.match(sans, /mcp/);
    const sup = lignes.filter({ hasText: 'Fiche disparue' }).first();
    assert.equal(await sup.locator('a.ligne-historique-fiche').count(), 0, 'élément supprimé : du texte');
    assert.match((await sup.innerText()).replace(/\s+/g, ' '), /Fiche disparue supprimée/);
    assert.match(await sup.innerText(), /via script-forge/);
    assert.equal(await barre(p).getByRole('link', { name: 'Accès par API' }).getAttribute('href'), `/systemes/${sid}/acces-api?mode=joueur`);
    assert.equal(await p.getByText('Page introuvable.').count(), 0, 'le MJ du système garde la page en ?mode=joueur');
    // same-day lines come newest first
    const noms = await lignes.allInnerTexts();
    assert.ok(noms[0]!.includes('Fiche disparue') || noms[0]!.includes('Sans jeton'), 'les plus récentes d’abord');
    await p.screenshot({ path: '/tmp/kanevas-acces-api-cas.png' });
  });

  it('à 760 px et moins chaque ligne est un bloc empilé ; les blocs font 760 px au plus', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await p.setViewportSize({ width: 1280, height: 900 });
    await va(p, `/systemes/${sid}/acces-api`);
    await panneau(p).locator('li.ligne-historique').first().waitFor();
    const large = await p.evaluate(() => ({
      panneau: document.querySelector('section.bloc-ecritures')!.getBoundingClientRect().width,
      adresse: document.querySelector('.page-acces-api .adresse')!.getBoundingClientRect().width,
      dir: getComputedStyle(document.querySelector('li.ligne-historique')!).flexDirection,
    }));
    assert.ok(large.panneau <= 760.5 && large.panneau > 500, `panneau ${large.panneau}`);
    assert.ok(large.adresse <= 760.5, `adresse ${large.adresse}`);
    assert.equal(large.dir, 'row');
    await p.setViewportSize({ width: 390, height: 800 });
    await p.waitForFunction("getComputedStyle(document.querySelector('li.ligne-historique')).flexDirection === 'column'");
    const etroit = await p.evaluate(() => ({
      dir: getComputedStyle(document.querySelector('li.ligne-historique')!).flexDirection,
      debord: document.documentElement.scrollWidth > window.innerWidth,
    }));
    assert.equal(etroit.dir, 'column');
    assert.equal(etroit.debord, false, 'pas de défilement horizontal à 390 px');
    await p.screenshot({ path: '/tmp/kanevas-acces-api-390.png' });
    await p.setViewportSize({ width: 1280, height: 800 });
  });

  it('pied « Les 50 écritures les plus récentes sur 90 jours. » à 50 lignes exactement, pas à 49, pas à 51 lignes affichées en plus de 50', { timeout: 180000 }, async () => {
    const p: Any = mira.page;
    db.prepare('DELETE FROM historique WHERE univers_id = ?').run(espace);
    // chronological, as the real table is: the oldest written first
    for (let i = 49; i >= 1; i--) semer({ titre: `Elt ${i}`, cree_le: new Date(Date.now() - i * 1000).toISOString() });
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Elt 1', { exact: true }).waitFor();
    assert.equal(await panneau(p).locator('li.ligne-historique').count(), 49);
    assert.equal(await p.getByText(/Les 50 écritures les plus récentes/).count(), 0, 'pas de pied à 49');
    semer({ titre: 'Elt 0' });
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Elt 0', { exact: true }).waitFor();
    assert.equal(await panneau(p).locator('li.ligne-historique').count(), 50);
    await p.getByText('Les 50 écritures les plus récentes sur 90 jours.').waitFor();
    assert.equal(await p.getByRole('button', { name: /Charger la suite/ }).count(), 0);
    semer({ titre: 'Elt neuf' });
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Elt neuf', { exact: true }).waitFor();
    assert.equal(await panneau(p).locator('li.ligne-historique').count(), 50, 'jamais plus de 50 lignes');
    assert.equal(await p.getByText('Elt 49', { exact: true }).count(), 0, 'la plus ancienne sort');
    await p.screenshot({ path: '/tmp/kanevas-acces-api-50.png' });
  });

  it('copie impossible : l’adresse est sélectionnée et « Copie impossible. Sélectionnez l’adresse. » s’affiche ; une copie réussie confirme', { timeout: 120000 }, async () => {
    const ctx = await browser.newContext({ baseURL: s.base });
    const p: Any = await ctx.newPage();
    await p.addInitScript(
      "window.__copie = 'rejet'; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => (window.__copie === 'rejet' ? Promise.reject(new Error('refus')) : Promise.resolve()) } });",
    );
    await p.goto('/connexion-bouchon');
    await p.getByRole('button', { name: /^Se connecter en tant que Mira$/i }).click();
    await attendre(p);
    await va(p, `/systemes/${sidVide}/acces-api`);
    await p.getByRole('button', { name: 'Copier' }).click();
    await p.getByText('Copie impossible. Sélectionnez l’adresse.').waitFor();
    const selection = await p.evaluate(() => String(window.getSelection()));
    assert.ok(selection.includes(`/api/v1/systemes/${sidVide}`), `sélection : « ${selection} »`);
    await p.evaluate("window.__copie = 'ok'");
    await p.getByRole('button', { name: 'Copier' }).click();
    await p.getByText('Adresse copiée.').waitFor();
    assert.equal(await p.getByText('Copie impossible. Sélectionnez l’adresse.').count(), 0, 'la copie réussie efface la note');
    await ctx.close();
  });

  it('erreur de lecture : « Impossible de charger les écritures de scripts. » avec « Réessayer » actif, l’adresse reste ; Réessayer relit', { timeout: 120000 }, async () => {
    const ctx = await browser.newContext({ baseURL: s.base });
    const p: Any = await ctx.newPage();
    await p.goto('/connexion-bouchon');
    await p.getByRole('button', { name: /^Se connecter en tant que Mira$/i }).click();
    await attendre(p);
    let casse = true;
    await p.route('**/activite-api', (r: Any) => (casse ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"x"}' }) : r.continue()));
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Impossible de charger les écritures de scripts.').waitFor();
    assert.equal(await p.getByRole('button', { name: 'Réessayer' }).isDisabled(), false);
    assert.ok((await p.locator('body').innerText()).includes(`/api/v1/systemes/${sid}`), 'l’adresse reste');
    casse = false;
    await p.getByRole('button', { name: 'Réessayer' }).click();
    await p.getByText('Elt 0', { exact: true }).waitFor();
    assert.equal(await p.getByText('Impossible de charger les écritures de scripts.').count(), 0);
    await ctx.close();
  });

  it('premier chargement : l’adresse et les squelettes d’abord ; connexion perdue pendant ce chargement → bannière, texte d’erreur, « Réessayer » désactivé, adresse conservée', { timeout: 120000 }, async () => {
    const ctx = await browser.newContext({ baseURL: s.base });
    const p: Any = await ctx.newPage();
    await p.goto('/connexion-bouchon');
    await p.getByRole('button', { name: /^Se connecter en tant que Mira$/i }).click();
    await attendre(p);
    let tenue: Any = null;
    await p.route('**/activite-api', (r: Any) => {
      tenue = r;
    });
    await p.goto(`/systemes/${sid}/acces-api`);
    await p.getByText('Chargement des écritures de scripts…').waitFor();
    assert.ok((await p.locator('body').innerText()).includes(`/api/v1/systemes/${sid}`), 'l’adresse est déjà là');
    await ctx.setOffline(true);
    await p.evaluate(() => window.dispatchEvent(new Event('offline')));
    await p.getByText(/Connexion perdue\./).first().waitFor();
    await p.getByText('Impossible de charger les écritures de scripts.').waitFor();
    assert.equal(await p.getByText('Chargement des écritures de scripts…').count(), 0, 'les squelettes ne restent pas');
    assert.equal(await p.getByRole('button', { name: 'Réessayer' }).isDisabled(), true);
    assert.ok((await p.locator('body').innerText()).includes(`/api/v1/systemes/${sid}`));
    await p.screenshot({ path: '/tmp/kanevas-acces-api-hors-ligne-premier.png' });
    tenue?.abort();
    await ctx.close();
  });

  it('connexion perdue après la lecture : la bannière s’affiche et les lignes lues restent', { timeout: 120000 }, async () => {
    const ctx = await browser.newContext({ baseURL: s.base });
    const p: Any = await ctx.newPage();
    await p.goto('/connexion-bouchon');
    await p.getByRole('button', { name: /^Se connecter en tant que Mira$/i }).click();
    await attendre(p);
    await va(p, `/systemes/${sid}/acces-api`);
    await p.getByText('Elt 0', { exact: true }).waitFor();
    await ctx.setOffline(true);
    await p.evaluate(() => window.dispatchEvent(new Event('offline')));
    await p.getByText(/Connexion perdue\./).first().waitFor();
    assert.equal(await panneau(p).locator('li.ligne-historique').count(), 50, 'les lignes lues restent');
    await p.screenshot({ path: '/tmp/kanevas-acces-api-hors-ligne.png' });
    await ctx.close();
  });

  it('droit perdu en cours de page : la relecture répond introuvable, « Page introuvable. » remplace la page en place', { timeout: 120000 }, async () => {
    const ctx = await browser.newContext({ baseURL: s.base });
    const p: Any = await ctx.newPage();
    await p.goto('/connexion-bouchon');
    await p.getByRole('button', { name: /^Se connecter en tant que Mira$/i }).click();
    await attendre(p);
    let casse = true;
    await p.route('**/activite-api', (r: Any) => (casse ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"x"}' }) : r.continue()));
    await va(p, `/systemes/${sidVide}/acces-api`);
    await p.getByText('Impossible de charger les écritures de scripts.').waitFor();
    const url = p.url();
    casse = false;
    const miraId = compte('mira');
    assert.equal((await admin.ctx.request.delete(`/api/instance/systemes/${sidVide}/membres/${miraId}`)).status(), 204);
    await p.getByRole('button', { name: 'Réessayer' }).click();
    await p.getByText('Page introuvable.').waitFor();
    assert.equal(p.url(), url, 'en place : l’adresse ne bouge pas');
    assert.equal(await p.getByRole('heading', { name: 'Accès par API' }).count(), 0);
    await ctx.close();
  });

  it('lecteur (Léa), compte étranger (Teo) et admin sans rôle : pas d’entrée dans la barre, « Page introuvable. » à l’adresse ; l’admin aussi MJ la voit', { timeout: 120000 }, async () => {
    for (const [nom, c] of [['Léa', lea], ['Teo', teo], ['Admin', admin]] as const) {
      const p: Any = c.page;
      await va(p, `/systemes/${sid}/acces-api`);
      await p.getByText('Page introuvable.').waitFor();
      assert.equal(await barre(p).getByRole('link', { name: 'Accès par API' }).count(), 0, nom);
      assert.equal(await p.getByRole('heading', { name: 'Écritures de scripts' }).count(), 0, nom);
    }
    // the reader's bar has no greyed entry either
    await va(lea.page, `/systemes/${sid}`);
    assert.doesNotMatch(await barre(lea.page).innerText(), /Accès par API/);
    // Antor (GM of the universe, not of the system) is a reader of the system
    await va(antor.page, `/systemes/${sid}/acces-api`);
    await antor.page.getByText('Page introuvable.').waitFor();
    // an admin who is also GM of the system sees the entry and the page
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'admin' } })).status(), 201);
    await va(admin.page, `/systemes/${sid}/acces-api`);
    await admin.page.getByRole('heading', { name: 'Écritures de scripts' }).waitFor();
    await barre(admin.page).getByRole('link', { name: 'Accès par API' }).waitFor();
  });
});
