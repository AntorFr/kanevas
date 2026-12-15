// ecrans: administration
// B-121, P-30 (2 et 4) : sur E-5 le champ « Identifiant du compte » propose les comptes de l'instance ; la saisie reste libre.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let p: Any;
let lame = 0;
let landes = 0;

async function creer(ctx: Any, nom: string): Promise<number> {
  const rep = await ctx.request.post('/api/univers', { data: { nom, description: '' } });
  assert.equal(rep.status(), 201);
  return ((await rep.json()) as { id: number }).id;
}

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  const antor = await connecte(browser, srv.base, 'Antor');
  await connecte(browser, srv.base, 'Léa');
  await connecte(browser, srv.base, 'Teo');
  lame = await creer(antor.ctx, "Lame d'Ébène");
  landes = await creer(antor.ctx, 'Les Landes grises');
  const rep = await antor.ctx.request.post(`/api/univers/${lame}/membres`, { data: { username: 'lea', role: 'joueur' } });
  assert.equal(rep.status(), 201);
  p = (await connecte(browser, srv.base, 'Admin')).page;
  await p.goto(`/administration/univers/${lame}`);
  await p.getByText('2 membres').waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

const champ = () => p.getByRole('combobox', { name: 'Identifiant du compte' });

test('E-5 : « le » ne propose rien (lea est déjà membre de Lame d’Ébène)', opts, async () => {
  await champ().fill('le');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  await champ().fill('');
});

test('E-5 : un identifiant jamais connecté est refusé sans rien créer', opts, async () => {
  await champ().fill('nadia');
  await attendre(p);
  assert.equal(await p.getByRole('listbox').count(), 0);
  await p.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByRole('alert').filter({ hasText: "Ce compte ne s'est jamais connecté." }).waitFor();
  await p.getByText('2 membres').waitFor();
  assert.equal(await p.getByText('nadia', { exact: true }).count(), 0);
  await champ().fill('');
});

test('E-5 : changer d’univers ferme le panneau et garde le texte tapé', opts, async () => {
  await champ().fill('te');
  await p.getByRole('option', { name: 'teo' }).waitFor();
  await p.getByRole('link', { name: /Les Landes grises/ }).first().click();
  await p.getByText('Aucun membre').or(p.getByText(/\d+ membres?/)).first().waitFor();
  await champ().waitFor();
  assert.equal(await p.getByRole('listbox').count(), 0);
  assert.equal(await champ().inputValue(), 'te');
});

test('E-5 : « te » propose teo, ↓ puis Entrée le met dans le champ, Ajouter ajoute Téo', opts, async () => {
  await p.goto(`/administration/univers/${lame}`);
  await p.getByText('2 membres').waitFor();
  await champ().fill('te');
  await p.getByRole('option', { name: 'teo' }).waitFor();
  await p.screenshot({ path: '/tmp/rv-administration-suggestion.png' });
  await champ().press('ArrowDown');
  await champ().press('Enter');
  assert.equal(await champ().inputValue(), 'teo');
  await p.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de teo').waitFor();
  await p.getByText('3 membres').waitFor();
});

test('E-5 à 390 px : le panneau ouvert ne recouvre pas « Ajouter »', opts, async () => {
  await p.setViewportSize({ width: 390, height: 800 });
  await p.goto(`/administration/univers/${landes}`);
  await champ().waitFor();
  await champ().fill('te');
  await p.getByRole('option', { name: 'teo' }).waitFor();
  const bouton = p.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') });
  await bouton.waitFor();
  const b = await bouton.boundingBox();
  const l = await p.getByRole('listbox').boundingBox();
  assert.ok(b && l);
  const recouvre = b.x < l.x + l.width && l.x < b.x + b.width && b.y < l.y + l.height && l.y < b.y + b.height;
  assert.equal(recouvre, false, `« Ajouter » ${JSON.stringify(b)} recouvert par le panneau ${JSON.stringify(l)}`);
  const el = await bouton.evaluate((n: Element) => {
    const r = n.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n || n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  assert.equal(el, true);
  await p.setViewportSize({ width: 1280, height: 800 });
});
