// ecrans: outil, cartes
// Browser test of kanevas-carte-rendu-modes-consulter (B-121, P-28, P-30, E-21, E-23, AD-modes-2, CS-35, CG-6, CG-17, CG-20, CG-29, M-4),
// written from the exit criterion and docs/ecrans.md « The modes in detail », not from the code. Neutral fixture (AD-131): the seed
// « Éneria d'essai » (Port-Sel, Vael, Hesper) plus a zone shown by default, a zone that is not, and a system with two bodies.
// The effect of a zone or a route is proved at its door elsewhere; here only what is seen. Screenshots go to /tmp/cap-modes-consulter.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modes-consulter';
const O = { q: 80, r: 81 };

describe('E-21 et E-23 : les commandes flottent dans la carte, mode consulter', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let adresse = '';
  let base = '';
  let clePirate = '';
  let cleCachee = '';
  const adrSysteme = `/univers/__U__/outils/swn/galaxie/__G__/interieur/${O.q}/${O.r}`;

  const api = async (method: string, path: string, data?: Any) => {
    const c = await connecte(browser, srv.base, 'Antor');
    const r = await c.page.request.fetch(path, { method, data });
    const corps = await r.json().catch(() => null);
    await c.ctx.close();
    return { status: r.status(), corps };
  };
  /** A page of `compte`; `avant` runs before every document (a stub of the storage, a marker). */
  const ouvre = async (compte: string, chemin: string, largeur = 1280, hauteur = 900, avant?: () => void) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: largeur, height: hauteur } });
    await a.ctx.close();
    if (avant) await ctx.addInitScript(avant);
    const page = await ctx.newPage();
    await page.goto(chemin);
    return { page, ctx };
  };
  const galaxie = async (compte: string, suite = '', largeur = 1280, hauteur = 900, avant?: () => void) => {
    const c = await ouvre(compte, adresse + suite, largeur, hauteur, avant);
    await c.page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    return c;
  };
  const systeme = async (compte: string, suite = '', largeur = 1280, hauteur = 800) => {
    const c = await ouvre(compte, adrSysteme.replace('__U__', String(univers)).replace('__G__', String(gid)) + suite, largeur, hauteur);
    await c.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await c.page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    return c;
  };
  const outils = (page: Any) => page.getByRole('toolbar', { name: 'Outils de la carte' });
  const modes = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  const voyage = (page: Any) => page.getByRole('button', { name: 'Voyage', exact: true });
  /** The three modes of the map through « Explorer | Éditer » and the « Voyage » toggle (AD-cartes-rendu-2). */
  const segment = (page: Any, nom: string) => (nom === 'Voyage' ? voyage(page) : page.getByRole('radio', { name: nom === 'Créer / modifier' ? 'Éditer' : 'Explorer', exact: true }));
  const actif = async (page: Any, nom: string): Promise<boolean> => {
    const enVoyage = (await voyage(page).count()) > 0 && (await voyage(page).getAttribute('aria-pressed')) === 'true';
    if (nom === 'Voyage') return enVoyage;
    const coche = (await segment(page, nom).getAttribute('aria-checked')) === 'true';
    return nom === 'Consulter' ? coche && !enVoyage : coche;
  };
  const aller = async (page: Any, nom: string) => {
    if (await actif(page, nom)) return;
    if (nom === 'Voyage') { if ((await voyage(page).count()) === 0) await aller(page, 'Consulter'); await voyage(page).click(); return; }
    if (nom === 'Consulter' && (await voyage(page).count()) > 0 && (await voyage(page).getAttribute('aria-pressed')) === 'true') { await voyage(page).click(); return; }
    await segment(page, nom).click();
  };
  const noms = (page: Any) => page.locator('g.gx-systeme text').filter({ hasText: /\S/ }).count();
  /** The names of the drawn zones (the player's read carries no key, only the name in the zone's label). */
  const zonesDessinees = (page: Any) => page.evaluate(() => [...document.querySelectorAll('g.gx-zone')].map((g) => g.textContent ?? ''));
  const cap = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png` });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-modes-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    gid = Number(adresse.split('/').pop());
    base = `/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}`;
    await a.ctx.close();
    const cachee = await api('POST', `${base}/zones`, { nom: 'Friche calme', couleur: 'table', secret: false, affichage_defaut: false, contour: [[3, -4], [6, -4], [6, -2], [3, -2]] });
    assert.equal(cachee.status, 201, JSON.stringify(cachee.corps));
    cleCachee = cachee.corps.cle;
    // carte-allure: the map opens on the zones shown by default, as the reference does, so this one holds the seed's three systems.
    const pirate = await api('POST', `${base}/zones`, { nom: 'Secteur des corsaires', couleur: 'danger', secret: false, affichage_defaut: true, contour: [[-1, -1], [8, -1], [8, 6], [-1, 6]] });
    assert.equal(pirate.status, 201, JSON.stringify(pirate.corps));
    clePirate = pirate.corps.cle;
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.5,NULL,'',0,0,?)");
      const centre = sys.run(gid, univers, 'cm-centre', 'Système neutre', O.q, O.r, 8).lastInsertRowid as number;
      const voisin = sys.run(gid, univers, 'cm-voisin', 'Voisin neutre', O.q + 1, O.r, null).lastInsertRowid as number;
      db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,1,3,?)').run(gid, univers, centre, voisin, 'Pirate');
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'etoile', 'etoile', null, 0, 'jaune', 'Étoile', 0, 0, 1);
      ast.run(centre, 'p1', 'planete', null, 0, 'tellurique', 'Première', 1, 4, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa a « Voyage » sans contrôle de modes, Antor « Explorer | Éditer » et « Voyage » ; l’en-tête a disparu, les commandes sont dans la carte', async () => {
    const lea = await galaxie('Léa');
    assert.equal(await modes(lea.page).count(), 0, 'un seul mode : pas de contrôle');
    assert.equal(await voyage(lea.page).count(), 1, '« Voyage » est offert à tout lecteur');
    assert.equal(await lea.page.getByRole('radio', { name: /Éditer/ }).count(), 0, 'absente du DOM, jamais grisée');
    assert.equal(await actif(lea.page, 'Consulter'), true);
    await cap(lea.page, 'lea-galaxie-1280');
    await lea.ctx.close();

    const antor = await galaxie('Antor');
    assert.deepEqual(await modes(antor.page).getByRole('radio').allInnerTexts(), ['Explorer', 'Éditer']);
    assert.equal(await voyage(antor.page).count(), 1);
    // no header any more: the title is in the pill, the commands are in the frame's row
    assert.equal(await antor.page.locator('.gx-entete').count(), 0);
    assert.match(((await antor.page.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' '), /Cartes · Galaxie d'essai/);
    // the tools are inside the map frame
    const dansCarte = await outils(antor.page).evaluate((el: Element) => el.closest('.conteneur-carte, .gx-carte, .commandes-carte') !== null);
    assert.ok(dansCarte, 'le groupe « Outils de la carte » est dans le cadre de la carte');
    for (const nom of ['Noms', 'Routes']) assert.equal(await outils(antor.page).getByText(nom, { exact: true }).count(), 1, nom);
    // carte-allure: the reference's « Zones ▾ » holds the choice of the zones (a box per zone, « Tout », « Rien », « Par défaut »)
    assert.equal(await outils(antor.page).getByRole('button', { name: 'Zones ▾' }).count(), 1, 'le menu « Zones ▾ »');
    await cap(antor.page, 'antor-galaxie-1280');
    await antor.ctx.close();
  });

  it('ouvrir ?mode=edition en joueuse ouvre « Consulter » ; une valeur inconnue aussi', async () => {
    for (const suite of ['?mode=edition', '?mode=n-importe-quoi']) {
      const { page, ctx } = await galaxie('Léa', suite);
      assert.equal(await actif(page, 'Consulter'), true, suite);
      assert.equal(await page.getByRole('radio', { name: /Éditer/ }).count(), 0, suite);
      await ctx.close();
    }
  });

  it('décocher « Noms » puis recharger le même navigateur le garde décoché ; un stockage refusé laisse le choix à la page, sans message', async () => {
    const { page, ctx } = await galaxie('Léa');
    assert.ok(await noms(page) > 0, 'noms posés au départ');
    await outils(page).getByLabel('Noms', { exact: true }).uncheck();
    assert.equal(await noms(page), 0, 'noms retirés du dessin');
    await page.reload();
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    assert.equal(await outils(page).getByLabel('Noms', { exact: true }).isChecked(), false, 'gardé décoché');
    assert.equal(await noms(page), 0);
    // the other pieces of the browser's memory: a mode survives the reload through the address
    await aller(page, 'Voyage');
    assert.match(page.url(), /[?&]mode=voyage/);
    await page.reload();
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    assert.equal(await actif(page, 'Voyage'), true);
    await aller(page, 'Consulter');
    assert.doesNotMatch(page.url(), /mode=/, 'consulter n’est jamais dans l’adresse');
    await ctx.close();

    // storage refused: every access throws; the page still lets the user choose, and says nothing
    const refus = await galaxie('Léa', '', 1280, 900, () => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refused', 'SecurityError'); } });
    });
    await refus.page.locator('g.gx-systeme text').first().waitFor();
    await outils(refus.page).getByLabel('Noms', { exact: true }).uncheck();
    assert.equal(await noms(refus.page), 0, 'le choix tient pour la page');
    assert.equal(await refus.page.getByRole('alert').count(), 0, 'aucun message');
    assert.equal(await refus.page.getByText(/stockage|mémor/i).count(), 0, 'aucun texte sur le stockage');
    await aller(refus.page, 'Voyage');
    assert.equal(await actif(refus.page, 'Voyage'), true);
    await refus.ctx.close();
  });

  it('« Routes » éteinte masque toutes les routes et se rallume ; elle n’est pas mémorisée', async () => {
    const { page, ctx } = await galaxie('Antor');
    const puce = outils(page).getByRole('button', { name: 'Routes' });
    assert.equal(await puce.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('g.gx-route').count() >= 3, 'routes au départ');
    await puce.click();
    assert.equal(await puce.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('g.gx-route').count(), 0, 'toutes masquées, privées comprises');
    await cap(page, 'routes-eteintes');
    await page.reload();
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    assert.equal(await puce.getAttribute('aria-pressed'), 'true', 'non mémorisée : rallumée au rechargement');
    assert.ok(await page.locator('g.gx-route').count() >= 3);
    await ctx.close();
  });

  // carte-allure: the reference's « Zones ▾ »: a box per zone, then « Tout », « Rien », « Par défaut » (were three radios).
  it('« Zones ▾ » : « Par défaut » ne dessine que les zones à affichage_defaut, « Rien » aucune, « Tout » toutes ; Léa lit la même chose', async () => {
    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await galaxie(compte);
      const groupe = page.getByRole('group', { name: 'Zones affichées' });
      const ouvrirMenu = async () => { if ((await groupe.count()) === 0) await outils(page).getByRole('button', { name: 'Zones ▾' }).click(); await groupe.waitFor(); };
      const choix = async (nom: string) => { await ouvrirMenu(); await groupe.getByRole('button', { name: nom, exact: true }).click(); };
      const coche = (nom: string) => groupe.getByRole('checkbox', { name: new RegExp(nom) });
      const dessinees = () => page.locator('g.gx-zone').count();
      await ouvrirMenu();
      assert.deepEqual(await groupe.getByRole('button').allInnerTexts(), ['Tout', 'Rien', 'Par défaut'], 'l’ordre tranché');
      await page.locator('g.gx-zone').first().waitFor();
      // at the first opening, the zone shown by default is ticked and drawn, the other not
      assert.equal(await coche('Secteur des corsaires').isChecked(), true, `${compte} : la zone affichée par défaut est cochée`);
      assert.equal(await coche('Friche calme').isChecked(), false, `${compte} : l’autre ne l’est pas`);
      const defaut = await dessinees();
      assert.ok(defaut >= 1, `${compte} : la zone à affichage_defaut est dessinée`);
      if (compte === 'Antor') {
        assert.ok(await page.locator(`g[data-zone="${clePirate}"]`).count() === 1 && await page.locator(`g[data-zone="${cleCachee}"]`).count() === 0, 'Par défaut : la zone affichée, pas l’autre');
      }
      await choix('Tout');
      await page.waitForFunction((n: number) => document.querySelectorAll('g.gx-zone').length > n, defaut);
      if (compte === 'Antor') assert.equal(await page.locator(`g[data-zone="${cleCachee}"]`).count(), 1, 'Tout dessine la zone cachée par défaut');
      await cap(page, `zones-toutes-${compte}`);
      await choix('Rien');
      await page.waitForFunction(() => document.querySelectorAll('g.gx-zone').length === 0);
      await cap(page, `zones-aucune-${compte}`);
      // remembered by the browser: the reload keeps « Rien »
      await page.reload();
      await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
      assert.equal(await dessinees(), 0, `${compte} : toujours aucune`);
      await ouvrirMenu();
      assert.equal(await coche('Secteur des corsaires').isChecked(), false, `${compte} : mémorisé`);
      await choix('Par défaut');
      await page.waitForFunction((n: number) => document.querySelectorAll('g.gx-zone').length === n, defaut);
      await ctx.close();
    }
  });

  it('la recherche d’un système le recentre, « Recentrer » rend la vue d’ensemble', async () => {
    const { page, ctx } = await galaxie('Léa');
    const champ = outils(page).getByRole('searchbox');
    const centre = async (nom: string) => page.evaluate((n: string) => {
      const g = document.querySelector(`g.gx-systeme[aria-label="${n}"] circle.gx-point`)!.getBoundingClientRect();
      const c = document.querySelector('.conteneur-carte')!.getBoundingClientRect();
      return { dx: g.x + g.width / 2 - (c.x + c.width / 2), dy: g.y + g.height / 2 - (c.y + c.height / 2) };
    }, nom);
    const avant = await centre('Hesper');
    await champ.fill('Hesper');
    await outils(page).locator('.gx-resultats').getByRole('button', { name: 'Hesper' }).click();
    assert.equal(await champ.inputValue(), '', 'le champ se vide quand le système est choisi');
    await page.waitForFunction(() => {
      const g = document.querySelector('g.gx-systeme[aria-label="Hesper"] circle.gx-point')!.getBoundingClientRect();
      const c = document.querySelector('.conteneur-carte')!.getBoundingClientRect();
      return Math.abs(g.x + g.width / 2 - (c.x + c.width / 2)) < 40 && Math.abs(g.y + g.height / 2 - (c.y + c.height / 2)) < 40;
    });
    const apres = await centre('Hesper');
    assert.ok(Math.hypot(apres.dx, apres.dy) < Math.hypot(avant.dx, avant.dy), 'Hesper est plus près du centre');
    await cap(page, 'recherche-recentre');
    await page.getByRole('button', { name: 'Recentrer' }).click();
    await page.waitForFunction(() => {
      const c = document.querySelector('.conteneur-carte')!.getBoundingClientRect();
      return ['Port-Sel', 'Vael', 'Hesper'].every((n) => {
        const g = document.querySelector(`g.gx-systeme[aria-label="${n}"]`)!.getBoundingClientRect();
        return g.x >= c.x && g.right <= c.right && g.y >= c.y && g.bottom <= c.bottom;
      });
    });
    await ctx.close();
  });

  it('le MJ qui bascule en mode joueur voit « Créer / modifier » disparaître sans rechargement ni perte du zoom ; il revient en le quittant', async () => {
    const { page, ctx } = await galaxie('Antor');
    await page.evaluate(() => { (window as Any).__marque = 'meme-page'; });
    // the zoom: « Zoom avant » moves Vael on the screen, and the toggle leaves it where it was
    const place = () => page.locator('g.gx-systeme[aria-label="Vael"] circle.gx-point').evaluate((c: Element) => { const r = c.getBoundingClientRect(); const f = document.querySelector('.conteneur-carte')!.getBoundingClientRect(); return [Math.round(r.x - f.x), Math.round(r.y - f.y)]; });
    const zero = await place();
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await page.waitForFunction((z: number[]) => {
      const r = document.querySelector('g.gx-systeme[aria-label="Vael"] circle.gx-point')?.getBoundingClientRect();
      const f = document.querySelector('.conteneur-carte')!.getBoundingClientRect();
      return r !== undefined && Math.abs(Math.round(r.x - f.x) - z[0]) + Math.abs(Math.round(r.y - f.y) - z[1]) > 40;
    }, zero);
    // the zoom is eased by script: wait for the view to stop moving, not for a pause
    await attendreTransitions(page);
    await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
    const placeAvant = await place();
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').length === 0);
    assert.equal(await page.getByRole('radio', { name: /Éditer/ }).count(), 0);
    assert.equal(await page.evaluate(() => (window as Any).__marque), 'meme-page', 'la page n’a pas été rechargée');
    // the frame may grow by the few pixels of the commands that left the page header: the view is kept, not reset to the opening one
    const apres = await place();
    assert.ok(Math.abs(apres[0] - placeAvant[0]) + Math.abs(apres[1] - placeAvant[1]) <= 25, `la vue est celle d’avant : ${placeAvant} puis ${apres}`);
    assert.ok(Math.abs(apres[0] - zero[0]) + Math.abs(apres[1] - zero[1]) > 40, 'la vue n’est pas revenue à l’ouverture');
    await cap(page, 'mj-mode-joueur');
    await page.getByRole('radio', { name: /MJ/ }).first().click();
    await page.waitForFunction(() => document.querySelectorAll('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').length === 2);
    await ctx.close();
  });

  it('le MJ en « Créer / modifier » qui passe en mode joueur retombe sur « Consulter »', async () => {
    const { page, ctx } = await galaxie('Antor', '?mode=edition');
    assert.equal(await actif(page, 'Créer / modifier'), true);
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').length === 0);
    assert.equal(await actif(page, 'Consulter'), true);
    assert.equal(await page.getByRole('button', { name: 'Placer un système' }).count(), 0, 'aucune écriture en mode joueur');
    await ctx.close();
  });

  it('une boîte de dialogue ouverte, l’interrupteur de mode n’est atteignable ni au clic ni au clavier', async () => {
    const { page, ctx } = await galaxie('Antor', '?mode=edition'); // « Renommer » is a write: it exists in « Créer / modifier » only (AD-modes-4)
    await page.getByRole('button', { name: /Galaxie/ }).click();
    await page.getByRole('menuitem', { name: 'Renommer' }).click();
    const dialogue = page.getByRole('dialog');
    await dialogue.waitFor();
    const boite = await segment(page, 'Voyage').boundingBox();
    assert.ok(boite);
    await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
    assert.equal(await actif(page, 'Créer / modifier'), true, 'le clic ne change pas le mode');
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      const dans = await page.evaluate(() => document.activeElement?.closest('[role="radiogroup"][aria-label="Mode de l’outil"]') !== null);
      assert.equal(dans, false, 'Tab n’atteint pas l’interrupteur');
    }
    await page.keyboard.press('Escape');
    await dialogue.waitFor({ state: 'detached' });
    await aller(page, 'Voyage');
    assert.equal(await actif(page, 'Voyage'), true, 'l’interrupteur revit boîte fermée');
    await ctx.close();
  });

  it('à 390 px les commandes se replient sur deux lignes et chaque cible mesure au moins 44 px', async () => {
    for (const compte of ['Léa', 'Antor']) {
      const { page, ctx } = await galaxie(compte, '', 390, 780);
      const cibles = await page.evaluate(() => [...document.querySelectorAll('.commandes-carte [role="toolbar"] button, .commandes-carte [role="toolbar"] input, .commandes-carte [role="toolbar"] [role="radio"], .commandes-carte [role="toolbar"] .case')]
        .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || e.tagName).slice(0, 20), h: r.height, w: r.width, x: r.right }; }).filter((c) => c.h > 0));
      assert.ok(cibles.length >= 6, `${compte} : des cibles ont été mesurées`);
      for (const c of cibles.filter((k) => k.t !== 'INPUT')) assert.ok(c.h >= 43.5, `${compte} : « ${c.t} » mesure ${c.h} px de haut`);
      for (const c of cibles) assert.ok(c.x <= 390, `${compte} : « ${c.t} » dépasse la fenêtre (${c.x})`);
      const lignesModes = await modes(page).evaluate((el: Element) => el.getBoundingClientRect().bottom);
      const haut = await outils(page).evaluate((el: Element) => el.getBoundingClientRect().top);
      assert.ok(haut >= lignesModes - 1, `${compte} : les outils sont sous l’interrupteur`);
      // folded: the tools no longer fit one row, they sit on at least two
      const rangs = await outils(page).evaluate((el: Element) => new Set([...el.children].map((c) => Math.round(c.getBoundingClientRect().top))).size);
      assert.ok(rangs >= 2, `${compte} : les outils se replient (${rangs} ligne)`);
      const pastille = await page.evaluate(() => {
        const radios = [...document.querySelectorAll('.commandes-carte [role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]')].map((e) => e.getBoundingClientRect());
        const z = document.querySelector('.commandes-carte [aria-label="Zoom de la carte"]')!.getBoundingClientRect();
        return { rangs: new Set(radios.map((r) => Math.round(r.top))).size, droite: Math.max(...radios.map((r) => r.right)), zoomGauche: z.left };
      });
      assert.equal(pastille.rangs, 1, `${compte} : les segments de l’interrupteur sont sur une seule ligne`);
      assert.ok(pastille.droite <= pastille.zoomGauche, `${compte} : l’interrupteur recouvre le zoom`);
      await cap(page, `390-${compte}`);
      await ctx.close();
    }
  });

  it('à 390 px le MJ a trois segments de 44 px et l’interrupteur ne recouvre pas la colonne de zoom (E-21 et E-23)', async () => {
    for (const lieu of ['galaxie', 'systeme']) {
      const { page, ctx } = lieu === 'galaxie' ? await galaxie('Antor', '', 390, 780) : await systeme('Antor', '', 390, 780);
      assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts(), ['Consulter', 'Voyage', 'Créer / modifier']);
      const m = await page.evaluate(() => {
        const radios = [...document.querySelectorAll('.commandes-carte [role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]')].map((e) => e.getBoundingClientRect());
        const z = document.querySelector('.commandes-carte [aria-label="Zoom de la carte"]')!.getBoundingClientRect();
        return { droite: Math.max(...radios.map((r) => r.right)), hauteurs: radios.map((r) => r.height), zoomGauche: z.left, rangs: new Set(radios.map((r) => Math.round(r.top))).size };
      });
      assert.equal(m.rangs, 1, `${lieu} : les trois segments tiennent sur une seule ligne`);
      assert.ok(m.droite <= m.zoomGauche, `${lieu} : l’interrupteur (bord droit ${m.droite}) recouvre le zoom (bord gauche ${m.zoomGauche})`);
      for (const h of m.hauteurs) assert.ok(h >= 43.5, `${lieu} : segment de ${h} px`);
      await ctx.close();
    }
  });

  it('E-23 : décocher « Orbites » retire les orbites, puis « Heures » les repères d’heure ; « Noms » les étiquettes ; « Routes » les flèches de sortie', async () => {
    const { page, ctx } = await systeme('Antor');
    const tool = outils(page);
    assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts(), ['Consulter', 'Voyage', 'Créer / modifier']);
    assert.ok(await page.locator('.cs-orbite').count() >= 1, 'orbites au départ');
    // carte-allure: an exit's arrow takes the mark of its hour (the reference's): twelve marks less the exits' hours
    const n = await page.locator('.cs-heure').count();
    assert.ok(n >= 11 && n <= 12, `${n} repères`);
    await cap(page, 'e23-1280');
    await tool.getByLabel('Orbites', { exact: true }).uncheck();
    assert.equal(await page.locator('.cs-orbite').count(), 0, 'orbites retirées');
    assert.equal(await page.locator('.cs-heure').count(), n, 'les heures restent');
    await tool.getByLabel('Heures', { exact: true }).uncheck();
    assert.equal(await page.locator('.cs-heure').count(), 0, 'heures retirées');
    // remembered
    await page.reload();
    await page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true);
    assert.equal(await tool.getByLabel('Orbites', { exact: true }).isChecked(), false);
    assert.equal(await tool.getByLabel('Heures', { exact: true }).isChecked(), false);
    assert.equal(await page.locator('.cs-orbite').count(), 0);
    await tool.getByLabel('Orbites', { exact: true }).check();
    await tool.getByLabel('Heures', { exact: true }).check();
    assert.ok(await page.locator('.cs-orbite').count() >= 1);
    assert.equal(await page.locator('.cs-heure').count(), n);
    // names
    assert.ok((await page.evaluate(() => (window as Any).__carteSysteme().etiquettes.filter((e: Any) => e.visible).length)) > 0);
    await tool.getByLabel('Noms', { exact: true }).uncheck();
    assert.equal(await page.locator('.cs-etiquette').count(), 0, 'plus d’étiquette');
    await tool.getByLabel('Noms', { exact: true }).check();
    // routes: the exit arrows
    assert.ok(await page.locator('.cs-sortie').count() >= 1, 'une flèche de sortie');
    await tool.getByRole('button', { name: 'Routes' }).click();
    assert.equal(await page.locator('.cs-sortie').count(), 0, 'flèches masquées');
    await ctx.close();
  });

  it('le cadre des commandes laisse passer le pointeur : un glisser parti sous les commandes déplace la vue (E-23 et E-21)', async () => {
    const e23 = await systeme('Léa');
    const m = await modes(e23.page).boundingBox();
    const sortie = await outils(e23.page).boundingBox();
    assert.ok(m && sortie);
    // carte-allure: the controls are the reference's row of boxes, so the switch's row is full: under the stack, over nothing
    // but the frame
    const pile = await e23.page.locator('.cc-haut-gauche').boundingBox();
    const [x0, y0] = [m.x + 20, pile.y + pile.height + 30];
    assert.equal(await e23.page.evaluate((c: number[]) => document.elementFromPoint(c[0]!, c[1]!)?.closest('[role="toolbar"], .cc-colonne') === null, [x0, y0]), true, 'le point est hors de tout contrôle');
    const avant = await e23.page.evaluate(() => (window as Any).__carteSysteme().decalage);
    await e23.page.mouse.move(x0, y0);
    await e23.page.mouse.down();
    await e23.page.mouse.move(x0 + 40, y0 + 40, { steps: 4 });
    await e23.page.mouse.move(x0 + 80, y0 + 80, { steps: 4 });
    await e23.page.mouse.up();
    const apres = await e23.page.evaluate(() => (window as Any).__carteSysteme().decalage);
    assert.equal(Math.round(apres[0] - avant[0]), 80, 'la vue a suivi le glisser');
    await e23.ctx.close();

    const e21 = await galaxie('Léa');
    const gm = await modes(e21.page).boundingBox();
    assert.ok(gm);
    const pg = await e21.page.locator('.cc-haut-gauche').boundingBox();
    const [x1, y1] = [gm.x + 20, pg.y + pg.height + 30];
    assert.equal(await e21.page.evaluate((c: number[]) => document.elementFromPoint(c[0]!, c[1]!)?.closest('[role="toolbar"]') === null, [x1, y1]), true);
    const avant21 = await e21.page.locator('g.gx-systeme[aria-label="Vael"] circle.gx-point').evaluate((c: Element) => c.getBoundingClientRect().x);
    await e21.page.mouse.move(x1, y1);
    await e21.page.mouse.down();
    await e21.page.mouse.move(x1 + 60, y1 + 10, { steps: 5 });
    await e21.page.mouse.up();
    const apres21 = await e21.page.locator('g.gx-systeme[aria-label="Vael"] circle.gx-point').evaluate((c: Element) => c.getBoundingClientRect().x);
    assert.ok(Math.abs(apres21 - avant21 - 60) <= 2, `la carte a suivi le glisser (${avant21} puis ${apres21})`);
    await e21.ctx.close();
  });

  it('E-23 à 390 px : cibles de 44 px, et la joueuse n’a que deux modes', async () => {
    const { page, ctx } = await systeme('Léa', '', 390, 780);
    assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts(), ['Consulter', 'Voyage']);
    const hauteurs = await page.evaluate(() => [...document.querySelectorAll('.commandes-carte [role="toolbar"] [role="radio"], .commandes-carte [role="toolbar"] button, .commandes-carte [role="toolbar"] .case')]
      .map((e) => e.getBoundingClientRect().height).filter((h) => h > 0));
    assert.ok(hauteurs.length >= 5);
    for (const h of hauteurs) assert.ok(h >= 43.5, `cible de ${h} px`);
    await cap(page, 'e23-390-lea');
    await ctx.close();
  });
});
