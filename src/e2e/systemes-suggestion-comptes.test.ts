// ecrans: systeme, systeme-membres
// B-121, P-30 (3 et 4) : sur E-15 « MJ du système » le champ « Identifiant du compte » propose les comptes de l'instance ; la saisie reste libre.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let admin: Any;
let p: Any;
let sid = 0;

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  const antor = await connecte(browser, srv.base, 'Antor');
  await connecte(browser, srv.base, 'Léa');
  await connecte(browser, srv.base, 'Mira');
  admin = await connecte(browser, srv.base, 'Admin');
  p = admin.page;
  const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
  assert.equal(u.status(), 201);
  const sys = await antor.ctx.request.post(`/api/univers/${((await u.json()) as { id: number }).id}/systeme-nouveau`, { data: { nom: 'Zeta' } });
  assert.equal(sys.status(), 201);
  sid = ((await sys.json()) as { id: number }).id;
  const m = await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } });
  assert.ok(m.status() < 300);
  await p.goto(`/systemes/${sid}/membres`);
  await p.getByRole('button', { name: 'Retirer mira' }).waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

const champ = () => p.getByRole('combobox', { name: 'Identifiant du compte' });
const mjs = async () => ((await (await admin.ctx.request.get(`/api/instance/systemes/${sid}/membres`)).json()) as { username: string }[]).map((m) => m.username);

test('E-15 : « mi » ne propose rien (mira est déjà MJ)', opts, async () => {
  await champ().fill('mi');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  await champ().fill('');
});

test('E-15 : un identifiant complet de compte inconnu est refusé sans rien créer', opts, async () => {
  await champ().fill('nadia');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByRole('alert').filter({ hasText: 'Aucun compte ne porte cet identifiant.' }).waitFor();
  assert.deepEqual(await mjs(), ['mira']);
  await champ().fill('');
});

test('E-15 : « le » propose lea, la cliquer remplit le champ et Ajouter la désigne MJ', opts, async () => {
  await champ().fill('le');
  const option = p.getByRole('option', { name: 'lea' });
  await option.waitFor();
  assert.equal(await p.getByRole('option').count(), 1);
  await p.screenshot({ path: '/tmp/rv-systeme-suggestion.png' });
  await option.click();
  assert.equal(await champ().inputValue(), 'lea');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByRole('button', { name: 'Retirer lea' }).waitFor();
  assert.deepEqual((await mjs()).sort(), ['lea', 'mira']);
});
