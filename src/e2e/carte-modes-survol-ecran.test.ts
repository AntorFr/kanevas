// ecrans: outil, cartes
// Browser test of kanevas-carte-rendu-modes-survol (B-121, E-21, E-23, AD-modes-2, CG-23, CG-24, CS-32), written from the exit
// criterion, not from the code. Neutral fixture (AD-131): the seed « Éneria d'essai » (Port-Sel, Vael, Hesper and their routes),
// a system hidden from the players, and a system with two bodies. What a name may be is proved at the door of the read (AD-68);
// here only what is seen. Screenshots go to /tmp/cap-modes-survol.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modes-survol';
const O = { q: 80, r: 81 };
const CACHE = { q: 9, r: 3 };

describe('E-21 et E-23 : au survol la case s’éclaire et la ligne d’état donne la place ; choisir un système n’en trace que les routes', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let adresse = '';

  const ouvre = async (compte: string, chemin: string, largeur = 1280, hauteur = 900) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: largeur, height: hauteur } });
    await a.ctx.close();
    const page = await ctx.newPage();
    await page.goto(chemin);
    return { page, ctx };
  };
  const galaxie = async (compte: string, suite = '') => {
    const c = await ouvre(compte, adresse + suite);
    await c.page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    return c;
  };
  const systeme = async (compte: string) => {
    const c = await ouvre(compte, `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${O.q}/${O.r}`, 1280, 800);
    await c.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await c.page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    return c;
  };
  const ligne = (page: Any) => page.locator('.ligne-etat-carte');
  const survolTexte = async (page: Any) => (await ligne(page).locator('[data-survol]').allInnerTexts()).join('|');
  const cap = (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png` });
  /** Moves the mouse onto hexagon (q, r), found by scanning around Vael's disc for the lit case's `data-case`; only a drawn hexagon
   *  lights up (carte-allure), so `facultatif` returns false when it is not drawn instead of failing. */
  const survoleCase = async (page: Any, q: number, r: number, facultatif = false) => {
    const b = await page.locator('g.gx-systeme[aria-label="Vael"] .gx-point').boundingBox();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    for (let dy = -400; dy <= 400; dy += 12) for (let dx = -600; dx <= 600; dx += 12) {
      await page.mouse.move(cx + dx, cy + dy);
      if ((await page.evaluate(() => document.querySelector('.gx-case-survol')?.getAttribute('data-case') ?? null)) === `${q},${r}`) return true;
    }
    if (facultatif) return false;
    assert.fail(`hexagone ${q},${r} introuvable à l'écran`);
  };
  const routes = (page: Any) => page.locator('g.gx-route').count();

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-survol-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    gid = Number(adresse.split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.5,NULL,'',?,?,?)");
      sys.run(gid, univers, 'sv-cache', 'Redoute interdite', CACHE.q, CACHE.r, 1, 1, null);
      // the route that does not touch Vael (Port-Sel to Hesper) made public: the one choosing Vael must drop
      const id = (nom: string) => (db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND nom = ?').get(gid, nom) as { id: number }).id;
      db.prepare('UPDATE swn_routes SET publique = 1 WHERE galaxie_id = ? AND ((depuis_id = ? AND vers_id = ?) OR (depuis_id = ? AND vers_id = ?))').run(gid, id('Port-Sel'), id('Hesper'), id('Hesper'), id('Port-Sel'));
      const centre = sys.run(gid, univers, 'sv-centre', 'Système neutre', O.q, O.r, 0, 0, 8).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'etoile', 'etoile', null, 0, 'jaune', 'Étoile', 0, 0, 1);
      ast.run(centre, 'p1', 'planete', null, 0, 'tellurique', 'Première', 1, 4, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-21 : survoler Vael éclaire sa case et la ligne dit « hexagone 7, 0 · Vael » ; une case vide dit « vide » ; quitter la carte les éteint', async () => {
    const { page, ctx } = await galaxie('Léa');
    assert.equal(await page.locator('.gx-case-survol').count(), 0, 'rien d’éclairé sans souris');
    await survoleCase(page, 7, 0);
    assert.equal(await survolTexte(page), 'hexagone 7, 0 · Vael');
    assert.equal(await page.locator('.gx-case-survol').count(), 1);
    await cap(page, 'survol-vael');
    // A hexagon of Vael's halo with no defined system (a drawn star may sit there: the line says so, never a name).
    await survoleCase(page, 8, 0);
    assert.match(await survolTexte(page), /^hexagone 8, 0 · (vide|système non défini)$/, 'case sans système pour Léa : la place, sans nom');
    await page.mouse.move(2, 2);
    await page.locator('.gx-case-survol').waitFor({ state: 'detached' });
    assert.equal(await survolTexte(page), '');
    await ctx.close();
  });

  it('E-21 : jamais le nom d’un système caché pour Léa ; le MJ le lit', async () => {
    const lea = await galaxie('Léa');
    await survoleCase(lea.page, CACHE.q, CACHE.r, true);
    const texte = await ligne(lea.page).innerText();
    assert.ok(!texte.includes('Redoute'), `fuite : ${texte}`);
    assert.ok(!(await lea.page.content()).includes('Redoute interdite'), 'le nom n’est nulle part dans la page de Léa');
    await lea.ctx.close();
    const antor = await galaxie('Antor');
    await survoleCase(antor.page, CACHE.q, CACHE.r);
    assert.equal(await survolTexte(antor.page), 'hexagone 9, 3 · Redoute interdite');
    await antor.ctx.close();
  });

  it('E-21 : la ligne d’état « status » est un nœud à part, et le survol n’est pas annoncé (aucun aria-live)', async () => {
    const { page, ctx } = await galaxie('Léa');
    await survoleCase(page, 7, 0);
    assert.equal(await ligne(page).locator('[role="status"]').count(), 1);
    assert.equal(await ligne(page).locator('[data-survol]').getAttribute('aria-live'), null);
    assert.equal(await ligne(page).locator('[data-survol][role="status"]').count(), 0);
    assert.equal(await ligne(page).locator('[role="status"]').innerText(), '', 'rien d’annoncé par le survol seul');
    await ctx.close();
  });

  // carte-allure: as on the reference, a chosen system keeps every route; those not touching it fade on the canvas.
  it('E-21 : choisir Vael garde toutes les routes, « Routes » éteinte masque tout, ne rien choisir les garde', async () => {
    const { page, ctx } = await galaxie('Léa');
    const toutes = await routes(page);
    assert.equal(toutes, 3, 'fixture : Port-Sel–Vael, Vael–Hesper, Port-Sel–Hesper');
    const vael = page.locator('g.gx-systeme[aria-label="Vael"]');
    await vael.click();
    await page.getByRole('heading', { name: 'Vael' }).first().waitFor();
    const touche = await page.locator('g.gx-route').evaluateAll((gs: Element[]) => gs.map((g) => g.textContent ?? ''));
    const apres = await routes(page);
    assert.equal(apres, toutes, `toutes les routes restent : ${apres} sur ${toutes} (${touche})`);
    await cap(page, 'choisi-vael');
    // « Routes » éteinte : rien, même avec un système choisi
    const puce = page.getByRole('toolbar', { name: 'Outils de la carte' }).getByRole('button', { name: 'Routes' });
    await puce.click();
    assert.equal(await routes(page), 0, `routes éteintes, système choisi : ${touche}`);
    await puce.click();
    assert.equal(await routes(page), apres);
    // ne rien choisir : toutes reviennent (Échap ou clic dans le vide)
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 5);
    await page.waitForFunction((n: number) => document.querySelectorAll('g.gx-route').length === n, toutes);
    assert.equal(await routes(page), toutes, 'ne rien choisir rétablit toutes les routes');
    await ctx.close();
  });

  // carte-allure: the line reads the point under the pointer as the reference does, « orbite 1 · 4 h · Première ».
  it('E-23 : survoler un astre donne « orbite 1 · 4 h · Première » ; quitter la carte efface la ligne', async () => {
    const { page, ctx } = await systeme('Léa');
    const corps = page.getByRole('button', { name: /^Première,/ });
    await corps.hover();
    assert.equal(await survolTexte(page), 'orbite 1 · 4 h · Première');
    assert.equal(await ligne(page).locator('[data-survol][aria-live]').count(), 0);
    await cap(page, 'survol-astre');
    await page.mouse.move(3, 3);
    await page.waitForFunction(() => (document.querySelector('[data-survol]')?.textContent ?? '') === '');
    await ctx.close();
  });
});
