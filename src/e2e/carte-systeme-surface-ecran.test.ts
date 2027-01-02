// ecrans: cartes
// sujet: cadre
// Browser test of kanevas-navigation-univers-cartes-rendu-systeme (E-23, B-163, B-169, B-174, AD-cartes-rendu-1 and 4): the map of a
// system in the surface frame, with its « Contenu » panel. Written from the exit criterion. Real server in stub mode, real SQLite, real
// Chromium; neutral fixture (AD-131). Screenshots go to /tmp/cap-systeme-surface.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-systeme-surface';
const O = { q: 60, r: 71 };
const J = { q: 90, r: 91 };
const NOM = 'Le très long système aux confins du secteur des Marches';

// The frame draws a map's buttons one effect after the map's own state (CommandesSurface): a read right after a gesture waits for it.
const devient = async (lire: () => Promise<unknown>, voulu: unknown, message?: string): Promise<void> => {
  const fin = Date.now() + 5000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, message);
};

describe('E-23 la carte d’un système en surface, avec son panneau « Contenu »', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const galaxie = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const adr = () => `${galaxie()}/interieur/${O.q}/${O.r}`;
  const panneau = (page: Any, nom = 'Contenu') => page.getByRole('complementary', { name: nom, exact: true });
  const contenu = (page: Any) => page.locator('.commandes').getByRole('button', { name: 'Contenu', exact: true });
  const corps = (page: Any) => page.getByRole('heading', { name: /^Corps \(\d+\)$/ });
  const ligne = (page: Any, nom: string) => page.locator('#gx-liste-corps').getByRole('button', { name: new RegExp(`^${nom}`) });
  const actif = (page: Any) => page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return e === null || e === document.body ? 'BODY' : (e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim();
  });
  const ouvre = async (compte: string, l: number, h: number) => {
    // A fresh browser: no remembered mode, the map opens in « Explorer ».
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: h });
    await c.page.goto(adr());
    await c.page.locator('.cs-corps[data-cle="p0"]').waitFor();
    await c.page.getByText('Chargement du système…').waitFor({ state: 'detached' });
    return c;
  };
  /** The frame's « Commandes » lines, menu left open. */
  const lignes = async (page: Any): Promise<string[]> => {
    await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menu').waitFor();
    return (await page.getByRole('menuitem').allInnerTexts()).map((t: string) => t.trim());
  };
  const coupe = async (page: Any, a: string, b: string): Promise<boolean> => {
    const x = await page.locator(a).boundingBox();
    const y = await page.locator(b).boundingBox();
    return x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height;
  };
  const avantAssistant = (page: Any) => page.evaluate(() => document.getElementById('assistant-bouton')?.previousElementSibling?.getAttribute('aria-label'));

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-css-')), 'k.db');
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
      const centre = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, 'css-centre', NOM, O.q, O.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      for (let i = 0; i < 14; i++) ast.run(centre, `p${i}`, 'planete', null, 0, 'tellurique', `Monde-${i}`, i + 1, (i % 11) + 1, 0.3);
      // A second system with a jump point on each of its six sides: its jump card has to take a corner near an arrow.
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const carrefour = sys.run(gid, univers, 'css-carrefour', 'Carrefour', J.q, J.r).lastInsertRowid as number;
      ast.run(carrefour, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 1);
      const route = db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,1,3,?)');
      [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, 1]].forEach(([dq, dr], i) => {
        const v = sys.run(gid, univers, `css-voisin-${i}`, `Voisin ${i}`, J.q + dq!, J.r + dr!).lastInsertRowid as number;
        route.run(gid, univers, carrefour, v, 'Pirate');
        ast.run(v, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 1);
      });
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('1280 px, Antor : aucune barre documents, pastille « Cartes », « Contenu » pressé, le corps puis le contenu, « Éditer » puis « Galaxie »', async () => {
    const { page, ctx } = await ouvre('Antor', 1280, 800);
    assert.equal(await page.locator('main.principal').count(), 0, 'aucune barre documents');
    assert.match((await page.locator('.pastille-cadre').innerText()).replace(/\s+/g, ' '), /Cartes · Le très long système/);
    await devient(() => contenu(page).getAttribute('aria-pressed'), 'true');
    assert.equal((await panneau(page).locator('.panneau-lateral-libelle').innerText()).trim().toLowerCase(), 'contenu');
    assert.equal(await panneau(page).getByRole('heading', { name: 'Corps (15)' }).count(), 1);
    assert.equal(await avantAssistant(page), 'Plein écran');
    await page.screenshot({ path: `${SHOTS}/1280-clair-mj.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${SHOTS}/1280-sombre-mj.png` });

    await ligne(page, 'Monde-0 ').click();
    await panneau(page, 'Astre').waitFor();
    assert.equal(await corps(page).count(), 0, 'un seul panneau : la sélection le prend');
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).click();
    await corps(page).waitFor();

    assert.equal((await lignesSansMenu(page)).includes('Ajouter un astre…'), false);
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();
    const l = await lignes(page);
    for (const n of ['Ajouter un astre…', 'Ajouter une zone…', 'Ajouter un élément…']) assert.ok(l.includes(n), `« ${n} » dans « Commandes » : ${l}`);
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Galaxie', exact: true }).click();
    await page.waitForURL((u: URL) => u.pathname === galaxie());
    await page.locator('g.gx-systeme').first().waitFor({ state: 'attached' });
    assert.match((await page.locator('.pastille-cadre').innerText()).replace(/\s+/g, ' '), /Cartes · Galaxie d/);
    await ctx.close();
  });

  /** The lines of « Commandes » when the menu exists, none otherwise; the menu is closed again. */
  const lignesSansMenu = async (page: Any): Promise<string[]> => {
    if ((await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).count()) === 0) return [];
    const l = await lignes(page);
    await page.keyboard.press('Escape');
    return l;
  };

  it('Léa : « Contenu » et « Voyage », ni modes, ni « Ajouter… », ni « MJ seul » ; « Plein écran » juste avant l’assistant', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await devient(() => contenu(page).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.commandes').getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    assert.equal(await page.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 0);
    assert.deepEqual((await lignesSansMenu(page)).filter((t) => t.startsWith('Ajouter')), []);
    assert.equal(await panneau(page).getByText('MJ seul').count(), 0);
    assert.equal(await avantAssistant(page), 'Plein écran');
    await ctx.close();
  });

  for (const [l, h] of [[760, 800], [834, 1112]] as const) {
    it(`${l} px, Antor en « Explorer » : la pastille et les commandes ne se coupent pas`, async () => {
      const { page, ctx } = await ouvre('Antor', l, h);
      assert.equal(await coupe(page, '.pastille-cadre', '.commandes'), false);
      await page.screenshot({ path: `${SHOTS}/${l}-clair-mj.png` });
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.screenshot({ path: `${SHOTS}/${l}-sombre-mj.png` });
      await ctx.close();
    });
  }

  it('390 px : « Contenu » relâché, le panneau monte du bas une fois pressé', async () => {
    const { page, ctx } = await ouvre('Antor', 390, 844);
    assert.equal(await panneau(page).count(), 0);
    assert.equal(await corps(page).count(), 0);
    await page.screenshot({ path: `${SHOTS}/390-clair-ferme.png` });
    await lignes(page);
    await page.getByRole('menuitemcheckbox', { name: 'Contenu', exact: true }).click();
    await corps(page).waitFor();
    const b = await panneau(page).boundingBox();
    assert.ok(b.x <= 12 && b.width >= 360 && 844 - (b.y + b.height) <= 12 && b.y > 100, `feuille en bas (${b.y}, ${b.height})`);
    await page.screenshot({ path: `${SHOTS}/390-clair-contenu.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${SHOTS}/390-sombre-contenu.png` });
    await panneau(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await corps(page).waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('au clavier : Entrée sur une ligne de « Corps » garde le focus dans le panneau, Échap ferme la sélection et rend le focus à la ligne', async () => {
    const { page, ctx } = await ouvre('Antor', 1280, 800);
    await ligne(page, 'Monde-0 ').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    assert.notEqual(await actif(page), 'BODY', 'le focus n’est pas perdu');
    await page.keyboard.press('Escape');
    await corps(page).waitFor();
    assert.match(await actif(page), /^Monde-0 /, 'le focus revient à la ligne');
    await ctx.close();
  });

  it('au clavier : « Fermer » sur la sélection rend le focus à la ligne qui l’a ouverte', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await ligne(page, 'Monde-1 ').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await corps(page).waitFor();
    assert.match(await actif(page), /^Monde-1 /);
    await ctx.close();
  });

  it('au clavier : « Fermer » sur le panneau d’un astre choisi sur la carte rend le focus à l’astre', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await page.locator('.cs-corps[data-cle="p3"]').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await corps(page).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-cle') ?? document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName), 'p3');
    await ctx.close();
  });

  for (const [l, h] of [[1280, 800], [834, 1112], [844, 390]] as const) {
    it(`${l} px : la carte d’un point de saut reste sous la rangée du cadre, son titre et « Fermer » atteignables`, async () => {
      const { page, ctx } = await connecte(browser, srv.base, 'Léa');
      await page.setViewportSize({ width: l, height: h });
      await page.goto(`${galaxie()}/interieur/${J.q}/${J.r}`);
      await page.locator('.cs-sortie').first().waitFor();
      await contenu(page).click();
      await panneau(page).waitFor({ state: 'detached' });
      await page.locator('.cs-sortie').first().click();
      const carte = page.locator('aside.cs-saut');
      await carte.locator('canvas').waitFor();
      await page.screenshot({ path: `${SHOTS}/${l}-saut.png` });
      const b = await carte.boundingBox();
      for (const s of ['.pastille-cadre', '.commandes']) {
        const c = await page.locator(s).boundingBox();
        const coupes = b.x < c.x + c.width && c.x < b.x + b.width && b.y < c.y + c.height && c.y < b.y + b.height;
        assert.equal(coupes, false, `la carte (${Math.round(b.x)},${Math.round(b.y)}) passe sous ${s} (${Math.round(c.x)},${Math.round(c.y)})`);
      }
      for (const cible of [carte.getByRole('heading'), carte.getByRole('button', { name: 'Fermer', exact: true })]) {
        await cible.scrollIntoViewIfNeeded();
        assert.equal(await cible.evaluate((e: Element) => {
          const r = e.getBoundingClientRect();
          return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }), true, 'rien ne recouvre la carte');
      }
      await ctx.close();
    });
  }

  it('cœur indisponible à 1280 px : « Réessayer » atteignable, pas de « Plein écran », les listes restent dans « Contenu »', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Antor');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route('**/*.wasm', (r: Any) => r.abort());
    await page.goto(adr());
    await page.getByText('La carte ne peut pas s’afficher ici.').waitFor();
    await corps(page).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Plein écran', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Réessayer', exact: true }).click({ trial: true });
    await ctx.close();
  });

  it('« Éditer », « Contenu » relâché : « Ajouter un astre… » de « Commandes » ouvre son dialogue', async () => {
    const { page, ctx } = await ouvre('Antor', 1280, 800);
    await contenu(page).click();
    await panneau(page).waitFor({ state: 'detached' });
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();
    await lignes(page);
    await page.getByRole('menuitem', { name: 'Ajouter un astre…', exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await ctx.close();
  });

  it('l’adresse d’un corps : cadre surface, le panneau du corps, sa fermeture rend « Contenu »', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Léa');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${adr()}/astre/p3`);
    await panneau(page, 'Astre').waitFor();
    assert.equal(await page.locator('main.principal').count(), 0);
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).click();
    await corps(page).waitFor();
    await ctx.close();
  });

  it('une ligne choisie au bas de la liste : le panneau du corps s’ouvre par son début', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await ligne(page, 'Monde-13 ').click();
    await panneau(page, 'Astre').waitFor();
    assert.equal(await panneau(page, 'Astre').evaluate((e: Element) => e.scrollTop), 0, 'la tête du panneau et « Fermer » sont visibles');
    await ctx.close();
  });

  it('système inconnu : « Page introuvable. » reste, sans remontrer le chargement de l’outil', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Antor');
    await page.setViewportSize({ width: 1280, height: 800 });
    // Every state the page goes through, recorded from the first byte: a loading line after the refusal is a second read.
    await page.addInitScript(() => {
      const w = window as unknown as { vus: string[] };
      w.vus = [];
      new MutationObserver(() => {
        const t = document.body?.innerText ?? '';
        const etat = t.includes('Page introuvable.') ? 'refus' : t.includes('Chargement de l\'outil…') ? 'chargement' : null;
        if (etat !== null && w.vus.at(-1) !== etat) w.vus.push(etat);
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    await page.goto(`${galaxie()}/interieur/1/1`);
    await page.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
    await page.waitForLoadState('load');
    // The frame has swapped to the documents one: the screen is mounted again under it.
    await page.locator('main.principal').getByRole('heading', { name: 'Page introuvable.' }).waitFor();
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const vus = (await page.evaluate(() => (window as unknown as { vus: string[] }).vus)) as string[];
    assert.deepEqual(vus.slice(vus.indexOf('refus')), ['refus']);
    await ctx.close();
  });
});
