// ecrans: cartes, systeme
// Whole-feature browser test of kanevas-carte-rendu-apercus (B-119, P-28, P-29; E-21 and E-23), written from the sheet's exit
// criterion and docs/ecrans.md (« What kanevas-carte-rendu-apercus builds »), not from the code. The effects (what a reader may read)
// have their door in src/outils/swn/apercus-ensemble-besoin.test.ts; here only what the reader sees and does.
// Neutral fixture (AD-131): the trial galaxy (Port-Sel 0,0 · Vael 7,0 · Hesper 1,5) plus, by SQL, a hidden system next to Vael,
// a typed route, and bodies on Vael (one with a linked sheet). Screenshots go to /tmp/cap-apercus-ensemble (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

/** Waits for the view to settle: no CSS transition running, then a few painted frames (a map eased by script moves frame by frame). */
async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}

const SHOTS = '/tmp/cap-apercus-ensemble';
const SECRET_MJ = 'Texte du MJ : la base pirate est ici.';

describe('E-21 / E-23 aperçus : le panneau, « Entrer dans le système », le double clic, « Galaxie », le point de saut, le texte d’un astre', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  const adresse = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const chez = (page: Any, q: number, r: number) => new RegExp(`/interieur/${q}/${r}$`).test(page.url());
  const panneau = (page: Any) => page.getByRole('region', { name: 'Système sélectionné' });

  async function ouvrir(compte: string, chemin = '', largeur = 1280) {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: largeur < 600 ? 844 : 900 });
    c.page.setDefaultTimeout(30000);
    await c.page.goto(adresse() + chemin);
    return c;
  }
  async function galaxie(compte: string) {
    const c = await ouvrir(compte);
    await c.page.getByRole('button', { name: 'Port-Sel' }).waitFor();
    return c;
  }
  /** The star of a system on the galaxy: where a hand clicks (carte-allure: the name is written a hexagon to the right, so the
   *  middle of the button « star + name » may fall in the void between them). */
  const etoile = (page: Any, nom: string) => page.getByRole('button', { name: nom, exact: true }).locator('.gx-point');
  async function selectionner(page: Any, nom: string) {
    await etoile(page, nom).click();
    await panneau(page).getByRole('heading', { name: nom }).waitFor();
  }
  /** Waits until the map no longer moves (the opening view settles): two readings 400 ms apart give the same place. */
  async function immobile(page: Any, nom: string) {
    const b = page.getByRole('button', { name: nom, exact: true });
    await b.waitFor();
    let prec = '';
    for (let i = 0; i < 40; i++) {
      const now = JSON.stringify(await b.evaluate((e: Any) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width]; }));
      if (now === prec) return;
      prec = now;
      await poser(page);
    }
    assert.fail(`la carte ne se fixe pas autour de « ${nom} »`);
  }
  /** The centre of the button that names a system on the galaxy map: where the view is. */
  const position = (page: Any, nom: string) => page.getByRole('button', { name: nom, exact: true }).evaluate((e: Any) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width)]; });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-apercus-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const r = await a.page.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: 'Dossier du Phare', sections: [{ titre: 'Présentation', joueursLisent: true }] } });
    assert.equal(r.status(), 201);
    const fiche = ((await r.json()) as Any).id as number;
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const sec = db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(fiche) as Any;
      db.prepare("UPDATE sections SET contenu = ?, contenu_public = ?, joueurs_lisent = 1 WHERE id = ?")
        .run('Un monde sec où la Compagnie du Phare tient le seul port.\n\n:::mj\nLe gouverneur est vendu.\n:::', 'Un monde sec où la Compagnie du Phare tient le seul port.', sec.id);
      const id = (cle: string) => Number((db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND cle = ?').get(gid, cle) as Any).id);
      const v = id('vael');
      db.prepare('UPDATE swn_routes SET type_lien = ? WHERE depuis_id = ? AND vers_id = ?').run('pirate', id('port-sel'), v);
      const cache = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.5,NULL,'',1,0)")
        .run(gid, univers, 'zorglub', 'Zorglub', 8, 0).lastInsertRowid as number;
      db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,1,1,?)').run(gid, univers, v, cache, 'public');
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, description, fiche_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(v, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil de Vael', 0, 0, 0.3, null, null);
      ast.run(v, 'lie', 'planete', null, 0, 'tellurique', 'Vael Phare', 4, 7, 0.3, SECRET_MJ, fiche);
      ast.run(v, 'seul', 'planete', null, 0, 'gazeuse', 'Vael Brume', 5, 8, 0.3, 'Un géant gazeux sans fiche.', null);
      ast.run(id('zorglub'), 'zs', 'etoile', null, 0, 'rouge', 'Étoile Zorglub', 0, 0, 0.3, null, null);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-21 : le panneau de Vael montre un portrait, ses routes et « Entrer dans le système » ; un clic sur celui-ci ouvre la carte de Vael', async () => {
    const { page, ctx } = await galaxie('Léa');
    await selectionner(page, 'Vael');
    const p = panneau(page);
    await p.locator('canvas').first().waitFor();
    const entrer = p.getByRole('link', { name: 'Entrer dans le système' });
    assert.equal(await entrer.getAttribute('href'), `${adresse()}/interieur/7/0`);
    const t = (await p.innerText()).replace(/\s+/g, ' ');
    assert.match(t, /hexagone 7, 0/i);
    assert.match(t, /Port-Sel/);
    assert.match(t, /7 cases/);
    assert.doesNotMatch(t, /Zorglub/, 'le voisin caché n’est ni nommé ni listé dans les routes');
    await page.screenshot({ path: `${SHOTS}/1-panneau-lea.png` });
    await entrer.click();
    await page.waitForURL(/\/interieur\/7\/0$/);
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    assert.ok(chez(page, 7, 0));
    await ctx.close();
  });

  it('E-21 : un double clic sur Port-Sel ouvre sa carte', async () => {
    const { page, ctx } = await galaxie('Léa');
    await immobile(page, 'Port-Sel');
    await etoile(page, 'Port-Sel').dblclick();
    await page.waitForURL(/\/interieur\/0\/0$/);
    await page.getByRole('button', { name: 'Autre système…' }).waitFor();
    await ctx.close();
  });

  it('E-21 : un double clic sur Port-Sel, la carte dézoomée d’un cran, ouvre sa carte', async () => {
    const { page, ctx } = await galaxie('Léa');
    await page.getByRole('button', { name: 'Zoom arrière' }).click();
    await immobile(page, 'Port-Sel');
    await etoile(page, 'Port-Sel').dblclick();
    await page.waitForURL(/\/interieur\/0\/0$/, { timeout: 10000 });
    await ctx.close();
  });

  it('E-21 : un double clic sur Vael, que le panneau recouvre dès le premier clic, ouvre sa carte', async () => {
    const { page, ctx } = await galaxie('Léa');
    await immobile(page, 'Vael');
    await etoile(page, 'Vael').dblclick();
    await page.waitForURL(/\/interieur\/7\/0$/, { timeout: 10000 });
    await ctx.close();
  });

  it('E-23 : « Galaxie » ramène à la vue quittée, Vael sélectionné, au même cadrage', async () => {
    const { page, ctx } = await galaxie('Léa');
    // a view that is not the opening one: zoom in once, then select Vael
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await selectionner(page, 'Vael');
    const avant = await position(page, 'Vael');
    await panneau(page).getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(/\/interieur\/7\/0$/);
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.getByRole('link', { name: 'Galaxie', exact: true }).or(page.getByRole('button', { name: 'Galaxie', exact: true })).first().click();
    await page.waitForURL((u: URL) => !/interieur/.test(u.pathname));
    await page.getByRole('button', { name: 'Vael', exact: true }).waitFor();
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    assert.deepEqual(await position(page, 'Vael'), avant, 'même cadrage qu’en partant');
    await page.screenshot({ path: `${SHOTS}/2-retour-galaxie.png` });
    await ctx.close();
  });

  it('E-23 : un point de saut ouvre la carte du voisin (nom, « 3 cases » ou sa distance, « Entrer dans le système », « Fermer ») ; Échap la ferme ; « Entrer » ouvre le voisin', async () => {
    const { page, ctx } = await ouvrir('Léa', '/interieur/7/0');
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    const fleche = page.getByRole('button', { name: /Port-Sel/ });
    await fleche.waitFor();
    await fleche.click();
    const carte = page.locator('aside').filter({ has: page.getByRole('link', { name: 'Entrer dans le système' }) });
    await carte.waitFor();
    assert.equal(await carte.getByRole('heading', { name: 'Port-Sel' }).count(), 1);
    assert.match(await carte.innerText(), /7 cases/);
    assert.equal(await carte.getByRole('button', { name: 'Fermer' }).count(), 1);
    assert.ok(chez(page, 7, 0), 'le clic ne quitte pas le système');
    await page.screenshot({ path: `${SHOTS}/3-carte-saut.png` });
    await page.keyboard.press('Escape');
    await carte.waitFor({ state: 'detached' });
    await fleche.click();
    await carte.getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(/\/interieur\/0\/0$/);
    await ctx.close();
  });

  it('E-23 exclusion : le voisin caché n’a pas de flèche pour Léa, et son adresse répond « Page introuvable. » ; le MJ a la flèche', async () => {
    const lea = await ouvrir('Léa', '/interieur/7/0');
    await lea.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await lea.page.getByRole('button', { name: /Port-Sel/ }).waitFor();
    assert.equal(await lea.page.getByRole('button', { name: /Zorglub/ }).count(), 0);
    assert.equal(await lea.page.getByText('Zorglub').count(), 0);
    await lea.page.goto(`${adresse()}/interieur/8/0`);
    await lea.page.getByText('Page introuvable.').waitFor();
    assert.equal(await lea.page.getByText('Zorglub').count(), 0);
    await lea.ctx.close();
    const mj = await ouvrir('Antor', '/interieur/7/0');
    await mj.page.getByRole('button', { name: /Zorglub/ }).waitFor();
    await mj.ctx.close();
  });

  it('E-23 : le panneau d’un astre lié montre à Léa le résumé public et « Lire la fiche », jamais le texte du MJ', async () => {
    const lea = await ouvrir('Léa', '/interieur/7/0');
    await lea.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await lea.page.getByRole('button', { name: /Vael Phare/ }).first().click();
    await lea.page.getByText('Un monde sec où la Compagnie du Phare tient le seul port.').first().waitFor();
    await lea.page.getByRole('link', { name: 'Lire la fiche' }).waitFor();
    const corps = await lea.page.locator('body').innerText();
    for (const motif of ['gouverneur', 'base pirate']) assert.ok(!corps.includes(motif), `Léa lit « ${motif} »`);
    await lea.page.screenshot({ path: `${SHOTS}/4-astre-lea.png` });
    await lea.ctx.close();
  });

  it('E-23 : le MJ lit, dans le panneau d’un astre lié, le résumé puis le texte (description) de l’astre, sans le bloc :::mj de la fiche', async () => {
    const mj = await ouvrir('Antor', '/interieur/7/0');
    await mj.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await mj.page.getByRole('button', { name: /Vael Phare/ }).first().click();
    await mj.page.getByText('Un monde sec où la Compagnie du Phare tient le seul port.').first().waitFor();
    const corps = await mj.page.locator('body').innerText();
    assert.ok(corps.includes(SECRET_MJ), 'le MJ ne lit pas le texte de l’astre');
    assert.ok(!corps.includes('gouverneur'), 'le bloc :::mj ne sort jamais');
    await mj.ctx.close();
  });

  it('E-23 : « Autre système… » ouvre la recherche, et choisir un résultat ouvre sa carte ; Échap la ferme', async () => {
    const { page, ctx } = await ouvrir('Léa', '/interieur/7/0');
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.getByRole('button', { name: 'Autre système…' }).click();
    const champ = page.getByRole('searchbox').or(page.getByRole('combobox')).or(page.getByRole('textbox')).first();
    await champ.waitFor();
    await page.keyboard.press('Escape');
    await champ.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Autre système…' }).click();
    await champ.fill('Hesper');
    await page.getByRole('button', { name: 'Hesper', exact: true }).click();
    await page.waitForURL(/\/interieur\/1\/5$/);
    await ctx.close();
  });

  it('E-21 : le panneau d’une étoile tirée dit « Système non défini », liste les systèmes lus les plus proches « Nom · N cases » sans le système caché, et « Entrer » l’ouvre', async () => {
    const { page, ctx } = await galaxie('Léa');
    const z = page.getByRole('button', { name: 'Zoom arrière' });
    if ((await z.getAttribute('aria-disabled')) !== 'true') await z.click();
    const dist = (q1: number, r1: number, q2: number, r2: number) => (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 - q2 + r1 - r2)) / 2;
    const tous: string[] = await page.locator('.gx-genere[data-genere]').evaluateAll((els: Any[]) => els.map((e) => e.getAttribute('data-genere')));
    const [q, r] = tous.map((x) => x.split(',').map(Number)).sort((a, b) => dist(a[0], a[1], 3, 0) - dist(b[0], b[1], 3, 0))[0];
    await page.locator(`.gx-genere[data-genere="${q},${r}"]`).click({ force: true });
    const p = panneau(page);
    await p.getByRole('heading', { name: 'Système non défini' }).waitFor();
    await p.getByRole('heading', { name: 'Systèmes définis les plus proches' }).waitFor();
    const lignes = [...(await p.innerText()).replace(/\s+/g, ' ').matchAll(/(Port-Sel|Vael|Hesper|Zorglub) ?·? ?(\d+) cases?/g)].map((m) => `${m[1]}|${m[2]}`);
    const attendu = [['Port-Sel', 0, 0], ['Vael', 7, 0], ['Hesper', 1, 5]].map(([n, sq, sr]) => ({ n: n as string, d: dist(q, r, sq as number, sr as number) }))
      .sort((a, b) => a.d - b.d || a.n.localeCompare(b.n, 'fr')).map((a) => `${a.n}|${a.d}`);
    assert.deepEqual(lignes, attendu);
    assert.equal(await p.getByText('Zorglub').count(), 0, 'le système caché n’est pas un voisin pour Léa');
    assert.equal(await p.getByRole('link', { name: 'Entrer dans le système' }).getAttribute('href'), `${adresse()}/interieur/${q}/${r}`);
    await page.screenshot({ path: `${SHOTS}/5-etoile-tiree.png` });
    await ctx.close();
  });

  // Revérification : écarts du besoin corrigés depuis f5cb2e09 (portrait peint à la couleur de l'étoile, barre du bas de la
  // carte, carte du saut qui ne cache aucune étiquette).
  it('E-21 : le portrait d’Hesper (sans astre) peint le disque de l’étoile à la couleur libre du système (#f2a33c), pas en crème', async () => {
    const { page, ctx } = await galaxie('Léa');
    await selectionner(page, 'Hesper');
    const toile = panneau(page).locator('canvas').first();
    await toile.waitFor();
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
    const lu = async () => toile.evaluate((c: HTMLCanvasElement) => {
      const g = c.getContext('2d');
      if (!g) return { orange: 0, creme: 0 };
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let orange = 0;
      let creme = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        if (Math.abs(d[i] - 242) < 40 && Math.abs(d[i + 1] - 163) < 40 && Math.abs(d[i + 2] - 60) < 40) orange++;
        if (d[i] > 235 && d[i + 1] > 225 && d[i + 2] > 200) creme++;
      }
      return { orange, creme };
    });
    let n = await lu();
    for (let i = 0; i < 20 && n.orange === 0; i++) { await poser(page); n = await lu(); }
    await page.screenshot({ path: `${SHOTS}/6-portrait-hesper.png` });
    assert.ok(n.orange > 20, `aucun pixel orange (#f2a33c) dans le portrait d’Hesper : ${JSON.stringify(n)}`);
    assert.ok(n.orange > n.creme, `le disque est crème plutôt qu’orange : ${JSON.stringify(n)}`);
    await ctx.close();
  });

  it('E-23 : « Galaxie » et « Autre système… » sont dans la barre du bas de la carte : dans le cadre du canevas, en bas, sans défilement (1280×900 et 390×844)', async () => {
    for (const largeur of [1280, 390]) {
      const { page, ctx } = await ouvrir('Léa', '/interieur/7/0', largeur);
      await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
      const haut = largeur < 600 ? 844 : 900;
      const toile = await page.locator('canvas').first().boundingBox();
      for (const nom of ['Galaxie', 'Autre système…']) {
        const b = page.getByRole('button', { name: nom, exact: true }).or(page.getByRole('link', { name: nom, exact: true })).first();
        await b.waitFor();
        const r = await b.boundingBox();
        assert.ok(r.y >= 0 && r.y + r.height <= haut, `${largeur} px, « ${nom} » hors de la fenêtre (${r.y}+${r.height})`);
        assert.ok(r.y + r.height <= toile.y + toile.height + 1 && r.y >= toile.y + toile.height / 2, `${largeur} px, « ${nom} » n’est pas dans le bas du canevas (bouton ${r.y}+${r.height}, canevas ${toile.y}+${toile.height})`);
        assert.ok(r.x >= toile.x - 1 && r.x + r.width <= toile.x + toile.width + 1, `${largeur} px, « ${nom} » déborde du canevas en largeur`);
      }
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      await page.screenshot({ path: `${SHOTS}/7-barre-bas-${largeur}.png` });
      await ctx.close();
    }
  });

  it('E-23 : la carte du saut ne recouvre ni la flèche, ni le nom « Hesper » et sa distance, ni ceux de Port-Sel, quelle que soit la flèche ouverte', async () => {
    for (const [l, h] of [[1024, 600], [1024, 768], [1280, 720], [1280, 900], [1366, 768], [1440, 900], [1920, 1080]] as const) {
      const { page, ctx } = await ouvrir('Léa', '/interieur/7/0', l);
      await page.setViewportSize({ width: l, height: h });
      await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
      for (const nom of ['Hesper', 'Port-Sel']) {
        const fleche = page.getByRole('button', { name: new RegExp(nom) }).first();
        await fleche.waitFor();
        await page.screenshot({ path: `${SHOTS}/8-avant-saut-${nom}-${l}.png` });
        await fleche.click();
        const carte = page.locator('aside').filter({ has: page.getByRole('link', { name: 'Entrer dans le système' }) });
        await carte.waitFor();
        await poser(page);
        const c = await carte.boundingBox();
        // carte-allure: a jump point's name and its distance under it are written past its arrow, as the reference does.
        const tous = await page.locator('text.cs-saut-nom').filter({ hasText: /^(Hesper|Port-Sel)\d+ cases?/ }).all();
        assert.ok(tous.length >= 1, `aucun nom « ${nom} » et sa distance sur la carte`);
        const boites = [...tous.map((t) => ({ t, nom: 'étiquette' })), { t: fleche, nom: 'flèche' }];
        for (const { t, nom: quoi } of boites) {
          if (!(await t.isVisible())) continue;
          const b = await t.boundingBox();
          const inter = !(c.x + c.width <= b.x || b.x + b.width <= c.x || c.y + c.height <= b.y || b.y + b.height <= c.y);
          assert.ok(!inter, `${l}×${h}, carte de « ${nom} » : recouvre ${quoi} ${JSON.stringify(b)} (carte ${JSON.stringify(c)})`);
        }
        await page.screenshot({ path: `${SHOTS}/8-saut-${nom}-${l}.png` });
        await page.keyboard.press('Escape');
        await carte.waitFor({ state: 'detached' });
      }
      await ctx.close();
    }
  });

  it('E-23 : fenêtre 800×600 : la flèche d’Hesper se clique, et sa carte ne recouvre ni la flèche ni le nom « Hesper » et sa distance', async () => {
    for (const [l, h] of [[800, 600]] as const) {
      const { page, ctx } = await ouvrir('Léa', '/interieur/7/0', l);
      await page.setViewportSize({ width: l, height: h });
      await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
      for (const nom of ['Hesper', 'Port-Sel']) {
        const fleche = page.getByRole('button', { name: new RegExp(nom) }).first();
        await fleche.waitFor();
        await page.screenshot({ path: `${SHOTS}/8-avant-saut-${nom}-${l}.png` });
        await fleche.click({ timeout: 5000 });
        const carte = page.locator('aside').filter({ has: page.getByRole('link', { name: 'Entrer dans le système' }) });
        await carte.waitFor();
        await poser(page);
        const c = await carte.boundingBox();
        // carte-allure: a jump point's name and its distance under it are written past its arrow, as the reference does.
        const tous = await page.locator('text.cs-saut-nom').filter({ hasText: /^(Hesper|Port-Sel)\d+ cases?/ }).all();
        assert.ok(tous.length >= 1, `aucun nom « ${nom} » et sa distance sur la carte`);
        const boites = [...tous.map((t) => ({ t, nom: 'étiquette' })), { t: fleche, nom: 'flèche' }];
        for (const { t, nom: quoi } of boites) {
          if (!(await t.isVisible())) continue;
          const b = await t.boundingBox();
          const inter = !(c.x + c.width <= b.x || b.x + b.width <= c.x || c.y + c.height <= b.y || b.y + b.height <= c.y);
          assert.ok(!inter, `${l}×${h}, carte de « ${nom} » : recouvre ${quoi} ${JSON.stringify(b)} (carte ${JSON.stringify(c)})`);
        }
        await page.screenshot({ path: `${SHOTS}/8-saut-${nom}-${l}.png` });
        await page.keyboard.press('Escape');
        await carte.waitFor({ state: 'detached' });
      }
      await ctx.close();
    }
  });
});
