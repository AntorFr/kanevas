// ecrans: cartes, systeme
// Browser test of kanevas-carte-rendu-liens-profonds-adresse (B-119, P-29, AD-rendu-7), written from the exit criterion.
// The effect (a hidden system answers like an unknown hexagon) has its door: src/outils/swn/apercus-ensemble-besoin.test.ts.
// Screenshots go to /tmp/cap-adresse-astre (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-adresse-astre';
const O = { q: 70, r: 71 };
const CACHE = { q: 72, r: 71 };

describe('B-119 l’adresse d’un astre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (q: number, r: number, suffixe = '') => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${q}/${r}${suffixe}`;
  const ouvrir = async (compte: string, largeur: number, url: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: 800 });
    await c.page.goto(url);
    return c;
  };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-adresse-astre-')), 'k.db');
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
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const centre = sys.run(gid, univers, 'ad-centre', 'Centre-adresse', O.q, O.r, 0).lastInsertRowid as number;
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-adr', 0, 0, 0.3);
      ast.run(centre, 'clyra-ii', 'planete', null, 0, 'tellurique', 'Clyra-II', 2, 3, 0.3);
      ast.run(centre, 'mon astre', 'planete', null, 0, 'gazeuse', 'Astre-espace', 3, 4, 0.3);
      ast.run(centre, 'a/b', 'planete', null, 0, 'glace', 'Astre-barre', 4, 5, 0.3);
      const cache = sys.run(gid, univers, 'ad-cache', 'Caché-adresse', CACHE.q, CACHE.r, 1).lastInsertRowid as number;
      ast.run(cache, 'secret-astre', 'planete', null, 0, 'lave', 'Zorglub-adr', 1, 1, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  const astreOuvert = async (l: number) => {
    const { page, ctx } = await ouvrir('Léa', l, adr(O.q, O.r, '/astre/clyra-ii'));
    const p = panneau(page);
    await p.waitFor();
    assert.equal(await p.getByRole('heading', { name: 'Clyra-II' }).count(), 1);
    assert.equal(await page.locator('.cs-corps[data-cle="clyra-ii"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.cs-corps[data-cle="soleil"]').getAttribute('aria-pressed'), 'false');
    // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
    await page.screenshot({ path: `${SHOTS}/${l}-astre.png`, fullPage: false });
    await ctx.close();
  };
  it('1280 px : l’adresse d’un astre lisible ouvre le système, l’astre entouré et son panneau ouvert', () => astreOuvert(1280));
  it('390 px : l’adresse d’un astre lisible ouvre le système, l’astre entouré et son panneau ouvert', () => astreOuvert(390));

  it('une clé à espace ou à / encodée dans l’adresse ouvre son astre', async () => {
    for (const [cle, nom] of [['mon astre', 'Astre-espace'], ['a/b', 'Astre-barre']] as const) {
      const { page, ctx } = await ouvrir('Léa', 1280, adr(O.q, O.r, `/astre/${encodeURIComponent(cle)}`));
      await panneau(page).getByRole('heading', { name: nom }).waitFor();
      await ctx.close();
    }
  });

  it('le système sans /astre/ s’ouvre sans panneau', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, adr(O.q, O.r));
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    assert.equal(await panneau(page).count(), 0);
    await ctx.close();
  });

  it('une clé inconnue du système lu rend le même balisage qu’un système inconnu', async () => {
    const lire = async (url: string, compte = 'Léa') => {
      const { page, ctx } = await ouvrir(compte, 1280, url);
      await page.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
      const html = await page.locator('main').innerHTML();
      await ctx.close();
      return html;
    };
    const inconnu = await lire(adr(390, 390));
    assert.equal(await lire(adr(O.q, O.r, '/astre/nexiste-pas')), inconnu);
    // a key of ANOTHER system is no body of this one
    assert.equal(await lire(adr(O.q, O.r, '/astre/secret-astre')), inconnu);
  });

  it('un système caché à Léa, avec une clé réelle de ses astres : même balisage qu’un système inconnu, sans nom', async () => {
    const lire = async (url: string, compte: string) => {
      const { page, ctx } = await ouvrir(compte, 1280, url);
      await page.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
      const html = await page.locator('main').innerHTML();
      const tout = await page.content();
      await ctx.close();
      return { html, tout };
    };
    const inconnu = await lire(adr(390, 390), 'Léa');
    const cache = await lire(adr(CACHE.q, CACHE.r, '/astre/secret-astre'), 'Léa');
    assert.equal(cache.html, inconnu.html);
    assert.ok(!cache.tout.includes('Zorglub'), 'le nom d’un astre caché fuit');
    assert.ok(!cache.tout.includes('Caché-adresse'), 'le nom du système caché fuit');
  });

  it('le MJ ouvre l’astre du système caché (il le lit)', async () => {
    const { page, ctx } = await ouvrir('Antor', 1280, adr(CACHE.q, CACHE.r, '/astre/secret-astre'));
    await panneau(page).getByRole('heading', { name: 'Zorglub-adr' }).waitFor();
    await ctx.close();
  });
});
