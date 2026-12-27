// ecrans: cartes, systeme
// Browser test of kanevas-carte-rendu-apercus-galaxie-panneau (E-21 panel of a system, B-119, CG-13..15, CG-26), written from the
// exit criterion, not from the code. Neutral fixture: the trial galaxy (Port-Sel 0,0 · Vael 7,0 · Hesper 1,5), two routes of Vael
// typed `pirate` and `public` by SQL, a readable zone around Vael, a sheet linked to one of Vael's bodies. The effect on the data
// (type_lien of a route) has its door: GET systemes/:cle, checked below by `inject`-like request before the screen.
// Screenshots go to /tmp/cap-apercu-panneau (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendre, attendreTransitions, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

/** Waits for the view to settle: no CSS transition running, then a few painted frames (a map eased by script moves frame by frame). */
async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}

const SHOTS = '/tmp/cap-apercu-panneau';

describe('E-21 panneau d’un système : portrait, routes typées, zones, lieux notables, entrer, double clic', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  let fiche = 0;
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const adresse = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const relatif = (page: Any) => new URL(page.url()).pathname.replace(/^\/univers\/[^/]+/, '');
  const rel = () => `/outils/swn/galaxie/${gid}`;

  async function ouvrir(compte: string, largeur = 1280, tactile = false) {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: largeur, height: largeur < 600 ? 844 : 900 }, hasTouch: tactile });
    await ctx.request.post('/connexion-bouchon', { form: { compte }, maxRedirects: 0 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(adresse());
    await page.getByRole('button', { name: 'Port-Sel' }).waitFor();
    return { ctx, page };
  }
  async function dezoomer(page: Any) { const z = page.getByRole('button', { name: 'Zoom arrière' }); if ((await z.getAttribute('aria-disabled')) !== 'true') await z.click(); }
  /**
   * carte-allure: the map opens on the zones shown by default, so a system may start out of the frame, and its name catches no pointer:
   * zoom out until the star is well inside the map, as a user would, and return the star (the target).
   */
  async function etoile(page: Any, nom: string) {
    const point = page.getByRole('button', { name: nom, exact: true }).locator('.gx-point');
    await point.waitFor({ state: 'attached' });
    const dedans = async () => {
      const b = await point.boundingBox(); const c = await page.locator('svg.gx-svg').boundingBox();
      return !!b && b.x > c.x + 70 && b.x < c.x + c.width - 70 && b.y > c.y + 200 && b.y < c.y + c.height - 70;
    };
    for (let i = 0; i < 8 && !(await dedans()); i++) {
      const z = page.getByRole('button', { name: 'Zoom arrière' });
      if ((await z.getAttribute('aria-disabled')) === 'true' || (await z.isDisabled())) break;
      await z.click(); await attendre(page);
    }
    return point;
  }
  const panneau = (page: Any) => page.getByRole('region', { name: 'Système sélectionné' });
  async function selectionner(page: Any, nom: string) {
    // carte-allure: the name catches no pointer, the star is the target
    await (await etoile(page, nom)).click();
    await panneau(page).getByRole('heading', { name: nom }).waitFor();
  }
  /** The screen centre of a drawn star's invisible mark, when the map itself (not a floating control) is under it. */
  async function pointGenere(page: Any, sel = '.gx-genere[data-genere]'): Promise<[number, number]> {
    return page.evaluate((q: string) => {
      for (const e of Array.from(document.querySelectorAll(q))) {
        const b = e.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
        if (document.elementFromPoint(x, y)?.closest('svg.gx-svg')) return [x, y];
      }
      throw new Error('aucune étoile tirée libre');
    }, sel);
  }
  /** A point of the map at least 40 px from every circle: an empty hexagon. */
  async function pointVide(page: Any): Promise<[number, number]> {
    return page.getByRole('img', { name: 'Carte de la galaxie' }).evaluate((el: Any) => {
      const r = el.getBoundingClientRect();
      const cs = Array.from(el.querySelectorAll('circle')).map((c: Any) => { const b = c.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
      for (let x = r.x + 120; x < r.x + r.width - 120; x += 7) for (let y = r.y + 120; y < r.y + r.height - 200; y += 7) {
        if (cs.every(([cx, cy]: number[]) => Math.hypot(cx - x, cy - y) > 40)) return [x, y];
      }
      throw new Error('aucun point vide');
    });
  }

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-panneau-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const ctx = await browser.newContext({ baseURL: srv.base });
    await ctx.request.post('/connexion-bouchon', { form: { compte: 'antor' }, maxRedirects: 0 });
    const us = (await (await ctx.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await ctx.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const r = await ctx.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: 'Comptoir de Vael', sections: [{ titre: 'Présentation', joueursLisent: true }] } });
    assert.equal(r.status(), 201);
    fiche = ((await r.json()) as Any).id;
    await ctx.close();
    sql((db) => {
      const id = (cle: string) => Number((db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND cle = ?').get(gid, cle) as Any).id);
      db.prepare('UPDATE swn_routes SET type_lien = ? WHERE depuis_id = ? AND vers_id = ?').run('pirate', id('port-sel'), id('vael'));
      db.prepare('UPDATE swn_routes SET type_lien = ? WHERE depuis_id = ? AND vers_id = ?').run('public', id('vael'), id('hesper'));
      db.prepare(`INSERT INTO swn_zones (galaxie_id, univers_id, cle, nom, contour, couleur, densite, secret)
        VALUES (?, ?, 'marches-libres', 'Marches libres', '[[5,-3],[10,-3],[10,3],[5,3]]', 'bleu', 0.5, 0)`).run(gid, univers);
      const v = id('vael');
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, description, fiche_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(v, 'pv-soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3, null, null);
      ast.run(v, 'pv-lie', 'planete', null, 0, 'tellurique', 'Vael II', 4, 7, 0.3, null, fiche);
      ast.run(v, 'pv-libre', 'planete', null, 0, 'gazeuse', 'Vael III', 5, 8, 0.3, null, null);
    });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('porte : GET systemes/:cle donne le type de chaque route, et rien d’une route privée à Léa', async () => {
    const ctx = await browser.newContext({ baseURL: srv.base });
    await ctx.request.post('/connexion-bouchon', { form: { compte: 'lea' }, maxRedirects: 0 });
    const r = await ctx.request.get(`/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/systemes/vael`);
    assert.equal(r.status(), 200);
    const j = (await r.json()) as Any;
    const p = j.systeme ?? j;
    const types = Object.fromEntries(p.routes.map((x: Any) => [x.avec.cle, x.type_lien]));
    assert.deepEqual(types, { 'port-sel': 'pirate', hesper: 'public' });
    const h = (await (await ctx.request.get(`/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/systemes/port-sel`)).json()) as Any;
    const ph = h.systeme ?? h;
    assert.deepEqual(ph.routes.map((x: Any) => x.avec.cle), ['vael'], 'la route privée Port-Sel–Hesper n’est pas lue par Léa');
    await ctx.close();
  });

  it('Léa à 1280 px : portrait, nom, Entrer, lignes, routes typées au moteur 2, lieu notable en lien', async () => {
    const { page, ctx } = await ouvrir('lea');
    await dezoomer(page);
    await selectionner(page, 'Vael');
    const p = panneau(page);
    await p.locator('.rg-portrait').waitFor();
    assert.equal(await p.locator('.rg-portrait').count(), 1);
    const entrer = p.getByRole('link', { name: 'Entrer dans le système' });
    assert.equal(await entrer.getAttribute('href'), `${adresse()}/interieur/7/0`);
    // carte-allure: the portrait is the gold-framed link (« Entrer dans le système → » over its foot), no longer a primary button
    assert.ok((await entrer.getAttribute('class'))!.includes('gx-entrer'));
    assert.equal(await page.getByRole('link', { name: 'Ouvrir le système' }).count(), 0);
    const t = (await p.innerText()).replace(/\s+/g, ' ');
    assert.match(t, /Étoile/);
    // carte-allure: one line « hexagone q, r · N cases de <référence> · <zones> » replaces the Hexagone, Zone and Distance lines
    assert.match(t, /hexagone 7, 0 · 7 cases de Port-Sel · Marches libres/);
    // carte-allure: the routes are a table, the durations are those of Spike 1 · 2 · 3 (no more « Moteur 2 » line)
    const routes = p.locator('.gx-table-routes tr[data-famille]');
    assert.equal(await routes.count(), 2);
    const lignes = (await routes.allInnerTexts()).map((x: string) => x.replace(/\s+/g, ' ').trim()).sort();
    assert.deepEqual(lignes, ['Hesper 6 cases 7 j · 4 j · 3 j', 'Port-Sel pirate 7 cases 8 j · 4,5 j · 3,3 j']);
    assert.equal(await routes.filter({ hasText: 'Port-Sel' }).getAttribute('data-famille'), 'pirate');
    assert.equal(await routes.filter({ hasText: 'Hesper' }).getAttribute('data-famille'), 'public');
    const lieu = p.getByRole('link', { name: 'Comptoir de Vael' });
    assert.equal(await lieu.getAttribute('href'), `/univers/${univers}/fiche/${fiche}`);
    assert.equal(await p.getByText('Vael III').count(), 0, 'un astre sans fiche n’est pas un lieu notable');
    assert.equal(await p.getByText('MJ seul').count(), 0);
    await page.screenshot({ path: `${SHOTS}/1-lea-1280.png` });
    // the neighbour of a route selects it, the panel follows
    await p.getByRole('button', { name: 'Hesper' }).click();
    await panneau(page).getByRole('heading', { name: 'Hesper' }).waitFor();
    await ctx.close();
  });

  it('Léa : « Entrer dans le système » mène à la carte du système', async () => {
    const { page, ctx } = await ouvrir('lea');
    await selectionner(page, 'Port-Sel');
    await panneau(page).getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(`**${rel()}/interieur/0/0`);
    await ctx.close();
  });

  it('Antor (MJ) : « MJ seul » sur un système secret, et la route privée est une ligne du panneau', async () => {
    const { page, ctx } = await ouvrir('antor');
    await dezoomer(page);
    await selectionner(page, 'Station fantôme');
    const p = panneau(page);
    assert.ok(await p.getByText('MJ seul').count() >= 1);
    await p.getByRole('link', { name: 'Entrer dans le système' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/2-antor-secret.png` });
    await selectionner(page, 'Port-Sel');
    const lignes = (await panneau(page).locator('.gx-table-routes tr[data-famille]').allInnerTexts()).map((x: string) => x.replace(/\s+/g, ' '));
    assert.equal(lignes.length, 2, `Port-Sel a deux routes pour le MJ : ${lignes}`);
    assert.ok(lignes.some((l: string) => l.startsWith('Hesper') && l.includes('sans type') && l.includes('6 cases') && l.includes('4 j')), `route privée sans type : ${lignes}`);
    await ctx.close();
  });

  it('double clic : sur un système défini il ouvre sa carte, sur un hexagone vide il ne fait rien', async () => {
    const { page, ctx } = await ouvrir('lea');
    const vide = await pointVide(page);
    await page.mouse.dblclick(vide[0], vide[1]);
    await attendre(page);
    await poser(page);
    assert.equal(relatif(page), rel(), 'hexagone vide : on reste sur la galaxie');
    assert.equal(await panneau(page).count(), 0, 'et rien n’est sélectionné');
    await (await etoile(page, 'Port-Sel')).dblclick(); // carte-allure: the star is the target
    await page.waitForURL(`**${rel()}/interieur/0/0`);
    await ctx.close();
  });

  it('double clic sur une étoile tirée : « Système non défini » n’a que Entrer, Hexagone, Zone et la distance, et le double clic l’ouvre', async () => {
    const { page, ctx } = await ouvrir('lea');
    const tiree = page.locator('.gx-genere[data-genere]').first();
    await tiree.waitFor({ state: 'attached' });
    await attendre(page);
    // carte-allure: a drawn star is painted on the canvas; its invisible mark takes no click, the pointer reaches the hexagon under it
    const [x, y] = await pointGenere(page);
    const [q, r] = ((await page.evaluate(([px, py]: number[]) => {
      const m = Array.from(document.querySelectorAll('.gx-genere[data-genere]')).find((e) => { const b = e.getBoundingClientRect(); return Math.abs(b.x + b.width / 2 - px!) < 1 && Math.abs(b.y + b.height / 2 - py!) < 1; });
      return m!.getAttribute('data-genere');
    }, [x, y])) as string).split(',').map(Number);
    await page.mouse.click(x, y);
    const p = panneau(page);
    await p.getByRole('heading', { name: 'Système non défini' }).waitFor();
    assert.equal(await p.getByRole('link', { name: 'Entrer dans le système' }).getAttribute('href'), `${adresse()}/interieur/${q}/${r}`);
    const t = (await p.innerText()).replace(/\s+/g, ' ');
    assert.ok(t.includes(`hexagone ${q}, ${r}`), t);
    assert.equal(await p.getByRole('heading', { name: 'Lieux notables' }).count(), 0);
    assert.equal(await p.getByRole('heading', { name: 'Routes' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Trajet depuis ici' }).count(), 0);
    await page.screenshot({ path: `${SHOTS}/3-tire-1280.png` });
    await page.mouse.dblclick(x, y);
    await page.waitForURL(`**${rel()}/interieur/${q}/${r}`);
    await ctx.close();
  });

  it('une zone lisible où tombe l’hexagone tiré donne sa ligne Zone ; hors zone, pas de ligne', async () => {
    const { page, ctx } = await ouvrir('lea');
    await dezoomer(page);
    await attendre(page);
    // carte-allure: only the drawn stars the pointer can reach (in the frame, not under a floating control) can be chosen
    const tous = await page.locator('.gx-genere[data-genere]').evaluateAll((els: Any[]) => els.filter((e) => {
      const b = e.getBoundingClientRect();
      return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('svg.gx-svg');
    }).map((e) => e.getAttribute('data-genere')));
    const dans = (s: string) => { const [q, r] = s.split(',').map(Number); return q >= 5 && q <= 10 && r >= -3 && r <= 3; };
    const a = tous.find(dans), b = tous.find((s: string) => !dans(s));
    const clic = async (v: string) => { const [x, y] = await pointGenere(page, `.gx-genere[data-genere="${v}"]`); await page.mouse.click(x, y); };
    if (a) {
      await clic(a);
      await panneau(page).getByRole('heading', { name: 'Système non défini' }).waitFor();
      // carte-allure: the zones close the sub line « hexagone q, r · N cases de <référence> · <zones> »
      assert.match((await panneau(page).innerText()).replace(/\s+/g, ' '), /hexagone [^·]*· [^·]*· Marches libres/);
    }
    assert.ok(b, 'une étoile tirée hors de la zone');
    await clic(b!);
    await page.waitForFunction((v: string) => (document.querySelector('[aria-label="Système sélectionné"]') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').includes(`hexagone ${v}`), b!.replace(',', ', '));
    assert.doesNotMatch((await panneau(page).innerText()).replace(/\s+/g, ' '), /Marches libres/);
    await ctx.close();
  });

  const disque = async (page: Any) => { const b = await (await etoile(page, 'Port-Sel')).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] as [number, number]; };

  it('double toucher (tactile, 390 px) : deux appuis espacés de 500 ms n’entrent pas', async () => {
    const { page, ctx } = await ouvrir('lea', 390, true);
    let [x, y] = await disque(page);
    await page.touchscreen.tap(x, y);
    await panneau(page).locator('.rg-portrait').waitFor();
    await attendre(page);
    await poser(page);
    await page.screenshot({ path: `${SHOTS}/4-lea-390.png` });
    [x, y] = await disque(page);
    // The gap between the taps is what is under test: wait for the page's own clock to pass it, not for a pause.
    const depart = await page.evaluate(() => performance.now());
    await page.waitForFunction((t: number) => performance.now() >= t, depart + 500);
    await page.touchscreen.tap(x, y);
    await attendre(page);
    await poser(page);
    assert.equal(relatif(page), rel(), 'deux appuis à plus de 350 ms ne sont pas un double toucher');
    await ctx.close();
  });

  it('double toucher (tactile, 800 px, panneau flottant) sur un système pas encore sélectionné : les deux appuis entrent', async () => {
    const { page, ctx } = await ouvrir('lea', 800, true);
    const [x, y] = await disque(page);
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await page.waitForURL(`**${rel()}/interieur/0/0`, { timeout: 5000 });
    await ctx.close();
  });

  it('double toucher (tactile, 390 px) sur un système pas encore sélectionné : les deux appuis au même endroit entrent', async () => {
    const { page, ctx } = await ouvrir('lea', 390, true);
    const [x, y] = await disque(page);
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await page.waitForURL(`**${rel()}/interieur/0/0`, { timeout: 5000 });
    await ctx.close();
  });

  it('double toucher sur un hexagone vide : rien', async () => {
    const { page, ctx } = await ouvrir('lea', 390, true);
    const v = await pointVide(page);
    await page.touchscreen.tap(v[0], v[1]);
    await page.touchscreen.tap(v[0], v[1]);
    await attendre(page);
    await poser(page);
    assert.equal(relatif(page), rel());
    await ctx.close();
  });

  it('thèmes et largeurs : captures du panneau de Vael à 390 et 1280 px, thème clair et sombre', async () => {
    for (const largeur of [390, 1280]) for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: largeur, height: largeur < 600 ? 844 : 900 }, colorScheme: theme, hasTouch: largeur < 600 });
      await ctx.request.post('/connexion-bouchon', { form: { compte: 'lea' }, maxRedirects: 0 });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto(adresse());
      await page.getByRole('button', { name: 'Port-Sel' }).waitFor();
      await dezoomer(page);
      await selectionner(page, 'Vael');
      await panneau(page).locator('.rg-portrait').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `pas de défilement horizontal à ${largeur}`);
      await page.screenshot({ path: `${SHOTS}/5-vael-${largeur}-${theme}.png` });
      await ctx.close();
    }
  });
});
