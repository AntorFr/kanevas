// ecrans: administration
// Browser test of kanevas-sons-administration-ecrans-tags (E-37, B-125, P-35 steps 1 and 2), written from the exit criterion and
// docs/ecrans.md « E-37 Tags de sons », not from the code. The effects (routes, 404 for a non-admin, count and `?compte=N`, rows
// removed) are proved through their door in src/routes/instance-sons.test.ts; here only what is seen.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-5 panneau « Tags de sons » (E-37)', { skip: skipBrowser, timeout: 240000 }, () => {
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

  const ouvrir = async (compte: string) => {
    const s = await connecte(browser, srv.base, compte);
    await s.page.goto('/administration');
    await attendre(s.page);
    return s;
  };
  const vide = async (page: Any, champ: Any) => {
    await page.waitForFunction((el: HTMLInputElement) => el.value === '', await champ.elementHandle());
  };
  const tags = async (page: Any): Promise<Any[]> => ((await (await page.request.get('/api/instance/sons/tags')).json()) as Any).categories;

  // Fails if a session that is not the instance admin sees the panel or anything but « Page introuvable. ».
  it('une session non administrateur lit « Page introuvable. » et ne voit pas le panneau', async () => {
    const { page, ctx } = await ouvrir('Antor');
    await page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Tags de sons' }).count(), 0);
    await ctx.close();
  });

  // Fails if the admin cannot add or rename a value and a category, or a taken name is not said under the field with the entry kept.
  it('ajoute et renomme une valeur et une catégorie ; un nom pris est dit sous le champ', async () => {
    const { page, ctx } = await ouvrir('Admin');
    const p = page.getByRole('region', { name: 'Tags de sons' });
    await p.getByText('Les tags génériques des sons', { exact: false }).waitFor();
    await p.getByRole('region', { name: 'Genre' }).waitFor();

    const bloc = p.getByRole('region', { name: 'Genre' });
    await bloc.getByRole('textbox', { name: 'Nouvelle valeur' }).fill('Epique');
    await bloc.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await p.getByText('Epique', { exact: true }).waitFor();
    assert.deepEqual((await tags(page))[0].valeurs.map((v: Any) => v.nom), ['Epique']);

    // The field empties once the add is done: filling before would be wiped.
    await vide(page, bloc.getByRole('textbox', { name: 'Nouvelle valeur' }));
    // Taken (without case) : said under the field, the entry kept.
    await bloc.getByRole('textbox', { name: 'Nouvelle valeur' }).fill('epique');
    await bloc.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await bloc.getByText('Ce nom existe déjà.').waitFor();
    assert.equal(await bloc.getByRole('textbox', { name: 'Nouvelle valeur' }).inputValue(), 'epique');
    assert.equal((await tags(page))[0].valeurs.length, 1);

    // Rename the value in place.
    await bloc.getByRole('button', { name: 'Renommer la valeur Epique' }).click();
    const champ = bloc.getByRole('textbox', { name: 'Nouveau nom de la valeur Epique' });
    await champ.waitFor();
    await champ.fill('Heroique');
    await champ.press('Enter');
    await p.getByText('Heroique', { exact: true }).waitFor();
    assert.deepEqual((await tags(page))[0].valeurs.map((v: Any) => v.nom), ['Heroique']);

    // A category: add, taken name, rename.
    await p.getByRole('textbox', { name: 'Nouvelle catégorie' }).fill('Ambiance');
    await p.getByRole('button', { name: 'Ajouter une catégorie' }).click();
    await p.getByText('Ambiance', { exact: true }).waitFor();
    await vide(page, p.getByRole('textbox', { name: 'Nouvelle catégorie' }));
    await p.getByRole('textbox', { name: 'Nouvelle catégorie' }).fill('GENRE');
    await p.getByRole('button', { name: 'Ajouter une catégorie' }).click();
    await p.getByText('Ce nom existe déjà.').waitFor();
    await p.getByRole('region', { name: 'Ambiance' }).getByRole('button', { name: 'Renommer la catégorie Ambiance' }).click();
    const nc = p.getByRole('textbox', { name: 'Nouveau nom de la catégorie Ambiance' });
    await nc.fill('Atmosphère');
    await nc.press('Enter');
    await p.getByRole('region', { name: 'Atmosphère' }).waitFor();
    assert.equal((await tags(page)).length, 3);
    await ctx.close();
  });

  // Fails if the dialog does not show the count read at its opening, if a count that moved between the opening and the click
  // removes the value instead of showing the new count, or if the second click (count now stable) does not remove it.
  it('retrait : le compte est montré, un compte qui a bougé est redemandé sans retirer', async () => {
    const { page, ctx } = await ouvrir('Admin');
    const api = page.request;
    const genre = ((await tags(page)).find((c: Any) => c.nom === 'Genre')) as Any;
    if (genre.valeurs.length === 0) {
      assert.ok((await api.post('/api/instance/sons/valeurs', { data: { categorieId: genre.id, nom: 'Calme' } })).ok());
    }
    const cible = ((await tags(page)).find((c: Any) => c.nom === 'Genre') as Any).valeurs[0];
    const comptes = [14, 15];
    const suppressions: string[] = [];
    await page.route(`**/api/instance/sons/valeurs/${cible.id}/compte`, async (route: Any) => {
      const n = comptes.length > 1 ? comptes.shift() : comptes[0];
      await route.fulfill({ json: { sons: n } });
    });
    await page.route(`**/api/instance/sons/valeurs/${cible.id}?*`, async (route: Any) => {
      if (route.request().method() === 'DELETE') suppressions.push(route.request().url());
      await route.continue();
    });
    await page.reload();
    await attendre(page);
    const p = page.getByRole('region', { name: 'Tags de sons' });
    await p.getByText(cible.nom, { exact: true }).first().waitFor();
    await p.getByRole('button', { name: `Retirer la valeur ${cible.nom}` }).click();

    const fenetre = page.getByRole('alertdialog');
    await fenetre.getByText('14 sons la portent', { exact: false }).waitFor();
    await fenetre.getByRole('button', { name: 'Annuler' }).waitFor();
    await fenetre.getByRole('button', { name: 'Retirer' }).click();
    await fenetre.getByText('Le compte a changé : 15 sons.', { exact: false }).waitFor();
    assert.deepEqual(suppressions, [], 'nothing removed while the count moved');
    assert.ok((await tags(page)).flatMap((c: Any) => c.valeurs).some((v: Any) => v.id === cible.id), 'the value is still there');

    // The real count is 0: the window asks again with it (the server also refuses a stale `?compte=N`), then removes on the next click.
    await page.unroute(`**/api/instance/sons/valeurs/${cible.id}/compte`);
    await fenetre.getByRole('button', { name: 'Retirer' }).click();
    await fenetre.getByText('Le compte a changé : 0 son', { exact: false }).waitFor();
    assert.ok((await tags(page)).flatMap((c: Any) => c.valeurs).some((v: Any) => v.id === cible.id), 'still there after the second window');
    await fenetre.getByRole('button', { name: 'Retirer' }).click();
    await fenetre.waitFor({ state: 'detached' });
    assert.ok(!(await tags(page)).flatMap((c: Any) => c.valeurs).some((v: Any) => v.id === cible.id), 'removed after the second confirmation');
    await ctx.close();
  });

  // Fails if a category with no value is not removable with the zero wording.
  it('retrait d’une valeur que personne ne porte : « Aucun son ne la porte. »', async () => {
    const { page, ctx } = await ouvrir('Admin');
    const g = ((await tags(page)).find((c: Any) => c.nom === 'Émotion')) as Any;
    assert.ok((await page.request.post('/api/instance/sons/valeurs', { data: { categorieId: g.id, nom: 'Joie' } })).ok());
    await page.reload();
    await attendre(page);
    const p = page.getByRole('region', { name: 'Tags de sons' });
    await p.getByText('Joie', { exact: true }).waitFor();
    await p.getByRole('button', { name: 'Retirer la valeur Joie' }).click();
    await page.getByRole('alertdialog').getByText('Aucun son ne la porte.').waitFor();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Annuler' }).click();
    await page.getByRole('alertdialog').waitFor({ state: 'detached' });
    await ctx.close();
  });

  const box = async (l: Any) => {
    const b = await l.boundingBox();
    assert.ok(b, 'element has a box');
    return b as { x: number; y: number; width: number; height: number };
  };

  // Fails if an add row wraps the button under the field, makes the button taller or shorter than the field, or pushes it past 390 px.
  it('à 390 px, les rangées « Ajouter » et « Ajouter une catégorie » tiennent sur une ligne, le bouton à la hauteur du champ', async () => {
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
