// ecrans: cartes, fiche
// Browser test of kanevas-fiche-image-astre-ecrans (E-9 header, E-8 grid, E-23 « Illustrer la fiche »), written from the exit criterion —
// not from the code. The effects (no file, the guards) have their door in the service tests; the screen keeps what the user sees:
// the address of the image, the frame or its absence, the tile, the orphan message.
// Screenshots go to /tmp/cap-fiche-image-astre (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-fiche-image-astre';
const D = { q: 72, r: 73 };

describe('E-9 / E-8 / E-23 : la fiche montre l’image vivante de son astre', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  const adr = `/univers/${univers}`;
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const hors = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png`, fullPage: false });
  const ouvrir = async (compte: string, l: number, h: number) => {
    const c = await connecteEdition(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: h });
    await c.page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${D.q}/${D.r}`);
    await c.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    return c;
  };
  const route = /\/outils\/swn\/galaxie\/galaxies\/\d+\/interieur\/72\/73\/astres\/t-un\/illustration\?cote=(\d+)/;

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ill-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    sql((db) => {
      const id = Number(db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,1)").run(gid, univers, 't-sys', 'Tarn', D.q, D.r).lastInsertRowid);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 't-soleil', 'etoile', null, 0, 'jaune', 'Soleil-t', 0, 0, 0.3, '{}');
      ast.run(id, 't-un', 'planete', null, 0, 'tellurique', 'Tarn I', 4, 7, 0.3, JSON.stringify({ graine: 5 }));
    });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Antor illustre la fiche d’un corps : l’en-tête, à 1440 et 390 px, montre la route d’illustration (pas /fichiers/) ; l’aspect changé, l’ETag change ; Léa sans le système : pas de cadre, tuile de repli ; délié : message', async () => {
    void adr;
    const { page, ctx } = await ouvrir('Antor', 1280, 900);
    const r = await page.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: 'Tarn I (étape)', sections: [{ titre: 'Présentation', joueursLisent: true }] } });
    assert.equal(r.status(), 201);
    const id = ((await r.json()) as Any).id as number;
    sql((db) => db.prepare('UPDATE swn_astres SET fiche_id = ? WHERE cle = ?').run(id, 't-un'));
    await page.reload();
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.locator('.cs-corps[data-cle="t-un"]').click();
    await page.getByRole('region', { name: 'Corps sélectionné' }).getByRole('button', { name: 'Illustrer la fiche' }).click();
    await page.getByRole('status').getByText('Illustration ajoutée à Tarn I (étape).').waitFor({ timeout: 60000 });
    await page.getByRole('status').getByRole('link', { name: 'Ouvrir la fiche' }).click();
    await page.waitForURL((u: URL) => /\/fiche\/|\/tarn-i-etape/.test(u.pathname));
    const img = page.locator('figure.illustration img');
    await img.waitFor();
    const src = (await img.getAttribute('src')) as string;
    assert.match(src, route, 'la source est la route d’illustration du corps');
    assert.doesNotMatch(src, /\/fichiers\//);
    assert.equal(Number(src.match(route)![1]), 448, 'cadre de 220 px : côté 448');
    assert.equal(await img.getAttribute('alt'), 'Illustration de « Tarn I (étape) » — Tarn I, sur la carte spatiale');
    await page.waitForFunction(() => { const i = document.querySelector('figure.illustration img') as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 });
    await hors(page, '1-entete-bureau');
    await page.setViewportSize({ width: 390, height: 800 });
    await page.reload();
    const img2 = page.locator('figure.illustration img');
    await img2.waitFor();
    const src2 = (await img2.getAttribute('src')) as string;
    assert.match(src2, route);
    assert.equal(Number(src2.match(route)![1]), 256, 'cadre de 120 px : côté 256');
    await page.waitForFunction(() => { const i = document.querySelector('figure.illustration img') as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 });
    await hors(page, '2-entete-telephone');

    // The body's aspect changes: the sheet reopened, the image request gets another ETag.
    const etag = async () => {
      const rep = page.waitForResponse((x: Any) => route.test(x.url()) && (x.status() === 200 || x.status() === 304), { timeout: 30000 });
      await page.reload();
      return String((await rep).headers().etag);
    };
    const avant = await etag();
    sql((db) => db.prepare('UPDATE swn_astres SET aspect = ?, version = version + 1 WHERE cle = ?').run(JSON.stringify({ graine: 99 }), 't-un'));
    const apres = await etag();
    assert.ok(avant.length > 2 && apres.length > 2);
    assert.notEqual(apres, avant, 'un autre aspect, un autre ETag');
    await page.setViewportSize({ width: 1440, height: 900 });

    // The grid (E-8): Antor's tile shows the same route.
    await page.goto(`/univers/${univers}/fiches/lieux`);
    const tuile = page.locator('a.carte', { hasText: 'Tarn I (étape)' });
    await tuile.waitFor();
    assert.match((await tuile.locator('img').getAttribute('src')) as string, route);
    await tuile.locator('img').evaluate((i: HTMLImageElement) => i.decode());
    await hors(page, '3-grille-antor');

    // Léa reads the sheet but not the system once hidden.
    sql((db) => db.prepare('UPDATE swn_systemes SET secret = 1 WHERE cle = ?').run('t-sys'));
    const l = await connecteEdition(browser, srv.base, 'Léa');
    await l.page.setViewportSize({ width: 1440, height: 900 });
    await l.page.goto(`/univers/${univers}/fiche/${id}`);
    await l.page.getByRole('heading', { name: 'Tarn I (étape)' }).first().waitFor();
    assert.equal(await l.page.locator('figure.illustration').count(), 0, 'en-tête sans cadre d’illustration');
    assert.equal(await l.page.locator('img[src*="illustration"]').count(), 0);
    await hors(l.page, '4-entete-lea');
    await l.page.goto(`/univers/${univers}/fiches/lieux`);
    const tl = l.page.locator('a.carte', { hasText: 'Tarn I (étape)' });
    await tl.waitFor();
    assert.equal(await tl.locator('img').count(), 0, 'vignette de repli');
    await hors(l.page, '5-grille-lea');
    await l.ctx.close();

    // The GM unlinks the body: the header says the star is no longer linked.
    sql((db) => db.prepare('UPDATE swn_systemes SET secret = 0 WHERE cle = ?').run('t-sys'));
    await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${D.q}/${D.r}`);
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.locator('.cs-corps[data-cle="t-un"]').click();
    await page.getByRole('region', { name: 'Corps sélectionné' }).getByRole('button', { name: 'Délier' }).click();
    await page.getByRole('status').getByText('Fiche déliée.').waitFor({ timeout: 5000 });
    await page.goto(`/univers/${univers}/fiche/${id}`);
    await page.getByText("L'astre de cette illustration n'est plus lié à la fiche.").waitFor({ timeout: 10000 });
    assert.equal(await page.locator('.ko-ill').count() >= 1, true);
    await hors(page, '6-entete-delie');
    await ctx.close();
  });
});
