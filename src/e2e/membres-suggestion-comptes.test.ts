// ecrans: membres
// B-121, P-30 : sur E-4 le champ « Identifiant du compte » propose les comptes au clavier ; la saisie reste libre.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let p: Any;

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  await connecte(browser, srv.base, 'Léa');
  await connecte(browser, srv.base, 'Téo');
  p = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(p, 'Suggestion comptes');
  await p.getByRole('heading', { name: 'Suggestion comptes', level: 1 }).waitFor();
  await allerMembres(p);
  await p.getByLabel('Identifiant du compte').fill('lea');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de lea').waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-4 : « te » propose teo, ↓ puis Entrée le met dans le champ, Ajouter ajoute Téo', opts, async () => {
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('te');
  const option = p.getByRole('option', { name: 'teo' });
  await option.waitFor();
  await p.screenshot({ path: '/tmp/rv-membres-suggestion.png' });
  await champ.press('ArrowDown');
  await champ.press('Enter');
  assert.equal(await champ.inputValue(), 'teo');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de teo').waitFor();
  await attendre(p);
});

test('E-4 : « le » ne propose rien (lea est déjà membre)', opts, async () => {
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('le');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
});

test('E-4 : « zz » ne propose rien et Ajouter répond que le compte ne s’est jamais connecté', opts, async () => {
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('zz');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByRole('alert').filter({ hasText: 'Ce compte ne s\'est jamais connecté.' }).waitFor();
});
