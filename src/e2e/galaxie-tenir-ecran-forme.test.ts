// ecrans: outil
// Browser test of the E-21 form fidelity reopened by verify (docs/ecrans.md E-21, maquette e21-ecriture.html):
// Taille as three segmented buttons, « Déplacer » on every system form, one-line colour swatches,
// bordered menu triggers, the chosen option of « Document MJ… » in accent. Screenshots in /tmp.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-tenir-forme';
const R3 = Math.sqrt(3);

describe('E-21 : fidélité des formulaires à la maquette', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';
  const systeme = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);
  const centre = async (page: Any, nom: string) => {
    const b = await systeme(page, nom).locator('.gx-zone-touche').boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  // AD-harnais-2: the hint above the map moves it for a few frames (moved, resized, then redrawn), so a position read
  // too early misses its hexagon. Wait until the map is settled, frame by frame, before reading one to click.
  const cartePosee = async (page: Any) => {
    await page.evaluate(() => { (window as Any).gxPlace = ''; });
    await page.waitForFunction(() => {
      const w = window as Any;
      const svg = document.querySelector('svg.gx-svg')?.getBoundingClientRect();
      const toile = document.querySelector('canvas.gx-fond')?.getBoundingClientRect();
      const vael = document.querySelector('g.gx-systeme[aria-label="Vael"] .gx-zone-touche')?.getBoundingClientRect();
      // 4 px: the frame border makes the canvas 2 px off the svg
      if (!svg || !toile || !vael || svg.bottom + window.scrollY > window.innerHeight + 1 || Math.abs(toile.height - svg.height) >= 4 || document.querySelector('.gx-manquant, .gx-chargement')) {
        w.gxPlace = '';
        return false;
      }
      const place = [svg.x, svg.y, svg.width, svg.height, vael.x, vael.y].join(' ');
      const stable = w.gxPlace === place;
      w.gxPlace = place;
      return stable;
    }, undefined, { polling: 'raf', timeout: 15000 });
  };
  const toucher = async (page: Any, q: number, r: number) => {
    // the taller « Étoile » form can leave the page scrolled past the map once « Déplacer » has closed it
    await page.locator('svg.gx-svg').scrollIntoViewIfNeeded();
    await cartePosee(page);
    const p = await centre(page, 'Port-Sel');
    const v = await centre(page, 'Vael');
    const s = (v.x - p.x) / (7 * R3);
    await page.mouse.click(p.x + s * R3 * (q + r / 2), p.y + s * 1.5 * r);
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-gxf-')), 'k.db') });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Nouveau système : Taille en trois boutons (Moyenne par défaut), pastilles sur une ligne, Déplacer garde le brouillon', async () => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const page = c.page;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(adresse);
    await systeme(page, 'Vael').waitFor();
    // the map opens on the whole known zone: the hexagons next to a system sit under its touch area until the view is one step closer (more would push Vael out of the drawn part)
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await page.getByRole('button', { name: 'Placer un système' }).click();
    await toucher(page, 1, 0);
    const form = page.getByRole('region', { name: 'Nouveau système' });
    await form.waitFor();

    // E-21 (kanevas-carte-rendu-galaxie-systemes-ecran): the three buttons and the swatches gave way to the « Étoile » group
    const groupe = form.getByRole('group', { name: 'Étoile' });
    assert.equal(await groupe.getByLabel('Classe').evaluate((e: Element) => e.tagName), 'SELECT');
    assert.equal(await groupe.getByLabel('Classe').locator('option').first().textContent(), 'Tirée de la clé');
    assert.equal(await form.getByRole('radiogroup', { name: 'Taille' }).count(), 0, 'plus de trois boutons');
    const curseur = groupe.locator('input[type=range]');
    assert.equal(await curseur.inputValue(), '0.5', 'taille moyenne par défaut');
    await curseur.fill('0.8');
    assert.equal(await form.locator('.gx-couleurs').count(), 0, 'plus de pastilles');
    // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
    await page.screenshot({ path: `${SHOTS}/forme-nouveau.png`, fullPage: false });

    // « Déplacer » : le brouillon est gardé et le nouvel hexagone pris
    await form.getByLabel('Nom', { exact: true }).fill('Brouillon');
    await form.getByRole('button', { name: 'Déplacer' }).click();
    await page.getByText('Touchez le nouvel hexagone.').waitFor();
    // the form floats over the right of the map (CS-27) and covers the known zone at 1280 px: the new hexagon is taken on the left, outside the panel
    await toucher(page, -2, 0);
    await form.getByText('Hexagone (−2, 0)').waitFor();
    assert.equal(await form.getByLabel('Nom', { exact: true }).inputValue(), 'Brouillon');
    assert.equal(await curseur.inputValue(), '0.8', 'le curseur garde sa valeur');
    await form.getByRole('button', { name: 'Placer', exact: true }).click();
    await systeme(page, 'Brouillon').waitFor();
    await c.ctx.close();
  });

  it('Promouvoir offre « Déplacer » ; les menus ont une bordure ; à 390 px les pastilles tiennent sur une ligne', async () => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const page = c.page;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(adresse);
    await systeme(page, 'Vael').waitFor();
    // the galaxy's own menu of tools (« Zones ▾ », in « Explorer ») is a bordered trigger; the frame's « Commandes » is the frame's component
    await page.getByRole('radio', { name: 'Explorer', exact: true }).click();
    const bord = await page.getByRole('button', { name: 'Zones ▾' }).evaluate((e: Element) => getComputedStyle(e).borderTopWidth);
    assert.notEqual(bord, '0px', 'déclencheur bordé');
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();

    await page.getByRole('button', { name: 'Placer un système' }).click();
    await page.getByText('Touchez un hexagone.').waitFor();
    await cartePosee(page);
    const cible = (await page.evaluate(() => {
      const c = document.querySelector('svg.gx-svg')!.getBoundingClientRect();
      for (const e of document.querySelectorAll('circle.gx-genere')) {
        const r = e.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        if (x > c.left + 40 && x < c.right - 140 && y > c.top + 40 && y < c.bottom - 150 && document.elementFromPoint(x, y)?.closest('svg.gx-svg')) return e.getAttribute('data-genere');
      }
      return null;
    })) as string;
    assert.ok(cible, 'une case générée visible');
    const cb = await page.locator(`circle[data-genere="${cible}"]`).boundingBox();
    await page.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2);
    const form = page.getByRole('region', { name: 'Promouvoir ce système' });
    await form.getByRole('button', { name: 'Déplacer' }).waitFor();
    await form.getByText(/Hexagone \(/).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    const g = form.getByRole('group', { name: 'Étoile' });
    const mesure = async () => [await g.getByLabel('Classe').boundingBox(), await g.locator('input[type=range]').boundingBox(), await g.getByLabel('Couleur').boundingBox()];
    // The layout reflows after the viewport change: wait (on the page) for the stack before measuring.
    await page.waitForFunction(() => {
      const gr = document.querySelector('[role=group][aria-label="Étoile"]');
      const r = (e: Element | null) => e?.getBoundingClientRect();
      const [cl, cu, co] = [r(gr?.querySelector('select') ?? null), r(gr?.querySelector('input[type=range]') ?? null), r(gr?.querySelector('input[type=text], input:not([type])') ?? null)];
      return window.innerWidth === 390 && !!cl && !!cu && !!co && cu.y >= cl.y + cl.height - 1 && co.y >= cu.y + cu.height - 1;
    }, undefined, { timeout: 10000 }).catch(() => undefined);
    const [classe, curseur, couleur] = await mesure();
    assert.ok(curseur.y >= classe.y + classe.height - 1 && couleur.y >= curseur.y + curseur.height - 1, 'les trois champs sont empilés à 390 px');
    assert.ok(classe.x + classe.width <= 391 && couleur.x + couleur.width <= 391, 'rien ne déborde');
    await page.screenshot({ path: `${SHOTS}/forme-390.png`, fullPage: false });
    await c.ctx.close();
  });

  it('Document MJ… : le choix en cours est en accent (variante principale)', async () => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const page = c.page;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(adresse);
    await systeme(page, 'Vael').waitFor();
    await page.getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menuitem', { name: /Document MJ/ }).click();
    const dlg = page.getByRole('dialog');
    const principal = (n: string) => dlg.getByRole('button', { name: n }).evaluate((e: Element) => e.classList.contains('principal'));
    await dlg.getByRole('button', { name: 'Choisir une fiche' }).click();
    assert.equal(await principal('Choisir une fiche'), true);
    assert.equal(await principal('Créer une fiche de type Savoir'), false);
    await dlg.getByRole('button', { name: 'Créer une fiche de type Savoir' }).click();
    assert.equal(await principal('Créer une fiche de type Savoir'), true);
    assert.equal(await principal('Choisir une fiche'), false);
    await dlg.getByLabel('Titre').waitFor();
    await page.screenshot({ path: `${SHOTS}/forme-document.png` });
    await c.ctx.close();
  });
});
