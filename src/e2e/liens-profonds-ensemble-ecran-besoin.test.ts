// ecrans: cartes, systeme
// Browser test of kanevas-carte-rendu-liens-profonds (B-119, P-29 « Share a place », E-23), written from its sheet (exit criterion) and
// docs/parcours.md / docs/ecrans.md — not from the code. The effect (hidden system = unknown hexagon, same bytes) has its door:
// src/routes/liens-profonds-ensemble-besoin.test.ts; here only what the reader sees. Screenshots: /tmp/cap-liens-profonds (outside the tree).
//
// TEST PLAN
//   E-23 nominal    : Antor copies the address from Clyra II's panel (toast « Adresse copiée. »), Léa opens it in a new page: Clyra, Clyra II chosen, panel open
//   E-23 bords      : the same at 390 px ; the GM in Player mode copies an address with no `mode=` ; a body key with a space
//   E-23 exclusions : a hidden system (real key of its body), an unknown system and an unknown key of a readable system: « Page introuvable. », same markup,
//                     no name of the hidden system ; Teo (no role) the same
//   E-23 échec      : the clipboard refuses: the address shows in the panel, no toast
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-liens-profonds';
const OUVERT = { q: 70, r: 71 };
const CACHE = { q: 72, r: 71 };

describe('E-23 liens profonds : l’adresse d’un astre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const chemin = (q: number, r: number, suffixe = '') => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${q}/${r}${suffixe}`;
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });
  const adresse = (cle: string) => `${srv.base}${chemin(OUVERT.q, OUVERT.r, `/astre/${cle}`)}`;

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-liens-profonds-ecran-')), 'k.db');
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
      const o = sys.run(gid, univers, 'lpe-clyra', 'Clyra', OUVERT.q, OUVERT.r, 0).lastInsertRowid as number;
      ast.run(o, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil de Clyra', 0, 0, 0.3);
      ast.run(o, 'clyra-ii', 'planete', null, 0, 'tellurique', 'Clyra II', 2, 3, 0.3);
      ast.run(o, 'clyra-iii', 'planete', null, 0, 'gazeuse', 'Clyra III', 3, 4, 0.3);
      ast.run(o, 'mon astre', 'planete', null, 0, 'glace', 'Astre à espace', 4, 5, 0.3);
      const c = sys.run(gid, univers, 'lpe-cache', 'Zorglub-secret', CACHE.q, CACHE.r, 1).lastInsertRowid as number;
      ast.run(c, 'soleil-cache', 'etoile', null, 0, 'rouge', 'Soleil de Zorglub', 0, 0, 0.3);
      ast.run(c, 'zorglub-ii', 'planete', null, 0, 'lave', 'Zorglub II', 2, 3, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  async function copier(compte: string, url: string, largeur = 1280) {
    const c = await connecte(browser, srv.base, compte);
    await c.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: srv.base });
    await c.page.setViewportSize({ width: largeur, height: 800 });
    await c.page.goto(url);
    await panneau(c.page).waitFor();
    await panneau(c.page).getByRole('button', { name: 'Copier l’adresse' }).click();
    await c.page.getByText('Adresse copiée.').first().waitFor();
    const lien = (await c.page.evaluate(() => navigator.clipboard.readText())) as string;
    return { ...c, lien };
  }

  for (const largeur of [1280, 390]) {
    it(`E-23 à ${largeur} px : le lien copié depuis Clyra II ouvre Clyra pour Léa, Clyra II choisie et son panneau ouvert`, async () => {
      const b = await copier('Antor', chemin(OUVERT.q, OUVERT.r, '/astre/clyra-ii'), largeur);
      assert.equal(b.lien, adresse('clyra-ii'));
      const lea = await connecte(browser, srv.base, 'Léa');
      await lea.page.setViewportSize({ width: largeur, height: 800 });
      await lea.page.goto(b.lien);
      const p = panneau(lea.page);
      await p.getByRole('heading', { name: 'Clyra II' }).waitFor();
      assert.equal(await lea.page.locator('.cs-corps[data-cle="clyra-ii"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await lea.page.locator('.cs-corps[data-cle="clyra-iii"]').getAttribute('aria-pressed'), 'false');
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await lea.page.screenshot({ path: `${SHOTS}/lea-${largeur}.png`, fullPage: false });
      await b.ctx.close(); await lea.ctx.close();
    });
  }

  it('E-23 : le MJ en mode joueur copie une adresse sans « mode= », même sous une clé à espace', async () => {
    const b = await copier('Antor', `${chemin(OUVERT.q, OUVERT.r, '/astre/mon%20astre')}?mode=joueur`);
    assert.equal(b.lien, adresse('mon%20astre'));
    assert.ok(!b.lien.includes('mode'));
    await b.ctx.close();
  });

  it('E-23 exclusion : système caché, système inconnu, clé inconnue et compte sans rôle donnent « Page introuvable. », même balisage, sans le nom caché', async () => {
    const lea = await connecte(browser, srv.base, 'Léa');
    const rendu = async (url: string) => {
      await lea.page.goto(url);
      await lea.page.getByText('Page introuvable.').first().waitFor();
      await attendre(lea.page);
      // data-plus is a measure of the sidebar's overflow, not content: it varies with what was loaded before
      return ((await lea.page.locator('body').innerHTML()) as string).replace(' data-plus="oui"', '');
    };
    const inconnu = await rendu(chemin(90, 90, '/astre/clyra-ii'));
    const cache = await rendu(chemin(CACHE.q, CACHE.r, '/astre/zorglub-ii'));
    const cleInconnue = await rendu(chemin(OUVERT.q, OUVERT.r, '/astre/nexiste-pas'));
    await lea.page.screenshot({ path: `${SHOTS}/introuvable.png`, fullPage: false });
    assert.equal(cache, inconnu);
    assert.equal(cleInconnue, inconnu);
    assert.ok(!cache.includes('Zorglub'));
    const teo = await connecte(browser, srv.base, 'Teo');
    await teo.page.goto(chemin(OUVERT.q, OUVERT.r, '/astre/clyra-ii'));
    await teo.page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await teo.page.getByRole('region', { name: 'Corps sélectionné' }).count(), 0);
    await lea.ctx.close(); await teo.ctx.close();
  });

  it('E-23 échec : le presse-papiers refusé montre l’adresse dans le panneau, sans toast', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 1280, height: 800 });
    await c.page.goto(chemin(OUVERT.q, OUVERT.r, '/astre/clyra-ii'));
    await panneau(c.page).waitFor();
    await c.page.evaluate("Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')) }, configurable: true });");
    await panneau(c.page).getByRole('button', { name: 'Copier l’adresse' }).click();
    await panneau(c.page).getByText(adresse('clyra-ii')).waitFor();
    assert.equal(await c.page.getByText('Adresse copiée.').count(), 0);
    await c.ctx.close();
  });
});
