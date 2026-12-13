// ecrans: jetons, administration
// E-23 / E-5 : le niveau « Administrateur » d'un jeton (B-134, AD-144), écrit depuis le critère de sortie de la tâche et docs/ecrans.md.
// L'app réelle tourne en mode bouchon sur SQLite en mémoire, pilotée par un vrai Chromium.
// Captures dans $JETONS_ADMIN_NIVEAU_CAPTURES (défaut /tmp/jetons-niveau-admin-captures), hors de l'arbre.
//
// TEST PLAN (besoin → cas ; attendus littéraux)
//   offert    : Admin ouvre « Créer un jeton » : segments Lecture, Lecture + écriture, Administrateur ; Léa et Antor : deux segments
//   exclusion : « Une liste d'univers » : plus de segment Administrateur ; après un Administrateur choisi : retombe sur Écriture + note
//   création  : Admin crée en Administrateur : ligne « Tous mes univers — Administrateur » ; compte plus admin : « … — inactif (compte non administrateur) »
//   refus 403 : le serveur refuse niveau_insuffisant en cours de formulaire : segment retiré, message, autres saisies gardées
//   E-5       : le tableau de jetons de l'administration lit « inactif » de même
//   largeurs  : 390 px, trois segments sans débordement horizontal
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser } from './harnais.test.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.FRONTEND_DIR = process.cwd() + '/dist/public';
delete process.env.DB_PATH;
delete process.env.KANEVAS_SANS_SEMIS;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');

const opts = { skip: skipBrowser };
const CAP = process.env.JETONS_ADMIN_NIVEAU_CAPTURES ?? '/tmp/jetons-niveau-admin-captures';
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
  return { app, base };
}
async function ouvrirFormulaire(page: Any) {
  await page.goto('/compte/jetons');
  await attendre(page);
  await page.getByRole('button', { name: 'Créer un jeton' }).first().click();
  await page.getByLabel('Nom').fill('Jeton de test');
}
const niveau = (page: Any) => page.getByRole('radiogroup', { name: 'Niveau' });
const segments = async (page: Any) => (await niveau(page).getByRole('radio').allTextContents()).map((t: string) => t.trim());

test('segment_administrateur_offert_a_ladmin_seul_et_pour_tous_les_univers_seul', opts, async () => {
  const m = await monde();
  for (const compte of ['Léa', 'Antor']) {
    const { ctx, page } = await connecte(browser, m.base, compte);
    await ouvrirFormulaire(page);
    assert.deepEqual(await segments(page), ['Lecture', 'Lecture + écriture'], `${compte} ne voit pas Administrateur`);
    await ctx.close();
  }
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await ouvrirFormulaire(page);
  assert.deepEqual(await segments(page), ['Lecture', 'Lecture + écriture', 'Administrateur']);
  await niveau(page).getByRole('radio', { name: 'Administrateur' }).click();
  await page.getByText('Écriture sur tout ce que vous lisez, plus l’administration de l’instance par l’API.').waitFor();
  await page.screenshot({ path: `${CAP}/formulaire-admin.png` });
  await ctx.close();
});

test('decocher_tous_les_univers_apres_administrateur_retire_le_segment_retombe_sur_ecriture_et_le_dit', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await ouvrirFormulaire(page);
  await niveau(page).getByRole('radio', { name: 'Administrateur' }).click();
  // Une liste d'univers : le niveau est perdu, la note le dit, le segment n'est plus dessiné.
  await page.getByRole('radio', { name: 'Une liste d’univers' }).click();
  await page.getByText('Le niveau Administrateur ne vaut que pour tous les univers.').waitFor();
  assert.equal(await page.getByRole('radio', { name: 'Administrateur' }).count(), 0);
  await page.getByRole('radio', { name: /^Tous/ }).first().click();
  assert.deepEqual(await segments(page), ['Lecture', 'Lecture + écriture', 'Administrateur']);
  assert.equal(await niveau(page).getByRole('radio', { name: 'Lecture + écriture' }).getAttribute('aria-checked'), 'true');
  await page.screenshot({ path: `${CAP}/niveau-perdu.png` });
  await ctx.close();
});

test('jeton_administrateur_se_lit_puis_inactif_dans_e23_et_e5', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await ouvrirFormulaire(page);
  await niveau(page).getByRole('radio', { name: 'Administrateur' }).click();
  await page.getByRole('button', { name: 'Créer le jeton' }).click();
  await page.locator('code').first().waitFor();
  await page.getByRole('button', { name: 'J’ai copié le jeton' }).click();
  const ligne = page.locator('.ligne-jeton').filter({ hasText: 'Jeton de test' });
  await ligne.waitFor();
  assert.match((await ligne.textContent()) ?? '', /Tous mes univers — Administrateur(?! —)/);
  assert.doesNotMatch((await ligne.textContent()) ?? '', /inactif/);
  await page.screenshot({ path: `${CAP}/liste-actif.png` });

  // Le compte cesse d'être administrateur : le jeton se lit « inactif ».
  m.app.db.prepare("UPDATE comptes SET admin_vu_le = NULL WHERE id = (SELECT compte_id FROM jetons_api WHERE nom = 'Jeton de test')").run();
  await page.reload();
  await attendre(page);
  const inactif = page.locator('.ligne-jeton').filter({ hasText: 'Jeton de test' });
  await inactif.waitFor();
  assert.match((await inactif.textContent()) ?? '', /Administrateur — inactif \(compte non administrateur\)/);
  await page.screenshot({ path: `${CAP}/liste-inactif.png` });

  // E-5 lit la même chose.
  await page.goto('/administration');
  await attendre(page);
  const tableau = page.getByRole('table', { name: 'Jetons de l’instance' });
  await tableau.waitFor();
  const rang = tableau.getByRole('row').filter({ hasText: 'Jeton de test' });
  assert.match((await rang.textContent()) ?? '', /Tous les univers du compte — Administrateur — inactif \(compte non administrateur\)/);
  await page.screenshot({ path: `${CAP}/e5-inactif.png` });
  await ctx.close();
});

test('refus_403_en_cours_de_formulaire_retire_le_segment_et_garde_la_saisie', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await page.route('**/api/compte/jetons', (r: Any) =>
    r.request().method() === 'POST'
      ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'Ce niveau est réservé à l\'administrateur.', code: 'niveau_insuffisant' }) })
      : r.continue(),
  );
  await ouvrirFormulaire(page);
  await niveau(page).getByRole('radio', { name: 'Administrateur' }).click();
  await page.getByRole('button', { name: 'Créer le jeton' }).click();
  await page.getByText('Ce niveau est réservé à l’administrateur.').waitFor();
  assert.deepEqual(await segments(page), ['Lecture', 'Lecture + écriture']);
  assert.equal(await page.getByLabel('Nom').inputValue(), 'Jeton de test');
  assert.equal(await page.locator('code').count(), 0, 'aucun jeton montré');
  await page.screenshot({ path: `${CAP}/refus.png` });
  await ctx.close();
});

test('390_px_trois_segments_sans_debordement_clair_et_sombre', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrirFormulaire(page);
  await niveau(page).getByRole('radio', { name: 'Administrateur' }).click();
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    const r = await niveau(page).evaluate((el: Any) => {
      const b = el.getBoundingClientRect();
      const radios = [...el.querySelectorAll('[role=radio]')].map((x: Any) => x.getBoundingClientRect());
      return { bord: b.right, large: document.documentElement.clientWidth, deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth, lignes: new Set(radios.map((x: Any) => Math.round(x.top))).size, droite: Math.max(...radios.map((x: Any) => x.right)) };
    });
    assert.equal(r.deborde, false, `${theme} : page sans défilement horizontal`);
    assert.equal(r.lignes, 1, `${theme} : trois segments sur une ligne`);
    assert.ok(r.droite <= r.large, `${theme} : segments dans la fenêtre`);
    await page.screenshot({ path: `${CAP}/390-${theme}.png` });
  }
  await ctx.close();
});
