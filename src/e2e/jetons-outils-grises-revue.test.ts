// ecrans: jetons, administration
// kanevas-outils-sans-systeme-ecran-jeton (B-sans-systeme-2, E-23, E-5), written from the task's critère de sortie and
// docs/systemes/api/jetons.md. The real app runs in this process in stub mode on an in-memory SQLite, driven by Chromium.
// Antor is GM of « Brume » (no game system, created here) and of « Éneria d'essai » (with one).
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser } from './harnais.test.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.FRONTEND_DIR = process.cwd() + '/dist/public';
delete process.env.DB_PATH;
delete process.env.KANEVAS_SANS_SEMIS;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');

const CAP = process.env.JETONS_GRISES_CAPTURES ?? '/tmp/jetons-grises-captures';
const SANS_CHOIX = 'Choisissez d’abord un univers.';
const SANS_SYSTEME = 'Demande un univers qui a un système de jeu.';
const PAS_MJ = 'Vous n’êtes MJ d’aucun des univers choisis.';
const AUCUN_OUTIL = 'Aucun outil de vos univers ne reçoit de catalogue par l’API.';

let browser: Any;
const ouverts: Array<{ close: () => Promise<unknown> }> = [];
before(async () => {
  mkdirSync(CAP, { recursive: true });
  if (!skipBrowser) browser = await launch();
});
after(async () => {
  await browser?.close();
  for (const a of ouverts) await a.close().catch(() => {});
});

async function monde() {
  const app = await buildApp();
  assert.ok(semerBouchon(app.db));
  ouverts.push(app);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const univers = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const compte = (nom: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(nom) as { id: number }).id;
  const role = (nom: string, u: number, r: 'mj' | 'joueur') =>
    app.db.prepare('UPDATE membres SET role = ? WHERE compte_id = ? AND univers_id = ?').run(r, compte(nom), u);
  const perdreToutRoleMJ = (nom: string) => app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ?").run(compte(nom));
  const jetons = (nom: string) =>
    (app.db.prepare('SELECT j.id, o.outil FROM jetons_api j LEFT JOIN jetons_outils o ON o.jeton_id = j.id WHERE j.nom = ? ORDER BY o.outil').all(nom) as { id: number; outil: string | null }[]);
  return { app, base, univers, compte, role, perdreToutRoleMJ, jetons };
}

async function creerUnivers(page: Any, nom: string): Promise<void> {
  const r = await page.request.post('/api/univers', { data: { nom } });
  assert.equal(r.status(), 201, await r.text());
}

async function ouvrirCreation(page: Any, nom: string) {
  await page.goto('/compte/jetons');
  await attendre(page);
  await page.getByRole('button', { name: 'Créer un jeton' }).first().click();
  await page.getByLabel('Nom').fill(nom);
  return page.getByRole('dialog');
}
const enListe = (page: Any) => page.getByRole('radio', { name: 'Une liste d’univers' }).click();
const niveau = (page: Any, univers: string, valeur: '—' | 'Lecture' | 'Lecture + écriture') =>
  page.getByRole('list', { name: /par univers/ }).getByRole('listitem').filter({ hasText: univers }).getByRole('radio', { name: valeur, exact: true }).click();
const groupe = (page: Any) => page.getByRole('group', { name: 'Ce que le jeton peut faire' });
const boite = (page: Any, outil: string) => groupe(page).getByRole('checkbox', { name: new RegExp(`^${outil}`) });
const detail = (page: Any, outil: string) => boite(page, outil).evaluate((e: Any) => e.closest('label').querySelector('small').textContent);

/** A capture framed on the tool boxes (the dialog scrolls inside itself). */
async function capturer(page: Any, nom: string): Promise<void> {
  await groupe(page).evaluate((e: Any) => e.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: `${CAP}/${nom}.png` });
}

/** [checked, aria-disabled, native disabled] of a tool box. */
async function etat(page: Any, outil: string): Promise<[boolean, boolean, boolean]> {
  return boite(page, outil).evaluate((e: Any) => [e.checked, e.getAttribute('aria-disabled') === 'true', e.disabled]);
}
const GRISE: [boolean, boolean, boolean] = [false, true, false];
const COCHEE: [boolean, boolean, boolean] = [true, false, false];
const LIBRE: [boolean, boolean, boolean] = [false, false, false];

describe('fenêtre de jeton : les outils indisponibles', { skip: skipBrowser }, () => {
  test('sans choix tout est grisé ; l’univers choisi décide ; la case grisée se rejoint au clavier sans changer', async () => {
    const m = await monde();
    const { ctx, page } = await connecte(browser, m.base, 'Antor');
    await creerUnivers(page, 'Brume');
    await ouvrirCreation(page, 'Script battle map');
    await enListe(page);
    for (const o of ['Génération', 'Cartes', 'Galaxie']) {
      assert.deepEqual(await etat(page, o), GRISE, o);
      assert.match((await detail(page, o)) ?? '', new RegExp(`· ${SANS_CHOIX}$`), o);
    }

    await capturer(page, 'sans-choix');

    // Tab from « Contenu » reaches every greyed box; neither Space nor a click (box or label) checks it.
    await groupe(page).getByRole('checkbox', { name: /^Contenu/ }).focus();
    const atteintes = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const nom = await page.evaluate(() => (document.activeElement as Any)?.closest('label')?.firstElementChild?.nextElementSibling?.textContent ?? '');
      atteintes.add(nom);
    }
    assert.ok([...atteintes].some((n) => n.startsWith('Galaxie')), [...atteintes].join(' | '));
    await boite(page, 'Galaxie').focus();
    await page.keyboard.press('Space');
    assert.deepEqual(await etat(page, 'Galaxie'), GRISE);
    await boite(page, 'Galaxie').click({ force: true });
    await boite(page, 'Galaxie').locator('xpath=..').click({ force: true, position: { x: 60, y: 6 } });
    assert.deepEqual(await etat(page, 'Galaxie'), GRISE);

    await niveau(page, 'Brume', 'Lecture + écriture');
    // The attempts above left nothing checked behind the grey.
    assert.deepEqual(await etat(page, 'Génération'), LIBRE);
    await boite(page, 'Génération').check();
    await boite(page, 'Cartes').check();
    assert.deepEqual(await etat(page, 'Génération'), COCHEE);
    assert.deepEqual(await etat(page, 'Cartes'), COCHEE);
    assert.deepEqual(await etat(page, 'Galaxie'), GRISE);
    assert.equal(await detail(page, 'Galaxie'), `Stars Without Number · ${SANS_SYSTEME}`);
    await capturer(page, 'sans-systeme');

    await niveau(page, 'Éneria d', 'Lecture');
    assert.deepEqual(await etat(page, 'Galaxie'), LIBRE);
    await boite(page, 'Galaxie').check();
    await niveau(page, 'Éneria d', '—');
    assert.deepEqual(await etat(page, 'Galaxie'), GRISE);
    await niveau(page, 'Éneria d', 'Lecture');
    assert.deepEqual(await etat(page, 'Galaxie'), COCHEE);
    await niveau(page, 'Éneria d', '—');

    // At 390 px the box does not scroll sideways, reasons included.
    await page.setViewportSize({ width: 390, height: 800 });
    assert.deepEqual(await page.getByRole('dialog').evaluate((d: Any) => [d.scrollWidth <= d.clientWidth, document.documentElement.scrollWidth <= 390]), [true, true]);
    await capturer(page, 'telephone');

    await page.getByRole('button', { name: 'Créer le jeton' }).click();
    await page.getByRole('button', { name: 'J’ai copié le jeton' }).click();
    assert.deepEqual(m.jetons('Script battle map').map((j) => j.outil), ['battlemap/cartes', 'battlemap/generation']);
    await ctx.close();
  });

  test('des univers où l’on est joueur : la raison le dit, sur E-23 et, au compte, sur E-5', async () => {
    const m = await monde();
    const lea = await connecte(browser, m.base, 'Léa');
    await creerUnivers(lea.page, 'Chez Léa');
    await ouvrirCreation(lea.page, 'Agent de Léa');
    await enListe(lea.page);
    await niveau(lea.page, 'Essai Kanka', 'Lecture');
    assert.deepEqual(await etat(lea.page, 'Génération'), GRISE);
    assert.equal((await detail(lea.page, 'Génération'))?.endsWith(`· ${PAS_MJ}`), true);
    await lea.page.getByRole('button', { name: 'Créer le jeton' }).click();
    await lea.page.getByRole('button', { name: 'J’ai copié le jeton' }).click();
    await lea.ctx.close();

    const admin = await connecte(browser, m.base, 'Admin');
    await admin.page.goto('/administration');
    await attendre(admin.page);
    await admin.page.getByRole('button', { name: /^Modifier les accès de Agent de Léa/ }).click();
    await admin.page.getByText('La valeur du jeton ne change pas.').waitFor();
    assert.equal((await detail(admin.page, 'Génération'))?.endsWith('· Ce compte n’est MJ d’aucun des univers choisis.'), true);
    await niveau(admin.page, 'Chez Léa', 'Lecture');
    assert.deepEqual(await etat(admin.page, 'Génération'), LIBRE);
    await admin.ctx.close();
  });

  test('en modification, l’outil porté devenu indisponible reste coché avec sa raison, s’enregistre, puis se décoche', async () => {
    const m = await monde();
    const { ctx, page } = await connecte(browser, m.base, 'Antor');
    await creerUnivers(page, 'Brume');
    await ouvrirCreation(page, 'Import');
    await enListe(page);
    await niveau(page, 'Éneria d', 'Lecture + écriture');
    await boite(page, 'Galaxie').check();
    await page.getByRole('button', { name: 'Créer le jeton' }).click();
    await page.getByRole('button', { name: 'J’ai copié le jeton' }).click();

    const modifier = () => page.getByRole('button', { name: 'Modifier les accès de Import' }).click();
    await modifier();
    await niveau(page, 'Éneria d', '—');
    await niveau(page, 'Brume', 'Lecture');
    assert.deepEqual(await etat(page, 'Galaxie'), COCHEE);
    assert.equal(await detail(page, 'Galaxie'), `Stars Without Number · ${SANS_SYSTEME}`);
    await capturer(page, 'porte');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByText('Accès enregistrés.').waitFor();
    assert.deepEqual(m.jetons('Import').map((j) => j.outil), ['swn/galaxie']);

    await modifier();
    await boite(page, 'Galaxie').click();
    assert.deepEqual(await etat(page, 'Galaxie'), GRISE);
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.deepEqual(m.jetons('Import').map((j) => j.outil), [null]);
    await ctx.close();
  });

  test('MJ d’aucun univers : « Contenu » et les outils portés seulement ; « Cochez au moins une permission. » compte ce qui part', async () => {
    const m = await monde();
    const { ctx, page } = await connecte(browser, m.base, 'Antor');
    await ouvrirCreation(page, 'Porteur');
    await boite(page, 'Génération').check();
    // Nothing that would be sent: « Contenu » off and the only box greyed.
    await groupe(page).getByRole('checkbox', { name: /^Contenu/ }).uncheck();
    await enListe(page);
    let envois = 0;
    page.on('request', (r: Any) => { if (r.method() === 'POST' && r.url().endsWith('/api/compte/jetons')) envois++; });
    await page.getByRole('button', { name: 'Créer le jeton' }).click();
    await page.getByText('Cochez au moins une permission.').waitFor();
    assert.equal(envois, 0);
    await niveau(page, 'Éneria d', 'Lecture');
    await groupe(page).getByRole('checkbox', { name: /^Contenu/ }).check();
    await page.getByRole('button', { name: 'Créer le jeton' }).click();
    await page.getByRole('button', { name: 'J’ai copié le jeton' }).click();

    m.perdreToutRoleMJ('antor');
    await page.goto('/compte/jetons');
    await attendre(page);
    await page.getByRole('button', { name: 'Modifier les accès de Porteur' }).click();
    await page.getByText(AUCUN_OUTIL).waitFor();
    assert.equal(await groupe(page).getByRole('checkbox').count(), 2);
    assert.deepEqual(await etat(page, 'Génération'), COCHEE);
    await page.getByRole('button', { name: 'Annuler' }).click();

    await page.getByRole('button', { name: 'Créer un jeton' }).first().click();
    await page.getByText(AUCUN_OUTIL).waitFor();
    assert.equal(await groupe(page).getByRole('checkbox').count(), 1);
    await ctx.close();
  });

  test('un refus affiche la phrase du serveur sans « Réessayer », saisie gardée, et les cases se grisent ; une panne garde « Réessayer »', async () => {
    const m = await monde();
    const { ctx, page } = await connecte(browser, m.base, 'Antor');
    await creerUnivers(page, 'Brume');
    const dialogue = await ouvrirCreation(page, 'Script refusé');
    await enListe(page);
    await niveau(page, 'Brume', 'Lecture + écriture');
    await boite(page, 'Génération').check();
    await boite(page, 'Cartes').check();
    m.role('antor', m.univers('Brume'), 'joueur');
    await page.getByRole('button', { name: 'Créer le jeton' }).click();

    const phrase = dialogue.getByText('Indisponible dans les univers choisis : Génération, Cartes.');
    await phrase.waitFor();
    await dialogue.getByText(PAS_MJ).first().waitFor();
    assert.deepEqual(await etat(page, 'Génération'), GRISE);
    assert.deepEqual(await etat(page, 'Cartes'), GRISE);
    assert.equal(await phrase.isVisible(), true, 'the sentence survives the reload of the tools');
    assert.equal(await dialogue.getByRole('button', { name: 'Réessayer' }).count(), 0);
    assert.equal(await dialogue.getByText('Impossible d’enregistrer.').count(), 0);
    assert.equal(await page.getByLabel('Nom').inputValue(), 'Script refusé');
    assert.deepEqual(m.jetons('Script refusé'), []);
    await capturer(page, 'refus');

    // The next change clears the sentence; the role given back, the boxes come back checked at the next reading.
    await page.getByLabel('Nom').fill('Script');
    await phrase.waitFor({ state: 'hidden' });

    // A 500, then a request that never arrives.
    for (const panne of ['500', 'coupure']) {
      await page.route('**/api/compte/jetons', (route: Any) => {
        if (route.request().method() !== 'POST') return route.continue();
        return panne === '500' ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"secret du serveur"}' }) : route.abort();
      });
      await page.getByRole('button', { name: /^(Créer le jeton|Réessayer)$/ }).click();
      await dialogue.getByText('Impossible d’enregistrer.').waitFor();
      await dialogue.getByRole('button', { name: 'Réessayer' }).waitFor();
      assert.equal(await dialogue.getByText('secret du serveur').count(), 0, panne);
      assert.equal(await page.getByLabel('Nom').inputValue(), 'Script', panne);
      await page.unroute('**/api/compte/jetons');
    }
    await dialogue.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByRole('button', { name: 'J’ai copié le jeton' }).waitFor();
    await ctx.close();
  });

  test('le rôle de MJ perdu partout pendant la saisie : après le refus, les cases cèdent la place à « Aucun outil… »', async () => {
    const m = await monde();
    const { ctx, page } = await connecte(browser, m.base, 'Antor');
    const dialogue = await ouvrirCreation(page, 'Dernier');
    await boite(page, 'Génération').check();
    m.perdreToutRoleMJ('antor');
    await page.getByRole('button', { name: 'Créer le jeton' }).click();
    await dialogue.getByText('Indisponible dans les univers choisis : Génération.').waitFor();
    await dialogue.getByText(AUCUN_OUTIL).waitFor();
    assert.equal(await groupe(page).getByRole('checkbox').count(), 1);
    assert.equal(await page.getByLabel('Nom').inputValue(), 'Dernier');
    await ctx.close();
  });
});
