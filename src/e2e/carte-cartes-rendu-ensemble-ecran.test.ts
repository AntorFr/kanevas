// ecrans: cartes, systeme
// Ensemble test of kanevas-navigation-univers-cartes-rendu (E-21, E-23, B-163, B-166, B-168, B-169, B-174, P-43, P-46). Expectations come
// from the feature's exit criterion and the product documentation, not from the code. Real server in stub mode, real SQLite, real
// Chromium, the trial galaxy. Screenshots go to /tmp/cap-ensemble-cartes-rendu (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import { attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-ensemble-cartes-rendu';
const FICHE = 'La balise des Marches';
const BANDEAU = 'Mode Joueur : vous voyez ce que voit un joueur.';

async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}
// The frame's buttons follow the map's state by one render: a read right after a gesture waits for the wanted value.
async function devient(lire: () => Promise<unknown>, voulu: unknown, quoi?: string): Promise<void> {
  const fin = Date.now() + 8000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, quoi);
}

describe('E-21 et E-23 en surface : critère de la tranche cartes-rendu', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbChemin = '';
  let univers = 0;
  let gid = 0;
  const galaxie = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const interieur = () => `${galaxie()}/interieur/3/2`;

  async function ouvrir(compte: string, adresse: string, largeur = 1280, avant?: (page: Any) => Promise<void>) {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: 900 });
    c.page.setDefaultTimeout(20000);
    await avant?.(c.page);
    await c.page.goto(adresse);
    await carte(c.page, adresse.includes('/interieur/'));
    return c;
  }
  async function carte(page: Any, dedans = false) {
    if (dedans) await page.locator('.cs-corps').first().waitFor();
    else await page.locator('g.gx-systeme').first().waitFor({ state: 'attached' });
    await page.locator('.commandes').waitFor();
    await poser(page);
  }
  const commandes = (page: Any) => page.locator('.commandes');
  const bouton = (page: Any, name: string) => commandes(page).getByRole('button', { name, exact: true });
  const segment = (page: Any, name: string) => page.getByRole('radio', { name, exact: true });
  const modes = (page: Any) => page.getByRole('radiogroup', { name: /^Mode de l.outil$/ });
  const param = (page: Any) => new URL(page.url()).searchParams.get('mode');
  const etoile = (page: Any, nom: string) => page.locator('svg').getByRole('button', { name: nom, exact: true }).locator('.gx-point');
  const boite = async (l: Any) => { const b = await l.boundingBox(); assert.ok(b, 'visible'); return b as { x: number; y: number; width: number; height: number }; };
  const milieu = async (l: Any) => { const b = await boite(l); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
  const vue = async (page: Any) => { await poser(page); return [await milieu(etoile(page, 'Port-Sel')), await milieu(etoile(page, 'Hesper'))]; };
  const memeVue = (obtenu: number[][], attendu: number[][], quoi: string) => obtenu.forEach((p, i) => {
    assert.ok(Math.abs(p[0]! - attendu[i]![0]!) <= 3 && Math.abs(p[1]! - attendu[i]![1]!) <= 3, `${quoi} : ${JSON.stringify(obtenu)} au lieu de ${JSON.stringify(attendu)}`);
  });
  async function bouger(page: Any) {
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await poser(page);
    await page.mouse.move(500, 700); await page.mouse.down(); await page.mouse.move(540, 670, { steps: 8 }); await page.mouse.up();
    await poser(page);
  }
  const lignes = async (page: Any): Promise<string[]> => {
    await bouton(page, 'Commandes').click();
    await page.getByRole('menu').waitFor();
    const t = (await page.getByRole('menu').innerText()).split('\n').map((s: string) => s.trim()).filter(Boolean);
    await page.keyboard.press('Escape');
    await page.getByRole('menu').waitFor({ state: 'detached' });
    return t;
  };
  /** `/`, the sheet beside, then « Ouvrir la fiche »; ends on the whole sheet with its readable address. */
  async function versLaFiche(page: Any, aCote?: () => Promise<void>, mj = true) {
    const avant = page.url();
    await page.locator('body').press('/');
    const dialogue = page.getByRole('dialog', { name: 'Ouvrir…' });
    await dialogue.waitFor();
    await page.keyboard.type(FICHE);
    await dialogue.getByRole('option', { name: new RegExp(`^${FICHE}`) }).first().click();
    const ouvrirLa = page.getByRole('button', { name: 'Ouvrir la fiche', exact: true });
    await ouvrirLa.waitFor();
    await page.getByText('Ici veille la balise.').waitFor();
    assert.equal(page.url(), avant, 'la fiche s’ouvre à côté, sans changer de page');
    await aCote?.();
    await ouvrirLa.click();
    await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor();
    // The GM's sheet rewrites its address to the readable one; going back before that would rewrite the map's entry.
    if (mj) await page.waitForURL((u: URL) => !/\/fiche\/\d+$/.test(u.pathname));
  }
  /** The map covers the whole window and no top bar, breadcrumb or page heading is drawn. */
  async function toutLEcran(page: Any, largeur: number) {
    const max = await page.evaluate(() => {
      let l = 0, h = 0;
      for (const e of Array.from(document.querySelectorAll('svg, canvas'))) {
        const b = e.getBoundingClientRect();
        if (b.x <= 1 && b.y <= 1 && b.width * b.height > l * h) { l = b.width; h = b.height; }
      }
      return [Math.round(l), Math.round(h), document.documentElement.scrollWidth, document.documentElement.scrollHeight];
    });
    assert.deepEqual(max, [largeur, 900, largeur, 900], `${largeur}px : la carte remplit la fenêtre, sans défilement`);
    assert.equal(await page.getByRole('navigation', { name: /Ariane/i }).count(), 0, 'pas de fil d’Ariane');
    assert.equal(await page.locator('#pied-cadre').count(), 1, 'la place de la barre des sons reste au pied du cadre');
  }
  async function ordreCommandes(page: Any, noms: Any[]) {
    const x: number[] = [];
    for (const l of noms) x.push((await boite(l)).x);
    assert.deepEqual(x, [...x].sort((a, b) => a - b), `ordre des commandes : ${JSON.stringify(x)}`);
  }

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ecr-')), 'k.db');
    dbChemin = dbPath;
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const f = (await (await a.page.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: FICHE } })).json()) as Any;
    const s = (await (await a.page.request.post(`/api/univers/${univers}/fiches/${f.id}/sections`, { data: { titre: 'Présentation', contenu: 'Ici veille la balise.' } })).json()) as Any;
    await a.page.request.patch(`/api/univers/${univers}/fiches/${f.id}/sections/${s.id}`, { data: { joueursLisent: true } });
    await a.ctx.close();
    // A system with bodies (the trial galaxy's own are empty inside).
    const db = new Database(dbPath);
    try {
      const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'ecr-sys','Balise',3,2,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers).lastInsertRowid;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      ast.run(id, 'a', 'planete', null, 0, 'tellurique', 'Alpha', 1, 2, 0.3);
      ast.run(id, 'b', 'planete', null, 0, 'tellurique', 'Bravo', 3, 7, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-21, MJ à 1280 px : tout l’écran, la pastille en haut à gauche, les commandes en haut à droite dans l’ordre', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await toutLEcran(page, 1280);
    const pastille = await boite(page.getByRole('link', { name: 'Cartes', exact: true }));
    assert.ok(pastille.x < 320 && pastille.y < 70, `pastille en haut à gauche : ${JSON.stringify(pastille)}`);
    assert.equal(await page.getByText("Galaxie d'essai").first().isVisible(), true, 'le titre de la galaxie est dans la pastille');
    const m = await boite(modes(page));
    assert.ok(m.x > 500 && m.y < 70, `« Explorer | Éditer » en haut à droite : ${JSON.stringify(m)}`);
    assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts().then((t: string[]) => t.map((s) => s.trim())), ['Explorer', 'Éditer']);
    await devient(() => segment(page, 'Explorer').getAttribute('aria-checked'), 'true');
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'false');
    await ordreCommandes(page, [modes(page), page.getByRole('radio', { name: /Joueur/ }), bouton(page, 'Voyage'), bouton(page, 'Plein écran'), page.locator('#assistant-bouton')]);
    const fin = await boite(page.locator('#assistant-bouton'));
    assert.ok(1280 - (fin.x + fin.width) <= 24 && fin.y < 70, `l’assistant ferme la rangée en haut à droite : ${JSON.stringify(fin)}`);
    assert.equal(await page.evaluate(() => document.getElementById('assistant-bouton')?.previousElementSibling?.getAttribute('aria-label')), 'Plein écran', '« Plein écran » juste avant l’assistant');
    await ctx.close();
  });

  it('E-21 : « Éditer » bascule sur place, sans saut de vue ni entrée d’historique ; « Voyage » s’enfonce et se relâche', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await bouger(page);
    const laissee = await vue(page);
    const historique = await page.evaluate(() => history.length);
    await page.evaluate(() => { (window as unknown as { marque: Element | null }).marque = document.querySelector('g.gx-systeme'); });
    await segment(page, 'Éditer').click();
    await page.getByRole('button', { name: 'Placer un système' }).waitFor();
    memeVue(await vue(page), laissee, 'en « Éditer »');
    assert.equal(param(page), 'edition');
    assert.equal(await page.evaluate(() => history.length), historique, 'pas d’entrée d’historique');
    assert.equal(await page.evaluate(() => (window as unknown as { marque: Element | null }).marque?.isConnected), true, 'la même carte, pas remontée');
    assert.equal(await bouton(page, 'Voyage').count(), 0, '« Voyage » est une commande d’« Explorer »');
    const menu = await lignes(page);
    for (const l of ['Renommer', 'Graine…', 'Réglages du générateur…', 'Supprimer la galaxie…']) assert.ok(menu.includes(l), `« ${l} » dans « Commandes » : ${menu}`);

    // A dialog puts the mode control out of reach.
    await bouton(page, 'Commandes').click();
    await page.getByRole('menuitem', { name: 'Graine…' }).click();
    await page.getByRole('dialog').waitFor();
    const e = await milieu(page.locator('.commandes [role="radio"]').first());
    assert.equal(await page.evaluate(([x, y]: number[]) => document.elementFromPoint(x!, y!)?.closest('[role="radio"]') ?? null, e), null, 'le contrôle est hors d’atteinte sous la boîte');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });

    await segment(page, 'Explorer').click();
    await page.getByRole('button', { name: 'Placer un système' }).waitFor({ state: 'detached' });
    assert.ok([null, 'consulter'].includes(param(page)), `« Explorer » rend Consulter : ${param(page)}`);
    await bouton(page, 'Voyage').click();
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'true');
    assert.equal(param(page), 'voyage');
    await page.getByRole('button', { name: 'Calculer' }).waitFor();
    assert.equal(await segment(page, 'Explorer').getAttribute('aria-checked'), 'true', '« Voyage » reste dans « Explorer »');
    await bouton(page, 'Voyage').click();
    await page.getByRole('button', { name: 'Calculer' }).waitFor({ state: 'detached' });
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'false');
    memeVue(await vue(page), laissee, 'après les bascules');
    await ctx.close();
  });

  it('la joueuse a un seul mode : pas de contrôle, « ?mode=edition » donne Explorer, « Voyage » reste à elle', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await ouvrir('Léa', `${adresse()}?mode=edition`);
      await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'false');
      assert.equal(await modes(page).count(), 0, 'aucun contrôle de mode');
      assert.equal(await page.getByRole('radio', { name: /^(Explorer|Éditer)$/ }).count(), 0);
      assert.equal(await page.getByRole('button', { name: /^(Placer un système|Tracer une route|Dessiner une zone|Déplacer)/ }).count(), 0, 'aucun geste d’écriture');
      const menu = (await bouton(page, 'Commandes').count()) ? await lignes(page) : [];
      for (const l of menu) assert.doesNotMatch(l, /Renommer|Supprimer|Ajouter|Ancrer|Graine|Rayon de transition|Cacher|Rendre visible|Éditer/);
      await bouton(page, 'Voyage').click();
      await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'true');
      await ctx.close();
    }
  });

  it('le MJ : « ?mode=voyage » ouvre Voyage enfoncé, « ?mode=joueur » se lit Explorer, le mode Joueur retire le contrôle', async () => {
    const v = await ouvrir('Antor', `${galaxie()}?mode=voyage`);
    await devient(() => bouton(v.page, 'Voyage').getAttribute('aria-pressed'), 'true');
    await devient(() => segment(v.page, 'Explorer').getAttribute('aria-checked'), 'true');
    await v.ctx.close();
    const { page, ctx } = await ouvrir('Antor', `${galaxie()}?mode=joueur`);
    await devient(() => segment(page, 'Explorer').getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByText(BANDEAU).count(), 0, '« ?mode=joueur » n’est pas le mode Joueur sur ces cartes');
    await segment(page, 'Éditer').click();
    await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true');
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText(BANDEAU).waitFor();
    await modes(page).waitFor({ state: 'detached' });
    await devient(() => page.getByRole('button', { name: 'Placer un système' }).count(), 0, 'en mode Joueur, aucun geste d’écriture');
    assert.notEqual(param(page), 'joueur', 'le mode Joueur ne s’écrit pas dans l’adresse');
    await ctx.close();
  });

  it('un clic sur un système ouvre son panneau sans « Fiche », sans quitter la carte', async () => {
    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await ouvrir(compte, galaxie());
      const avant = page.url();
      await etoile(page, 'Port-Sel').click();
      await page.getByRole('heading', { name: 'Port-Sel', exact: true }).waitFor();
      await poser(page);
      assert.equal(await page.getByRole('button', { name: 'Fiche', exact: true }).count(), 0, `${compte} : pas de « Fiche »`);
      assert.equal(await page.getByRole('link', { name: 'Fiche', exact: true }).count(), 0);
      assert.equal(new URL(page.url()).pathname, new URL(avant).pathname, 'on reste sur la carte');
      await ctx.close();
    }
  });

  it('sur la carte d’un système, un clic sur un corps ouvre son panneau sans « Fiche », sans quitter la carte', async () => {
    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await ouvrir(compte, interieur());
      await page.locator('.cs-corps[data-cle="b"]').click();
      await page.getByRole('complementary').getByRole('heading', { name: 'Bravo', exact: true }).waitFor();
      await poser(page);
      assert.equal(await page.getByRole('button', { name: 'Fiche', exact: true }).count(), 0, `${compte} : pas de « Fiche »`);
      assert.equal(await page.getByRole('link', { name: 'Fiche', exact: true }).count(), 0);
      assert.ok(new URL(page.url()).pathname.endsWith('/interieur/3/2'), 'on reste sur la carte');
      await ctx.close();
    }
  });

  it('E-21 en « Éditer » : « / » ouvre la fiche à côté, « Retour à la galaxie » rend la vue et le mode, le retour du navigateur aussi', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await segment(page, 'Éditer').click();
    await page.getByRole('button', { name: 'Placer un système' }).waitFor();
    await bouger(page);
    const laissee = await vue(page);
    for (const quoi of ['bouton', 'navigateur']) {
      await versLaFiche(page, async () => memeVue(await vue(page), laissee, 'la carte ne bouge pas sous la fiche'));
      if (quoi === 'bouton') await page.getByRole('button', { name: 'Retour à la galaxie', exact: true }).click();
      else await page.goBack();
      await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}`));
      await carte(page);
      await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true', quoi);
      assert.equal(param(page), 'edition', quoi);
      memeVue(await vue(page), laissee, quoi);
      assert.equal(await page.getByRole('button', { name: 'Ouvrir la fiche', exact: true }).count(), 0, `${quoi} : panneau de fiche fermé`);
    }
    await ctx.close();
  });

  it('la joueuse revient de la fiche sur la galaxie avec « Voyage » enfoncé et la même vue', async () => {
    const { page, ctx } = await ouvrir('Léa', galaxie());
    await bouton(page, 'Voyage').click();
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'true');
    await bouger(page);
    const laissee = await vue(page);
    await versLaFiche(page, undefined, false);
    await page.getByRole('button', { name: 'Retour à la galaxie', exact: true }).click();
    await carte(page);
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'true');
    assert.equal(await modes(page).count(), 0);
    memeVue(await vue(page), laissee, 'retour de la joueuse');
    await ctx.close();
  });

  it('E-23, MJ : en surface, « Contenu » et « Plein écran » à leur place, « Éditer » sur place, la fiche à côté puis « Retour à la carte du système »', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    await toutLEcran(page, 1280);
    await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
    await devient(() => bouton(page, 'Contenu').getAttribute('aria-pressed'), 'true');
    await ordreCommandes(page, [modes(page), page.getByRole('radio', { name: /Joueur/ }), bouton(page, 'Voyage'), bouton(page, 'Contenu'), bouton(page, 'Plein écran'), page.locator('#assistant-bouton')]);
    const corps = page.locator('.cs-corps').first();
    const laissee = await milieu(corps);
    await segment(page, 'Éditer').click();
    await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true');
    await poser(page);
    assert.deepEqual(await milieu(corps), laissee, 'pas de saut de vue');
    const menu = await lignes(page);
    for (const l of ['Ajouter un astre…', 'Ajouter une zone…', 'Ajouter un élément…', 'Rayon de transition…']) assert.ok(menu.includes(l), `« ${l} » dans « Commandes » : ${menu}`);
    await versLaFiche(page);
    await page.getByRole('button', { name: 'Retour à la carte du système', exact: true }).click();
    await page.waitForURL((u: URL) => u.pathname.endsWith('/interieur/3/2'));
    await carte(page, true);
    await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true');
    await devient(() => milieu(page.locator('.cs-corps').first()), laissee, 'même vue');
    await ctx.close();
  });

  it('« Plein écran » prend le cadre entier, pastille, commandes et panneau compris, puis rend le focus au bouton', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await ouvrir('Léa', adresse());
      const dedans = adresse === interieur;
      if (!dedans) { await etoile(page, 'Port-Sel').click(); await page.getByRole('heading', { name: 'Port-Sel', exact: true }).waitFor(); }
      else await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
      await bouton(page, 'Plein écran').click();
      await page.waitForFunction(() => document.fullscreenElement !== null);
      await devient(() => page.evaluate(() => {
        const f = document.fullscreenElement!;
        return ['.commandes', '.panneau-lateral', '#assistant-bouton'].map((s) => f.querySelector(s) !== null);
      }), [true, true, true]);
      assert.equal(await page.evaluate(() => document.fullscreenElement!.textContent!.includes('Cartes')), true, 'la pastille aussi');
      await bouton(page, 'Quitter le plein écran').click();
      await page.waitForFunction(() => document.fullscreenElement === null);
      await devient(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Plein écran');
      await ctx.close();
    }
  });

  it('sans plein écran dans le navigateur la commande est absente ; une demande refusée se quitte comme un plein écran', async () => {
    const sans = await ouvrir('Léa', galaxie(), 1280, (p) => p.addInitScript("Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get: () => false })"));
    await devient(() => bouton(sans.page, 'Voyage').count(), 1);
    assert.equal(await sans.page.getByRole('button', { name: 'Plein écran', exact: true }).count(), 0);
    await sans.ctx.close();
    const { page, ctx } = await ouvrir('Léa', galaxie(), 1280, (p) => p.addInitScript("Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('refused'))"));
    await bouton(page, 'Plein écran').click();
    await devient(() => bouton(page, 'Quitter le plein écran').count(), 1);
    await toutLEcran(page, 1280);
    await bouton(page, 'Quitter le plein écran').click();
    await devient(() => bouton(page, 'Plein écran').count(), 1);
    await ctx.close();
  });

  it('à 390 px les commandes tiennent dans « Commandes », l’assistant à part', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await ouvrir('Antor', adresse(), 390);
      await toutLEcran(page, 390);
      assert.equal(await commandes(page).getByRole('radio').count(), 0, 'rien de plus dans la rangée');
      assert.equal(await bouton(page, 'Voyage').count(), 0);
      assert.equal(await bouton(page, 'Plein écran').count(), 0);
      await bouton(page, 'Commandes').click();
      const menu = page.getByRole('menu');
      await menu.waitFor();
      const texte = await menu.innerText();
      for (const l of ['Explorer', 'Éditer', 'Voyage', 'Plein écran', 'Mode MJ']) assert.ok(texte.includes(l), `« ${l} » dans le menu : ${texte}`);
      if (adresse === interieur) assert.ok(texte.includes('Contenu'), texte);
      await ctx.close();
    }
  });

  it('captures sombre et clair à 1280, 834 et 390 px, sans défilement horizontal ni pastille sous les commandes', async () => {
    for (const [nom, adresse] of [['galaxie', galaxie], ['systeme', interieur]] as const) {
      const { page, ctx } = await ouvrir('Antor', adresse());
      for (const theme of ['dark', 'light'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        for (const l of [1280, 834, 390]) {
          await page.setViewportSize({ width: l, height: 900 });
          await page.reload();
          await carte(page, nom === 'systeme');
          await devient(() => bouton(page, 'Commandes').count().then((n: number) => (l < 760 ? n : 1)), 1);
          await toutLEcran(page, l);
          const c = await boite(commandes(page));
          const p = await boite(page.getByRole('link', { name: 'Cartes', exact: true }));
          assert.ok(c.x >= 0 && c.x + c.width <= l, `${l}px : commandes dans la fenêtre`);
          assert.ok(p.x + p.width <= c.x || p.y >= c.y + c.height, `${nom} ${l}px : pastille et commandes disjointes`);
          await page.screenshot({ path: `${SHOTS}/${nom}-${l}-${theme}.png` });
        }
      }
      await ctx.close();
    }
  });

  // The rows the first verification of the feature found broken (icon, pill, banner, « MJ seul », toggle lines, return trail).
  const recouvre = (a: Any, b: Any) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;

  it('l’icône d’« Explorer » a la taille de celle d’« Éditer », dans la rangée à 1280 et 760 px et dans « Commandes » à 390 px', async () => {
    for (const adresse of [galaxie, interieur]) {
      for (const l of [1280, 760, 390]) {
        const { page, ctx } = await ouvrir('Antor', adresse(), l);
        if (l < 760) await bouton(page, 'Commandes').click();
        const tailles: number[][] = [];
        for (const nom of ['Explorer', 'Éditer']) {
          const b = await boite(page.getByRole('radio', { name: nom, exact: true }).or(page.getByRole('menuitemradio', { name: nom, exact: true })).locator('svg').first());
          tailles.push([Math.round(b.width), Math.round(b.height)]);
        }
        assert.ok(tailles[1]![0]! >= 12, `${l}px : crayon ${JSON.stringify(tailles[1])}`);
        assert.deepEqual(tailles[0], tailles[1], `${l}px : boussole comme le crayon`);
        await ctx.close();
      }
    }
  });

  it('MJ de 760 à 834 px : la pastille reste lisible, univers, titre et recherche dans la pastille, commandes à côté', async () => {
    for (const [adresse, titre] of [[galaxie, "Galaxie d'essai"], [interieur, 'Balise']] as const) {
      const { page, ctx } = await ouvrir('Antor', adresse(), 834);
      for (const l of [834, 800, 760]) {
        await page.setViewportSize({ width: l, height: 900 });
        await poser(page);
        const pastille = page.locator('div, nav, header').filter({ has: page.getByRole('link', { name: 'Cartes', exact: true }) }).filter({ hasText: "Éneria d'essai" }).filter({ hasNot: page.locator('.commandes') }).last();
        const p = await boite(pastille);
        assert.equal(recouvre(p, await boite(commandes(page))), false, `${l}px : pastille et commandes disjointes`);
        for (const [quoi, el] of [['univers', pastille.getByText("Éneria d'essai", { exact: true })], ['recherche', pastille.getByRole('button', { name: /Ouvrir|Rechercher/ })]] as const) {
          assert.equal(await el.first().isVisible(), true, `${l}px : ${quoi} visible`);
          const b = await boite(el.first());
          assert.ok(b.width >= 20 && b.x >= p.x - 1 && b.x + b.width <= p.x + p.width + 1, `${l}px : ${quoi} dans la pastille ${JSON.stringify([b, p])}`);
        }
        // The frame's width budget: the title goes first, hidden when it would be narrower than 48 px.
        const t = pastille.getByText(titre, { exact: true }).first();
        if (await t.isVisible()) assert.ok((await boite(t)).width >= 48, `${l}px : titre lisible ou absent`);
        await page.screenshot({ path: `${SHOTS}/pastille-${titre === 'Balise' ? 'systeme' : 'galaxie'}-${l}.png` });
      }
      await ctx.close();
    }
  });

  it('mode Joueur à 390 px : le bandeau ne couvre ni « + » ni les autres commandes de zoom', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await ouvrir('Antor', adresse(), 390);
      await bouton(page, 'Commandes').click();
      await page.getByRole('menu').getByText(/Mode MJ/).click();
      const bandeau = page.getByText(BANDEAU);
      await bandeau.waitFor();
      if (await page.getByRole('menu').count()) await page.keyboard.press('Escape');
      await poser(page);
      const b = await boite(bandeau);
      for (const nom of ['Zoom avant', 'Zoom arrière', 'Recentrer']) {
        assert.equal(recouvre(b, await boite(page.getByRole('button', { name: nom }))), false, `bandeau sur « ${nom} »`);
      }
      await page.screenshot({ path: `${SHOTS}/bandeau-joueur-${adresse === galaxie ? 'galaxie' : 'systeme'}-390.png` });
      await ctx.close();
    }
  });

  it('galaxie cachée : « MJ seul » est posé sur un panneau flottant opaque, sous la pastille', async () => {
    const { page, ctx } = await ouvrir('Antor', `${galaxie()}?mode=edition`);
    await bouton(page, 'Commandes').click();
    await page.getByRole('menuitem', { name: 'Cacher aux joueurs' }).click();
    try {
      const marque = page.getByText('MJ seul', { exact: true }).first();
      await marque.waitFor();
      await poser(page);
      for (const theme of ['dark', 'light'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await poser(page);
        const fond = await marque.evaluate((el: Element) => {
          for (let e: Element | null = el; e; e = e.parentElement) {
            const s = getComputedStyle(e), r = e.getBoundingClientRect();
            if (r.width > 600 || r.height > 120) break;
            const m = /^rgba?\(([^)]*)\)$/.exec(s.backgroundColor);
            const alpha = m ? Number(m[1]!.split(',')[3] ?? 1) : s.backgroundColor === 'transparent' ? 0 : 1;
            if (alpha === 1) return { ombre: s.boxShadow !== 'none', bordure: parseFloat(s.borderTopWidth) > 0 };
          }
          return null;
        });
        assert.deepEqual(fond, { ombre: true, bordure: true }, `${theme} : un panneau opaque sous « MJ seul »`);
        await page.screenshot({ path: `${SHOTS}/mj-seul-${theme}.png` });
      }
    } finally {
      await bouton(page, 'Commandes').click();
      await page.getByRole('menuitem', { name: 'Rendre visible' }).click();
      await page.getByText('MJ seul', { exact: true }).first().waitFor({ state: 'detached' });
      await ctx.close();
    }
  });

  it('à 390 px « Voyage » et « Contenu » sont des lignes à bascule : leur état se voit et s’annonce', async () => {
    const { page, ctx } = await ouvrir('Léa', interieur(), 390);
    for (const nom of ['Voyage', 'Contenu']) {
      const ligne = page.getByRole('menuitemcheckbox', { name: new RegExp(`^${nom}`) });
      const lire = async () => {
        await bouton(page, 'Commandes').click();
        await ligne.waitFor();
        const etat = [await ligne.getAttribute('aria-checked'), await ligne.innerHTML()];
        await ligne.click();
        await page.getByRole('menu').waitFor({ state: 'detached' });
        return etat;
      };
      const avant = await lire();
      const apres = await lire();
      assert.deepEqual([avant[0], apres[0]], ['false', 'true'], nom);
      assert.notEqual(avant[1], apres[1], `${nom} : la ligne active se voit`);
    }
    await ctx.close();
  });

  it('la fiche avec « Retour à … » : rien ne s’écrit sur le bouton ni sur le nom d’univers, fil d’Ariane compris, aux trois largeurs et dans les deux thèmes', async () => {
    // A sheet deep in the tree: the trail is what crowded the bar.
    const api = await connecte(browser, srv.base, 'Antor');
    const fiches = `/api/univers/${univers}/fiches`;
    const liste = (await (await api.page.request.get(`${fiches}?recherche=${encodeURIComponent(FICHE)}`)).json()) as Any;
    let enfant: number = (liste.fiches ?? liste).find((f: Any) => f.titre === FICHE).id;
    for (const titre of ['Archipel des Brumes persistantes', 'Les Confins oubliés du couchant']) {
      const f = (await (await api.page.request.post(fiches, { data: { type: 'lieu', titre } })).json()) as Any;
      assert.equal((await api.page.request.patch(`${fiches}/${enfant}`, { data: { parent: f.id } })).status(), 200);
      enfant = f.id;
    }
    await api.ctx.close();
    for (const [nom, adresse] of [['la galaxie', galaxie], ['la carte du système', interieur]] as const) {
      const { page, ctx } = await ouvrir('Antor', adresse());
      await versLaFiche(page);
      for (const theme of ['dark', 'light'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        for (const l of [1280, 834, 390]) {
          await page.setViewportSize({ width: l, height: 900 });
          await poser(page);
          const retour = page.getByRole('button', { name: `Retour à ${nom}`, exact: true });
          await devient(() => retour.innerText().then((t: string) => t.trim()), l < 760 ? 'Retour' : `Retour à ${nom}`, `${l}px`);
          // Whatever is painted at the button's left edge, middle and right edge is the button itself.
          assert.equal(await retour.evaluate((el: Element) => {
            const r = el.getBoundingClientRect();
            return [r.left + 3, (r.left + r.right) / 2, r.right - 3].every((x) => el.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)));
          }), true, `${l}px : le bouton est au-dessus`);
          const univ = page.getByRole('banner').getByText("Éneria d'essai", { exact: true }).first();
          if (l >= 760 && await univ.isVisible()) {
            assert.equal(await univ.evaluate((el: Element) => {
              const r = el.getBoundingClientRect();
              const bouton = el.closest('button, a') ?? el;
              return [r.left + 2, (r.left + r.right) / 2, r.right - 2].every((x) => bouton.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)));
            }), true, `${l}px : rien ne s’écrit sur le nom d’univers`);
          }
          await page.screenshot({ path: `${SHOTS}/fiche-retour-${nom === 'la galaxie' ? 'galaxie' : 'systeme'}-${l}-${theme}.png` });
        }
      }
      await ctx.close();
    }
  });

  // The rest of B-163, B-166, B-168 and B-172: the search without a keyboard, what the return gives back, refusals, touch and phone.
  const panneau = (page: Any) => page.getByRole('complementary');
  const titre = (page: Any, nom: string) => panneau(page).getByRole('heading', { name: nom, exact: true });
  async function tactile(compte: string, adresse: string, largeur: number) {
    const ctx = await browser.newContext({ baseURL: srv.base, hasTouch: true, isMobile: true, viewport: { width: largeur, height: 900 } });
    const session = await connecte(browser, srv.base, compte);
    await ctx.addCookies(await session.ctx.cookies());
    await session.ctx.close();
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    await page.goto(adresse);
    await carte(page, adresse.includes('/interieur/'));
    return { page, ctx };
  }

  it('sans clavier, le bouton de recherche de la pastille ouvre la fiche à côté ; sur téléphone le panneau monte du bas', async () => {
    for (const adresse of [galaxie, interieur]) {
      for (const l of [834, 390]) {
        const { page, ctx } = await tactile('Léa', adresse(), l);
        const avant = page.url();
        await page.getByRole('button', { name: /Rechercher|Ouvrir…/ }).first().tap();
        const dialogue = page.getByRole('dialog', { name: 'Ouvrir…' });
        await dialogue.waitFor();
        await page.keyboard.type(FICHE);
        await dialogue.getByRole('option', { name: new RegExp(`^${FICHE}`) }).first().tap();
        await page.getByText('Ici veille la balise.').waitFor();
        await poser(page);
        assert.equal(page.url(), avant, `${l}px : à côté, sans changer de page`);
        const p = await boite(page.getByRole('complementary').filter({ hasText: 'Ici veille la balise.' }));
        if (l < 760) assert.ok(p.x <= 8 && p.width >= l - 16 && p.y > 100 && p.y + p.height >= 880, `feuille du bas : ${JSON.stringify(p)}`);
        else assert.ok(p.width < l - 200 && p.x + p.width >= l - 24, `panneau sur le côté : ${JSON.stringify(p)}`);
        await ctx.close();
      }
    }
  });

  it('« / » tapé dans un champ de la carte s’écrit dans le champ et n’ouvre rien', async () => {
    const { page, ctx } = await ouvrir('Antor', `${galaxie()}?mode=edition`);
    await bouton(page, 'Commandes').click();
    await page.getByRole('menuitem', { name: 'Renommer' }).click();
    const champ = page.locator('input:focus');
    await champ.waitFor();
    await champ.press('End');
    await champ.press('/');
    assert.equal(await champ.inputValue(), "Galaxie d'essai/");
    await poser(page);
    assert.equal(await page.getByRole('dialog', { name: 'Ouvrir…' }).count(), 0);
    await ctx.close();
  });

  it('le retour et le rechargement rendent sur la galaxie le système sélectionné et la vue', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await bouger(page);
    await etoile(page, 'Port-Sel').click();
    await page.getByRole('heading', { name: 'Port-Sel', exact: true }).waitFor();
    const laissee = await vue(page);
    await versLaFiche(page);
    await page.getByRole('button', { name: 'Retour à la galaxie', exact: true }).click();
    await carte(page);
    await page.getByRole('heading', { name: 'Port-Sel', exact: true }).waitFor();
    await devient(() => vue(page), laissee, 'vue au retour');
    await page.reload();
    await carte(page);
    await page.getByRole('heading', { name: 'Port-Sel', exact: true }).waitFor();
    await devient(() => vue(page), laissee, 'vue après rechargement');
    await ctx.close();
  });

  it('le retour rend sur la carte d’un système le corps sélectionné, et « Contenu » enfoncé ou relâché comme on l’a laissé', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    await page.locator('.cs-corps[data-cle="b"]').click();
    await titre(page, 'Bravo').waitFor();
    const aller = async () => {
      await versLaFiche(page);
      await page.getByRole('button', { name: 'Retour à la carte du système', exact: true }).click();
      await carte(page, true);
    };
    await aller();
    await titre(page, 'Bravo').waitFor();
    await devient(() => bouton(page, 'Contenu').getAttribute('aria-pressed'), 'true');
    // Closing the selection goes back to the contents; released, « Contenu » stays released across the sheet.
    await panneau(page).getByRole('button', { name: 'Fermer' }).click();
    await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
    await bouton(page, 'Contenu').click();
    await devient(() => panneau(page).count(), 0);
    await aller();
    await devient(() => bouton(page, 'Contenu').getAttribute('aria-pressed'), 'false');
    assert.equal(await panneau(page).count(), 0, 'pas de panneau : « Contenu » relâché et rien de sélectionné');
    await ctx.close();
  });

  it('un corps choisi dans « Contenu » prend le panneau ; Échap rend le contenu et le focus à sa ligne', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    const contenu = page.getByRole('complementary', { name: 'Contenu', exact: true });
    await contenu.waitFor();
    for (const t of [/Corps \(3\)/, /Hexagone 3, ?2/, /Défini/]) await contenu.getByText(t).first().waitFor();
    const ligne = contenu.getByRole('button', { name: /Alpha/ });
    await ligne.click();
    await titre(page, 'Alpha').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.closest('.panneau-lateral') !== null), true, 'le focus reste dans le panneau');
    await page.keyboard.press('Escape');
    await contenu.waitFor();
    await devient(() => page.evaluate(() => (document.activeElement?.textContent ?? '').includes('Alpha')), true, 'focus rendu à la ligne');
    await ctx.close();
  });

  it('le MJ en mode Joueur revient de la fiche toujours en mode Joueur, par le bouton comme par le navigateur', async () => {
    for (const quoi of ['bouton', 'navigateur']) {
      const { page, ctx } = await ouvrir('Antor', galaxie());
      await page.getByRole('radio', { name: /Joueur/ }).click();
      await page.getByText(BANDEAU).waitFor();
      await modes(page).waitFor({ state: 'detached' });
      await versLaFiche(page, undefined, false);
      if (quoi === 'bouton') await page.getByRole('button', { name: 'Retour à la galaxie', exact: true }).click();
      else await page.goBack();
      await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}`));
      await carte(page);
      await page.getByText(BANDEAU).waitFor();
      assert.equal(await modes(page).count(), 0, quoi);
      await page.reload();
      await carte(page);
      await page.getByText(BANDEAU).waitFor();
      assert.equal(await modes(page).count(), 0, `${quoi}, puis rechargement`);
      await ctx.close();
    }
  });

  it('galaxie cachée : la joueuse a « Page introuvable. » dans le cadre des documents, sans pastille ni commandes de carte', async () => {
    const mj = await ouvrir('Antor', `${galaxie()}?mode=edition`);
    const basculer = async (nom: string) => {
      await bouton(mj.page, 'Commandes').click();
      const reponse = mj.page.waitForResponse((r: Any) => r.request().method() !== 'GET' && r.url().includes('/swn/'));
      await mj.page.getByRole('menuitem', { name: nom }).click();
      assert.equal((await reponse).ok(), true);
    };
    await basculer('Cacher aux joueurs');
    try {
      for (const adresse of [galaxie(), interieur()]) {
        const { page, ctx } = await connecte(browser, srv.base, 'Léa');
        await page.goto(adresse);
        await page.getByText('Page introuvable.').first().waitFor();
        await poser(page);
        assert.equal(await page.locator('.commandes').count(), 0);
        assert.equal(await page.locator('g.gx-systeme, .cs-corps').count(), 0);
        assert.equal(await page.getByRole('banner').count(), 1, 'la barre des documents');
        await ctx.close();
      }
    } finally {
      await basculer('Rendre visible');
      await mj.ctx.close();
    }
  });

  it('la carte reste couleur de nuit dans les deux thèmes ; pastille et commandes suivent le thème', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await ouvrir('Léa', adresse());
      const prendre = async () => {
        await poser(page);
        // A patch of bare map, then the pill's « Cartes » and the « Plein écran » command.
        return [
          await page.screenshot({ animations: 'disabled', clip: { x: 150, y: 450, width: 3, height: 3 } }),
          await page.getByRole('link', { name: 'Cartes', exact: true }).screenshot({ animations: 'disabled' }),
          await bouton(page, 'Plein écran').screenshot({ animations: 'disabled' }),
        ] as Buffer[];
      };
      await page.emulateMedia({ colorScheme: 'dark' });
      const sombre = await prendre();
      await page.emulateMedia({ colorScheme: 'light' });
      const clair = await prendre();
      assert.deepEqual(sombre.map((b, i) => b.equals(clair[i]!)), [true, false, false], 'carte inchangée, pastille et commande changées');
      await ctx.close();
    }
  });

  it('tablette tactile à 834 px : chaque cible de la pastille et des commandes fait au moins 44 px', async () => {
    for (const adresse of [galaxie, interieur]) {
      const { page, ctx } = await tactile('Antor', adresse(), 834);
      assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'pointeur grossier');
      const petites = await page.evaluate(() => {
        const cibles = Array.from(document.querySelectorAll('button, a[href], [role="radio"]'))
          .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < 70; });
        return { combien: cibles.length, petites: cibles.map((e) => { const r = e.getBoundingClientRect(); return { nom: e.getAttribute('aria-label') ?? e.textContent!.trim(), l: Math.round(r.width), h: Math.round(r.height) }; }).filter((c) => c.l < 44 || c.h < 44) };
      });
      assert.ok(petites.combien >= 8, `cibles trouvées : ${petites.combien}`);
      assert.deepEqual(petites.petites, []);
      await ctx.close();
    }
  });

  it('à 390 px « Contenu » est relâché à l’ouverture ; sa ligne ouvre le panneau en feuille du bas', async () => {
    const { page, ctx } = await tactile('Antor', interieur(), 390);
    assert.equal(await panneau(page).count(), 0, 'aucun panneau à l’ouverture');
    await bouton(page, 'Commandes').click();
    const ligne = page.getByRole('menuitemcheckbox', { name: /^Contenu/ });
    await ligne.waitFor();
    assert.equal(await ligne.getAttribute('aria-checked'), 'false');
    await ligne.click();
    const contenu = page.getByRole('complementary', { name: 'Contenu', exact: true });
    await contenu.waitFor();
    await poser(page);
    const p = await boite(contenu);
    assert.ok(p.x <= 8 && p.width >= 374 && p.y > 100 && p.y + p.height >= 880, `feuille du bas : ${JSON.stringify(p)}`);
    await ctx.close();
  });

  // Complements (B-166, B-168, B-169): what the rows above leave open. Each adds its own data, so they stay last.
  it('« Voyage », puis « Éditer », puis « Explorer » : « Voyage » est relâché ; la carte rouverte sans « ?mode= » reprend le dernier mode', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await bouton(page, 'Voyage').click();
    await devient(async () => param(page), 'voyage');
    await segment(page, 'Éditer').click();
    await devient(async () => param(page), 'edition');
    await segment(page, 'Explorer').click();
    await devient(async () => param(page), null);
    await devient(() => bouton(page, 'Voyage').getAttribute('aria-pressed'), 'false');
    await segment(page, 'Éditer').click();
    await devient(async () => param(page), 'edition');
    await page.goto(`/univers/${univers}/cartes`);
    await page.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    await page.goto(galaxie());
    await carte(page);
    await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true');
    await ctx.close();
  });

  /** The GM adds a station and a named ring to the seeded system through the map's own routes. */
  async function peupler(nomElement: string, nomZone: string) {
    const c = await connecte(browser, srv.base, 'Antor');
    const int = `/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/interieur/3/2`;
    const e = await c.page.request.post(`${int}/elements`, { data: { genre: 'station', nom: nomElement } });
    assert.equal(e.status(), 201, await e.text());
    const z = await c.page.request.post(`${int}/zones`, { data: { forme: 'anneau', nom: nomZone } });
    assert.equal(z.status(), 201, await z.text());
    await c.ctx.close();
  }
  const choisirDansContenu = async (page: Any, nom: string) => {
    await page.getByRole('complementary', { name: 'Contenu', exact: true }).getByRole('button', { name: new RegExp(`^${nom}`) }).first().click();
    await titre(page, nom).waitFor();
  };

  it('le retour et le rechargement rendent sur la carte d’un système l’élément, puis la zone, choisis', async () => {
    await peupler('Vigie', 'Ceinture de Tarn');
    const { page, ctx } = await ouvrir('Antor', interieur());
    for (const nom of ['Vigie', 'Ceinture de Tarn']) {
      await choisirDansContenu(page, nom);
      await versLaFiche(page);
      await page.getByRole('button', { name: 'Retour à la carte du système', exact: true }).click();
      await carte(page, true);
      await titre(page, nom).waitFor();
      await page.reload();
      await carte(page, true);
      await titre(page, nom).waitFor();
      await panneau(page).getByRole('button', { name: 'Fermer', exact: true }).click();
      await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
    }
    await ctx.close();
  });

  it('un élément passé « MJ seul » pendant que la joueuse lit la fiche : la carte revient sans lui, sans message', async () => {
    await peupler('Relais Ombre', 'Anneau de Sel');
    const { page, ctx } = await ouvrir('Léa', interieur());
    await choisirDansContenu(page, 'Relais Ombre');
    await versLaFiche(page, undefined, false);
    const db = new Database(dbChemin);
    try { assert.equal(db.prepare("UPDATE swn_elements SET secret = 1 WHERE nom = 'Relais Ombre'").run().changes, 1); } finally { db.close(); }
    await page.getByRole('button', { name: 'Retour à la carte du système', exact: true }).click();
    await carte(page, true);
    await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
    await poser(page);
    assert.equal(await titre(page, 'Relais Ombre').count(), 0, 'pas de panneau de l’élément caché');
    assert.equal((await page.locator('body').innerText()).includes('Relais Ombre'), false, 'son nom n’est nulle part');
    assert.equal(await page.getByRole('alert').count(), 0, 'aucun message');
    await ctx.close();
  });

  it('« / » sur une carte : la joueuse n’y trouve pas la fiche qu’elle ne lit pas ; la dernière ligne et un outil quittent la carte', async () => {
    const mj = await connecte(browser, srv.base, 'Antor');
    const fiches = `/api/univers/${univers}/fiches`;
    assert.equal((await mj.page.request.post(fiches, { data: { type: 'lieu', titre: 'Crypte du Veilleur' } })).status(), 201);
    await mj.ctx.close();
    const { page, ctx } = await ouvrir('Léa', galaxie());
    const dialogue = page.getByRole('dialog', { name: 'Ouvrir…' });
    const chercher = async (mots: string) => {
      await page.locator('body').press('/');
      await dialogue.waitFor();
      await page.keyboard.type(mots);
    };
    await chercher('Crypte');
    const derniere = dialogue.getByRole('option', { name: 'Chercher « Crypte » dans tout l’univers', exact: true });
    await derniere.waitFor();
    // The sheet's own answer has had its time once a readable sheet's search has answered on the same field.
    await dialogue.getByRole('combobox').fill('balise');
    await dialogue.getByRole('option', { name: new RegExp(`^${FICHE}`) }).waitFor();
    const reponse = page.waitForResponse((r: Any) => r.url().includes('Crypte'));
    await dialogue.getByRole('combobox').fill('Crypte');
    await reponse;
    await devient(() => dialogue.getByRole('option').count(), 1);
    await derniere.click();
    await page.waitForURL(/\/univers\/[^/]+\/recherche\?q=Crypte$/);
    await page.goBack();
    await carte(page);
    await chercher('Cartes');
    await dialogue.getByRole('option', { name: /^Cartes/ }).first().click();
    await page.waitForURL(/\/univers\/[^/]+\/cartes$/);
    await page.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Ouvrir la fiche', exact: true }).count(), 0, 'un outil ne s’ouvre pas à côté');
    await ctx.close();
  });

  // Connection lost (carte-spatiale/galaxie.md, « offline »; navigation-cartes-rendu.md, « Commands » and « Banners »).
  async function connexionPerdue(nom: string, adresse: () => string, ecritures: readonly string[]) {
    const { page, ctx } = await ouvrir('Antor', `${adresse()}?mode=edition`);
    await devient(() => segment(page, 'Éditer').getAttribute('aria-checked'), 'true');
    const reseau = async (coupe: boolean) => {
      await ctx.setOffline(coupe);
      await page.evaluate((e: string) => window.dispatchEvent(new Event(e)), coupe ? 'offline' : 'online');
      await page.getByText('Connexion perdue.').first().waitFor({ state: coupe ? 'visible' : 'detached' });
    };
    const envoyees: string[] = [];
    page.on('request', (r: Any) => { if (r.method() !== 'GET') envoyees.push(`${r.method()} ${r.url()}`); });
    const ici = page.url();
    await reseau(true);
    await poser(page);
    const pastille = await boite(page.locator('.pastille-cadre'));
    const bandeau = await boite(page.getByText('Connexion perdue.').first());
    assert.ok(bandeau.y >= pastille.y + pastille.height - 1, `bandeau sous la pastille : ${JSON.stringify({ pastille, bandeau })}`);
    assert.ok(bandeau.width <= pastille.width + 1, `pas plus large qu’elle : ${JSON.stringify({ pastille, bandeau })}`);
    await bouton(page, 'Commandes').click();
    const etats = () => Promise.all(ecritures.map((l) => page.getByRole('menuitem', { name: l, exact: true }).getAttribute('aria-disabled')));
    await devient(etats, ecritures.map(() => 'true'), `${nom}, connexion perdue : entrées inertes`);
    for (const l of ecritures) await page.getByRole('menuitem', { name: l, exact: true }).click({ force: true });
    assert.equal(await page.getByRole('dialog').count() + await page.getByRole('alertdialog').count(), 0, 'aucun dialogue ouvert');
    assert.equal(page.url(), ici, 'la carte reste');
    assert.deepEqual(envoyees, [], 'aucune écriture envoyée');
    await page.screenshot({ path: join(SHOTS, `connexion-perdue-${nom}.png`) });
    await reseau(false);
    await devient(etats, ecritures.map(() => null), `${nom}, réseau revenu : entrées actives`);
    await ctx.close();
  }

  it('E-21 en « Éditer », connexion perdue : bandeau sous la pastille, écritures de « Commandes » inertes, puis rendues avec le réseau', async () => {
    await connexionPerdue('E-21', galaxie, ['Renommer', 'Cacher aux joueurs', 'Document MJ…', 'Graine…', 'Réglages du générateur…', 'Supprimer la galaxie…']);
  });

  it('E-23 en « Éditer », connexion perdue : bandeau sous la pastille, écritures de « Commandes » inertes, puis rendues avec le réseau', async () => {
    await connexionPerdue('E-23', interieur, ['Ajouter un astre…', 'Ajouter une zone…', 'Ajouter un élément…', 'Rayon de transition…']);
  });
});
