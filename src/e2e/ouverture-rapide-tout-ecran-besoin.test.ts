// ecrans: recherche, fiche, cartes
// sujet: cadre
// Second black-box pass on kanevas-navigation-univers-ouverture-rapide (E-44 « Ouvrir… », B-160, B-166, P-45), written from the
// fiche's « Livre » (« sur tout écran de l'univers »), docs/parcours.md (B-160, B-166, P-45) and docs/ecrans.md (E-44), never from the code.
//
// TEST PLAN (literals from the docs)
//   B-166 every screen : « / » and the bar's « Rechercher » button open E-44 on Cartes, Paramètres, Membres (Antor) and on Cartes (Léa)
//   B-166 fields       : « / » typed in a text field of E-17 types a slash and opens nothing; while E-44 is open « / » types a slash in its field
//   P-45 keyboard      : ↑ from the first line goes to the last (the full-search line), ↓ from the last goes back to the first; Tab stays in the dialog
//   B-166 functions    : « Mes univers » is a function and leads home; the theme, « Se déconnecter » and « Changer d'univers » are not listed
//   B-160 no recent    : after opening a sheet from E-44, E-44 opened again on that sheet lists no sheet
//   B-166 no count     : the dialog shows no number of results
// panne visée : « / » or the button wired on the sheet page only, a list that remembers, a slash eaten by the global key, a focus that leaves the dialog.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.js';

const ESSAI = 4;
let srv: Server;
let browser: Any;

const dialogue = (page: Any) => page.getByRole('dialog', { name: 'Ouvrir…' });
const toutes = async (page: Any): Promise<string[]> =>
  (await dialogue(page).getByRole('option').evaluateAll((els: Any[]) => els.map((e) => (e.innerText as string).split('\n')[0].trim()))) as string[];
async function ouvrir(page: Any): Promise<void> {
  await page.locator('body').press('/');
  await dialogue(page).waitFor();
}
async function taper(page: Any, mots: string): Promise<void> {
  const reponse = page.waitForResponse((r: Any) => r.url().includes('/fiches?') && decodeURIComponent(r.url()).includes(`q=${mots}`));
  await dialogue(page).getByRole('combobox').fill(mots);
  await reponse;
  await attendre(page);
}
async function aller(page: Any, mots: string): Promise<void> {
  const avant = await page.evaluate(() => location.pathname + location.search);
  await ouvrir(page);
  await dialogue(page).getByRole('combobox').fill(mots);
  await dialogue(page).getByRole('option', { name: new RegExp(`^${mots}`, 'i') }).first().waitFor();
  await dialogue(page).getByRole('combobox').press('Enter');
  await page.waitForFunction((a: string) => location.pathname + location.search !== a, avant);
  await dialogue(page).waitFor({ state: 'hidden' });
  await attendre(page);
}

describe('kanevas-navigation-univers-ouverture-rapide : E-44 sur tout écran, clavier, fonctions (B-160, B-166, P-45)', { skip: skipBrowser }, () => {
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
  });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  test('B-166 : « / » ouvre E-44 vide sur Cartes, puis sur Paramètres et Membres atteints par elle (Antor)', async () => {
    // Fails if « / » only works on the sheet page.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}/cartes`);
    await attendre(page);
    await ouvrir(page);
    assert.equal(await dialogue(page).getByRole('group', { name: 'Fiches', exact: true }).count(), 0);
    assert.ok((await toutes(page)).includes('Paramètres'));
    await page.keyboard.press('Escape');
    await dialogue(page).waitFor({ state: 'hidden' });
    await aller(page, 'Paramètres');
    await ouvrir(page);
    assert.ok((await toutes(page)).includes('Membres'));
    await page.keyboard.press('Escape');
    await dialogue(page).waitFor({ state: 'hidden' });
    await aller(page, 'Membres');
    await ouvrir(page);
    assert.ok((await toutes(page)).includes('Cartes'));
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-tout-ecran.png' });
    await ctx.close();
  });

  test('B-166 : le bouton « Rechercher » de la barre ouvre E-44 sur Cartes, pour Antor comme pour Léa', async () => {
    // Fails if the button navigates to E-17 or is absent outside the sheet page.
    for (const nom of ['Antor', 'Léa']) {
      const { ctx, page } = await connecte(browser, srv.base, nom);
      await page.goto(`/univers/${ESSAI}/cartes`);
      await attendre(page);
      await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
      await dialogue(page).waitFor();
      assert.match(page.url(), /\/cartes$/);
      assert.ok((await toutes(page)).includes('Cartes'), nom);
      await ctx.close();
    }
  });

  test('B-166 : « / » tapé dans un champ de E-17 est une barre oblique, et dans le champ de E-44 aussi', async () => {
    // Fails if the global key steals the slash from a field.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}/recherche?q=a`);
    await attendre(page);
    const champ = page.getByRole('textbox').first();
    await champ.fill('');
    await champ.press('/');
    assert.equal(await champ.inputValue(), '/');
    assert.equal(await dialogue(page).count(), 0);
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    const cb = dialogue(page).getByRole('combobox');
    await cb.press('/');
    assert.equal(await cb.inputValue(), '/');
    assert.equal(await dialogue(page).count(), 1);
    await ctx.close();
  });

  test('P-45 : ↑ de la première ligne va à la dernière (recherche dans tout l’univers), ↓ de la dernière revient à la première ; Tab reste dans le dialogue', async () => {
    // Fails if the selection stops at the ends or if Tab leaves the modal dialog.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'a');
    const lignes = await toutes(page);
    const premiere = lignes[0];
    const derniere = 'Chercher « a » dans tout l’univers';
    assert.equal(lignes[lignes.length - 1], derniere);
    const cb = dialogue(page).getByRole('combobox');
    const actif = async () => ((await page.locator(`[id="${await cb.getAttribute('aria-activedescendant')}"]`).innerText()) as string).split('\n')[0].trim();
    assert.equal(await actif(), premiere);
    await cb.press('ArrowUp');
    assert.equal(await actif(), derniere);
    await cb.press('ArrowDown');
    assert.equal(await actif(), premiere);
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), true);
    await ctx.close();
  });

  test('B-166 : « Mes univers » est une fonction qui mène à l’accueil ; thème, « Se déconnecter » et « Changer d’univers » ne sont pas listés', async () => {
    // Fails if a gesture (theme, logout) is listed or « Mes univers » is missing.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    const l = await toutes(page);
    assert.ok(l.includes('Mes univers'), l.join('|'));
    for (const absent of ['Se déconnecter', 'Changer d’univers', 'Clair', 'Sombre', 'Système']) assert.ok(!l.includes(absent), absent);
    await dialogue(page).getByRole('option', { name: /^Mes univers/ }).click();
    await page.waitForURL((u: URL) => !u.pathname.startsWith('/univers/'));
    assert.equal(await dialogue(page).count(), 0);
    await ctx.close();
  });

  test('B-160 : après l’ouverture d’une fiche par E-44, rouverte sur cette fiche elle ne liste aucune fiche, et n’affiche aucun nombre', async () => {
    // Fails if the last choice is remembered as a recent sheet.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'anse');
    await dialogue(page).getByRole('option', { name: /^Anse-aux-Sels/ }).click();
    await page.getByRole('heading', { level: 1, name: 'Anse-aux-Sels' }).waitFor();
    await ouvrir(page);
    const l = await toutes(page);
    assert.ok(!l.some((x) => x.startsWith('Anse-aux-Sels')), l.join('|'));
    assert.equal(await dialogue(page).getByRole('group', { name: 'Fiches', exact: true }).count(), 0);
    await taper(page, 'anse');
    assert.doesNotMatch((await dialogue(page).innerText()) as string, /\d+\s+(résultat|fiche)/i);
    await ctx.close();
  });
});
