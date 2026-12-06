// ecrans: systeme, systeme-membres
// B-156 / B-121, P-42 (3, 4), E-15 : écrit depuis le besoin. Système Zeta dont mira est la seule MJ ; lea et teo existent sans rôle.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, rxExact, startServer } from './harnais.test.js';

const opts = { timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let admin: Any;
let mira: Any;
let sid = 0;

before(async () => {
  srv = await startServer();
  browser = await launch();
  const antor = await connecte(browser, srv.base, 'Antor');
  await connecte(browser, srv.base, 'Léa');
  mira = await connecte(browser, srv.base, 'Mira');
  const adm = await connecte(browser, srv.base, 'Admin');
  admin = adm.page;
  const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Lame', description: '' } });
  assert.equal(u.status(), 201);
  const uid = ((await u.json()) as { id: number }).id;
  const s = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Zeta' } });
  assert.equal(s.status(), 201);
  sid = ((await s.json()) as { id: number }).id;
  const mjs = (await (await adm.ctx.request.get(`/api/instance/systemes/${sid}/membres`)).json()) as { compteId: number }[];
  for (const m of mjs) await adm.ctx.request.delete(`/api/instance/systemes/${sid}/membres/${m.compteId}`);
  const ajout = await adm.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } });
  assert.equal(ajout.status(), 201);
  await admin.goto(`/systemes/${sid}/membres`);
  await champ().waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

const champ = () => admin.getByRole('combobox', { name: 'Identifiant du compte' });
const liste = () => admin.getByRole('listbox', { name: 'Comptes proposés' });

test('E-15 : « mi » ne propose rien (mira est déjà MJ), aucun panneau ni message', opts, async () => {
  const rep = admin.waitForResponse((r: Any) => r.url().includes(`/api/instance/systemes/${sid}/comptes`) && r.url().includes('q=mi'));
  await champ().fill('mi');
  assert.equal((await rep).status(), 200);
  await attendre(admin);
  assert.equal(await admin.getByRole('listbox').count(), 0);
  await champ().fill('');
});

test('E-15 : un identifiant complet inconnu est refusé par « Ajouter » sans rien créer', opts, async () => {
  await champ().fill('nadia');
  await attendre(admin);
  assert.equal(await admin.getByRole('listbox').count(), 0);
  await admin.getByRole('button', { name: rxExact('Ajouter') }).click();
  await admin.getByText('Aucun compte ne porte cet identifiant.').waitFor();
  await champ().fill('');
});

test('E-15 : « le » propose lea seule sans ligne active, la cliquer remplit le champ sans rien ajouter, « Ajouter » la désigne MJ et « le » ne la propose plus', opts, async () => {
  await champ().fill('le');
  await liste().waitFor();
  const options = liste().getByRole('option');
  assert.equal(await options.count(), 1);
  assert.equal((await options.first().innerText()).trim(), 'lea');
  assert.notEqual(await options.first().getAttribute('aria-selected'), 'true');
  await admin.screenshot({ path: '/tmp/rv-e15-suggestion.png' });
  await options.first().click();
  assert.equal(await champ().inputValue(), 'lea');
  const avant = (await (await admin.request.get(`/api/instance/systemes/${sid}/membres`)).json()) as { username: string }[];
  assert.deepEqual(avant.map((m) => m.username), ['mira']);
  const rep = admin.waitForResponse((r: Any) => r.url().includes(`/api/instance/systemes/${sid}/membres`) && r.request().method() === 'POST');
  await admin.getByRole('button', { name: rxExact('Ajouter') }).click();
  assert.equal((await rep).status(), 201);
  await admin.getByText('lea').first().waitFor();
  const apres = (await (await admin.request.get(`/api/instance/systemes/${sid}/membres`)).json()) as { username: string }[];
  assert.deepEqual(apres.map((m) => m.username).sort(), ['lea', 'mira']);
  const rep2 = admin.waitForResponse((r: Any) => r.url().includes(`/api/instance/systemes/${sid}/comptes`) && r.url().includes('q=le'));
  await champ().fill('le');
  assert.equal((await rep2).status(), 200);
  await attendre(admin);
  assert.equal(await admin.getByRole('listbox').count(), 0);
});

test('E-15 : mira, MJ du système mais non admin, n’a pas le champ et la route des suggestions lui répond 404', opts, async () => {
  await mira.page.goto(`/systemes/${sid}/membres`);
  await attendre(mira.page);
  assert.equal(await mira.page.getByRole('combobox', { name: 'Identifiant du compte' }).count(), 0);
  const rep = await mira.ctx.request.get(`/api/instance/systemes/${sid}/comptes?q=te`);
  assert.equal(rep.status(), 404);
});
