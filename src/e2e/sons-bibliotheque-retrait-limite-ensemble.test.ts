// ecrans: sons
// Ensemble screen tests of kanevas-sons-bibliotheque, from docs/ecrans.md « Slice kanevas-sons-bibliotheque — precisions »: E-31 over-limit alert, E-32 removal.
// The effects (413, removal, bytes kept) are proved by src/routes/sons-bibliotheque-ensemble.test.ts; here only what the user sees.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let admin: Any;
let uid = '';

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichier = (name: string, buffer: Buffer) => ({ name, mimeType: 'audio/ogg', buffer });

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  admin = (await connecte(browser, srv.base, 'admin')).page;
  await creerUnivers(antor, 'Brume');
  await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
  uid = new URL(antor.url()).pathname.split('/').pop()!;
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-31 : un fichier au-dessus de la limite affiche « Fichier trop lourd (limite 1 Mo) » et n’ajoute aucune ligne ; relevée, la limite laisse passer', opts, async () => {
  await admin.goto('/');
  const regle = (mo: number) =>
    admin.evaluate(async (v: number) => (await fetch('/api/instance/reglages', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fichiersMaxMo: v }) })).status, mo);
  assert.equal(await regle(1), 200);

  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const refus = antor.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await antor.locator('input[type=file]').setInputFiles(fichier('Gros.ogg', audio(1024 * 1024 + 1)));
  assert.equal((await refus).status(), 413);
  await antor.getByText(rx('Fichier trop lourd (limite 1 Mo)')).waitFor();
  assert.equal(await antor.locator('li').filter({ hasText: 'Gros' }).count(), 0);
  await antor.screenshot({ path: '/tmp/e31-trop-lourd.png' });

  assert.equal(await regle(3), 200);
  const accepte = antor.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await antor.locator('input[type=file]').setInputFiles(fichier('Gros.ogg', audio(1024 * 1024 + 1)));
  assert.equal((await accepte).status(), 200);
  await antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Gros') }) }).waitFor();
});

test('E-32 : « Retirer de la bibliothèque » demande confirmation, « Annuler » garde le son, « Retirer » ramène à E-31 avec « Son retiré de la bibliothèque »', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('link', { name: rxExact('Gros') }).click();
  await antor.getByRole('heading', { name: 'Gros', level: 1 }).waitFor();
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  await antor.getByText(rx('Retirer Gros de la bibliothèque de cet univers ?')).waitFor();
  await antor.screenshot({ path: '/tmp/e32-retrait-dialogue.png' });

  await antor.getByRole('button', { name: rxExact('Annuler') }).click();
  await antor.getByText(rx('Retirer Gros de la bibliothèque de cet univers ?')).waitFor({ state: 'hidden' });
  assert.ok(await antor.getByRole('heading', { name: 'Gros', level: 1 }).count());

  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const retire = antor.waitForResponse((r: Any) => r.request().method() === 'DELETE' && /\/sons\//.test(r.url()));
  await antor.getByRole('button', { name: rxExact('Retirer') }).click();
  assert.equal((await retire).status(), 204);
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await antor.getByText(rx('Aucun son — Ajouter un son')).waitFor();
  assert.equal(await antor.getByRole('link', { name: rxExact('Gros') }).count(), 0);
  await antor.screenshot({ path: '/tmp/e31-apres-retrait.png' });
});
