// ecrans: fiche
// Browser check of the « Pellicule » tool of the editor (kanevas-pellicule-editeur, E-pellicule-2, AD-pellicule-5),
// written from the criterion and docs/ecrans.md, not from the code. Real server in stub mode, real Chromium.
// The effect (the saved text) is read through the section's door; the screen keeps what the author sees.
//
// TEST PLAN
//   nominal   : tick three images in the order 1, 3, 2 of the grid -> tiles show 1, 2, 3; « Insérer » disabled with
//               one tick; insert + save -> the section source holds the block with the three references in tick order
//   bords     : the caret inside the block -> « Ajouter 1 image » adds one line and no fence
//   échec     : one of three ticked images deleted before the confirmation -> two inserted, the message shown
//   hors ligne: connection lost with the box open -> « Connexion perdue. », « Insérer » disabled, enabled back with ticks kept
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let uid = 0;
let portId = 0;

before(async () => {
  srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  uid = (await (await antor.request.get('/api/univers')).json()).find((u: Any) => u.nom === "Lame d'Ébène").id;
  const fiches = await (await antor.request.get(`/api/univers/${uid}/fiches?type=lieu`)).json();
  portId = (Array.isArray(fiches) ? fiches : fiches.fiches).find((f: Any) => f.titre === 'Port-Sel').id;
}, { timeout: 120000 });
after(async () => {
  await browser?.close();
  srv?.stop();
});

async function nouvelleSection(titre: string): Promise<number> {
  const r = await antor.request.post(`/api/univers/${uid}/fiches/${portId}/sections`, { data: { titre, contenu: '' } });
  assert.ok(r.status() < 300, String(r.status()));
  return (await r.json()).id;
}
async function source(sid: number): Promise<string> {
  const r = await antor.request.get(`/api/univers/${uid}/fiches/${portId}/sections/${sid}`);
  assert.equal(r.status(), 200);
  return (await r.json()).contenu as string;
}
async function ouvrir(titre: string) {
  await antor.goto(`/univers/${uid}/fiche/${portId}`);
  await attendre(antor);
  await antor.getByRole('region', { name: new RegExp(titre) }).getByRole('button', { name: 'Modifier', exact: true }).click();
  return antor.getByLabel(`Contenu de « ${titre} »`);
}
async function ouvrirPellicule(titre: string) {
  await antor.getByRole('region', { name: new RegExp(titre) }).getByRole('button', { name: 'Pellicule', exact: true }).click();
  const d = antor.getByRole('dialog');
  await d.getByRole('heading', { name: 'Choisir des images' }).waitFor();
  await d.getByRole('checkbox').first().waitFor();
  return d;
}
const refs = (t: string) => [...t.matchAll(/!\[[^\]]*\]\(fichier:(\d+)\)/g)].map((m) => Number(m[1]));
async function ids(d: Any, rangs: number[]): Promise<number[]> {
  const noms: string[] = await d.getByRole('checkbox').evaluateAll((els: Element[]) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  const l = await (await antor.request.get(`/api/univers/${uid}/fichiers`)).json();
  const fichiers = (l.fichiers ?? l) as Any[];
  return rangs.map((i) => fichiers.find((f) => f.nom === noms[i]).id);
}

test('trois images cochées 1, 3, 2 : tuiles numérotées 1, 2, 3, « Insérer » inactif à une coche ; insertion enregistrée dans l’ordre coché', opts, async () => {
  const sid = await nouvelleSection('Pellicule A');
  const champ = await ouvrir('Pellicule A');
  const d = await ouvrirPellicule('Pellicule A');
  assert.equal(await d.getByRole('button', { name: 'Ajouter depuis l’appareil' }).count(), 0, 'pas de tuile appareil');
  const tuiles = d.getByRole('checkbox');
  assert.ok((await tuiles.count()) >= 3);
  await tuiles.nth(0).click();
  assert.equal(await d.getByRole('button', { name: /^Insérer/ }).isDisabled(), true, 'une seule coche');
  await tuiles.nth(2).click();
  await tuiles.nth(1).click();
  assert.equal(await tuiles.nth(0).locator('.med-rang').innerText(), '1');
  assert.equal(await tuiles.nth(2).locator('.med-rang').innerText(), '2');
  assert.equal(await tuiles.nth(1).locator('.med-rang').innerText(), '3');
  await d.getByText('3 images choisies').waitFor();
  const attendu = await ids(d, [0, 2, 1]);
  await antor.screenshot({ path: '/tmp/scr/pellicule-selecteur.png' });
  await d.getByRole('button', { name: 'Insérer 3 images' }).click();
  await d.waitFor({ state: 'detached' });
  assert.match(await champ.inputValue(), /\+\+\+pellicule/);
  await antor.getByRole('button', { name: 'Enregistrer' }).first().click();
  await antor.waitForFunction(() => !document.querySelector('textarea'));
  const t = await source(sid);
  assert.match(t, /^\+\+\+pellicule\n/m);
  assert.deepEqual(refs(t), attendu);
  assert.match(t.trim(), /\n\+\+\+$/);
});

test('décocher renumérote ; le curseur dans le bloc : « Ajouter 1 image » ajoute une ligne, aucune clôture', opts, async () => {
  const sid = await nouvelleSection('Pellicule B');
  const champ = await ouvrir('Pellicule B');
  let d = await ouvrirPellicule('Pellicule B');
  const tuiles = d.getByRole('checkbox');
  await tuiles.nth(0).click();
  await tuiles.nth(1).click();
  await tuiles.nth(2).click();
  await tuiles.nth(0).click();
  assert.equal(await tuiles.nth(1).locator('.med-rang').innerText(), '1');
  assert.equal(await tuiles.nth(2).locator('.med-rang').innerText(), '2');
  await d.getByRole('button', { name: 'Insérer 2 images' }).click();
  await d.waitFor({ state: 'detached' });
  const avant: string = await champ.inputValue();
  // The caret on the first image line, inside the block.
  const pos = avant.indexOf('![');
  await champ.evaluate((el: HTMLTextAreaElement, p: number) => { el.focus(); el.setSelectionRange(p, p); }, pos);
  d = await ouvrirPellicule('Pellicule B');
  await d.getByRole('checkbox').nth(3).click();
  await d.getByRole('button', { name: 'Ajouter 1 image' }).click();
  await d.waitFor({ state: 'detached' });
  const apres: string = await champ.inputValue();
  assert.equal((apres.match(/^\+\+\+pellicule$/gm) ?? []).length, 1);
  assert.equal((apres.match(/^\+\+\+$/gm) ?? []).length, 1, 'une seule clôture');
  assert.equal(refs(apres).length, 3);
  await antor.getByRole('button', { name: 'Enregistrer' }).first().click();
  await antor.waitForFunction(() => !document.querySelector('textarea'));
  const t = await source(sid);
  assert.equal(refs(t).length, 3);
  assert.equal((t.match(/^\+\+\+$/gm) ?? []).length, 1);
});

test("image supprimée avant la confirmation : deux insérées et « 1 image n'existe plus : elle n'a pas été insérée. »", opts, async () => {
  await nouvelleSection('Pellicule C');
  const champ = await ouvrir('Pellicule C');
  const d = await ouvrirPellicule('Pellicule C');
  const tuiles = d.getByRole('checkbox');
  const [a, b, c] = await ids(d, [0, 1, 2]) as [number, number, number];
  await tuiles.nth(0).click();
  await tuiles.nth(1).click();
  await tuiles.nth(2).click();
  const r = await antor.request.delete(`/api/univers/${uid}/fichiers/${b}`);
  assert.ok(r.status() < 300, String(r.status()));
  await d.getByRole('button', { name: 'Insérer 3 images' }).click();
  await antor.getByText("1 image n'existe plus : elle n'a pas été insérée.").first().waitFor();
  const t: string = await champ.inputValue();
  assert.deepEqual(refs(t), [a, c]);
  await antor.screenshot({ path: '/tmp/scr/pellicule-disparue.png' });
});

test('hors ligne : « Connexion perdue. » et « Insérer » inactif, actif au retour, coches gardées', opts, async () => {
  await nouvelleSection('Pellicule D');
  await ouvrir('Pellicule D');
  const d = await ouvrirPellicule('Pellicule D');
  const tuiles = d.getByRole('checkbox');
  await tuiles.nth(0).click();
  await tuiles.nth(1).click();
  const inserer = d.getByRole('button', { name: 'Insérer 2 images' });
  assert.equal(await inserer.isDisabled(), false);
  await antor.context().setOffline(true);
  await antor.evaluate(() => window.dispatchEvent(new Event('offline')));
  await antor.getByText(/Connexion perdue\./).first().waitFor();
  assert.equal(await inserer.isDisabled(), true);
  await antor.screenshot({ path: '/tmp/scr/pellicule-hors-ligne.png' });
  await antor.context().setOffline(false);
  await antor.evaluate(() => window.dispatchEvent(new Event('online')));
  await antor.waitForFunction((el: HTMLButtonElement) => !el.disabled, await inserer.elementHandle());
  assert.equal(await tuiles.nth(0).getAttribute('aria-checked'), 'true');
  assert.equal(await tuiles.nth(1).getAttribute('aria-checked'), 'true');
});
