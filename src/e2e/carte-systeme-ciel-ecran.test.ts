// ecrans: cartes
// Browser test of kanevas-carte-rendu-habillage-ciel-carte (E-23, P-27, AD-ciel-1 to 3), written from the exit criterion: the numbers read on the
// canvas's test hooks (data-ciel-fond, data-ceinture, data-nuage), the wash of the voile, the hour marks. Screenshots in /tmp/cap-carte-ciel.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-carte-ciel';
const VOILE = '#5a6cff';
const A = { q: 70, r: 70 }; // belt + cloud with rocks + voile
const B = { q: 72, r: 70 }; // same sky, no voile
const C = { q: 74, r: 70 }; // belt with rochers 0, cloud without rochers

describe('E-23 le ciel d’un système', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (p: { q: number; r: number }) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${p.q}/${p.r}`;
  const crochet = async (page: Any, nom: string) => JSON.parse((await page.locator('canvas[data-ceinture]').getAttribute(nom)) as string);
  const prete = async (page: Any) => {
    await page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    await page.waitForFunction(() => !!document.querySelector('canvas[data-ceinture]')?.getAttribute('data-ciel-fond'), undefined, { timeout: 30000 });
  };
  const ouvrir = async (p: { q: number; r: number }, largeur: number, hauteur: number, theme?: 'light' | 'dark') => {
    const c = await connecte(browser, srv.base, 'Antor');
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    if (theme) await c.page.emulateMedia({ colorScheme: theme });
    await c.page.goto(adr(p));
    await c.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await prete(c.page);
    return c;
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ciel-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, voile) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0,?)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const form = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
      const fait = (p: { q: number; r: number }, cle: string, voile: string | null, ceinture: object, nuage: object) => {
        const id = sys.run(gid, univers, cle, `Ciel-${cle}`, p.q, p.r, voile).lastInsertRowid as number;
        ast.run(id, 'etoile', 'etoile', null, 0, 'jaune', 'Soleil-ciel', 0, 0, 1);
        ast.run(id, 'alpha', 'planete', null, 0, 'tellurique', 'Alpha-ciel', 1, 3, 0.3);
        form.run(id, 'ceinture', 'anneau', 0, 'Ceinture-ciel', JSON.stringify(ceinture));
        form.run(id, 'nuage', 'nuage', 0, 'Nuage-ciel', JSON.stringify(nuage));
      };
      const nuage = { orbite: 5, heure: 4, brume: '#c98a5a', rochers: 0.8, materiaux: [['roche', 3], ['glace', 1], ['metal', 1]] };
      fait(A, 'ciel-a', VOILE, { de: 2.6, a: 3.0, rochers: 0.8 }, nuage);
      fait(B, 'ciel-b', null, { de: 2.6, a: 3.0, rochers: 0.8 }, nuage);
      fait(C, 'ciel-c', null, { de: 2.6, a: 3.0, rochers: 0 }, { orbite: 5, heure: 4, brume: '#c98a5a', rochers: 0 });
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const theme of ['dark', 'light'] as const) for (const [largeur, hauteur] of [[1280, 800], [390, 800]]) {
    it(`${theme} ${largeur} px : ceinture d’au moins 800 grains, nuage de plusieurs matériaux, fond teinté du voile, mêmes nombres après rechargement`, async () => {
      const { page, ctx } = await ouvrir(A, largeur!, hauteur!, theme);
      const fond = await crochet(page, 'data-ciel-fond');
      const ceinture = await crochet(page, 'data-ceinture');
      const nuage = await crochet(page, 'data-nuage');
      assert.ok(fond.etoiles > 0, 'des étoiles');
      assert.equal(String(fond.voile).toLowerCase(), VOILE);
      assert.ok(ceinture.grains >= 800, `grains : ${ceinture.grains}`);
      assert.ok(nuage.bouffees > 0, 'des bouffées');
      assert.ok(nuage.asteroides > 0, 'des astéroïdes');
      assert.ok(nuage.materiaux.length >= 2, `matériaux : ${nuage.materiaux}`);
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/${theme}-${largeur}.png`, fullPage: false });
      await page.reload();
      await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
      await prete(page);
      const fond2 = await crochet(page, 'data-ciel-fond');
      const ceinture2 = await crochet(page, 'data-ceinture');
      assert.equal(fond2.etoiles, fond.etoiles);
      assert.equal(ceinture2.grains, ceinture.grains);
      await ctx.close();
    });
  }

  it('le même système sans voile n’a pas la teinte', async () => {
    const { page, ctx } = await ouvrir(B, 1280, 800);
    assert.equal((await crochet(page, 'data-ciel-fond')).voile, null);
    assert.ok((await crochet(page, 'data-ceinture')).grains >= 800);
    await ctx.close();
  });

  it('douze repères d’heure sur le bord ; la case « heures » les cache et les remontre', async () => {
    for (const largeur of [1280, 390]) {
      const { page, ctx } = await ouvrir(A, largeur, 800);
      assert.equal(await page.locator('.cs-heure').count(), 12);
      assert.equal(await page.locator('.cs-heure text').count(), 12);
      const lues = await page.locator('.cs-heure').evaluateAll((els: Element[]) => els.map((e) => e.getAttribute('data-heure')).sort());
      assert.deepEqual(lues, ['0', '1', '10', '11', '2', '3', '4', '5', '6', '7', '8', '9']);
      // a cloud's name is centred on its cloud, as the reference's, whatever lies there (E-23, carte-allure): the others keep clear
      const etiq = await page.locator('.cs-etiquette:not(.zone)').evaluateAll((els: Element[]) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height }; }));
      const heures = await page.locator('.cs-heure text').evaluateAll((els: Element[]) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height }; }));
      for (const h of heures) {
        for (const e of etiq) assert.equal(e.x < h.x + h.w && h.x < e.x + e.w && e.y < h.y + h.h && h.y < e.y + e.h, false, `${largeur} : « ${e.t} » recouvre ${h.t}`);
      }
      const case_ = page.getByLabel('Heures', { exact: true });
      await case_.uncheck();
      assert.equal(await page.locator('.cs-heure').count(), 0);
      await case_.check();
      assert.equal(await page.locator('.cs-heure').count(), 12);
      await ctx.close();
    }
  });

  it('le zoom de l’ajustement (1×) à 4× ne change ni le nombre des grains ni le rayon des étoiles du fond ; les rochers grossissent avec lui', async () => {
    const { page, ctx } = await ouvrir(A, 1280, 800);
    const lire = async () => ({ g: Number(await page.locator('canvas[data-ceinture]').getAttribute('data-ceinture-grains')), r: await page.locator('canvas[data-ceinture]').getAttribute('data-ceinture-rayon'), e: await page.locator('canvas[data-ceinture]').getAttribute('data-etoiles-rayon') });
    const base = await lire();
    const zoom = () => page.evaluate(() => (window as Any).__carteSysteme().zoom);
    const vers = async (cible: number, bouton: RegExp) => {
      for (let i = 0; i < 20; i++) {
        const z = await zoom();
        if (cible > 1 ? z >= cible : z <= cible) return;
        await page.getByRole('button', { name: bouton }).click();
        await page.waitForFunction((avant: number) => (window as Any).__carteSysteme().zoom !== avant, z, { timeout: 10000 });
      }
    };
    await vers(4, /Zoom avant/);
    assert.ok((await zoom()) >= 3.9, `zoom ${await zoom()}`);
    const haut = await lire();
    await vers(1, /Zoom arrière/);
    assert.ok((await zoom()) <= 1.05, `zoom ${await zoom()}`);
    const bas = await lire();
    // carte-allure (AD-ciel-2 amended): the reference's rocks are drawn at their size times the zoom's magnifier, so they grow with it
    for (const l of [haut, bas]) { assert.equal(l.g, base.g); assert.equal(l.e, base.e); }
    assert.equal(bas.r, base.r);
    assert.ok(Number(haut.r) > Number(base.r), `rochers ${base.r} → ${haut.r} px au zoom 4`);
    await ctx.close();
  });

  // carte-allure (AD-ciel-2 amended): as the reference, a belt's count is multiplied by its `rochers`, so 0 draws none
  it('une ceinture à rochers 0 n’a aucun rocher, un nuage sans rochers aucun astéroïde', async () => {
    const { page, ctx } = await ouvrir(C, 1280, 800);
    assert.equal((await crochet(page, 'data-ceinture')).grains, 0);
    const nuage = await crochet(page, 'data-nuage');
    assert.equal(nuage.asteroides, 0);
    assert.ok(nuage.bouffees > 0);
    await ctx.close();
  });
});
