// ecrans: recherche, fiche, cartes
// sujet: cadre
// Feature-level black-box tests of kanevas-navigation-univers-ouverture-rapide (E-44 « Ouvrir… », B-160, B-166, P-45),
// written from the fiche's exit criterion (amended 2026-12-11), docs/parcours.md and docs/ecrans.md, never from the code.
// Real server in stub mode with the starting world (« Lame d'Ébène » 1, « Essai Kanka » 4, « Éneria d'essai ») and a real Chromium.
//
// TEST PLAN (every expected value is a literal taken from the docs)
//   B-160  : « / » on a sheet opens E-44 empty: Outils + Fonctions, no sheet, no full-search line, same address; Escape closes, reopened it is empty
//   B-166  : typing « a » lists Cartes / Paramètres / Anse-aux-Sels then `Chercher « a » dans tout l’univers` (amended text); arrows + Enter open the sheet;
//            the last line leads to E-17 with « a »; « zzqx » → « Aucun résultat. »; case and accents ignored; 8 sheets at most; alias line; 80-char title cut
//   states : loading (bar, tools at once), loading with nothing matching, error (« La recherche a échoué. »)
//   rights : Léa has neither the tool hidden from players nor « Membres » (Antor has both), no GM-only sheet; Antor in Player mode likewise; no E-44 outside a universe
//   phone  : 390 px, button tap → full width at the top with « Fermer », a tap opens a line, the field stays in view when the viewport shrinks
//   source : the only server call E-44 makes is the existing sheets route, once, after the last keystroke
// panne visée : an old text of the full-search line (straight quotes), a sheet leaking to a player, a request per keystroke, a field hidden by the keyboard.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, attendreTransitions, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.js';

const LAME = 1;
const ESSAI = 4;
const RECHERCHE = (mots: string) => `Chercher « ${mots} » dans tout l’univers`;
const TITRE_80 = `Léviathanxx ${'m'.repeat(80 - 'Léviathanxx '.length)}`;

let srv: Server;
let browser: Any;
let ENERIA = 0;
let ANSE = 0;

const dialogue = (page: Any) => page.getByRole('dialog', { name: 'Ouvrir…' });
const lignes = async (zone: Any): Promise<string[]> =>
  (await zone.getByRole('option').evaluateAll((els: Any[]) => els.map((e) => (e.innerText as string).split('\n')[0].trim()))) as string[];
const toutes = async (page: Any): Promise<string[]> => lignes(dialogue(page));
const groupe = (page: Any, nom: string) => dialogue(page).getByRole('group', { name: nom, exact: true });

async function ouvrir(page: Any): Promise<void> {
  await page.locator('body').press('/');
  await dialogue(page).waitFor();
}
/** Types words and waits for the answer of the sheets route for exactly those words (armed before the typing). */
async function taper(page: Any, mots: string): Promise<void> {
  const reponse = page.waitForResponse((r: Any) => r.url().includes('/fiches?') && decodeURIComponent(r.url()).includes(`q=${mots}`));
  await dialogue(page).getByRole('combobox').fill(mots);
  await reponse;
  await attendre(page);
}
async function api(page: Any, methode: 'post' | 'put' | 'get', url: string, data?: unknown): Promise<Any> {
  const r = await page.request[methode](url, data === undefined ? {} : { data });
  assert.ok(r.ok(), `${methode} ${url} → ${r.status()}`);
  return r.status() === 204 ? null : r.json();
}

describe('kanevas-navigation-univers-ouverture-rapide : E-44 en bouchon (B-160, B-166, P-45)', { skip: skipBrowser }, () => {
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    const univers = (await api(page, 'get', '/api/univers')) as Array<{ id: number; nom: string }>;
    ENERIA = univers.find((u) => u.nom === "Éneria d'essai")?.id ?? 0;
    ANSE = ((await api(page, 'get', `/api/univers/${ESSAI}/fiches?q=anse`)).fiches as Array<{ id: number }>)[0].id;
    // Antor hides a tool from the players, creates ten sheets of one word and one sheet with an 80-character title.
    await api(page, 'put', `/api/univers/${ENERIA}/outils/swn/vaisseaux/visibilite`, { joueur: false });
    for (let i = 1; i <= 10; i++) await api(page, 'post', `/api/univers/${LAME}/fiches`, { type: 'lieu', titre: `Zébulon ${i}` });
    await api(page, 'post', `/api/univers/${LAME}/fiches`, { type: 'lieu', titre: TITRE_80 });
    await ctx.close();
  });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  test('B-160 : « / » sur une fiche ouvre E-44 vide, sans changer d’adresse : outils et fonctions, aucune fiche, aucune ligne de recherche', async () => {
    // Fails if « / » still navigates to E-17, if a recent list or the full-search line shows when empty.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}/fiche/${ANSE}`);
    await page.getByRole('heading', { level: 1, name: 'Anse-aux-Sels' }).waitFor();
    await attendre(page);
    const avant = new URL(page.url()).pathname;
    await ouvrir(page);
    assert.equal(new URL(page.url()).pathname, avant);
    assert.equal(await dialogue(page).getAttribute('aria-modal'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'combobox', 'le champ a le focus');
    const outils = await lignes(groupe(page, 'Outils'));
    assert.ok(outils.includes('Base de connaissance') && outils.includes('Cartes'), outils.join(' | '));
    const fonctions = await lignes(groupe(page, 'Fonctions'));
    for (const nom of ['Médiathèque', 'Membres', 'Paramètres']) assert.ok(fonctions.includes(nom), `${nom} dans ${fonctions.join(' | ')}`);
    assert.equal(await groupe(page, 'Fiches').count(), 0);
    assert.equal(await dialogue(page).getByText(/^Chercher/).count(), 0);
    assert.equal(await dialogue(page).getByText('Anse-aux-Sels').count(), 0);
    await ctx.close();
  });

  test('B-166 : taper « a » liste Cartes, Paramètres et Anse-aux-Sels, puis la ligne « Chercher « a » dans tout l’univers » ; Membres, Historique et Sons n’ont pas de « a »', async () => {
    // Fails if the filter is not on the names, if the sheet is missing, or if the last line keeps the old straight quotes.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}/fiche/${ANSE}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'a');
    const outils = await lignes(groupe(page, 'Outils'));
    assert.ok(outils.includes('Base de connaissance') && outils.includes('Cartes'), outils.join(' | '));
    const fonctions = await lignes(groupe(page, 'Fonctions'));
    for (const nom of ['Médiathèque', 'Paramètres', 'Accès par API']) assert.ok(fonctions.includes(nom), `${nom} dans ${fonctions.join(' | ')}`);
    for (const nom of ['Membres', 'Historique', 'Sons']) assert.ok(!fonctions.includes(nom), `${nom} n’a pas de « a »`);
    assert.deepEqual(await lignes(groupe(page, 'Fiches')), ['Anse-aux-Sels']);
    const tout = await toutes(page);
    assert.equal(tout[tout.length - 1], 'Chercher « a » dans tout l’univers');
    assert.equal(tout[tout.length - 1], RECHERCHE('a'));
    assert.equal(tout.filter((t) => t.startsWith('Chercher')).length, 1);
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-a.png' });
    await ctx.close();
  });

  test('B-166 : sans accent ni majuscule, « ARTES » trouve Cartes et « parametres » trouve Paramètres', async () => {
    // Fails if the tool and function filter is case or accent sensitive.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await dialogue(page).getByRole('combobox').fill('ARTES');
    await groupe(page, 'Outils').getByRole('option', { name: /Cartes/ }).waitFor();
    await dialogue(page).getByRole('combobox').fill('parametres');
    await groupe(page, 'Fonctions').getByRole('option', { name: /Paramètres/ }).waitFor();
    assert.equal(await groupe(page, 'Outils').count(), 0);
    await ctx.close();
  });

  test('P-45 clavier : ↓ jusqu’à Anse-aux-Sels puis Entrée ouvre la fiche en page, E-44 se ferme', async () => {
    // Fails if Enter does not open the active line or leaves E-44 open.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'a');
    const champ = dialogue(page).getByRole('combobox');
    const options = dialogue(page).getByRole('option');
    for (let i = 0; i < 20; i++) {
      const actif = await champ.getAttribute('aria-activedescendant');
      const texteActif = actif ? ((await page.locator(`[id="${actif}"]`).innerText()) as string) : '';
      if (texteActif.startsWith('Anse-aux-Sels')) break;
      await champ.press('ArrowDown');
    }
    assert.ok(((await page.locator(`[id="${await champ.getAttribute('aria-activedescendant')}"]`).innerText()) as string).startsWith('Anse-aux-Sels'));
    assert.ok((await options.count()) > 3);
    await champ.press('Enter');
    await page.waitForURL(new RegExp(`/univers/(${ESSAI}|essai-kanka)/(fiche/${ANSE}|lieu/anse-aux-sels)$`));
    await page.getByRole('heading', { level: 1, name: 'Anse-aux-Sels' }).waitFor();
    assert.equal(await dialogue(page).count(), 0);
    await ctx.close();
  });

  test('B-160 : Échap ferme E-44 et rend le focus, le voile aussi ; rouverte, elle est vide', async () => {
    // Fails if closing keeps the typed word (a remembered list) or if Escape only clears the field.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    const bouton = page.getByRole('button', { name: 'Rechercher', exact: true });
    await bouton.click();
    await dialogue(page).waitFor();
    await taper(page, 'a');
    await page.keyboard.press('Escape');
    await dialogue(page).waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement?.textContent?.includes('Rechercher')), true, 'le focus revient au bouton');
    await ouvrir(page);
    assert.equal(await dialogue(page).getByRole('combobox').inputValue(), '');
    assert.equal(await groupe(page, 'Fiches').count(), 0);
    assert.equal(await dialogue(page).getByText(/^Chercher/).count(), 0);
    // A click on the veil closes it too.
    await page.mouse.click(5, 700);
    await dialogue(page).waitFor({ state: 'hidden' });
    await ctx.close();
  });

  test('B-166 : la dernière ligne mène à E-17 avec « a » dans son champ', async () => {
    // Fails if the full-search line leads elsewhere or loses the words.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'a');
    await dialogue(page).getByRole('option', { name: 'Chercher « a » dans tout l’univers' }).click();
    await page.waitForURL(new RegExp(`/univers/(${ESSAI}|essai-kanka)/recherche\\?q=a$`));
    assert.equal(await page.getByRole('textbox').first().inputValue(), 'a');
    assert.equal(await dialogue(page).count(), 0);
    await ctx.close();
  });

  test('P-45 aucun résultat : « zzqx » affiche « Aucun résultat. » et la ligne de recherche active, Entrée mène à E-17', async () => {
    // Fails if the empty message is missing or the full-search line is not offered/active.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await taper(page, 'zzqx');
    await dialogue(page).getByRole('status').filter({ hasText: 'Aucun résultat.' }).waitFor();
    assert.deepEqual(await toutes(page), ['Chercher « zzqx » dans tout l’univers']);
    assert.equal(await dialogue(page).getByRole('option').first().getAttribute('aria-selected'), 'true');
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-zzqx.png' });
    await dialogue(page).getByRole('combobox').press('Enter');
    await page.waitForURL(new RegExp(`/univers/(${ESSAI}|essai-kanka)/recherche\\?q=zzqx$`));
    await ctx.close();
  });

  test('P-45 chargement : « a » avec réponse retardée montre Cartes et Paramètres aussitôt et la barre des fiches ; « sel » ne montre que la barre et la ligne active, pas « Aucun résultat. »', async () => {
    // Fails if tools wait for the sheets, if the bar is missing, or if « Aucun résultat. » shows before the answer.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    let lacher: () => void = () => undefined;
    const porte = new Promise<void>((res) => { lacher = res; });
    await page.route(/\/fiches\?.*q=(a|sel)(&|$)/, async (route: Any) => { await porte; await route.continue(); });
    await ouvrir(page);
    await dialogue(page).getByRole('combobox').fill('a');
    await groupe(page, 'Outils').getByRole('option', { name: /Cartes/ }).waitFor();
    await groupe(page, 'Fonctions').getByRole('option', { name: /Paramètres/ }).waitFor();
    await groupe(page, 'Fiches').getByRole('progressbar', { name: 'Recherche des fiches' }).waitFor();
    await dialogue(page).getByRole('combobox').fill('sel');
    await groupe(page, 'Fiches').getByRole('progressbar', { name: 'Recherche des fiches' }).waitFor();
    assert.equal(await groupe(page, 'Outils').count(), 0);
    assert.equal(await groupe(page, 'Fonctions').count(), 0);
    assert.equal(await dialogue(page).getByText('Aucun résultat.').count(), 0);
    const ligne = dialogue(page).getByRole('option', { name: 'Chercher « sel » dans tout l’univers' });
    assert.equal(await ligne.getAttribute('aria-selected'), 'true');
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-chargement.png' });
    lacher();
    await groupe(page, 'Fiches').getByRole('option', { name: /Anse-aux-Sels/ }).waitFor();
    assert.equal(await dialogue(page).getByRole('progressbar').count(), 0);
    await ctx.close();
  });

  test('P-45 échec : la route des fiches en panne, « a » garde Cartes et Paramètres et dit « La recherche a échoué. »', async () => {
    // Fails if a failed search empties the whole list or hides the failure.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await page.route(/\/fiches\?.*q=a(&|$)/, (route: Any) => route.abort());
    await ouvrir(page);
    await dialogue(page).getByRole('combobox').fill('a');
    await dialogue(page).getByRole('status').filter({ hasText: 'La recherche a échoué.' }).waitFor();
    // « under the « Fiches » title », before the full-search line (docs/ecrans.md, States; mockup).
    const [titre, message, ligneRecherche] = [
      await groupe(page, 'Fiches').boundingBox(),
      await dialogue(page).getByRole('status').filter({ hasText: 'La recherche a échoué.' }).boundingBox(),
      await dialogue(page).getByRole('option', { name: 'Chercher « a » dans tout l’univers' }).boundingBox(),
    ];
    assert.ok(titre.y < message.y && message.y < ligneRecherche.y, `titre ${titre.y}, message ${message.y}, ligne de recherche ${ligneRecherche.y}`);
    await groupe(page, 'Outils').getByRole('option', { name: /Cartes/ }).waitFor();
    await groupe(page, 'Fonctions').getByRole('option', { name: /Paramètres/ }).waitFor();
    assert.equal(await dialogue(page).getByRole('option', { name: 'Chercher « a » dans tout l’univers' }).count(), 1);
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-echec.png' });
    await ctx.close();
  });

  test('droits : Léa n’a ni l’outil caché aux joueurs ni « Membres », qu’Antor trouve ; ni l’un ni l’autre ne voit de fiche MJ seul', async () => {
    // Fails if a tool hidden from players, « Membres » or a GM-only sheet reaches the player's list.
    const antor = await connecte(browser, srv.base, 'Antor');
    await antor.page.goto(`/univers/${ENERIA}`);
    await attendre(antor.page);
    await ouvrir(antor.page);
    const dAntor = await toutes(antor.page);
    assert.ok(dAntor.includes('Concepteur de vaisseaux'), dAntor.join(' | '));
    assert.ok(dAntor.includes('Membres'), dAntor.join(' | '));
    await antor.ctx.close();

    const lea = await connecte(browser, srv.base, 'Léa');
    await lea.page.goto(`/univers/${ENERIA}`);
    await attendre(lea.page);
    await ouvrir(lea.page);
    const dLea = await toutes(lea.page);
    assert.ok(dLea.includes('Cartes'), dLea.join(' | '));
    for (const nom of ['Concepteur de vaisseaux', 'Membres', 'Paramètres', 'Accès par API', 'Historique']) assert.ok(!dLea.includes(nom), `${nom} dans ${dLea.join(' | ')}`);
    await dialogue(lea.page).getByRole('combobox').fill('vaisseaux');
    assert.equal(await dialogue(lea.page).getByRole('option', { name: /Concepteur de vaisseaux/ }).count(), 0);
    await lea.ctx.close();
  });

  test('droits : « amirauté » (fiche MJ seul) est proposée à Antor, jamais à Léa, qui lit « Aucun résultat. » sans compte', async () => {
    // Fails if the list is not filtered by the player's rights, or if a hidden sheet is hinted at.
    const antor = await connecte(browser, srv.base, 'Antor');
    await antor.page.goto(`/univers/${LAME}`);
    await attendre(antor.page);
    await ouvrir(antor.page);
    await taper(antor.page, 'amirauté');
    await groupe(antor.page, 'Fiches').getByRole('option', { name: /Rapport secret de l.amirauté/ }).waitFor();
    await antor.ctx.close();

    const lea = await connecte(browser, srv.base, 'Léa');
    await lea.page.goto(`/univers/${LAME}`);
    await attendre(lea.page);
    await ouvrir(lea.page);
    await taper(lea.page, 'amirauté');
    await dialogue(lea.page).getByRole('status').filter({ hasText: 'Aucun résultat.' }).waitFor();
    assert.deepEqual(await toutes(lea.page), [RECHERCHE('amirauté')]);
    assert.doesNotMatch((await dialogue(lea.page).innerText()) as string, /Rapport|\d+\s*(résultat|fiche)/i);
    await lea.ctx.close();
  });

  test('droits : Antor en mode Joueur garde Membres et Paramètres comme le menu, n’a pas Historique ni la fiche MJ seul ; le mode se garde sur Cartes', async () => {
    // Fails if Player mode leaks the GM's lines or sheets, or if the choice drops `mode=joueur`.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${LAME}/fiche/12`);
    await page.getByRole('heading', { level: 1, name: 'Port-Sel' }).waitFor();
    await page.getByRole('radio', { name: 'Mode Joueur' }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await ouvrir(page);
    const tout = await toutes(page);
    for (const nom of ['Membres', 'Paramètres', 'Accès par API']) assert.ok(tout.includes(nom), `${nom} absent de ${tout.join(' | ')}`);
    assert.ok(!tout.includes('Historique'), `Historique dans ${tout.join(' | ')}`);
    await taper(page, 'amirauté');
    assert.equal(await dialogue(page).getByRole('option', { name: /Rapport secret/ }).count(), 0);
    await dialogue(page).getByRole('combobox').fill('cartes');
    await dialogue(page).getByRole('option', { name: /Cartes/ }).click();
    await page.waitForURL(new RegExp(`/univers/(${LAME}|lame-d-ebene)/cartes\\?.*mode=joueur`));
    await ctx.close();
  });

  test('exclusion : hors d’un univers (« Mes univers »), « / » n’ouvre aucune E-44 ; un administrateur sans rôle dans « Essai Kanka » non plus', async () => {
    // Fails if the quick opening is mounted outside a universe frame.
    const antor = await connecte(browser, srv.base, 'Antor');
    await antor.page.goto('/');
    await attendre(antor.page);
    await antor.page.locator('body').press('/');
    await attendre(antor.page);
    assert.equal(await dialogue(antor.page).count(), 0);
    await antor.ctx.close();

    const admin = await connecte(browser, srv.base, 'admin');
    await admin.page.goto(`/univers/${ESSAI}`);
    await attendre(admin.page);
    await admin.page.locator('body').press('/');
    await attendre(admin.page);
    assert.equal(await dialogue(admin.page).count(), 0);
    await admin.ctx.close();
  });

  test('bord : au plus 8 fiches proposées pour onze qui répondent, un titre de 80 caractères est coupé avec son infobulle', async () => {
    // Fails if the list is not capped at 8, if « alias : … » is missing, or if a long title overflows without its tooltip.
    const antor = await connecte(browser, srv.base, 'Antor');
    await antor.page.goto(`/univers/${LAME}`);
    await attendre(antor.page);
    await ouvrir(antor.page);
    await taper(antor.page, 'Zébulon');
    assert.equal(await lignes(groupe(antor.page, 'Fiches')).then((l) => l.length), 8);
    await antor.page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-huit.png' });
    await taper(antor.page, 'Léviathanxx');
    const ligne = groupe(antor.page, 'Fiches').getByRole('option').first();
    await ligne.waitFor();
    assert.equal(await ligne.getAttribute('title'), TITRE_80);
    const [boiteLigne, boitePanneau] = [await ligne.boundingBox(), await dialogue(antor.page).boundingBox()];
    assert.ok(boiteLigne.x + boiteLigne.width <= boitePanneau.x + boitePanneau.width + 1, 'la ligne tient dans le panneau');
    assert.ok(await ligne.locator('.ouverture-nom').evaluate((e: Any) => e.scrollWidth > e.clientWidth), 'le titre est coupé');
    await antor.ctx.close();
  });

  test('P-45 ligne de fiche : le type (« Lieu ») suit le titre, et « alias : Salport » quand seul l’alias a répondu', async () => {
    // Fails if the sheet line carries only its title (no type label, no alias that answered).
    const lea = await connecte(browser, srv.base, 'Léa');
    await lea.page.goto(`/univers/${LAME}`);
    await attendre(lea.page);
    await ouvrir(lea.page);
    await taper(lea.page, 'salport');
    const port = groupe(lea.page, 'Fiches').getByRole('option', { name: /Port-Sel/ });
    await port.waitFor();
    assert.match((await port.innerText()) as string, /Lieu/);
    assert.match((await port.innerText()) as string, /alias : Salport/);
    await lea.ctx.close();
  });

  test('source : taper « anse » vite n’appelle que la route des fiches, une seule fois, avec « anse »', async () => {
    // Fails if E-44 calls any new route, or asks the server at each keystroke.
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await ouvrir(page);
    await attendre(page);
    const appels: string[] = [];
    page.on('request', (r: Any) => { if (r.url().includes('/api/')) appels.push(decodeURIComponent(new URL(r.url()).pathname + new URL(r.url()).search)); });
    await dialogue(page).getByRole('combobox').pressSequentially('anse', { delay: 0 });
    await groupe(page, 'Fiches').getByRole('option', { name: /Anse-aux-Sels/ }).waitFor();
    await attendre(page);
    assert.deepEqual(appels, [`/api/univers/${ESSAI}/fiches?q=anse`]);
    await ctx.close();
  });

  test('téléphone 390 px : le bouton touché ouvre E-44 pleine largeur en haut avec « Fermer », une ligne touchée s’ouvre, le champ reste en vue clavier ouvert', async () => {
    // Fails if the panel is not full width at the top, has no « Fermer », or the shrunk viewport hides the field.
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: /^Se connecter en tant que Léa$/i }).click();
    await attendre(page);
    await page.goto(`/univers/${ESSAI}`);
    await attendre(page);
    await page.getByRole('button', { name: 'Rechercher', exact: true }).tap();
    await dialogue(page).waitFor();
    await attendreTransitions(page);
    const boite = await dialogue(page).boundingBox();
    assert.ok(boite.x <= 1 && boite.width >= 389 && boite.y <= 1, JSON.stringify(boite));
    await dialogue(page).getByRole('button', { name: 'Fermer' }).waitFor();
    await taper(page, 'a');
    await page.setViewportSize({ width: 390, height: 420 });
    const champ = await dialogue(page).getByRole('combobox').boundingBox();
    assert.ok(champ.y >= 0 && champ.y + champ.height <= 420, `champ ${JSON.stringify(champ)}`);
    const liste = await dialogue(page).getByRole('listbox').boundingBox();
    assert.ok(liste.y + liste.height <= 420 + 1, `liste ${JSON.stringify(liste)}`);
    await page.screenshot({ path: '/tmp/kanevas-ouverture-rapide-shots-390.png' });
    await dialogue(page).getByRole('option', { name: /^Cartes/ }).tap();
    await page.waitForURL(new RegExp(`/univers/(${ESSAI}|essai-kanka)/cartes$`));
    assert.equal(await dialogue(page).count(), 0);
    await page.getByRole('button', { name: 'Rechercher', exact: true }).tap();
    await dialogue(page).getByRole('button', { name: 'Fermer' }).tap();
    await dialogue(page).waitFor({ state: 'hidden' });
    await ctx.close();
  });
});
