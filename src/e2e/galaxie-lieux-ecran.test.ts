// ecrans: cartes
// Browser test of kanevas-carte-rendu-atlas-format-lieux (E-23, B-122, CS-9), written from the exit criterion and docs/ecrans.md « What the atlas
// format adds to the drawing of E-23 », not from the code. The effect (the reader's answer) has its door (src/outils/swn/lieux-corps-routes.test.ts);
// here: what the dialog of a body shows. Screenshots go to /tmp/cap-lieux-r (never into the workspace). Neutral invented data (AD-131).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-lieux-r';
const A = { q: 80, r: 71 };

describe('E-23 « Lieux » du dialogue d’un corps : le MJ en lit deux, la joueuse un seul, le canvas aucune marque', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const url = () => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${A.q}/${A.r}`;
  // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
  const hors = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png`, fullPage: false });
  const ouvrir = async (compte: string, l = 1280, h = 900) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: h });
    await c.page.goto(url());
    await attendreSysteme(c.page);
    return c;
  };
  const dialogueDe = async (page: Any, cle: string) => {
    const fermer = page.locator('.panneau-lateral').getByRole('button', { name: 'Fermer' });
    if (await fermer.count()) await fermer.click(); // the floating panel of the previous body may cover this one
    await page.locator(`.cs-corps[data-cle="${cle}"]`).click();
    const p = page.getByRole('region', { name: 'Corps sélectionné' });
    await p.waitFor();
    return p;
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-lieux-')), 'k.db');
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
      const sys = Number(db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,1)")
        .run(gid, univers, 'lx-sys', 'Lieux', A.q, A.r).lastInsertRowid);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(sys, 'l-etoile', 'etoile', null, 0, 'jaune', 'Soleil de Lieux', 0, 0, 0.3);
      const hote = Number(ast.run(sys, 'l-hote', 'planete', null, 0, 'tellurique', 'Hôte', 3, 2, 0.3).lastInsertRowid);
      ast.run(sys, 'l-seule', 'planete', null, 0, 'gazeuse', 'Seule', 6, 8, 0.3);
      const reservee = Number(ast.run(sys, 'l-reservee', 'planete', null, 0, 'tellurique', 'Réservée', 5, 5, 0.3).lastInsertRowid);
      ast.run(sys, 'l-vide', 'planete', null, 0, 'tellurique', 'Vide', 8, 10, 0.3);
      const el = db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect, secret) VALUES (?,?,?,?,?,?,?,?,?)');
      const aspect = JSON.stringify({ icone: 'ville', couleur: 'accent' });
      el.run(sys, 'l-zeta', 'ville', 'Zeta Port', hote, null, null, aspect, 0);
      el.run(sys, 'l-alpha', 'station', 'Alpha Quai', hote, null, null, aspect, 1);
      el.run(sys, 'l-seul', 'ville', 'Seul Lieu', hote === 0 ? null : Number(db.prepare("SELECT id FROM swn_astres WHERE cle='l-seule'").get().id), null, null, aspect, 0);
      el.run(sys, 'l-res', 'base', 'Base Close', reservee, null, null, aspect, 1);
      el.run(sys, 'l-orb', 'vaisseau', 'Navire Libre', null, 4, 3, aspect, 0);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('le MJ : « Lieux » liste les deux éléments de l’hôte par nom (Alpha avant Zeta), marqués « MJ seul » pour le réservé ; le canvas ne marque que la station (qui tourne autour de l’hôte) et le navire en orbite, pas la ville', async () => {
    const { page, ctx } = await ouvrir('Antor');
    const p = await dialogueDe(page, 'l-hote');
    const section = p.getByRole('heading', { name: 'Lieux' });
    await section.waitFor();
    const noms = await p.locator('.cs-lieux li').allInnerTexts();
    assert.equal(noms.length, 2);
    assert.match(noms[0], /^Alpha Quai/);
    assert.match(noms[1], /^Zeta Port/);
    assert.match(noms[0], /MJ seul/, 'le réservé porte l’écusson pour le MJ');
    assert.doesNotMatch(noms[1], /MJ seul/);
    // carte-allure: a station on a body turns round it (drawn); a city on a body is on its surface (not drawn); the ship is on its own orbit
    assert.deepEqual(await page.locator('button.cs-element').evaluateAll((bs: Any[]) => bs.map((b) => b.getAttribute('aria-label'))).then((ls: string[]) => ls.map((l) => l.split(',')[0]).sort()), ['Alpha Quai', 'Navire Libre']);
    await hors(page, '01-mj-hote');
    await ctx.close();
  });

  it('la joueuse : un seul lieu, aucune trace du réservé ; un corps dont tous les éléments sont réservés n’a pas de section', async () => {
    const { page, ctx } = await ouvrir('Léa');
    let p = await dialogueDe(page, 'l-hote');
    await p.getByRole('heading', { name: 'Lieux' }).waitFor();
    assert.deepEqual(await p.locator('.cs-lieux li').allInnerTexts(), ['Zeta Port']);
    const texte = await page.locator('body').innerText();
    assert.ok(!/Alpha Quai|Base Close|MJ seul/.test(texte), 'rien du réservé à l’écran');
    assert.ok(!/\b2 lieux|\(2\)/i.test(await p.innerText()), 'aucun compte');
    assert.equal(await page.locator('button.cs-element').count(), 1, 'seule la marque sur orbite');
    await hors(page, '02-lea-hote');
    p = await dialogueDe(page, 'l-reservee');
    await p.getByText('Réservée').first().waitFor();
    assert.equal(await p.getByRole('heading', { name: 'Lieux' }).count(), 0, 'section absente, pas de vide annoncé');
    assert.equal(await p.locator('.cs-lieux').count(), 0);
    await hors(page, '03-lea-reservee');
    await ctx.close();
  });

  it('un corps sans élément n’a pas la section, pour le MJ comme pour la joueuse ; un lieu sans fiche reste un nom, sans lien', async () => {
    const { page, ctx } = await ouvrir('Antor');
    const p = await dialogueDe(page, 'l-vide');
    await p.getByText('Vide').first().waitFor();
    assert.equal(await p.getByRole('heading', { name: 'Lieux' }).count(), 0);
    const q = await dialogueDe(page, 'l-seule');
    await q.getByRole('heading', { name: 'Lieux' }).waitFor();
    assert.equal(await q.locator('.cs-lieux li a').count(), 0, 'pas de fiche : un nom, pas de lien');
    assert.deepEqual(await q.locator('.cs-lieux li').allInnerTexts(), ['Seul Lieu']);
    await ctx.close();
  });

  it('à 390 px : la section tient dans le dialogue sans le faire déborder', async () => {
    const { page, ctx } = await ouvrir('Antor', 390, 780);
    const p = await dialogueDe(page, 'l-hote');
    await p.getByRole('heading', { name: 'Lieux' }).waitFor();
    const sortie = await p.evaluate((e: Any) => { const r = e.getBoundingClientRect(); return [...e.querySelectorAll('.cs-lieux li')].some((li: Any) => li.getBoundingClientRect().right > r.right + 1); });
    assert.equal(sortie, false);
    await hors(page, '04-mj-390');
    await ctx.close();
  });
});
