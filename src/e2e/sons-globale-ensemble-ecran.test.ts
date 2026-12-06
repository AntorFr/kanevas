// ecrans: sons-globale, sons
// Ensemble screen tests of kanevas-sons-globale, written from docs/ecrans.md « E-33 » and the card without reading the diff.
// Real server in stub mode + real Chromium. The effects are proved by src/routes/sons-globale-ensemble.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { type Any, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer, texte } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let dossier = '';
let browser: Any;
let antor: Any;
let mira: Any;
let lame = 0;

before(async () => {
  if (skipBrowser) return;
  dossier = mkdtempSync(join(tmpdir(), 'sons-globale-ensemble-e2e-'));
  srv = await startServer({ DB_PATH: join(dossier, 'k.db') });
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  mira = (await connecte(browser, srv.base, 'Mira')).page;
  await creerUnivers(antor, 'Brume');
  await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
  lame = Number(new URL(antor.url()).pathname.split('/').pop());
  await creerUnivers(mira, 'Landes');
  await mira.getByRole('heading', { name: 'Landes', level: 1 }).waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('E-33 vide : la bibliothèque globale sans son dit « Aucun son dans la bibliothèque globale. » et n’offre pas de dépôt', opts, async () => {
  await antor.goto('/sons');
  await antor.getByRole('heading', { name: 'Sonothèque', level: 1 }).waitFor();
  await antor.getByText(rx('Aucun son dans la bibliothèque globale.')).waitFor();
  assert.equal(await antor.getByRole('button', { name: rx('Ajouter un son') }).count(), 0);
  await antor.screenshot({ path: '/tmp/e33-ensemble-vide.png' });
});

test('E-33 recherche : « Chercher un son » trouve par la description et pas par les Notes, « Importer » ajoute « Déjà dans » à la ligne', opts, async () => {
  const depot = await antor.evaluate(async (u: number) => {
    const b = new Uint8Array(4096).fill(3);
    b.set([0x4f, 0x67, 0x67, 0x53]);
    const r = await fetch(`/api/univers/${u}/sons?nom=Orage&type=fond`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: b });
    return r.json();
  }, lame);
  const st = await antor.evaluate(
    async ([u, c, v]: [number, string, number]) => {
      const a = await fetch(`/api/sons/${c}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: v, description: 'Tonnerre lointain' }) });
      const b = await fetch(`/api/univers/${u}/sons/${c}/bibliotheque`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ notes: 'Grimoire interdit' }) });
      return [a.status, b.status];
    },
    [lame, depot.cle, depot.version],
  );
  assert.deepEqual(st, [200, 200]);

  await mira.goto('/sons');
  await mira.getByRole('link', { name: rxExact('Orage') }).waitFor();
  const champ = mira.getByRole('searchbox', { name: rx('Chercher un son') }).or(mira.getByRole('textbox', { name: rx('Chercher un son') }));
  await champ.fill('Tonnerre');
  await mira.getByRole('link', { name: rxExact('Orage') }).waitFor();
  await champ.fill('Grimoire');
  await mira.getByRole('link', { name: rxExact('Orage') }).waitFor({ state: 'detached' });
  assert.ok(!(await texte(mira)).includes('Grimoire interdit'));
  await mira.screenshot({ path: '/tmp/e33-ensemble-recherche.png' });

  await champ.fill('Tonnerre');
  const ligne = mira.locator('li').filter({ has: mira.getByRole('link', { name: rxExact('Orage') }) });
  await ligne.waitFor();
  assert.ok(!(await ligne.innerText()).includes('Déjà dans'));
  await ligne.getByRole('button', { name: rx('Importer Orage dans') }).click();
  const d = mira.getByRole('dialog');
  await d.waitFor();
  assert.ok(await d.getByRole('radio', { name: rx('Landes') }).isChecked());
  await d.getByRole('button', { name: rxExact('Importer') }).click();
  await mira.getByText(rx('Orage importé dans Landes')).waitFor();
  await ligne.getByText(rx('Déjà dans Landes')).waitFor();
  assert.ok(!(await ligne.innerText()).includes('Brume'));
  await mira.screenshot({ path: '/tmp/e33-ensemble-importe.png' });
});
