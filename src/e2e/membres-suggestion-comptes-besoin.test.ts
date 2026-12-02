// ecrans: membres
// E-4, B-121, P-30 : ce que voit le MJ du champ « Identifiant du compte » (échap, souris, Entrée sans ligne active, échec silencieux).
// Les effets (filtre, plafond de 8, droits) se prouvent par la route : src/routes/suggestion-comptes-besoin.test.ts.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let p: Any;

const champ = () => p.getByRole('combobox', { name: 'Identifiant du compte' });
async function saisir(valeur: string) {
  const rep = p.waitForResponse((r: Any) => r.url().includes('/comptes?q=') && r.request().method() === 'GET');
  await champ().fill(valeur);
  await rep;
}

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  await connecte(browser, srv.base, 'Léa');
  await connecte(browser, srv.base, 'Teo');
  await connecte(browser, srv.base, 'Mira');
  p = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(p, 'Besoin suggestion');
  await p.getByRole('heading', { name: 'Besoin suggestion', level: 1 }).waitFor();
  await allerMembres(p);
  await p.getByLabel('Identifiant du compte').fill('lea');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de lea').waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-4 : « te » ouvre « Comptes proposés » sans ligne active, Échap le ferme et garde la saisie', opts, async () => {
  await saisir('te');
  const liste = p.getByRole('listbox', { name: 'Comptes proposés' });
  await liste.waitFor();
  assert.equal(await liste.getByRole('option').count(), 1);
  assert.equal(await champ().getAttribute('aria-expanded'), 'true');
  assert.equal(await champ().getAttribute('aria-activedescendant'), null);
  await champ().press('Escape');
  await liste.waitFor({ state: 'detached' });
  assert.equal(await champ().inputValue(), 'te');
});

test('E-4 : Entrée sans ligne active ajoute le texte tapé, pas la suggestion', opts, async () => {
  await saisir('teo');
  await p.getByRole('option', { name: 'teo' }).waitFor();
  await champ().press('Enter');
  await p.getByLabel('Rôle de teo').waitFor();
  assert.equal(await p.getByRole('listbox').count(), 0);
});

test('E-4 : un clic sur « mira » la met dans le champ, le focus y reste, Ajouter ajoute Mira', opts, async () => {
  await saisir('MI');
  const option = p.getByRole('option', { name: 'mira' });
  await option.waitFor();
  await p.screenshot({ path: '/tmp/rv-membres-suggestion-souris.png' });
  await option.click();
  assert.equal(await champ().inputValue(), 'mira');
  assert.equal(await champ().evaluate((e: Element) => e === document.activeElement), true);
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de mira').waitFor();
});

test('E-4 : « te » après l’ajout de Téo, plus de panneau et aucun message', opts, async () => {
  await saisir('te');
  assert.equal(await p.getByRole('listbox').count(), 0);
  assert.equal(await p.getByRole('alert').count(), 0);
});

test('E-4 : appel de suggestion en échec, rien ne s’affiche et le champ libre ajoute', opts, async () => {
  await creerUnivers(p, 'Suggestion en panne');
  await p.getByRole('heading', { name: 'Suggestion en panne', level: 1 }).waitFor();
  await allerMembres(p);
  await p.route('**/comptes?q=*', (r: Any) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"panne"}' }));
  const rep = p.waitForResponse((r: Any) => r.url().includes('/comptes?q=') && r.status() === 500);
  await champ().fill('mi');
  await rep;
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  assert.equal(await p.getByRole('alert').count(), 0);
  await champ().fill('mira');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de mira').waitFor();
  await p.unroute('**/comptes?q=*');
});
