// ecrans: outil, cartes
// Browser test of kanevas-carte-rendu-modes (B-121, P-28, E-21), written from the exit criterion and docs/ecrans.md
// Lives outside src/e2e on purpose: the screen-file count guards of src/scripts-tests freeze that folder.
// « Remembered, by browser »: the last mode comes back in the same browser, the address wins over that memory, the role
// comes before both, and the choices never reach the server (« jamais dans une donnée du jeu »). Screenshots: /tmp/cap-modes-memoire.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from '../../e2e/harnais.test.ts';

const SHOTS = '/tmp/cap-modes-memoire';

// The frame draws a map's buttons one effect after the map's own state (CommandesSurface): a read right after a gesture waits for it.
const devient = async (lire: () => Promise<unknown>, voulu: unknown, message?: string): Promise<void> => {
  const fin = Date.now() + 5000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, message);
};

describe('E-21 : la mémoire du dernier mode, par navigateur', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';

  const ouvre = async (compte: string, chemin: string, ctx?: Any) => {
    let c = ctx;
    if (!c) {
      const a = await connecte(browser, srv.base, compte);
      c = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: 1280, height: 900 } });
      await a.ctx.close();
    }
    const page = await c.newPage();
    await page.goto(chemin);
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    return { page, ctx: c };
  };
  // AD-cartes-rendu-2: « Explorer | Éditer » are the radios of the frame, « Voyage » a pressed button beside them (consulter / voyage).
  const voyage = (page: Any) => page.locator('.commandes').getByRole('button', { name: 'Voyage', exact: true });
  const segment = (page: Any, nom: string) => {
    if (nom === 'Voyage') return voyage(page);
    return page.getByRole('radiogroup', { name: 'Mode de l’outil' }).getByRole('radio', { name: nom, exact: true });
  };
  /** The mode shown: « Voyage » when pressed, else the checked radio (a player has no radio: « Explorer »). */
  const actif = async (page: Any) => {
    if ((await voyage(page).evaluateAll((els: Element[]) => els.some((e) => e.getAttribute('aria-pressed') === 'true')))) return ['Voyage'];
    const noms = await page.getByRole('radiogroup', { name: 'Mode de l’outil' }).getByRole('radio').evaluateAll((els: Element[]) =>
      els.filter((e) => e.getAttribute('aria-checked') === 'true').map((e) => (e.textContent ?? '').trim()));
    return noms.length ? noms : ['Explorer'];
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-memoire-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa choisit « Voyage » : le même navigateur rouvre la carte sans ?mode= et retrouve « Voyage »', async () => {
    const un = await ouvre('Léa', adresse);
    await devient(() => actif(un.page), ['Explorer']);
    await segment(un.page, 'Voyage').click();
    await devient(() => actif(un.page), ['Voyage']);
    // a second page of the same browser context, the plain address
    const deux = await ouvre('Léa', adresse, un.ctx);
    await devient(() => actif(deux.page), ['Voyage']);
    await deux.page.screenshot({ path: `${SHOTS}/lea-memoire-voyage.png` });
    await un.ctx.close();
  });

  it('l’adresse l’emporte sur la mémoire : Antor mémorise « Créer / modifier », ?mode=voyage ouvre « Voyage »', async () => {
    const un = await ouvre('Antor', adresse);
    await segment(un.page, 'Éditer').click();
    await devient(() => actif(un.page), ['Éditer']);
    const deux = await ouvre('Antor', `${adresse}?mode=voyage`, un.ctx);
    await devient(() => actif(deux.page), ['Voyage']);
    await deux.page.screenshot({ path: `${SHOTS}/antor-adresse-sur-memoire.png` });
    await un.ctx.close();
  });

  it('le rôle passe avant l’adresse et la mémoire : Léa avec « Voyage » en mémoire et ?mode=edition ouvre « Consulter », sans « Créer / modifier »', async () => {
    const un = await ouvre('Léa', adresse);
    await segment(un.page, 'Voyage').click();
    const deux = await ouvre('Léa', `${adresse}?mode=edition`, un.ctx);
    await devient(() => actif(deux.page), ['Explorer']);
    assert.equal(await deux.page.getByRole('radio', { name: /Éditer/ }).count(), 0);
    await un.ctx.close();
  });

  it('exclusion : changer de mode et décocher « Noms » n’envoie aucune écriture au serveur', async () => {
    const { page, ctx } = await ouvre('Antor', adresse);
    const ecritures: string[] = [];
    page.on('request', (r: Any) => { if (r.method() !== 'GET' && r.method() !== 'HEAD') ecritures.push(`${r.method()} ${r.url()}`); });
    for (const nom of ['Voyage', 'Éditer', 'Explorer']) {
      await segment(page, nom).click();
      await devient(() => actif(page), [nom]);
    }
    const noms = page.getByRole('toolbar', { name: 'Outils de la carte' }).getByLabel('Noms', { exact: true });
    await noms.uncheck();
    assert.equal(await noms.isChecked(), false);
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });
});
