// ecrans: cartes
// Browser test of kanevas-carte-rendu-modes-edition (AD-modes-4, E-21, E-23), written from the exit criterion, not from the code.
// The effect on the data (the position written, the refusal of a stale version, the guard of a player) has its door:
// `src/outils/swn/deplacement-annulation-porte.test.ts`. Here only what the user sees: the writes exist in « Créer / modifier » only,
// Escape takes a drag back, « <nom> déplacé. » carries « Annuler le déplacement », a change of mode abandons a gesture.
// Neutral fixture: two defined systems laid down by the test in the trial galaxy.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import { connecte, launch, modeEdition, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modes-edition';
const O = { q: 80, r: 81 };

// The frame draws a map's buttons one effect after the map's own state (CommandesSurface): a read right after a gesture waits for it.
const devient = async (lire: () => Promise<unknown>, voulu: unknown, message?: string): Promise<void> => {
  const fin = Date.now() + 5000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, message);
};

describe('AD-modes-4 : les écritures de la carte n’existent qu’en « Créer / modifier »', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  const sql = <T,>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const base = () => `/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/interieur`;
  const adrSysteme = () => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${O.q}/${O.r}`;
  const adrGalaxie = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const croquis = (page: Any) => page.evaluate(() => (window as Any).__carteSysteme?.() ?? null);
  const prete = async (page: Any) => {
    await page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    await page.waitForFunction(() => ((window as Any).__carteSysteme?.()?.corps ?? []).length > 1, undefined, { timeout: 30000 });
  };
  const astreServeur = async (page: Any, cle: string) => ((await (await page.request.get(`${base()}/${O.q}/${O.r}`)).json()) as Any).astres.find((a: Any) => a.cle === cle);
  const modes = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  const voyage = (page: Any) => page.getByRole('button', { name: 'Voyage', exact: true });
  /** The three modes of the map through « Explorer | Éditer » and the « Voyage » toggle (AD-cartes-rendu-2). */
  const segment = (page: Any, nom: string) => (nom === 'Voyage' ? voyage(page) : page.getByRole('radio', { name: nom === 'Créer / modifier' ? 'Éditer' : 'Explorer', exact: true }));
  const actif = async (page: Any, nom: string): Promise<boolean> => {
    const enVoyage = (await voyage(page).evaluateAll((els: Element[]) => els.some((e) => e.getAttribute('aria-pressed') === 'true')));
    if (nom === 'Voyage') return enVoyage;
    const coche = (await segment(page, nom).getAttribute('aria-checked')) === 'true';
    return nom === 'Consulter' ? coche && !enVoyage : coche;
  };
  const aller = async (page: Any, nom: string) => {
    await choisir(page, nom);
    await devient(() => actif(page, nom), true, `« ${nom} » affiché`);
  };
  const choisir = async (page: Any, nom: string) => {
    if (await actif(page, nom)) return;
    if (nom === 'Voyage') { if ((await voyage(page).count()) === 0) await aller(page, 'Consulter'); await voyage(page).click(); return; }
    if (nom === 'Consulter' && (await voyage(page).evaluateAll((els: Element[]) => els.some((e) => e.getAttribute('aria-pressed') === 'true')))) { await voyage(page).click(); return; }
    await segment(page, nom).click();
  };
  const historique = () => sql((db) => (db.prepare('SELECT COUNT(*) AS n FROM historique').get() as Any).n as number);
  /** A page of `compte`, in the mode asked (`edition` remembered by the browser, `consulter` the default), the writes it sends listed. */
  const ouvrir = async (compte: string, chemin: string, edition: boolean) => {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: 1280, height: 800 } });
    if (edition) await modeEdition(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${compte}$`, 'i') }).click();
    await page.waitForLoadState('networkidle');
    const ecritures: Any[] = [];
    page.on('request', (rq: Any) => { if (['PATCH', 'POST', 'PUT', 'DELETE'].includes(rq.method()) && rq.url().includes('/outils/swn/')) ecritures.push({ m: rq.method(), u: rq.url(), corps: rq.postData() }); });
    await page.goto(chemin);
    return { ctx, page, ecritures };
  };
  const ouvrirSysteme = async (compte: string, edition: boolean) => {
    const c = await ouvrir(compte, adrSysteme(), edition);
    await c.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await prete(c.page);
    return c;
  };
  const ouvrirGalaxie = async (compte: string, edition: boolean) => {
    const c = await ouvrir(compte, adrGalaxie(), edition);
    await c.page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    return c;
  };
  const centre = async (page: Any, cle: string) => {
    const b = await page.locator(`.cs-corps[data-cle="${cle}"]`).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const glisser = async (page: Any, de: { x: number; y: number }, vers: { x: number; y: number }, relacher = true) => {
    await page.mouse.move(de.x, de.y);
    await page.mouse.down();
    await page.mouse.move((de.x + vers.x) / 2, (de.y + vers.y) / 2, { steps: 5 });
    await page.mouse.move(vers.x, vers.y, { steps: 5 });
    if (relacher) await page.mouse.up();
  };
  const ligne = (page: Any) => page.getByRole('status').filter({ hasText: 'déplacé.' });
  const annuler = (page: Any) => page.getByRole('button', { name: 'Annuler le déplacement' });
  const ajuste = (a: Any, b: Any) => a.orbite === b.orbite && a.heure === b.heure;

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-modes-edition-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    sql((db) => {
      const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, 'me-centre', 'Centre-modes', O.q, O.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 'etoile', 'etoile', null, 0, 'jaune', 'Soleil-modes', 0, 0, 1);
      ast.run(id, 'alpha', 'planete', null, 0, 'tellurique', 'Alpha', 3, 3, 0.3);
      ast.run(id, 'beta', 'planete', null, 0, 'gazeuse', 'Bêta', 5, 8, 0.4);
    });
    await a.ctx.close();
  }, { timeout: 300000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('le MJ a « Explorer | Éditer » et « Voyage », la joueuse « Voyage » seul ; Consulter et Voyage n’ont aucune commande d’écriture, Créer / modifier les a', async () => {
    const lea = await ouvrirGalaxie('Léa', true);
    assert.equal(await lea.page.locator('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').count(), 0, 'un seul mode : pas de contrôle');
    assert.equal(await voyage(lea.page).count(), 1, '« Voyage » est offert à la joueuse');
    assert.equal(await segment(lea.page, 'Créer / modifier').count(), 0, 'la joueuse n’a pas le mode, même quand le navigateur s’en souvient');
    for (const n of ['Placer un système', 'Tracer une route', 'Dessiner une zone']) assert.equal(await lea.page.getByRole('button', { name: n }).count(), 0, n);
    await lea.ctx.close();

    const mj = await ouvrirGalaxie('Antor', false);
    assert.equal(await mj.page.locator('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]').count(), 2);
    for (const mode of ['Consulter', 'Voyage']) {
      await aller(mj.page, mode);
      await devient(() => actif(mj.page, mode), true);
      for (const n of ['Placer un système', 'Tracer une route', 'Dessiner une zone']) assert.equal(await mj.page.getByRole('button', { name: n }).count(), 0, `${n} en ${mode}`);
      assert.equal(await mj.page.getByRole('button', { name: /Modifier la carte/ }).count(), 0, `« Modifier la carte » en ${mode}`);
    }
    await aller(mj.page, 'Créer / modifier');
    for (const n of ['Placer un système', 'Tracer une route', 'Dessiner une zone']) await mj.page.getByRole('button', { name: n }).waitFor();
    for (const n of ['Placer un système', 'Tracer une route', 'Dessiner une zone']) assert.match(await mj.page.getByRole('button', { name: n }).getAttribute('class') ?? '', /\bmj\b/, `${n} : variante mj (charte, écritures du mode)`);
    await mj.page.screenshot({ path: `${SHOTS}/galaxie-edition.png` });
    assert.equal(mj.ecritures.length, 0, 'changer de mode n’écrit rien');
    await mj.ctx.close();
  });

  it('hors « Créer / modifier » un corps n’est jamais pris : le glisser sur un astre ne l’écrit pas', async () => {
    const { page, ctx, ecritures } = await ouvrirSysteme('Antor', false);
    await devient(() => actif(page, 'Consulter'), true);
    const avant = await astreServeur(page, 'alpha');
    const de = await centre(page, 'alpha');
    await glisser(page, de, { x: de.x - 100, y: de.y + 80 });
    await page.waitForLoadState('networkidle');
    assert.deepEqual(ecritures, []);
    assert.ok(ajuste(await astreServeur(page, 'alpha'), avant));
    assert.equal(await ligne(page).count(), 0);
    for (const n of ['Déplacer', 'Ajouter', 'Modifier…']) assert.equal(await page.getByRole('button', { name: new RegExp(`^${n}`) }).count(), 0, n);
    await ctx.close();
  });

  it('Échap pendant un glisser remet l’astre en place et n’écrit rien : ni requête, ni ligne de plus dans l’historique', async () => {
    const { page, ctx, ecritures } = await ouvrirSysteme('Antor', true);
    const avant = await astreServeur(page, 'alpha');
    const lignes = historique();
    const de = await centre(page, 'alpha');
    await glisser(page, de, { x: de.x - 120, y: de.y + 70 }, false);
    const enChemin = await centre(page, 'alpha');
    assert.ok(Math.hypot(enChemin.x - de.x, enChemin.y - de.y) > 40, 'l’astre suit le pointeur');
    await page.keyboard.press('Escape');
    const remis = await centre(page, 'alpha');
    assert.ok(Math.hypot(remis.x - de.x, remis.y - de.y) < 3, `remis à sa place ${JSON.stringify({ remis, de })}`);
    await page.mouse.up();
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${SHOTS}/echap.png` });
    assert.deepEqual(ecritures, [], 'rien n’est envoyé, même au relâchement');
    assert.ok(ajuste(await astreServeur(page, 'alpha'), avant));
    assert.equal(historique(), lignes);
    assert.equal(await ligne(page).count(), 0, 'pas de « déplacé »');
    await ctx.close();
  });

  it('un glisser écrit « Alpha déplacé. » ; « Annuler le déplacement » rend la position d’avant par la même route, sans ligne d’historique de plus', async () => {
    const { page, ctx, ecritures } = await ouvrirSysteme('Antor', true);
    const avant = await astreServeur(page, 'alpha');
    const lignes = historique();
    const de = await centre(page, 'alpha');
    await glisser(page, de, { x: de.x - 120, y: de.y + 70 });
    await ligne(page).waitFor();
    assert.match((await ligne(page).innerText()), /Alpha déplacé\./);
    await annuler(page).waitFor();
    const deplace = await astreServeur(page, 'alpha');
    assert.ok(!ajuste(deplace, avant), 'le déplacement est écrit');
    assert.equal(ecritures.length, 1);
    const lignesApresDeplacement = historique();
    assert.equal(lignesApresDeplacement, lignes, 'swn_astres n’écrit aucune ligne d’historique');
    await page.screenshot({ path: `${SHOTS}/deplace.png` });
    await annuler(page).click();
    await annuler(page).waitFor({ state: 'detached' });
    assert.equal(ecritures.length, 2);
    assert.equal(ecritures[1].m, ecritures[0].m, 'la même méthode');
    assert.equal(ecritures[1].u.split('?')[0], ecritures[0].u.split('?')[0], 'la même route');
    assert.ok(ajuste(await astreServeur(page, 'alpha'), avant), 'la position d’avant est revenue');
    assert.equal(historique(), lignesApresDeplacement, 'l’annulation n’écrit pas de ligne de plus que le déplacement');
    // the line is redrawn after the button is gone: wait for it to leave before counting it
    await ligne(page).filter({ hasText: /Alpha déplacé\./ }).waitFor({ state: 'detached' });
    await page.screenshot({ path: `${SHOTS}/annule.png` });
    await ctx.close();
  });

  it('les flèches écrivent aussi « déplacé. » et un second déplacement remplace l’emplacement : l’annulation rend le dernier seulement', async () => {
    const { page, ctx, ecritures } = await ouvrirSysteme('Antor', true);
    const alpha = await astreServeur(page, 'alpha');
    const beta = await astreServeur(page, 'beta');
    // the first move: the arrow keys on Alpha
    await page.locator('.cs-corps[data-cle="alpha"]').click();
    await page.locator('.cs-corps[data-cle="alpha"]').focus();
    await page.keyboard.press('ArrowRight');
    await ligne(page).filter({ hasText: /Alpha déplacé\./ }).waitFor();
    const alphaDeplace = await astreServeur(page, 'alpha');
    assert.ok(!ajuste(alphaDeplace, alpha), 'les flèches écrivent');
    // the second one, on Bêta, takes the place
    const de = await centre(page, 'beta');
    await glisser(page, de, { x: de.x + 90, y: de.y + 60 });
    await ligne(page).filter({ hasText: /Bêta déplacé\./ }).waitFor();
    assert.equal(await annuler(page).count(), 1, 'un seul emplacement');
    assert.equal(await ligne(page).filter({ hasText: /Alpha déplacé\./ }).count(), 0);
    await annuler(page).click();
    await annuler(page).waitFor({ state: 'detached' });
    assert.ok(ajuste(await astreServeur(page, 'beta'), beta), 'Bêta est revenu');
    assert.ok(ajuste(await astreServeur(page, 'alpha'), alphaDeplace), 'Alpha, remplacé dans l’emplacement, reste où les flèches l’ont mis');
    assert.equal(ecritures.length, 3);
    await ctx.close();
  });

  it('changer de mode ou quitter l’écran retire « Annuler le déplacement » ; une version qui a bougé le retire et montre le conflit sans forcer la position', async () => {
    // the mode changes
    let c = await ouvrirSysteme('Antor', true);
    let de = await centre(c.page, 'alpha');
    await glisser(c.page, de, { x: de.x - 100, y: de.y + 60 });
    await annuler(c.page).waitFor();
    await aller(c.page, 'Voyage');
    await annuler(c.page).waitFor({ state: 'detached' });
    await aller(c.page, 'Créer / modifier');
    assert.equal(await annuler(c.page).count(), 0, 'revenu en Créer / modifier, l’emplacement est perdu');
    await c.ctx.close();

    // the screen is left (to the galaxy and back)
    c = await ouvrirSysteme('Antor', true);
    de = await centre(c.page, 'alpha');
    await glisser(c.page, de, { x: de.x + 70, y: de.y - 60 });
    await annuler(c.page).waitFor();
    await c.page.goto(adrGalaxie());
    await c.page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    await c.page.goto(adrSysteme());
    await prete(c.page);
    assert.equal(await annuler(c.page).count(), 0);
    await c.ctx.close();

    // the version moved under the button: another GM wrote the same body
    c = await ouvrirSysteme('Antor', true);
    de = await centre(c.page, 'alpha');
    await glisser(c.page, de, { x: de.x - 60, y: de.y - 70 });
    await annuler(c.page).waitFor();
    const apres = await astreServeur(c.page, 'alpha');
    const autre = await ouvrir('Antor', adrSysteme(), true);
    await autre.page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    const deAutre = await (async () => { await prete(autre.page); return centre(autre.page, 'alpha'); })();
    await glisser(autre.page, deAutre, { x: deAutre.x + 50, y: deAutre.y + 50 });
    await ligne(autre.page).waitFor();
    const ecrite = await astreServeur(autre.page, 'alpha');
    assert.ok(!ajuste(ecrite, apres));
    const nb = c.ecritures.length;
    await annuler(c.page).click();
    await annuler(c.page).waitFor({ state: 'detached' });
    await c.page.getByText('Cet astre a changé depuis que vous l’avez ouvert.').first().waitFor();
    await c.page.screenshot({ path: `${SHOTS}/conflit.png` });
    assert.equal(c.ecritures.length, nb + 1, 'l’annulation est tentée une fois');
    assert.ok(ajuste(await astreServeur(c.page, 'alpha'), ecrite), 'la position de l’autre n’est pas forcée');
    await autre.ctx.close();
    await c.ctx.close();
  });

  it('changer de mode en plein glisser remet l’astre et n’écrit rien', async () => {
    const { page, ctx, ecritures } = await ouvrirSysteme('Antor', true);
    const avant = await astreServeur(page, 'alpha');
    const de = await centre(page, 'alpha');
    await glisser(page, de, { x: de.x - 120, y: de.y + 70 }, false);
    // the pointer stays down: the mode is changed by the page itself (a keyboard or a second finger would)
    await page.evaluate(() => (document.querySelector('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"]:not([aria-checked="true"])') as HTMLElement).click());
    await page.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-label="Mode de l’outil"] [role="radio"][aria-checked="true"]')?.textContent !== 'Créer / modifier');
    const remis = await centre(page, 'alpha');
    assert.ok(Math.hypot(remis.x - de.x, remis.y - de.y) < 3, 'l’astre est remis');
    await page.mouse.up();
    await page.waitForLoadState('networkidle');
    assert.deepEqual(ecritures, []);
    assert.ok(ajuste(await astreServeur(page, 'alpha'), avant));
    await ctx.close();
  });

  it('un glisser relâché sur un refus du serveur remet l’astre et montre le refus, sans « déplacé. » ni bouton', async () => {
    const { page, ctx } = await ouvrirSysteme('Antor', true);
    await page.route(/\/interieur\/\d+\/\d+\/astres\/alpha/, (r: Any) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"x"}' }) : r.continue()));
    const de = await centre(page, 'alpha');
    await glisser(page, de, { x: de.x - 100, y: de.y + 80 });
    await page.getByText('Impossible d’enregistrer.').first().waitFor();
    const apres = await centre(page, 'alpha');
    assert.ok(Math.hypot(apres.x - de.x, apres.y - de.y) < 3);
    assert.equal(await annuler(page).count(), 0);
    assert.equal(await ligne(page).count(), 0);
    await ctx.close();
  });

  it('E-21 : changer de mode en plein placement, tracé de route ou dessin de zone abandonne le geste sans rien écrire', async () => {
    const { page, ctx, ecritures } = await ouvrirGalaxie('Antor', true);
    const gestes: Array<[string, string]> = [['Placer un système', 'Touchez un hexagone.'], ['Tracer une route', 'Touchez le système de départ, puis celui d’arrivée.'], ['Dessiner une zone', 'Touchez les sommets du contour, puis « Terminer ».']];
    for (const [bouton, consigne] of gestes) {
      await page.getByRole('button', { name: bouton }).click();
      await page.getByText(consigne).waitFor();
      await page.screenshot({ path: `${SHOTS}/geste-${bouton.split(' ')[0]!.toLowerCase()}.png` });
      await aller(page, 'Voyage');
      await page.getByText(consigne).waitFor({ state: 'detached' });
      await aller(page, 'Créer / modifier');
      assert.equal(await page.getByText(consigne).count(), 0, `${bouton} : le geste n’est pas repris au retour`);
      assert.equal(await page.getByRole('dialog').count(), 0);
    }
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });
});
