// ecrans: administration
// B-121, P-42 (2 et 4), E-5 : écrit depuis le besoin. Admin sans rôle dans Lame d'Ébène (antor, lea), teo et mira sans univers.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, rxExact, startServer } from './harnais.test.js';

const opts = { timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let admin: Any;
let lea: Any;
let lame = 0;

before(async () => {
  srv = await startServer();
  browser = await launch();
  const antor = await connecte(browser, srv.base, 'Antor');
  await connecte(browser, srv.base, 'Teo');
  await connecte(browser, srv.base, 'Mira');
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  const rep = await antor.ctx.request.post('/api/univers', { data: { nom: "Lame d'Ébène", description: '' } });
  assert.equal(rep.status(), 201);
  lame = ((await rep.json()) as { id: number }).id;
  const ajout = await antor.ctx.request.post(`/api/univers/${lame}/membres`, { data: { username: 'lea', role: 'joueur' } });
  assert.equal(ajout.status(), 201);
  admin = (await connecte(browser, srv.base, 'Admin')).page;
  await admin.goto(`/administration/univers/${lame}`);
  await admin.getByText('2 membres').waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

const champ = () => admin.getByRole('combobox', { name: 'Identifiant du compte' });

test('E-5 : « te » propose teo seul, aucune ligne active à l’ouverture, Échap ferme le panneau et garde le texte', opts, async () => {
  await champ().fill('te');
  const liste = admin.getByRole('listbox', { name: 'Comptes proposés' });
  await liste.waitFor();
  const options = liste.getByRole('option');
  assert.equal(await options.count(), 1);
  assert.equal((await options.first().innerText()).trim(), 'teo');
  assert.notEqual(await options.first().getAttribute('aria-selected'), 'true');
  await admin.screenshot({ path: '/tmp/rv-admin-suggestion.png' });
  await champ().press('Escape');
  await liste.waitFor({ state: 'detached' });
  assert.equal(await champ().inputValue(), 'te');
  await champ().fill('');
});

test('E-5 : une saisie sans compte correspondant ne propose rien et « Ajouter » la refuse', opts, async () => {
  await champ().fill('nadia');
  await attendre(admin);
  assert.equal(await admin.getByRole('listbox').count(), 0);
  await admin.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') }).click();
  await admin.getByRole('alert').filter({ hasText: 'Ce compte ne s\'est jamais connecté.' }).waitFor();
  assert.equal(await admin.getByText('2 membres').count(), 1);
  await champ().fill('');
});

test('E-5 : « te », ↓ puis Entrée remplit le champ avec teo, « Ajouter » ajoute Téo et « te » ne le propose plus', opts, async () => {
  await champ().fill('te');
  await admin.getByRole('option', { name: 'teo' }).waitFor();
  await champ().press('ArrowDown');
  await champ().press('Enter');
  assert.equal(await champ().inputValue(), 'teo');
  await admin.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') }).click();
  await admin.getByText('3 membres').waitFor();
  await admin.getByLabel('Rôle de teo').waitFor();
  await champ().fill('te');
  await attendre(admin);
  assert.equal(await admin.getByRole('listbox').count(), 0);
});

test('E-5 : une joueuse qui ouvre l’administration lit « Page introuvable. » et n’a pas le champ', opts, async () => {
  await lea.goto(`/administration/univers/${lame}`);
  await lea.getByText('Page introuvable.').waitFor();
  assert.equal(await lea.getByRole('combobox', { name: 'Identifiant du compte' }).count(), 0);
});
