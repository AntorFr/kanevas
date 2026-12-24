// ecrans: cartes, systeme
// Browser test of kanevas-carte-rendu-apercus-galaxie-retour (E-21, E-23, B-119, P-28, AD-apercus-1, CG-25, CS-28), written from the exit
// criterion, not from the code. Fixture: the trial galaxy (Port-Sel 0,0 = reference · Vael 7,0 · Hesper 1,5). The pure key has its unit
// test (frontend/src/outils/swn/galaxie/vue-retour-revue.test.ts). The screen keeps what is seen: the bar, the view, the selection, « depuis ».
// Screenshots go to /tmp/cap-apercu-retour (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { attendreTransitions, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

/** Waits for the view to settle: no CSS transition running, then a few painted frames (a map eased by script moves frame by frame). */
async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}

const SHOTS = '/tmp/cap-apercu-retour';

describe('E-21 / E-23 : « Galaxie » ramène à la vue quittée', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adresse = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const panneau = (page: Any) => page.getByRole('region', { name: 'Système sélectionné' });
  const cle = () => `kanevas.galaxie.${gid}.vue`;

  async function ouvrir(compte: string, largeur = 1280, theme = 'dark') {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: largeur, height: largeur < 600 ? 844 : 900 }, colorScheme: theme, hasTouch: largeur < 600 });
    await ctx.request.post('/connexion-bouchon', { form: { compte }, maxRedirects: 0 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(adresse());
    await page.getByRole('button', { name: 'Port-Sel' }).waitFor();
    return { ctx, page };
  }
  // the star's point is its target: the name beside it leaves a gap the SVG catches (carte-allure)
  const etoile = (page: Any, nom: string) => page.locator('svg').getByRole('button', { name: nom, exact: true }).locator('.gx-point');
  const centre = async (page: Any, nom: string) => { const b = await etoile(page, nom).boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
  /** Moves the view by a drag on an empty point and zooms in once, so the view is not the opening one. */
  async function bouger(page: Any) {
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await poser(page);
    const [x, y] = [640, 760];
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y - 40, { steps: 8 }); await page.mouse.up();
    await poser(page);
  }
  const dezoomer = async (page: Any) => {
    const z = page.getByRole('button', { name: 'Zoom arrière' });
    for (let i = 0; i < 3 && (await z.getAttribute('aria-disabled')) !== 'true'; i++) await z.click();
    await poser(page);
  };
  const proche = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) <= 2 && Math.abs(a[1] - b[1]) <= 2;

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const ctx = await browser.newContext({ baseURL: srv.base });
    await ctx.request.post('/connexion-bouchon', { form: { compte: 'antor' }, maxRedirects: 0 });
    const us = (await (await ctx.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await ctx.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await ctx.close();
  });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('« Galaxie » est dans la barre du bas, seule, et plus dans l’en-tête', async () => {
    const { page, ctx } = await ouvrir('lea');
    await page.goto(`${adresse()}/interieur/7/0`);
    const barre = page.getByRole('toolbar', { name: 'Barre de la carte' });
    await barre.waitFor();
    assert.equal(await barre.getByRole('link', { name: 'Galaxie', exact: true }).count(), 1);
    assert.equal(await page.getByRole('link', { name: /Galaxie/ }).count(), 1, 'le seul lien « Galaxie » de la page');
    assert.equal(await page.locator('header').getByText('← Galaxie').count(), 0);
    await barre.getByRole('link', { name: 'Galaxie' }).scrollIntoViewIfNeeded();
    assert.ok(await barre.getByRole('link', { name: 'Galaxie' }).isVisible());
    await page.screenshot({ path: `${SHOTS}/1-barre-1280.png` });
    await ctx.close();
  });

  it('après un déplacement et un zoom, « Entrer dans le système » puis « Galaxie » : même vue, même système sélectionné, distance depuis le système quitté', async () => {
    const { page, ctx } = await ouvrir('lea');
    await bouger(page);
    await etoile(page, 'Vael').click();
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    const avantVael = await centre(page, 'Vael');
    const avantPort = await centre(page, 'Port-Sel');
    await page.screenshot({ path: `${SHOTS}/2-avant-1280-dark.png` });
    await panneau(page).getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(`**${adresse()}/interieur/7/0`);
    assert.ok(await page.evaluate((k: string) => sessionStorage.getItem(k) !== null, cle()), 'la clé de vue est écrite');
    await page.getByRole('toolbar', { name: 'Barre de la carte' }).getByRole('link', { name: 'Galaxie' }).click();
    await page.waitForURL(`**${adresse()}`);
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    assert.ok(proche(await centre(page, 'Vael'), avantVael), 'Vael est au même point de l’écran');
    assert.ok(proche(await centre(page, 'Port-Sel'), avantPort), 'Port-Sel aussi : même centre, même zoom');
    assert.equal(await page.evaluate((k: string) => sessionStorage.getItem(k), cle()), null, 'la clé est effacée après lecture');
    await dezoomer(page);
    await poser(page);
    await etoile(page, 'Hesper').click();
    await panneau(page).getByRole('heading', { name: 'Hesper' }).waitFor();
    assert.match((await panneau(page).innerText()).replace(/\s+/g, ' '), /6 cases de Vael/);
    await page.screenshot({ path: `${SHOTS}/3-retour-1280-dark.png` });
    await ctx.close();
  });

  it('le double clic note la vue comme « Entrer dans le système » : « Galaxie » revient au même centre et au même zoom', async () => {
    const { page, ctx } = await ouvrir('lea');
    await bouger(page);
    const avantPort = await centre(page, 'Port-Sel');
    const [vx, vy] = await centre(page, 'Vael');
    await page.mouse.dblclick(vx, vy);
    await page.waitForURL(`**${adresse()}/interieur/7/0`);
    await page.getByRole('link', { name: 'Galaxie', exact: true }).click();
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    assert.ok(proche(await centre(page, 'Port-Sel'), avantPort));
    await ctx.close();
  });

  it('clé de 13 h, ou d’une autre galaxie : ignorée ; la galaxie sélectionne le système quitté, qui sert de référence', async () => {
    for (const abimer of ['13h', 'autre']) {
      const { page, ctx } = await ouvrir('lea');
      await bouger(page);
      await etoile(page, 'Vael').click();
      await panneau(page).getByRole('link', { name: 'Entrer dans le système' }).click();
      await page.waitForURL(`**${adresse()}/interieur/7/0`);
      await page.evaluate(([k, a]: [string, string]) => {
        const v = JSON.parse(sessionStorage.getItem(k)!);
        if (a === '13h') v.ecrit -= 13 * 3_600_000; else v.galaxie += 1;
        sessionStorage.setItem(k, JSON.stringify(v));
      }, [cle(), abimer]);
      await page.getByRole('link', { name: 'Galaxie', exact: true }).click();
      await page.waitForURL(`**${adresse()}`);
      await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
      await dezoomer(page);
      await poser(page);
      await etoile(page, 'Hesper').click();
      await panneau(page).getByRole('heading', { name: 'Hesper' }).waitFor();
      assert.match((await panneau(page).innerText()).replace(/\s+/g, ' '), /6 cases de Vael/, abimer);
      await ctx.close();
    }
  });

  it('sans clé et sans système quitté : ouverture ordinaire, rien de sélectionné, distance depuis la référence', async () => {
    const { page, ctx } = await ouvrir('lea');
    assert.equal(await panneau(page).count(), 0);
    await etoile(page, 'Hesper').click();
    await panneau(page).getByRole('heading', { name: 'Hesper' }).waitFor();
    assert.match((await panneau(page).innerText()).replace(/\s+/g, ' '), /cases? de Port-Sel/);
    await ctx.close();
  });

  it('« Trajet depuis ici » remplace le système quitté comme référence', async () => {
    const { page, ctx } = await ouvrir('lea');
    await etoile(page, 'Vael').click();
    await panneau(page).getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(`**${adresse()}/interieur/7/0`);
    await page.getByRole('link', { name: 'Galaxie', exact: true }).click();
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    await etoile(page, 'Hesper').click();
    await panneau(page).getByRole('button', { name: 'Trajet depuis ici' }).click();
    // AD-modes-3: the button sets the start and opens « Voyage », where a system is an end of the journey and has no panel;
    // the reference of the distances is that start: the hover label of Port-Sel measures from Hesper (6 cases).
    await page.getByRole('toolbar', { name: 'Trajet', exact: true }).waitFor();
    await etoile(page, 'Port-Sel').hover();
    await page.getByRole('tooltip', { name: 'Port-Sel · 6 cases' }).waitFor();
    // E-23 in « Voyage » (AD-modes-3): the start is the system itself, the arrival is picked on the card of a jump point
    await page.goto(`${adresse()}/interieur/0/0?mode=voyage`);
    const bar = page.getByRole('toolbar', { name: 'Trajet', exact: true });
    await bar.getByRole('button', { name: 'Changer départ' }).waitFor();
    assert.match(await bar.innerText(), /Départ\s+Port-Sel/);
    assert.equal(await bar.getByLabel('Routes', { exact: true }).count(), 0, 'Léa n’a pas le choix « Routes »');
    await page.locator('.cs-sortie[aria-label^="Aller au système Vael,"]').click();
    await page.getByRole('button', { name: 'Choisir comme arrivée' }).click();
    await bar.getByRole('button', { name: 'Changer arrivée' }).waitFor();
    await bar.getByRole('button', { name: 'Calculer' }).click();
    await bar.getByText('7 cases · 4,5 jours').waitFor();
    await bar.getByText('Portée d’un saut : 15 cases').waitFor();
    // leaving « Voyage » takes the bar away
    await page.getByRole('button', { name: 'Voyage', exact: true }).click(); // pressed again: leaves « Voyage »
    await bar.waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('la barre est dans la carte et visible sans défilement (1280×900, 390×844), sans recouvrir la carte de saut ni la recherche', async () => {
    for (const largeur of [1280, 390]) {
      const { page, ctx } = await ouvrir('lea', largeur);
      await page.goto(`${adresse()}/interieur/7/0`);
      const barre = page.getByRole('toolbar', { name: 'Barre de la carte' });
      await barre.waitFor();
      const haut = largeur < 600 ? 844 : 900;
      const b = await barre.boundingBox();
      assert.ok(b.y >= 0 && b.y + b.height <= haut, `${largeur} px : la barre tient dans la fenêtre sans défilement (${b.y}+${b.height})`);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      assert.ok(await barre.evaluate((el: Element) => !!el.closest('.cs-carte')), 'la barre est dans la carte du système');
      const cadre = await page.locator('.cs-carte').first().boundingBox();
      assert.ok(b.y >= cadre.y && b.y + b.height <= cadre.y + cadre.height + 1, 'la barre est à l’intérieur du cadre de la carte');
      await barre.getByRole('button', { name: 'Autre système…' }).click();
      const champ = page.getByRole('combobox').or(page.getByRole('searchbox')).or(page.getByRole('textbox')).first();
      await champ.waitFor();
      const r = await champ.boundingBox();
      assert.ok(r.y + r.height <= b.y + 1, 'la recherche s’ouvre au-dessus de la barre');
      await page.keyboard.press('Escape');
      const fleche = page.locator('.cs-sortie').first();
      if (await fleche.count()) {
        await fleche.click();
        const carte = page.locator('aside.cs-saut');
        if (await carte.count()) {
          const c = await carte.boundingBox();
          const inter = !(c.x + c.width <= b.x || b.x + b.width <= c.x || c.y + c.height <= b.y || b.y + b.height <= c.y);
          assert.ok(!inter, 'la carte de saut ne recouvre pas la barre');
        }
      }
      await page.screenshot({ path: `${SHOTS}/6-barre-dans-carte-${largeur}.png` });
      await ctx.close();
    }
  });

  async function capture(largeur: number, theme: string) {
    const { page, ctx } = await ouvrir('lea', largeur, theme);
    await page.goto(`${adresse()}/interieur/7/0`);
    const barre = page.getByRole('toolbar', { name: 'Barre de la carte' });
    await barre.waitFor();
    await barre.getByRole('link', { name: 'Galaxie' }).scrollIntoViewIfNeeded();
    // 44 px on a phone; the night map's compact boxes with a fine pointer (charte, « The night map », carte-allure)
    if (largeur <= 560) assert.ok((await barre.getByRole('link', { name: 'Galaxie' }).boundingBox()).height >= 44);
    await page.screenshot({ path: `${SHOTS}/4-systeme-${largeur}-${theme}.png` });
    await barre.getByRole('link', { name: 'Galaxie' }).click();
    await page.waitForURL(`**${adresse()}`);
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/5-galaxie-${largeur}-${theme}.png` });
    await ctx.close();
  }
  it('captures 390 px, thème light : le retour montre la barre et la sélection', () => capture(390, 'light'));
  it('captures 390 px, thème dark : le retour montre la barre et la sélection', () => capture(390, 'dark'));
  it('captures 1280 px, thème light : le retour montre la barre et la sélection', () => capture(1280, 'light'));
});
