// ecrans: membres
// AD-connexion-7, E-4 : le MJ tape « Zo », choisit « Zoé » (le nom affiché d'un compte), « Ajouter » : « Zoé » est listée Joueur.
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
  const zoe = await connecte(browser, srv.base, 'Léa');
  const r = await zoe.ctx.request.patch('/api/moi', { data: { pseudo: 'Zoé' } });
  assert.equal(r.status(), 200);
  p = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(p, 'Nom affiché');
  await p.getByRole('heading', { name: 'Nom affiché', level: 1 }).waitFor();
  await allerMembres(p);
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-4 : « Zo » propose « Zoé », la choisir puis « Ajouter » liste « Zoé » Joueur ; le texte d’aide est affiché', opts, async () => {
  assert.ok(await p.getByText('Identifiant, adresse email ou nom affiché.').isVisible());
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('Zo');
  const option = p.getByRole('option', { name: 'Zoé' });
  await option.waitFor();
  assert.equal(await p.getByRole('option', { name: 'lea' }).count(), 0);
  await option.click();
  assert.equal(await champ.inputValue(), 'Zoé');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de Zoé').waitFor();
  assert.match(await p.getByLabel('Rôle de Zoé').evaluate((e: Any) => e.value ?? e.textContent), /joueur/i);
  await attendre(p);
});
