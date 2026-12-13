// ecrans: administration
// Browser test of kanevas-sons-administration (E-37 at 390 px), written from docs/ecrans.md « E-37 Tags de sons » and the verify
// finding, not from the code: the add rows (« Nouvelle valeur » + « Ajouter », « Nouvelle catégorie » + « Ajouter une catégorie »)
// stay one line, the button as high as the field, nothing past the screen. Only what is seen; the effects are in the route tests.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-5 panneau « Tags de sons » (E-37) à 390 px', { skip: skipBrowser, timeout: 240000 }, () => {
  let srv: Server;
  let browser: Any;

  before(async () => {
    srv = await startServer();
    browser = await launch();
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const box = async (l: Any) => {
    const b = await l.boundingBox();
    assert.ok(b, 'element has a box');
    return b as { x: number; y: number; width: number; height: number };
  };

  // Fails if an add row wraps the button under the field, makes the button taller or shorter than the field, or pushes it past 390 px.
  it('les rangées « Ajouter » et « Ajouter une catégorie » tiennent sur une ligne, le bouton à la hauteur du champ', async () => {
    const s = await connecte(browser, srv.base, 'Admin');
    const { page, ctx } = s;
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/administration');
    await attendre(page);
    const p = page.getByRole('region', { name: 'Tags de sons' });
    const bloc = p.getByRole('region', { name: 'Genre' });
    await bloc.waitFor();
    const lignes: Array<[Any, Any, string]> = [
      [bloc.getByRole('textbox', { name: 'Nouvelle valeur' }), bloc.getByRole('button', { name: 'Ajouter', exact: true }), 'valeur'],
      [p.getByRole('textbox', { name: 'Nouvelle catégorie' }), p.getByRole('button', { name: 'Ajouter une catégorie' }), 'catégorie'],
    ];
    for (const [champ, bouton, nom] of lignes) {
      await bouton.scrollIntoViewIfNeeded();
      const c = await box(champ);
      const b = await box(bouton);
      await page.screenshot({ path: `/tmp/e37-390-${nom}.png` });
      assert.ok(Math.abs(c.y - b.y) <= 1, `${nom} : champ et bouton au même haut ${JSON.stringify({ c, b })}`);
      assert.ok(Math.abs(c.height - b.height) <= 1, `${nom} : bouton à la hauteur du champ ${JSON.stringify({ c, b })}`);
      assert.ok(b.x >= c.x + c.width - 1, `${nom} : bouton à droite du champ ${JSON.stringify({ c, b })}`);
      assert.ok(b.x + b.width <= 390, `${nom} : bouton dans l'écran ${JSON.stringify(b)}`);
      assert.ok(b.height <= 44, `${nom} : le libellé du bouton tient sur une ligne ${JSON.stringify(b)}`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'pas de défilement horizontal');
    await ctx.close();
  });
});
