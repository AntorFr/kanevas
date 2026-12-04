// ecrans: outil-interieur
// Browser tests of kanevas-carte-rendu-atlas-format on E-23 (system map and list of bodies), written from the sheet, docs/parcours.md
// (P-30) and docs/ecrans.md (« What the atlas format adds to the drawing of E-23 ») — not from the code. Neutral fixture (AD-131).
// Screenshots go to /tmp/cap-atlas-format-besoin (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-atlas-format-besoin';

describe('E-23 le format d’atlas à l’écran : étoile disparue et compagne', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  const sql = (fn: (db: Any) => void) => { const db = new Database(dbPath); try { fn(db); } finally { db.close(); } };
  const adr = (q: number, r: number) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${q}/${r}`;
  const lignesDe = async (page: Any, titre: RegExp): Promise<string[][]> => {
    const items = page.getByRole('heading', { name: titre }).locator('xpath=following::ul[1]/li');
    return ((await items.allInnerTexts()) as string[]).map((t) => t.split('\n').map((x) => x.trim()).filter(Boolean));
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-atlasfmt-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    sql((db) => {
      const ins = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const astre = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      // 1. two stars, the second one gone, one planet round each
      const s = ins.run(gid, univers, 'af-deux', 'Deux-test', 52, 53).lastInsertRowid;
      astre.run(s, 'e0', 'etoile', null, 0, 'jaune', 'Alpha-test', 0, 0, 0.3, '{}');
      astre.run(s, 'e1', 'etoile', null, 1, 'jaune', 'Beta-test', 2, 6, 0.3, '{"disparue":true}');
      const pa = astre.run(s, 'pa', 'planete', null, 0, 'tellurique', 'Monde-A', 4, 3, 1, '{}').lastInsertRowid;
      astre.run(s, 'pb', 'planete', null, 1, 'tellurique', 'Monde-B', 1.2, 9, 1, '{}');
      astre.run(s, 'la', 'lune', pa, 0, 'rocheux', 'Lune-A', null, 3, 0.1, '{}');
      // 2. the same two stars, none gone: the control
      const t = ins.run(gid, univers, 'af-temoin', 'Temoin-test', 54, 55).lastInsertRowid;
      astre.run(t, 'e0', 'etoile', null, 0, 'jaune', 'Alpha-temoin', 0, 0, 0.3, '{}');
      astre.run(t, 'e1', 'etoile', null, 1, 'jaune', 'Beta-temoin', 2, 6, 0.3, '{}');
    });
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  // Panne attrapée : l'étoile disparue listée comme une étoile ordinaire (ou comme « Compagne · … »).
  it('E-23 liste des corps : l’étoile disparue lit « Étoile disparue · … » à la place de son type, Alpha reste ordinaire', async () => {
    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await connecte(browser, srv.base, compte);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(adr(52, 53));
      await page.getByRole('heading', { name: /^Corps \(5\)$/ }).waitFor();
      const lignes = await lignesDe(page, /^Corps \(5\)$/);
      const beta = lignes.find((l) => l.includes('Beta-test'))!;
      const alpha = lignes.find((l) => l.includes('Alpha-test'))!;
      assert.ok(beta, JSON.stringify(lignes));
      assert.match(beta.join(' | '), /Étoile disparue · /, `${compte} : ${JSON.stringify(beta)}`);
      assert.doesNotMatch(beta.join(' | '), /Compagne/, `${compte} : ${JSON.stringify(beta)}`);
      assert.doesNotMatch(alpha.join(' | '), /Étoile disparue/, `${compte} : ${JSON.stringify(alpha)}`);
      assert.equal(lignes.filter((l) => /Étoile disparue/.test(l.join(' '))).length, 1);
      if (compte === 'Léa') await page.screenshot({ path: `${SHOTS}/deux-etoiles-lea.png`, fullPage: true });
      await ctx.close();
    }
  });

  // Panne attrapée : la mention « Étoile disparue » posée sur toute compagne (et pas seulement la disparue).
  it('E-23 liste des corps : deux étoiles ordinaires ne portent aucune mention « Étoile disparue », la compagne reste « Compagne · … »', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Antor');
    await page.goto(adr(54, 55));
    await page.getByRole('heading', { name: /^Corps \(2\)$/ }).waitFor();
    const lignes = await lignesDe(page, /^Corps \(2\)$/);
    assert.equal(lignes.filter((l) => /Étoile disparue/.test(l.join(' '))).length, 0, JSON.stringify(lignes));
    assert.match(lignes.find((l) => l.includes('Beta-temoin'))!.join(' | '), /Compagne · /);
    await ctx.close();
  });

  // Panne attrapée : la carte du système à deux étoiles ne s'ouvre plus (erreur au dessin des planètes de la compagne).
  it('E-23 carte à deux étoiles dont une disparue : le canvas se dessine, sans erreur de page, à 1280 et à 390 px', async () => {
    for (const largeur of [1280, 390]) {
      const { page, ctx } = await connecte(browser, srv.base, 'Antor');
      const erreurs: string[] = [];
      page.on('pageerror', (e: Any) => erreurs.push(String(e)));
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto(adr(52, 53));
      await page.getByRole('heading', { name: /^Corps \(5\)$/ }).waitFor();
      await page.locator('canvas').first().waitFor();
      await page.screenshot({ path: `${SHOTS}/deux-etoiles-${largeur}.png`, fullPage: true });
      assert.deepEqual(erreurs, []);
      await ctx.close();
    }
  });
});
