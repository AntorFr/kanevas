// ecrans: outil
// E-21, kanevas-carte-rendu-galaxie-systemes-ecran: the « Étoile » group of a system's dialogue (class, continuous size, free colour)
// and the star in the panel. Written by the tester from the exit criterion. The effect (refusals, value read back) is proved at the
// door in `src/routes/systemes-classe-taille-couleur.test.ts`; here only what the user sees. Screenshots in /tmp.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-etoile-dialogue';
mkdirSync(SHOTS, { recursive: true });

describe('E-21 le dialogue d’un système règle son étoile, le panneau la montre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';
  const systeme = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);
  // carte-allure: the star's glow is painted on the canvas (the SVG `.gx-point` is transparent): the map's colour of a star is the
  // pixel of the canvas at its centre (the heart of its glow, opaque), read as « r, g, b ».
  const fondCarte = (page: Any, nom: string) => page.evaluate((n: string) => {
    const e = document.querySelector(`g.gx-systeme[aria-label="${n}"] .gx-zone-touche`);
    if (!e) return 'rgb(-1, -1, -1)';
    const t = e.getBoundingClientRect();
    const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement;
    const b = c.getBoundingClientRect();
    const x = Math.round(((t.x + t.width / 2 - b.x) * c.width) / b.width);
    const y = Math.round(((t.y + t.height / 2 - b.y) * c.height) / b.height);
    const d = c.getContext('2d')!.getImageData(x, y, 1, 1).data;
    return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
  }, nom);
  /** Distance between two « rgb(r, g, b) » readings: the canvas heart is read a pixel off the exact centre, so a reading is never exact. */
  const ecart = (x: string, y: string) => {
    const [a, b] = [x, y].map((v) => v.match(/-?\d+/g)!.map(Number));
    return Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  };
  /** The map redraws after the save: wait for the heart of the star to come within `tolerance` of what is expected. */
  const fondAtteint = async (page: Any, nom: string, attendu: string, message: string, tolerance = 30) => {
    // Wait in the page, frame by frame, for the canvas heart to come within the tolerance; the assertion below reports a miss.
    await page.waitForFunction(([n, attendu, tol]: [string, string, number]) => {
      const e = document.querySelector(`g.gx-systeme[aria-label="${n}"] .gx-zone-touche`);
      if (!e) return false;
      const t = e.getBoundingClientRect();
      const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement;
      const b = c.getBoundingClientRect();
      const d = c.getContext('2d')!.getImageData(Math.round(((t.x + t.width / 2 - b.x) * c.width) / b.width), Math.round(((t.y + t.height / 2 - b.y) * c.height) / b.height), 1, 1).data;
      const a = (attendu as string).match(/-?\d+/g)!.map(Number);
      return Math.max(d[0] - a[0], a[0] - d[0], d[1] - a[1], a[1] - d[1], d[2] - a[2], a[2] - d[2]) <= tol;
    }, [nom, attendu, tolerance], { timeout: 10000, polling: 'raf' }).catch(() => undefined);
    const lu = await fondCarte(page, nom);
    assert.ok(ecart(lu, attendu) <= tolerance, `${message} (lu ${lu}, attendu ${attendu})`);
  };
  /** Wait, in the page, for the heart of `nom` to be painted on the canvas (different from the empty sky) and stable (two successive frames
   *  within the tolerance), then read it. A timeout is swallowed: the assertion that follows reports what was drawn. */
  const fondPeint = async (page: Any, nom: string) => {
    await page.waitForFunction(([n, tol]: [string, number]) => {
      const e = document.querySelector(`g.gx-systeme[aria-label="${n}"] .gx-zone-touche`);
      const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement | null;
      if (!e || !c || !c.width) return false;
      const t = e.getBoundingClientRect();
      const b = c.getBoundingClientRect();
      const g = c.getContext('2d')!;
      const lire = (x: number, y: number) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
      const coeur = lire(Math.round(((t.x + t.width / 2 - b.x) * c.width) / b.width), Math.round(((t.y + t.height / 2 - b.y) * c.height) / b.height));
      const vide = lire(1, 1);
      const w = window as unknown as { __fondPrecedent?: number[] };
      const precedent = w.__fondPrecedent;
      w.__fondPrecedent = coeur;
      const ecartDe = (p: number[], q: number[]) => Math.max(...p.map((v, i) => Math.abs(v - q[i])));
      return !!precedent && ecartDe(coeur, precedent) <= tol && ecartDe(coeur, vide) > 60;
    }, [nom, 12], { timeout: 10000, polling: 'raf' }).catch(() => undefined);
    return fondCarte(page, nom);
  };
  /** The heart of a star by class on the canvas (`CLASSES` of ciel-galaxie.ts). */
  const COEUR_CLASSE: Record<string, string> = {
    M: 'rgb(255, 205, 160)', K: 'rgb(255, 228, 180)', G: 'rgb(255, 248, 210)', F: 'rgb(255, 252, 235)', A: 'rgb(238, 243, 255)', B: 'rgb(215, 230, 255)', V: 'rgb(245, 255, 190)',
  };
  /** The heart of a free colour on the canvas: the colour paled 60 % toward white (`couleursEtoile`). */
  const coeur = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * 0.6)).join(', ')})`;
  };
  const fondApercu = (form: Any) => form.locator('.apercu-etoile circle').evaluate((c: Element) => getComputedStyle(c).fill);

  const ouvre = async (compte: string, largeur = 1280) => {
    const c = await connecteEdition(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: 900 });
    await c.page.goto(adresse);
    await systeme(c.page, 'Vael').waitFor();
    return c;
  };
  const modifier = async (page: Any, nom: string) => {
    await systeme(page, nom).locator('.gx-point').click();
    await page.getByRole('button', { name: 'Modifier', exact: true }).click();
    const form = page.getByRole('region', { name: 'Modifier le système' });
    await form.waitFor();
    return form;
  };
  const enregistrer = async (page: Any, form: Any) => {
    await form.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await form.waitFor({ state: 'detached' });
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-gxe-')), 'k.db') });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('le groupe Étoile : Classe en liste native (« Tirée de la clé » puis les sept classes), Taille 0–1 au pas 0,01, Couleur facultative, aperçu', async () => {
    const { page, ctx } = await ouvre('Antor');
    const form = await modifier(page, 'Vael');
    const groupe = form.getByRole('group', { name: 'Étoile' });
    await groupe.waitFor();
    const classe = groupe.getByLabel('Classe');
    assert.equal(await classe.evaluate((e: Element) => e.tagName), 'SELECT', 'liste native');
    const options = await classe.locator('option').allTextContents();
    assert.equal(options[0], 'Tirée de la clé');
    assert.equal(options.length, 8, `une option vide et sept classes : ${options.join(' | ')}`);
    const curseur = groupe.locator('input[type=range]');
    assert.deepEqual(await curseur.evaluate((e: HTMLInputElement) => [e.min, e.max, e.step]), ['0', '1', '0.01']);
    assert.equal(await groupe.getByLabel('Couleur').count(), 1);
    assert.equal(await groupe.locator('.apercu-etoile').count(), 1);
    assert.equal(await form.getByRole('radiogroup', { name: 'Taille' }).count(), 0, 'plus de trois boutons');
    // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
    await page.screenshot({ path: `${SHOTS}/dialogue-1280.png`, fullPage: false });
    await ctx.close();
  });

  it('une couleur libre teinte l’aperçu puis l’étoile de la carte ; « Effacer la couleur » rend l’étoile à sa classe', async () => {
    const { page, ctx } = await ouvre('Antor');
    const coeurLibreDeDepart = await fondCarte(page, 'Vael');
    let form = await modifier(page, 'Vael');
    await form.getByLabel('Couleur').fill('#d8352a');
    assert.equal(await fondApercu(form), 'rgb(216, 53, 42)', 'l’aperçu prend la couleur posée en direct');
    await page.screenshot({ path: `${SHOTS}/couleur-posee.png`, fullPage: false });
    await enregistrer(page, form);
    assert.ok(ecart(coeurLibreDeDepart, coeur('#d8352a')) > 40, `la couleur posée se distingue de celle du départ (${coeurLibreDeDepart})`);
    await fondAtteint(page, 'Vael', coeur('#d8352a'), 'la carte la dessine');
    // reread: the dialogue reopens on what was stored
    form = await modifier(page, 'Vael');
    assert.equal(await form.getByLabel('Couleur').inputValue(), '#d8352a');
    assert.equal(await fondApercu(form), 'rgb(216, 53, 42)');
    await form.getByRole('button', { name: 'Effacer la couleur' }).click();
    assert.equal(await form.getByLabel('Couleur').inputValue(), '');
    assert.equal(await form.getByRole('button', { name: 'Effacer la couleur' }).count(), 0);
    assert.notEqual(await fondApercu(form), 'rgb(216, 53, 42)', 'l’aperçu revient à la couleur de la classe');
    await enregistrer(page, form);
    // carte-allure: the star drawn from its class is read from the canvas: its class (the SVG mark's data-classe) gives the heart
    await page.waitForFunction(() => document.querySelector('g.gx-systeme[aria-label="Vael"] .gx-point')?.getAttribute('data-classe'), null, { timeout: 10000 });
    const lettre = (await systeme(page, 'Vael').locator('.gx-point').getAttribute('data-classe'))!;
    await fondAtteint(page, 'Vael', COEUR_CLASSE[lettre], 'la carte dessine de nouveau la couleur de la classe, plus la couleur libre');
    assert.ok(ecart(await fondCarte(page, 'Vael'), coeur('#d8352a')) > 30, 'ce n’est plus la couleur libre');
    form = await modifier(page, 'Vael');
    assert.equal(await form.getByLabel('Couleur').inputValue(), '', 'rien n’est resté enregistré');
    await ctx.close();
  });

  it('une classe choisie fixe la classe de l’étoile de la carte et celle du panneau', async () => {
    const { page, ctx } = await ouvre('Antor');
    const avant = await systeme(page, 'Hesper').locator('.gx-point').getAttribute('data-classe');
    const form = await modifier(page, 'Hesper');
    // The chosen class must differ from the one drawn now, or the save would prove nothing about the redraw.
    const lettres = await form.getByLabel('Classe').locator('option').evaluateAll((o: HTMLOptionElement[]) => o.map((x) => x.value).filter((v) => v !== ''));
    const lettre = lettres.find((l: string) => l !== avant)!;
    assert.match(lettre, /^[MKGFABV]$/);
    await form.getByLabel('Classe').selectOption(lettre);
    const libelle = (await form.getByLabel('Classe').locator('option:checked').textContent())!;
    await enregistrer(page, form);
    // The map redraws after the save, and the saved system stays selected (the panel follows it): no second click, which could land
    // on a map still re-centring and select another hexagon. A failure to settle says what was drawn.
    const atteint = () => page.waitForFunction((l: string) => document.querySelector('g.gx-systeme[aria-label="Hesper"] .gx-point')?.getAttribute('data-classe') === l, lettre, { timeout: 15000 });
    await atteint().catch(async () => {
      assert.fail(`la carte dessine la classe ${await systeme(page, 'Hesper').locator('.gx-point').getAttribute('data-classe')} au lieu de ${lettre} (avant : ${avant})`);
    });
    assert.equal(await systeme(page, 'Hesper').locator('.gx-point').getAttribute('data-classe'), lettre);
    const panneau = page.getByRole('region', { name: 'Système sélectionné' });
    await panneau.getByText(`Étoile : classe ${libelle.trim()}`, { exact: true }).waitFor();
    assert.equal(await panneau.getByText(`Étoile : classe ${libelle.trim()}`, { exact: true }).count(), 1, `panneau : Étoile : classe ${libelle}`);
    await ctx.close();
  });

  it('un refus « couleur » du serveur s’affiche sous le champ, le dialogue reste ouvert et rien n’est enregistré', async () => {
    const { page, ctx } = await ouvre('Antor');
    const avant = await fondPeint(page, 'Port-Sel');
    const form = await modifier(page, 'Port-Sel');
    await page.route('**/galaxie/galaxies/*/systemes/*', (r: Any) => (r.request().method() === 'PATCH'
      ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'invalide', champ: 'couleur', message: 'Couleur : #rrggbb en minuscules.' }) })
      : r.continue()));
    await form.getByLabel('Couleur').fill('#123456');
    await form.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    const champ = form.locator('.champ-couleur');
    await champ.getByText('Couleur : #rrggbb en minuscules.').waitFor();
    assert.equal(await form.count(), 1, 'le dialogue reste ouvert');
    assert.equal(await form.getByLabel('Couleur').inputValue(), '#123456', 'la saisie est gardée');
    await page.screenshot({ path: `${SHOTS}/refus-couleur.png`, fullPage: false });
    await page.unroute('**/galaxie/galaxies/*/systemes/*');
    await form.getByRole('button', { name: 'Annuler' }).click();
    await fondAtteint(page, 'Port-Sel', avant, 'la carte n’a pas bougé', 12);
    await ctx.close();
  });

  it('la taille posée au bout du curseur est celle qui est relue (1,00 reste la plus grande étoile)', async () => {
    const { page, ctx } = await ouvre('Antor');
    const rayons = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('g.gx-systeme')].map((g) => [g.getAttribute('aria-label'), Number(g.querySelector('.gx-point')!.getAttribute('r'))])));
    const avant = (await rayons())['Port-Sel'];
    let form = await modifier(page, 'Port-Sel');
    await form.locator('input[type=range]').fill('1');
    const rayonApercu = await form.locator('.apercu-etoile circle').getAttribute('r');
    await enregistrer(page, form);
    // carte-allure: a star's radius on the map follows the zoom (rayonSysteme × k), so it is no longer the preview's 12 px: the largest star
    // is the one that is now bigger than before and than every other system, at the zoom of the view.
    await page.waitForFunction((v: number) => Number(document.querySelector('g.gx-systeme[aria-label="Port-Sel"] .gx-point')?.getAttribute('r')) > v, avant, { timeout: 5000 }).catch(() => undefined);
    const apres = await rayons();
    assert.ok(apres['Port-Sel'] > avant, `la carte dessine une étoile plus grande qu'avant (aperçu : ${rayonApercu}, avant : ${avant}, carte : ${apres['Port-Sel']})`);
    assert.ok(apres['Port-Sel'] >= Math.max(...Object.entries(apres).filter(([n]) => n !== 'Port-Sel').map(([, r]) => r as number)), 'la plus grande étoile de la carte');
    form = await modifier(page, 'Port-Sel');
    assert.ok(Number(await form.locator('input[type=range]').inputValue()) >= 0.99, 'le curseur se rouvre en haut');
    await ctx.close();
  });

  it('le panneau montre l’étoile avec son libellé de classe à une joueuse, sans aucun champ', async () => {
    const { page, ctx } = await ouvre('Léa');
    await systeme(page, 'Vael').locator('.gx-point').click();
    const panneau = page.getByRole('region', { name: 'Système sélectionné' });
    const ligne = panneau.getByText(/^Étoile : classe [MKGFABV] — /);
    await ligne.waitFor();
    assert.ok(((await ligne.textContent())!).length > 'Étoile : classe X — '.length, 'le libellé de la classe est écrit');
    assert.equal(await panneau.locator('select, input[type=range], textarea').count(), 0, 'aucun champ de l’étoile');
    assert.equal(await panneau.getByLabel('Classe', { exact: true }).count(), 0);
    assert.equal(await panneau.getByLabel('Couleur', { exact: true }).count(), 0);
    assert.equal(await panneau.getByText('Taille', { exact: true }).count(), 0, 'plus de ligne « Taille » en petite/moyenne/grande');
    await page.screenshot({ path: `${SHOTS}/panneau-lea.png`, fullPage: false });
    await ctx.close();
  });

  it('à 390 px les trois champs s’empilent, cibles de 44 px, sans débordement', async () => {
    const { page, ctx } = await ouvre('Antor', 390);
    const form = await modifier(page, 'Vael');
    const groupe = form.getByRole('group', { name: 'Étoile' });
    await groupe.waitFor();
    await form.getByLabel('Couleur').fill('#d8352a');
    const b = async (loc: Any) => loc.boundingBox();
    const classe = await b(groupe.getByLabel('Classe'));
    const curseur = await b(groupe.locator('input[type=range]'));
    const couleur = await b(groupe.getByLabel('Couleur'));
    assert.ok(curseur.y >= classe.y + classe.height - 1, 'Taille sous Classe');
    assert.ok(couleur.y >= curseur.y + curseur.height - 1, 'Couleur sous Taille');
    for (const [nom, boite] of [['Classe', classe], ['Taille', curseur], ['Couleur', couleur]] as [string, Any][]) {
      assert.ok(boite.height >= 44 - 1, `${nom} : cible de ${boite.height} px`);
    }
    const effacer = await b(groupe.getByRole('button', { name: 'Effacer la couleur' }));
    assert.ok(effacer.height >= 44 - 1, `Effacer la couleur : ${effacer.height} px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'aucun débordement horizontal');
    await page.screenshot({ path: `${SHOTS}/dialogue-390.png`, fullPage: false });
    await ctx.close();
  });
});
