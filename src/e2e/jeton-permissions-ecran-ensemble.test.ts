// ecrans: jetons
// E-23 et E-5 « Modifier les accès » : le groupe « Ce que le jeton peut faire » (B-jeton-2, P-25), écrit depuis la fiche
// (« Livre ») et docs/ecrans.md, pas depuis le code. L'effet (401, valeur inchangée) se prouve à la porte dans
// src/routes/jeton-permissions-ensemble.test.ts ; ici le nominal de chaque geste et ce que l'écran affiche.
// Captures dans $JETONS_CAPTURES (défaut /tmp/jetons-permissions-captures), hors de l'arbre.
//
// PLAN
//   E-23 : jeton « Contenu » + Galaxie ; « Modifier les accès » prérempli (les deux cochés) ; la note « Les permissions d'un jeton
//          ne changent pas » est absente et « La valeur du jeton ne change pas. » présente ; décocher Contenu -> « Accès enregistrés. »,
//          la ligne dit « outils : Galaxie » sans « contenu » ; la route de contenu répond 401 avec la même valeur
//   E-23 : rien de coché -> « Cochez au moins une permission. » et aucune requête PATCH
//   E-5  : l'administrateur ajoute Galaxie au jeton d'Antor ; sa ligne dit « contenu + outils : Galaxie »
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
const CAP = process.env.JETONS_CAPTURES ?? '/tmp/jetons-permissions-captures';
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
  const eneria = (app.db.prepare("SELECT id, cle FROM univers WHERE nom = ?").get("Éneria d'essai") as { id: number; cle: string });
  return { app, base, eneria };
}
/** Antor crée un jeton « Contenu + Galaxie » par la porte de l'écran (session de la page). */
async function jetonDAntor(page: Any, universId: number, nom: string, corps: Record<string, unknown>): Promise<string> {
  const r = await page.request.post('/api/compte/jetons', {
    data: { nom, dureeJours: 30, acces: { tous: false, univers: [{ universId, niveau: 'ecriture' }] }, ...corps },
  });
  assert.equal(r.status(), 201);
  return (await r.json()).valeur as string;
}
const statutContenu = async (base: string, cle: string, valeur: string) =>
  (await fetch(`${base}/api/v1/univers/${cle}`, { headers: { authorization: `Bearer ${valeur}` } })).status;

test('E-23 : décocher Contenu dans « Modifier les accès » met la ligne à « outils : Galaxie » et ferme le contenu à la même valeur', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Antor');
  await page.goto('/compte/jetons');
  await attendre(page);
  const valeur = await jetonDAntor(page, m.eneria.id, 'Script cumulé', { contenu: true, outils: ['swn/galaxie'] });
  assert.equal(await statutContenu(m.base, m.eneria.cle, valeur), 200);
  await page.reload();
  await attendre(page);
  await page.getByRole('button', { name: 'Modifier les accès de Script cumulé' }).click();
  const groupe = page.getByRole('group', { name: 'Ce que le jeton peut faire' });
  assert.equal(await groupe.getByRole('checkbox', { name: /Contenu/ }).isChecked(), true);
  assert.equal(await groupe.getByRole('checkbox', { name: /Galaxie/ }).isChecked(), true);
  assert.equal(await page.getByText('Les permissions d’un jeton ne changent pas', { exact: false }).count(), 0);
  await page.getByText('La valeur du jeton ne change pas.').waitFor();
  await page.screenshot({ path: `${CAP}/e23-prerempli.png` });
  await groupe.getByRole('checkbox', { name: /Contenu/ }).uncheck();
  const reponse = page.waitForResponse((r: Any) => r.request().method() === 'PATCH' && /\/api\/compte\/jetons\/\d+$/.test(r.url()));
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  assert.equal((await reponse).status(), 200);
  await page.getByText('Accès enregistrés.').waitFor();
  const texte = (await page.locator('.ligne-jeton').filter({ hasText: 'Script cumulé' }).textContent()) ?? '';
  assert.match(texte, /outils : Galaxie/);
  assert.equal(texte.includes('contenu'), false, 'plus de « contenu » sur la ligne');
  await page.screenshot({ path: `${CAP}/e23-apres.png` });
  assert.equal(await statutContenu(m.base, m.eneria.cle, valeur), 401, 'la même valeur ne lit plus le contenu');
  await ctx.close();
});

test('E-23 : rien de coché affiche « Cochez au moins une permission. » et n’envoie aucune requête', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Antor');
  await page.goto('/compte/jetons');
  await attendre(page);
  await jetonDAntor(page, m.eneria.id, 'Script vide', { contenu: true, outils: [] });
  await page.reload();
  await attendre(page);
  await page.getByRole('button', { name: 'Modifier les accès de Script vide' }).click();
  const patchs: string[] = [];
  page.on('request', (r: Any) => { if (r.method() === 'PATCH') patchs.push(r.url()); });
  await page.getByRole('group', { name: 'Ce que le jeton peut faire' }).getByRole('checkbox', { name: /Contenu/ }).uncheck();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByText('Cochez au moins une permission.').waitFor();
  assert.equal(patchs.length, 0);
  await page.screenshot({ path: `${CAP}/e23-rien-coche.png` });
  await ctx.close();
});

test('E-5 : l’administrateur ajoute Galaxie au jeton d’Antor et la ligne dit « contenu + outils : Galaxie »', opts, async () => {
  const m = await monde();
  const antor = await connecte(browser, m.base, 'Antor');
  await antor.page.goto('/compte/jetons');
  await attendre(antor.page);
  await jetonDAntor(antor.page, m.eneria.id, 'Jeton à élargir par l’admin', { contenu: true, outils: [] });
  await antor.ctx.close();
  const admin = await connecte(browser, m.base, 'Admin');
  await admin.page.goto('/administration');
  await attendre(admin.page);
  const ligne = admin.page.getByRole('row').filter({ hasText: 'Jeton à élargir par l’admin' });
  assert.doesNotMatch((await ligne.textContent()) ?? '', /outils :/);
  await ligne.getByRole('button', { name: /Modifier/ }).click();
  await admin.page.getByRole('group', { name: 'Ce que le jeton peut faire' }).getByRole('checkbox', { name: /Galaxie/ }).check();
  const reponse = admin.page.waitForResponse((r: Any) => r.request().method() === 'PATCH' && /\/api\/instance\/jetons\/\d+$/.test(r.url()));
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  assert.equal((await reponse).status(), 200);
  await admin.page.getByText('Accès enregistrés.').waitFor();
  await admin.page.screenshot({ path: `${CAP}/e5-apres.png` });
  assert.match((await ligne.textContent()) ?? '', /contenu \+ outils : Galaxie/);
  await admin.ctx.close();
});
