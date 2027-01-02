// ecrans: outil, cartes
// sujet: cadre
// Browser test of kanevas-carte-rendu-modes-consulter (B-121, P-28, P-30, E-21, E-23, AD-modes-2, CS-35, CG-6, CG-17, CG-20, CG-29, M-4),
// written from the exit criterion and docs/ecrans.md « The modes in detail », not from the code. Neutral fixture (AD-131): the seed
// « Éneria d'essai » (Port-Sel, Vael, Hesper) plus a zone shown by default, a zone that is not, and a system with two bodies.
// The effect of a zone or a route is proved at its door elsewhere; here only what is seen. Screenshots go to /tmp/cap-modes-consulter.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import { attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-modes-consulter';
const O = { q: 80, r: 81 };

// The frame draws a map's buttons one effect after the map's own state (CommandesSurface): a read right after a gesture waits for it.
const devient = async (lire: () => Promise<unknown>, voulu: unknown, message?: string): Promise<void> => {
  const fin = Date.now() + 5000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, message);
};

describe('E-21 et E-23 : les commandes flottent dans la carte, mode consulter', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let adresse = '';
  let base = '';
  let clePirate = '';
  let cleCachee = '';
  let fichierBase = '';
  const adrSysteme = `/univers/__U__/outils/swn/galaxie/__G__/interieur/${O.q}/${O.r}`;

  const api = async (method: string, path: string, data?: Any) => {
    const c = await connecte(browser, srv.base, 'Antor');
    const r = await c.page.request.fetch(path, { method, data });
    const corps = await r.json().catch(() => null);
    await c.ctx.close();
    return { status: r.status(), corps };
  };
  /** A page of `compte`; `avant` runs before every document (a stub of the storage, a marker). */
  /** A touch screen (44 px targets come from a coarse pointer, B-172), for the next pages opened. */
  let tactile = false;
  const ouvre = async (compte: string, chemin: string, largeur = 1280, hauteur = 900, avant?: () => void) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: largeur, height: hauteur }, hasTouch: tactile, isMobile: tactile });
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
    await attendreSysteme(c.page);
    await c.page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    return c;
  };
  const outils = (page: Any) => page.getByRole('toolbar', { name: 'Outils de la carte' });
  const modes = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  const voyage = (page: Any) => page.getByRole('button', { name: 'Voyage', exact: true });
  /** The three modes of the map through « Explorer | Éditer » and the « Voyage » toggle (AD-cartes-rendu-2). */
  const segment = (page: Any, nom: string) => (nom === 'Voyage' ? voyage(page) : page.getByRole('radio', { name: nom === 'Créer / modifier' ? 'Éditer' : 'Explorer', exact: true }));
  const actif = async (page: Any, nom: string): Promise<boolean> => {
    const enVoyage = (await voyage(page).evaluateAll((els: Element[]) => els.some((e) => e.getAttribute('aria-pressed') === 'true')));
    if (nom === 'Voyage') return enVoyage;
    // one mode only (a player): no control, the map is in « Consulter » unless « Voyage » is pressed
    if (nom === 'Consulter' && (await segment(page, nom).count()) === 0) return !enVoyage;
    const coche = (await segment(page, nom).getAttribute('aria-checked')) === 'true';
    return nom === 'Consulter' ? coche && !enVoyage : coche;
  };
  const aller = async (page: Any, nom: string) => {
    await choisir(page, nom);
    await devient(() => actif(page, nom), true, `« ${nom} » affiché`);
  };
  const choisir = async (page: Any, nom: string) => {
    if (await actif(page, nom)) return;
    if (nom === 'Voyage') { if ((await voyage(page).count()) === 0) await aller(page, 'Consulter'); await voyage(page).click(); return; }
    if (nom === 'Consulter' && (await voyage(page).evaluateAll((els: Element[]) => els.some((e) => e.getAttribute('aria-pressed') === 'true')))) { await voyage(page).click(); return; }
    await segment(page, nom).click();
  };
  const noms = (page: Any) => page.locator('g.gx-systeme text').filter({ hasText: /\S/ }).count();
  /** The names of the drawn zones (the player's read carries no key, only the name in the zone's label). */
  const zonesDessinees = (page: Any) => page.evaluate(() => [...document.querySelectorAll('g.gx-zone')].map((g) => g.textContent ?? ''));
  const cap = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png` });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-modes-')), 'k.db');
    fichierBase = dbPath;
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
    await devient(() => actif(lea.page, 'Consulter'), true);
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
      await devient(() => actif(page, 'Consulter'), true, suite);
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
    await devient(() => actif(page, 'Voyage'), true);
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
    await devient(() => actif(refus.page, 'Voyage'), true);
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
    await devient(() => actif(page, 'Créer / modifier'), true);
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').length === 0);
    await devient(() => actif(page, 'Consulter'), true);
    assert.equal(await page.getByRole('button', { name: 'Placer un système' }).count(), 0, 'aucune écriture en mode joueur');
    await ctx.close();
  });

  it('une boîte de dialogue ouverte, l’interrupteur de mode n’est atteignable ni au clic ni au clavier', async () => {
    const { page, ctx } = await galaxie('Antor', '?mode=edition'); // « Renommer » is a write: it exists in « Créer / modifier » only (AD-modes-4)
    await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Renommer' }).click();
    const dialogue = page.getByRole('dialog');
    await dialogue.waitFor();
    const boite = await segment(page, 'Consulter').boundingBox();
    assert.ok(boite);
    await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await devient(() => actif(page, 'Créer / modifier'), true, 'le clic ne change pas le mode');
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      const dans = await page.evaluate(() => document.activeElement?.closest('[role="radiogroup"][aria-label="Mode de l’outil"]') !== null);
      assert.equal(dans, false, 'Tab n’atteint pas l’interrupteur');
    }
    await page.keyboard.press('Escape');
    await dialogue.waitFor({ state: 'detached' });
    await aller(page, 'Voyage');
    await devient(() => actif(page, 'Voyage'), true, 'l’interrupteur revit boîte fermée');
    await ctx.close();
  });

  it('à 390 px les outils se replient sur deux lignes et chaque cible mesure au moins 44 px (les modes sont des lignes de « Commandes »)', async () => {
    for (const compte of ['Léa', 'Antor']) {
      const { page, ctx } = await galaxie(compte, '', 390, 780);
      const cibles = await page.evaluate(() => [...document.querySelectorAll('.commandes-carte [role="toolbar"] button, .commandes-carte [role="toolbar"] input, .commandes-carte [role="toolbar"] [role="radio"], .commandes-carte [role="toolbar"] .case')]
        .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || e.tagName).slice(0, 20), h: r.height, w: r.width, x: r.right }; }).filter((c) => c.h > 0));
      assert.ok(cibles.length >= 6, `${compte} : des cibles ont été mesurées`);
      for (const c of cibles.filter((k) => k.t !== 'INPUT')) assert.ok(c.h >= 43.5, `${compte} : « ${c.t} » mesure ${c.h} px de haut`);
      for (const c of cibles) assert.ok(c.x <= 390, `${compte} : « ${c.t} » dépasse la fenêtre (${c.x})`);
      // folded: the tools no longer fit one row, they sit on at least two
      const rangs = await outils(page).evaluate((el: Element) => new Set([...el.children].map((c) => Math.round(c.getBoundingClientRect().top))).size);
      assert.ok(rangs >= 2, `${compte} : les outils se replient (${rangs} ligne)`);
      await cap(page, `390-${compte}`);
      await ctx.close();
    }
  });

  it('à 390 px, en E-23, le MJ a deux segments de 44 px et l’interrupteur ne recouvre pas la colonne de zoom', async () => {
    tactile = true;
    try {
      for (const lieu of ['systeme']) {
        const { page, ctx } = lieu === 'galaxie' ? await galaxie('Antor', '', 390, 780) : await systeme('Antor', '', 390, 780);
        // below 760 px the mode control is the first line of the frame's « Commandes » (AD-cartes-rendu-2)
        await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
        assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts(), ['Explorer', 'Éditer']);
        const m = await page.evaluate(() => {
          const radios = [...document.querySelectorAll('[role="menu"] [role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]')].map((e) => e.getBoundingClientRect());
          return { gauche: Math.min(...radios.map((r) => r.left)), droite: Math.max(...radios.map((r) => r.right)), hauteurs: radios.map((r) => r.height), rangs: new Set(radios.map((r) => Math.round(r.top))).size };
        });
        assert.equal(m.rangs, 1, `${lieu} : les deux segments tiennent sur une seule ligne`);
        assert.ok(m.gauche >= 0 && m.droite <= 390, `${lieu} : dans la fenêtre`);
        for (const h of m.hauteurs) assert.ok(h >= 43.5, `${lieu} : segment de ${h} px`);
        await ctx.close();
      }
    } finally { tactile = false; }
  });

  it('E-23 : décocher « Orbites » retire les orbites, puis « Heures » les repères d’heure ; « Noms » les étiquettes ; « Routes » les flèches de sortie', async () => {
    const { page, ctx } = await systeme('Antor');
    const tool = outils(page);
    assert.deepEqual(await modes(page).getByRole('radio').allInnerTexts(), ['Explorer', 'Éditer']);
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
    const m = await e23.page.locator('.cc-haut-gauche').boundingBox(); // a player has one mode: no control, the stack starts with « Voyage »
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
    const gm = await e21.page.locator('.pastille-cadre').boundingBox();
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

  it('E-23 à 390 px : cibles de 44 px, et la joueuse n’a que « Voyage »', async () => {
    tactile = true;
    try {
      const { page, ctx } = await systeme('Léa', '', 390, 780);
      assert.equal(await modes(page).count(), 0, 'un seul mode : pas de contrôle');
      const hauteurs = await page.evaluate(() => [...document.querySelectorAll('.commandes-carte [role="toolbar"] [role="radio"], .commandes-carte [role="toolbar"] button, .commandes-carte [role="toolbar"] .case')]
        .map((e) => e.getBoundingClientRect().height).filter((h) => h > 0));
      assert.ok(hauteurs.length >= 4);
      for (const h of hauteurs) assert.ok(h >= 43.5, `cible de ${h} px`);
      await cap(page, 'e23-390-lea');
      // « Voyage » is a line of « Commandes » below 760 px
      await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
      const ligne = page.getByRole('menuitemcheckbox', { name: 'Voyage', exact: true });
      assert.equal(await ligne.count(), 1);
      assert.ok((await ligne.boundingBox()).height >= 43.5, 'cible de 44 px');
      await ctx.close();
    } finally { tactile = false; }
  });

  // kanevas-navigation-univers-cartes-rendu-modes (AD-cartes-rendu-1 to 3, 5), written from the exit criterion, not from the code.
  const entreCommandes = async (page: Any, ligne: string) => {
    const bouton = page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true });
    if ((await bouton.count()) === 0) return 0; // nothing in it at 1280 px in « Explorer »
    await bouton.click();
    const n = await page.getByRole('menuitem', { name: ligne }).count();
    await page.keyboard.press('Escape');
    return n;
  };

  it('E-21 en surface : ni barre documents ni main.principal, pastille « Cartes · titre », modes et « Voyage » dans .commandes, « Plein écran » juste avant l’assistant ; un clic sur un système ouvre le panneau, sans « Fiche »', async () => {
    const { page, ctx } = await galaxie('Antor');
    assert.equal(await page.locator('main.principal').count(), 0, 'aucun main.principal');
    assert.equal(await page.locator('.cadre-surface').count(), 1, 'le cadre surface');
    assert.equal(await page.locator('.gx-entete').count(), 0);
    assert.match(((await page.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' '), /Cartes · Galaxie d'essai/);
    const rangee = page.locator('.commandes');
    assert.equal(await rangee.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 1, '« Explorer | Éditer » est dans .commandes');
    assert.equal(await rangee.getByRole('button', { name: 'Voyage', exact: true }).count(), 1, '« Voyage » est dans .commandes');
    assert.equal(await page.evaluate(() => document.querySelector('#assistant-bouton')?.previousElementSibling?.getAttribute('aria-label')), 'Plein écran');
    await page.locator('g.gx-systeme[aria-label="Vael"] .gx-point').click();
    const panneau = page.getByRole('complementary', { name: 'Système' });
    await panneau.getByRole('heading', { name: 'Vael' }).waitFor();
    assert.equal(await panneau.getByText('Fiche', { exact: true }).count(), 0, 'sans « Fiche »');
    assert.equal(await panneau.getByRole('link', { name: /^Fiche/ }).count(), 0);
    await ctx.close();
  });

  it('« Éditer » ne change pas l’historique et met ?mode=edition, « Voyage » disparaît et « Commandes » liste « Renommer » ; « Explorer » rend l’adresse sans ?mode=', async () => {
    const { page, ctx } = await galaxie('Antor');
    assert.equal(await entreCommandes(page, 'Renommer'), 0, 'pas de « Renommer » en « Explorer »');
    const longueur = await page.evaluate(() => history.length);
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();
    await page.waitForFunction(() => location.search.includes('mode=edition'));
    assert.equal(await page.evaluate(() => history.length), longueur, 'l’historique garde sa longueur');
    await devient(() => page.getByRole('button', { name: 'Voyage', exact: true }).count(), 0, '« Voyage » disparaît en « Éditer »');
    await devient(() => entreCommandes(page, 'Renommer'), 1, '« Commandes » liste « Renommer »');
    // Connection lost (charte, « Banner »): every write of the galaxy in « Commandes » is aria-disabled and fires nothing, at 1280 and
    // at 390 px, the menu opened before the loss included; all of them come back with the network.
    const ECRITURES = ['Renommer', 'Cacher aux joueurs', 'Document MJ…', 'Graine…', 'Réglages du générateur…', 'Supprimer la galaxie…'];
    const etats = () => Promise.all(ECRITURES.map((nom) => page.getByRole('menuitem', { name: nom, exact: true }).getAttribute('aria-disabled')));
    const reseau = async (coupe: boolean) => {
      await ctx.setOffline(coupe);
      await page.evaluate((e: string) => window.dispatchEvent(new Event(e)), coupe ? 'offline' : 'online');
      await page.getByText('Connexion perdue.').first().waitFor({ state: coupe ? 'visible' : 'detached' });
    };
    const ecritures: string[] = [];
    page.on('request', (r: Any) => { if (r.method() !== 'GET') ecritures.push(`${r.method()} ${r.url()}`); });
    const adresseAvant = page.url();
    for (const [largeur, hauteur] of [[1280, 900], [390, 844]] as const) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
      await devient(etats, ECRITURES.map(() => null), `en ligne à ${largeur} px : entrées actives`);
      await reseau(true);
      await devient(etats, ECRITURES.map(() => 'true'), `connexion perdue à ${largeur} px, menu déjà ouvert : entrées inertes`);
      for (const nom of ECRITURES) await page.getByRole('menuitem', { name: nom, exact: true }).click({ force: true });
      assert.equal(await page.getByRole('dialog').count() + await page.getByRole('alertdialog').count(), 0, 'aucun dialogue ouvert');
      assert.equal(page.url(), adresseAvant, '« Réglages du générateur… » ne navigue pas');
      assert.deepEqual(ecritures, [], 'aucune écriture envoyée');
      await cap(page, `connexion-perdue-${largeur}`);
      await page.keyboard.press('Escape');
      await page.getByRole('menu', { name: 'Commandes' }).waitFor({ state: 'detached' });
      await reseau(false);
      await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
      await devient(etats, ECRITURES.map(() => null), `réseau revenu à ${largeur} px : entrées actives`);
      await page.keyboard.press('Escape');
      await page.getByRole('menu', { name: 'Commandes' }).waitFor({ state: 'detached' });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole('radio', { name: 'Explorer', exact: true }).click();
    await page.waitForFunction(() => !location.search.includes('mode='));
    assert.equal(await page.evaluate(() => history.length), longueur);
    await devient(() => page.getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    await ctx.close();
  });

  it('une joueuse sur ?mode=edition n’a pas de contrôle de modes et a « Voyage » ; elle bascule consulter ↔ voyage', async () => {
    const { page, ctx } = await galaxie('Léa', '?mode=edition');
    assert.equal(await page.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 0);
    const v = page.getByRole('button', { name: 'Voyage', exact: true });
    await devient(() => v.getAttribute('aria-pressed'), 'false');
    await v.click();
    await page.waitForFunction(() => location.search.includes('mode=voyage'));
    await devient(() => v.getAttribute('aria-pressed'), 'true');
    await v.click();
    await page.waitForFunction(() => !location.search.includes('mode='));
    await devient(() => v.getAttribute('aria-pressed'), 'false');
    await ctx.close();
  });

  it('Antor en « Voyage » ou en « Éditer » bascule en mode Joueur : l’adresse ne prend jamais ?mode=joueur (AD-cartes-rendu-3)', async () => {
    const voyage = await galaxie('Antor', '?mode=voyage');
    const v = voyage.page.getByRole('button', { name: 'Voyage', exact: true });
    await devient(() => v.getAttribute('aria-pressed'), 'true');
    await voyage.page.getByRole('radio', { name: /Joueur/ }).click();
    await voyage.page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    assert.match(voyage.page.url(), /mode=voyage/);
    assert.doesNotMatch(voyage.page.url(), /joueur/);
    await devient(() => v.getAttribute('aria-pressed'), 'true', '« Voyage » reste pressé');
    await voyage.ctx.close();

    const edition = await galaxie('Antor', '?mode=edition');
    assert.equal(await edition.page.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 1);
    await edition.page.getByRole('radio', { name: /Joueur/ }).click();
    await edition.page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await edition.page.getByRole('radiogroup', { name: 'Mode de l’outil' }).waitFor({ state: 'detached' });
    assert.doesNotMatch(edition.page.url(), /mode=/, 'ni ?mode= ni joueur');
    assert.equal(await edition.page.getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    await edition.ctx.close();
  });

  /** The sounds' bar is shown, then the two maps are reached inside the application (a `goto` would stop the sound). */
  const barreAuPied = async (largeur: number, hauteur: number): Promise<void> => {
    const { page, ctx } = await ouvre('Antor', `/univers/${univers}/sons`, largeur, hauteur);
    const barre = page.locator('.barre-lecteur');
    await page.getByRole('button', { name: /Écouter Taverne du pied/ }).click();
    await barre.waitFor();
    const va = (chemin: string) => page.evaluate((h: string) => { history.pushState({}, '', h); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, chemin);
    const auPied = async (ou: string) => {
      await devient(async () => { const b = await barre.boundingBox(); return b && Math.round(b.y + b.height); }, hauteur, `${ou} : la barre touche le bas de la fenêtre`);
      assert.equal(await barre.count(), 1, `${ou} : une seule barre`);
      assert.ok((await barre.boundingBox())!.y > hauteur / 2, `${ou} : au pied, pas en tête`);
    };
    // a trial click fails when another element (the bar) receives the pointer
    const libre = async (ou: string, cibles: Any[]) => { for (const c of cibles) await c.click({ trial: true, timeout: 5000 }).catch((e: Error) => assert.fail(`${ou} : couvert ${c} — ${e.message.slice(0, 300)}`)); };
    const commandes = async (ou: string) => {
      await auPied(ou);
      const rangee = [page.locator('.pastille-cadre').getByRole('button', { name: 'Rechercher' }), page.locator('#assistant-bouton button')];
      if (largeur < 760) rangee.push(page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }));
      else rangee.push(page.getByRole('radio', { name: 'Explorer', exact: true }), voyage(page), page.getByRole('button', { name: 'Plein écran', exact: true }));
      await libre(ou, [...rangee, page.getByRole('button', { name: 'Tout couper' })]);
    };
    // once the panel's entry is over, it stops above the bar
    const panneauAuDessus = async (ou: string) => {
      const panneau = page.locator('.panneau-lateral').first();
      await panneau.waitFor();
      await attendreTransitions(page);
      await devient(async () => { const p = await panneau.boundingBox(); const b = await barre.boundingBox(); return !!p && !!b && p.y + p.height <= b.y + 0.5; }, true, `${ou} : le panneau s’arrête au-dessus de la barre`);
    };

    await va(adresse.replace(srv.base, ''));
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    await commandes(`E-21 à ${largeur} px`);
    await page.locator('g.gx-systeme[aria-label="Vael"]').click();
    await panneauAuDessus(`E-21 à ${largeur} px`);

    await va(adrSysteme.replace('__U__', String(univers)).replace('__G__', String(gid)));
    await attendreSysteme(page);
    await commandes(`E-23 à ${largeur} px`);
    await libre(`E-23 à ${largeur} px`, [page.getByRole('link', { name: 'Galaxie', exact: true }), page.getByRole('button', { name: 'Autre système…' })]);
    if (largeur >= 760) await panneauAuDessus(`E-23 à ${largeur} px`);

    // back to a documents page: the same sound, the same bar
    await va(`/univers/${univers}/sons`);
    await page.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
    await auPied(`E-31 à ${largeur} px`);
    await page.getByRole('button', { name: 'Tout couper' }).click();
    await barre.waitFor({ state: 'detached' });
    await ctx.close();
  };

  it('à 390 px un seul « Commandes » et l’assistant ; à 760 px la pastille, .commandes et la place haut-gauche de la carte ne se coupent pas', async () => {
    const tel = await galaxie('Antor', '', 390, 780);
    await tel.page.getByRole('button', { name: 'Commandes', exact: true }).first().waitFor();
    assert.equal(await tel.page.getByRole('button', { name: 'Commandes', exact: true }).count(), 1, 'un seul « Commandes »');
    assert.equal(await tel.page.locator('#assistant-bouton').count(), 1);
    assert.equal(await tel.page.locator('.commandes').getByRole('radiogroup').count(), 0, 'les modes sont des lignes de « Commandes »');
    await tel.page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    for (const mode of ['Explorer', 'Éditer']) assert.equal(await tel.page.getByRole('radio', { name: mode, exact: true }).count(), 1, `${mode} : première ligne de « Commandes »`);
    for (const [role, ligne] of [['menuitemcheckbox', 'Voyage'], ['menuitem', 'Plein écran']] as const) assert.equal(await tel.page.getByRole(role, { name: ligne }).count(), 1, ligne);
    await tel.page.keyboard.press('Escape');
    await cap(tel.page, 'e21-390-antor');
    await tel.ctx.close();

    const { page, ctx } = await galaxie('Antor', '?mode=edition', 760, 800);
    const boites = [] as { nom: string; b: { x: number; y: number; width: number; height: number } }[];
    for (const [nom, sel] of [['pastille', '.pastille-cadre'], ['commandes', '.commandes'], ['haut-gauche', '.cc-haut-gauche']] as const) {
      const b = await page.locator(sel).first().boundingBox();
      assert.ok(b, nom);
      boites.push({ nom, b });
    }
    for (let i = 0; i < boites.length; i++) for (let j = i + 1; j < boites.length; j++) {
      const [a, c] = [boites[i]!, boites[j]!];
      const coupe = a.b.x < c.b.x + c.b.width && c.b.x < a.b.x + a.b.width && a.b.y < c.b.y + c.b.height && c.b.y < a.b.y + a.b.height;
      assert.equal(coupe, false, `« ${a.nom} » et « ${c.nom} » se coupent`);
    }
    await cap(page, 'e21-760-edition');
    await ctx.close();

    // B-174 (recette du 27/12) : un son en lecture, la barre reste au pied des deux cartes et ne couvre ni commande ni panneau.
    const depot = await connecte(browser, srv.base, 'Antor');
    await depot.page.goto(`/univers/${univers}/sons`);
    const depose = depot.page.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/sons(\?|$)/.test(r.url()));
    const son = Buffer.alloc(20 * 1024, 1);
    Buffer.from('OggS').copy(son);
    await depot.page.locator('input[type=file]').setInputFiles({ name: 'Taverne du pied.ogg', mimeType: 'audio/ogg', buffer: son });
    assert.equal((await depose).status(), 200);
    await depot.ctx.close();
    for (const [largeur, hauteur] of [[1280, 800], [390, 780]] as const) await barreAuPied(largeur, hauteur);
  });

  it('E-23 en cadre documents : « Explorer | Éditer » et « Voyage » remplacent les trois segments', async () => {
    const mj = await systeme('Antor');
    assert.deepEqual(await modes(mj.page).getByRole('radio').allInnerTexts(), ['Explorer', 'Éditer']);
    assert.equal(await mj.page.getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    assert.equal(await mj.page.getByRole('radio', { name: /Consulter|Créer/ }).count(), 0, 'plus de trois segments');
    await mj.ctx.close();
    const lea = await systeme('Léa');
    assert.equal(await modes(lea.page).count(), 0);
    assert.equal(await lea.page.getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    await lea.ctx.close();
  });

  // The five defects of the feature's verification (2026-12-26), written from their statement, the charter and the mockup.
  const rect = async (l: Any) => { const b = await l.boundingBox(); assert.ok(b, 'visible'); return b as { x: number; y: number; width: number; height: number }; };
  const BANDEAU_JOUEUR = 'Mode Joueur : vous voyez ce que voit un joueur.';
  const lignesCommandes = async (page: Any) => {
    await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menu').waitFor();
  };
  const icones = (page: Any): Promise<number[]> => modes(page).getByRole('radio')
    .evaluateAll((els: Element[]) => els.map((e) => Math.round(e.querySelector('svg')!.getBoundingClientRect().width * 10) / 10));

  it('les icônes d’« Explorer » et d’« Éditer » gardent leurs 14 px : dans la rangée à 760 px, dans « Commandes » à 390 px, E-21 et E-23', async () => {
    for (const ouvrirLa of [galaxie, systeme]) {
      const large = await ouvrirLa('Antor', '', 760, 800);
      assert.deepEqual(await icones(large.page), [14, 14], 'rangée à 760 px');
      await large.ctx.close();
      const tel = await ouvrirLa('Antor', '', 390, 780);
      await lignesCommandes(tel.page);
      assert.deepEqual(await icones(tel.page), [14, 14], 'menu à 390 px');
      await tel.ctx.close();
    }
  });

  /** What of the pill is out of it, drawn over its neighbour, or under the commands. */
  const defautsPastille = (page: Any): Promise<string[]> => page.evaluate(() => {
    const p = document.querySelector('.pastille-cadre')!;
    const cadre = p.getBoundingClientRect();
    const fautes: string[] = [];
    const vus = [...p.querySelectorAll('.sceau, .bouton-univers .nom, .bouton-univers svg, :scope > .sep, .nom-outil svg, .nom-outil .tronque, .titre-cadre, :scope > .bouton-icone')]
      .filter((e) => getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0 && !e.closest('.sceau:not(:scope)'))
      .map((e) => ({ nom: e.getAttribute('class') ?? e.tagName, r: e.getBoundingClientRect() }));
    for (const [i, a] of vus.entries()) {
      if (a.r.left < cadre.left - 0.5 || a.r.right > cadre.right + 0.5) fautes.push(`${a.nom} hors de la pastille`);
      for (const b of vus.slice(i + 1)) {
        if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1) fautes.push(`${a.nom} sur ${b.nom}`);
      }
    }
    const c = document.querySelector('.commandes')!.getBoundingClientRect();
    if (cadre.right > c.left + 0.5) fautes.push('pastille sous les commandes');
    return fautes;
  });

  /** The mode icon button's colours, each against the token it must take (charter, « GM / Player mode toggle »; the mockup at 834). */
  const teintes = (bouton: Any, jeton: 'mj' | 'table') => bouton.evaluate((e: Element, j: string) => {
    const sonde = document.createElement('span');
    e.parentElement!.appendChild(sonde);
    // no named function in here: tsx would wrap it in a helper the page does not have
    const [encre, fond, surface, bord] = [`--${j}`, `--${j}-fond`, '--surface', `--${j}-bord`]
      .map((v) => { sonde.style.color = `var(${v})`; return getComputedStyle(sonde).color; });
    sonde.remove();
    const s = getComputedStyle(e);
    return { encre: s.color === encre, fond: s.backgroundImage.includes(fond!), opaque: s.backgroundColor === surface, lisere: j !== 'mj' || (s.borderTopColor === bord && s.borderTopWidth === '1px') };
  }, jeton);
  const TEINTE = { encre: true, fond: true, opaque: true, lisere: true };
  const teinteDansLesDeuxThemes = async (page: Any, bouton: Any, jeton: 'mj' | 'table', ou: string) => {
    for (const theme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      for (const survol of [false, true]) {
        if (survol) await bouton.hover(); else await page.mouse.move(1, 500);
        await attendreTransitions(page);
        assert.deepEqual(await teintes(bouton, jeton), TEINTE, `${ou}, ${theme}${survol ? ', survolé' : ''}`);
      }
    }
    await page.mouse.move(1, 500);
  };

  it('MJ à 760 et 834 px : la pastille reste lisible (nom d’univers à 834, rien hors d’elle ni superposé), E-21 et E-23, bascule en bouton à bascule ; à 1280 px la bascule est entière', async () => {
    for (const [ecran, ouvrirLa] of [['e21', galaxie], ['e23', systeme]] as const) {
      const { page, ctx } = await ouvrirLa('Antor', '', 834, 1000);
      const compacte = page.locator('.commandes').getByRole('button', { name: 'Mode MJ', exact: true });
      const entiere = page.getByRole('radiogroup', { name: 'Mode d’affichage' });
      for (const largeur of [834, 760]) {
        await page.setViewportSize({ width: largeur, height: 1000 });
        await devient(() => defautsPastille(page), [], `${ecran} à ${largeur} px`);
        await teinteDansLesDeuxThemes(page, compacte, 'mj', `${ecran} à ${largeur} px, Mode MJ`);
        if (largeur === 834) assert.ok((await rect(page.locator('.pastille-cadre .bouton-univers .nom'))).width >= 24, `${ecran} : le nom d’univers se lit à 834 px`);
        await cap(page, `${ecran}-${largeur}-mj-clair`);
        await page.emulateMedia({ colorScheme: 'dark' });
        await attendreTransitions(page);
        await cap(page, `${ecran}-${largeur}-mj-sombre`);
        await page.emulateMedia({ colorScheme: 'light' });
      }
      // the budget is measured, not cut at a width: it gives the full control back, then takes it again
      await page.setViewportSize({ width: 1280, height: 900 });
      await entiere.waitFor();
      assert.equal(await compacte.count(), 0, `${ecran} : entière à 1280 px`);
      await page.setViewportSize({ width: 760, height: 1000 });
      await compacte.waitFor();
      assert.equal(await entiere.count(), 0);
      // the icon toggle still changes the mode by the keyboard; with a player's fewer commands the row may give the full control back
      assert.equal(await compacte.getAttribute('aria-pressed'), 'false');
      await compacte.press('Enter');
      await page.getByText(BANDEAU_JOUEUR).waitFor();
      for (const largeur of [760, 800, 834]) {
        await page.setViewportSize({ width: largeur, height: 1000 });
        await devient(() => defautsPastille(page), [], `${ecran} en mode Joueur à ${largeur} px`);
      }
      // Player mode keeps the Table colours, never the accent of a pressed command; a player's row is shorter, so the icon
      // form shows at the narrowest widths only
      const joueurCompacte = page.locator('.commandes').getByRole('button', { name: 'Mode Joueur', exact: true });
      let largeurJoueur = 0;
      for (let largeur = 834; largeur >= 760 && !largeurJoueur; largeur -= 2) {
        await page.setViewportSize({ width: largeur, height: 1000 });
        await devient(() => defautsPastille(page), []);
        await attendreTransitions(page);
        if (await joueurCompacte.count()) largeurJoueur = largeur;
      }
      assert.ok(largeurJoueur, `${ecran} : la bascule Joueur est réduite à une icône à une largeur au moins`);
      await teinteDansLesDeuxThemes(page, joueurCompacte, 'table', `${ecran} à ${largeurJoueur} px, Mode Joueur`);
      await attendreTransitions(page);
      await cap(page, `${ecran}-${largeurJoueur}-joueur-clair`);
      await page.setViewportSize({ width: 760, height: 1000 });
      const retour = page.locator('.commandes').getByRole('button', { name: 'Mode Joueur', exact: true }).or(entiere.getByRole('radio', { name: 'Mode MJ' }));
      await retour.click();
      await page.getByText(BANDEAU_JOUEUR).waitFor({ state: 'detached' });
      await compacte.waitFor();
      await devient(() => defautsPastille(page), [], `${ecran} revenu en mode MJ`);
      await ctx.close();
    }
  });

  it('mode Joueur du MJ à 390 px : le bandeau est sous la pastille, pas plus large qu’elle, et le « + » du zoom reste cliquable, E-21 et E-23', async () => {
    for (const [ecran, ouvrirLa] of [['e21', galaxie], ['e23', systeme]] as const) {
      const { page, ctx } = await ouvrirLa('Antor', '', 390, 780);
      await lignesCommandes(page);
      await page.getByRole('menuitem', { name: /^Mode MJ/ }).click();
      const bandeau = page.locator('.bandeaux-surface > *', { hasText: BANDEAU_JOUEUR });
      await bandeau.waitFor();
      const plus = page.getByRole('button', { name: 'Zoom avant', exact: true });
      await devient(async () => {
        const [p, b] = [await rect(page.locator('.pastille-cadre')), await rect(bandeau)];
        return [b.width <= p.width + 1, Math.abs(b.x - p.x) <= 1, b.y >= p.y + p.height];
      }, [true, true, true], `${ecran} : bandeau sous la pastille, à gauche, de sa largeur au plus`);
      const z = await rect(plus);
      const dessus = await page.evaluate((pts: number[][]) => pts.map(([x, y]) => document.elementFromPoint(x!, y!)?.closest('button')?.getAttribute('aria-label')),
        [[z.x + 4, z.y + 4], [z.x + z.width / 2, z.y + z.height / 2], [z.x + z.width - 4, z.y + z.height - 4]]);
      assert.deepEqual(dessus, ['Zoom avant', 'Zoom avant', 'Zoom avant'], `${ecran} : rien sur « + »`);
      await cap(page, `${ecran}-390-mode-joueur`);
      await ctx.close();
    }
  });

  it('galaxie cachée, MJ : « MJ seul » est sur un panneau flottant (fond de surface, bordure, ombre), sombre et clair', async () => {
    const visible = (v: number) => { const db = new Database(fichierBase); try { db.prepare('UPDATE swn_galaxies SET visible = ? WHERE id = ?').run(v, gid); } finally { db.close(); } };
    visible(0);
    try {
      for (const largeur of [1280, 390]) {
        const { page, ctx } = await galaxie('Antor', '', largeur, 800);
        const marque = page.locator('.bandeaux-surface').getByText('MJ seul', { exact: true });
        await marque.waitFor();
        for (const theme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme: theme });
          await attendreTransitions(page);
          const style = await marque.evaluate((e: Element) => {
            const panneau = e.closest('.bandeaux-surface > *') as HTMLElement;
            const s = getComputedStyle(panneau);
            const surface = getComputedStyle(document.querySelector('.pastille-cadre')!);
            return { fond: s.backgroundColor === surface.backgroundColor, bordure: s.borderTopWidth, ombre: s.boxShadow !== 'none', distinct: panneau !== e && !panneau.classList.contains('pastille') };
          });
          assert.deepEqual(style, { fond: true, bordure: '1px', ombre: true, distinct: true }, `${theme} ${largeur} px`);
          await cap(page, `e21-${largeur}-cachee-${theme}`);
        }
        await ctx.close();
      }
    } finally { visible(1); }
  });

  it('sous 760 px, « Voyage » et « Contenu » sont des lignes à bascule : état annoncé et coché, au clavier aussi ; les autres lignes restent des actions', async () => {
    const bascule = async (page: Any, nom: string) => {
      await lignesCommandes(page);
      const ligne = page.getByRole('menuitemcheckbox', { name: nom, exact: true });
      const etat = [await ligne.getAttribute('aria-checked'), await ligne.locator('.menu-coche').count()];
      await page.keyboard.press('Escape');
      return etat;
    };
    for (const [ecran, ouvrirLa, noms] of [['e21', galaxie, ['Voyage']], ['e23', systeme, ['Voyage', 'Contenu']]] as const) {
      const { page, ctx } = await ouvrirLa('Léa', '', 390, 780);
      for (const nom of noms) {
        assert.deepEqual(await bascule(page, nom), ['false', 0], `${ecran} « ${nom} » relâché`);
        await lignesCommandes(page);
        const ligne = page.getByRole('menuitemcheckbox', { name: nom, exact: true });
        // reached by the arrows like any line
        for (let i = 0; i < 8 && !(await ligne.evaluate((e: Element) => e === document.activeElement)); i++) await page.keyboard.press('ArrowDown');
        assert.equal(await ligne.evaluate((e: Element) => e === document.activeElement), true, `${ecran} « ${nom} » atteint au clavier`);
        await page.keyboard.press('Enter');
        await devient(() => bascule(page, nom), ['true', 1], `${ecran} « ${nom} » pressé`);
      }
      await lignesCommandes(page);
      assert.equal(await page.getByRole('menuitem', { name: 'Plein écran', exact: true }).count(), 1, '« Plein écran » reste une action');
      assert.equal(await page.getByRole('menuitemcheckbox').count(), noms.length);
      await cap(page, `${ecran}-390-lignes-a-bascule`);
      await ctx.close();
    }
  });

  it('à 390 px en mode Joueur, l’icône du bandeau garde ses 14 px, E-21 et E-23', async () => {
    for (const [ecran, ouvrirLa] of [['e21', galaxie], ['e23', systeme]] as const) {
      const { page, ctx } = await ouvrirLa('Antor', '', 390, 780);
      await lignesCommandes(page);
      await page.getByRole('menuitem', { name: /^Mode MJ/ }).click();
      const bandeau = page.locator('.bandeaux-surface > *', { hasText: BANDEAU_JOUEUR });
      await bandeau.waitFor();
      assert.equal((await rect(bandeau.locator('svg'))).width, 14, ecran);
      await ctx.close();
    }
  });

  it('à 760 px, la bascule de mode activée au clavier garde le focus sur elle, même quand elle change de forme', async () => {
    const { page, ctx } = await galaxie('Antor', '', 760, 1000);
    const compacte = page.locator('.commandes').getByRole('button', { name: 'Mode MJ', exact: true });
    await compacte.waitFor();
    await compacte.press('Enter');
    await page.getByText(BANDEAU_JOUEUR).waitFor();
    // a player's row is shorter: the full control comes back; once it has, it must hold the focus
    await page.getByRole('radiogroup', { name: 'Mode d’affichage' }).waitFor();
    await devient(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName), 'Mode Joueur', 'le focus reste sur la bascule');
    await ctx.close();
  });

  it('à 760 px, le focus suit la bascule de mode dans les deux sens, et une bascule sans focus n’en prend pas', async () => {
    const { page, ctx } = await galaxie('Antor', '', 760, 1000);
    const actif = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
    const compacte = page.locator('.commandes').getByRole('button', { name: 'Mode MJ', exact: true });
    const groupe = page.getByRole('radiogroup', { name: 'Mode d’affichage' });
    await compacte.waitFor();
    // loaded compact: nothing held the focus, so nothing takes it
    assert.equal(await actif(), 'BODY');
    await compacte.press('Enter');
    await groupe.waitFor();
    await devient(actif, 'Mode Joueur', 'le focus passe au groupe');
    // back to the GM, by the arrows: the row gets longer, the toggle shrinks again and keeps the focus
    await page.keyboard.press('ArrowLeft');
    await compacte.waitFor();
    await devient(actif, 'Mode MJ', 'le focus passe au bouton compact');
    // focus elsewhere, then a change of shape by the window: the focus stays where it is
    await page.locator('.commandes').getByRole('button', { name: 'Voyage', exact: true }).focus();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await groupe.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Voyage');
    await ctx.close();
  });
});
