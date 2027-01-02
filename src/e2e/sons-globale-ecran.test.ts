// ecrans: sons-globale, sons
// temoin: sons-globale, sons
// Black-box tests of kanevas-sons-globale-ecrans, written from its exit criterion and docs/ecrans.md « E-33 », « E-32 ».
// Real server in stub mode + real Chromium. The effects (visibility, import, 404) are proved by src/routes/sons-globale-routes-revue.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import Database from 'better-sqlite3';
import { type Any, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer, texte } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let dossier = '';
let browser: Any;
let antor: Any;
let mira: Any;
let lea: Any;
let lame = 0;
let essai = 0;
let cleOrage = '';
let cleSecret = '';

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

/** The precondition goes through the door, as the deposit of E-31 would. */
async function deposer(page: Any, univers: number, nom: string, graine: number): Promise<{ cle: string; version: number }> {
  return page.evaluate(
    async ([u, n, g]: [number, string, number]) => {
      const b = new Uint8Array(4096).fill(g);
      b.set([0x4f, 0x67, 0x67, 0x53]);
      const r = await fetch(`/api/univers/${u}/sons?nom=${encodeURIComponent(n)}&type=fond`, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: b,
      });
      return r.json();
    },
    [univers, nom, graine],
  );
}
const patch = (page: Any, url: string, corps: object) =>
  page.evaluate(
    async ([u, c]: [string, object]) => (await fetch(u, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) })).status,
    [url, corps] as [string, object],
  );

before(async () => {
  if (skipBrowser) return;
  dossier = mkdtempSync(join(tmpdir(), 'sons-globale-e2e-'));
  srv = await startServer({ DB_PATH: join(dossier, 'k.db') });
  const db = new Database(join(dossier, 'k.db'));
  const emo = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").get() as { id: number };
  db.prepare('INSERT OR IGNORE INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1)').run(emo.id, 'Calme');
  db.close();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  mira = (await connecte(browser, srv.base, 'Mira')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  const idDe = async (page: Any, nom: string) => {
    await creerUnivers(page, nom);
    await page.getByRole('heading', { name: nom, level: 1 }).waitFor();
    return Number(new URL(page.url()).pathname.split('/').pop());
  };
  lame = await idDe(antor, 'Brume');
  essai = await idDe(antor, 'Marais');
  await idDe(mira, 'Landes');
  const o = await deposer(antor, lame, 'Orage lointain', 1);
  cleOrage = o.cle;
  assert.equal(await patch(antor, `/api/sons/${o.cle}`, { version: o.version, etiquettes: { Émotion: ['Calme'] } }), 200);
  const s = await deposer(antor, lame, 'Secret de Lame', 2);
  cleSecret = s.cle;
  assert.equal(await patch(antor, `/api/univers/${lame}/sons/${s.cle}`, { version: s.version, prive: true }), 200);
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('E-33 : le MJ ouvre « Sonothèque » depuis la barre, trouve le son par étiquette, l’écoute, l’importe, ouvre-le et y ajoute ses Notes', opts, async () => {
  await antor.goto('/');
  await antor.getByRole('link', { name: rxExact('Sonothèque') }).click();
  await antor.getByRole('heading', { name: 'Sonothèque', level: 1 }).waitFor();
  assert.ok(new URL(antor.url()).pathname === '/sons');
  const orage = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Orage lointain') }) });
  await orage.waitFor();
  const secret = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Secret de Lame') }) });
  await secret.waitFor();
  assert.ok((await secret.innerText()).includes('Privé'));
  assert.ok(!(await orage.innerText()).includes('Privé'));
  assert.ok((await orage.innerText()).includes('Déjà dans Brume'));
  await antor.screenshot({ path: '/tmp/e33-liste.png' });

  // Search by a generic tag: only the tagged sound remains.
  await antor.getByRole('button', { name: rx('Étiquettes') }).click();
  await antor.getByRole('menuitem', { name: rxExact('Calme') }).click();
  await antor.getByRole('link', { name: rxExact('Secret de Lame') }).waitFor({ state: 'detached' });
  assert.ok(await antor.getByRole('link', { name: rxExact('Orage lointain') }).count());
  await antor.getByRole('button', { name: rxExact('Effacer les filtres') }).click();
  await antor.getByRole('link', { name: rxExact('Secret de Lame') }).waitFor();

  // Hear before any import.
  await orage.getByRole('button', { name: rx('Écouter Orage lointain') }).click();
  await antor.getByRole('button', { name: rx('Arrêter Orage lointain') }).first().waitFor();

  await orage.getByRole('button', { name: rx('Importer Orage lointain dans') }).click();
  const d = antor.getByRole('dialog');
  await d.waitFor();
  assert.ok((await d.innerText()).includes('Déjà dans cette bibliothèque'));
  assert.equal(await d.getByRole('switch', { name: rx('Ouvert aux joueurs') }).getAttribute('aria-checked'), 'false');
  await antor.screenshot({ path: '/tmp/e33-dialogue.png' });
  // Brume holds it already: the only free library, Marais, is the one chosen.
  assert.ok(await d.getByRole('radio', { name: rx('Marais') }).isChecked());
  await d.getByRole('button', { name: rxExact('Importer') }).click();
  await antor.getByText(rx('Orage lointain importé dans Marais')).waitFor();
  await antor.screenshot({ path: '/tmp/e33-toast.png' });
  await antor.getByRole('link', { name: rxExact('Ouvrir') }).click();
  await antor.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  assert.ok(/^\/univers\/[^/]+\/sons\/[^/]+$/.test(new URL(antor.url()).pathname), antor.url());
  await antor.getByRole('textbox', { name: rx('Notes') }).fill('Jouer à la tombée du jour.');
  await antor.getByRole('textbox', { name: rx('Notes') }).blur();
  await antor.waitForFunction(
    async ([u, c]: [number, string]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).notes === 'Jouer à la tombée du jour.',
    [essai, cleOrage],
  );
});

test('E-33 : un MJ d’un autre univers ne voit pas le son privé ; E-32 de /sons : « Privé » en texte, « Son introuvable » identique', opts, async () => {
  await mira.goto('/sons');
  await mira.getByRole('heading', { name: 'Sonothèque', level: 1 }).waitFor();
  await mira.getByRole('link', { name: rxExact('Orage lointain') }).waitFor();
  assert.equal(await mira.getByRole('link', { name: rxExact('Secret de Lame') }).count(), 0);
  assert.ok(!(await texte(mira)).includes('Secret de Lame'));
  // Not held by any of her libraries: she may not import into Lame, and the line says nothing of it.
  await mira.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await mira.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  assert.equal(await mira.getByRole('switch', { name: rx('Privé') }).count(), 0);
  assert.ok(await mira.getByRole('button', { name: rx('Importer dans') }).count());
  assert.equal(await mira.getByRole('textbox', { name: rx('Notes') }).count(), 0);
  await mira.screenshot({ path: '/tmp/e32-globale-texte.png' });

  await mira.goto(`/sons/${cleSecret}`);
  await mira.getByRole('heading', { name: 'Son introuvable' }).waitFor();
  const privee = await texte(mira);
  await mira.goto('/sons/inconnu-xyz');
  await mira.getByRole('heading', { name: 'Son introuvable' }).waitFor();
  assert.equal((await texte(mira)).replace(/inconnu-xyz/g, ''), privee.replace(new RegExp(cleSecret, 'g'), ''));
  await mira.screenshot({ path: '/tmp/e32-introuvable.png' });

  // The holder sees « Privé » as a switch.
  await antor.goto(`/sons/${cleSecret}`);
  await antor.getByRole('heading', { name: 'Secret de Lame', level: 1 }).waitFor();
  assert.ok(await antor.getByRole('switch', { name: rx('Privé') }).count());
  assert.ok(await antor.getByRole('button', { name: rx('Importer dans') }).count());
  await antor.screenshot({ path: '/tmp/e32-globale-interrupteur.png' });
});

test('joueur (MJ nulle part) : pas d’entrée « Sonothèque », /sons et /sons/:cle répondent « Page introuvable. »', opts, async () => {
  await lea.goto('/');
  await lea.getByRole('link', { name: rxExact('Mes univers') }).first().waitFor();
  assert.equal(await lea.getByRole('link', { name: rxExact('Sonothèque') }).count(), 0);
  await lea.goto('/sons');
  await lea.getByText(rx('Page introuvable.')).waitFor();
  assert.ok(!(await texte(lea)).includes('Orage lointain'));
  await lea.goto(`/sons/${cleOrage}`);
  await lea.getByText(rx('Page introuvable.')).waitFor();
  assert.equal(await lea.getByRole('heading', { name: 'Son introuvable' }).count(), 0);
  await lea.screenshot({ path: '/tmp/e33-joueur.png' });
});

test('E-33 à 390 px : la liste tient sur une colonne et « Importer dans… » reste sur la ligne', opts, async () => {
  await deposer(antor, lame, 'Chant très long des marais brumeux au crépuscule', 3);
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto('/sons');
  await antor.getByRole('heading', { name: 'Sonothèque', level: 1 }).waitFor();
  const b = antor.getByRole('button', { name: rx('Importer Orage lointain dans') });
  await b.waitFor();
  const box = await b.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
  assert.ok(await antor.evaluate(() => document.documentElement.scrollWidth <= 390));
  const droites = await antor.getByRole('button', { name: /^Importer .* dans/ }).evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().right)));
  assert.ok(droites.length >= 2, JSON.stringify(droites));
  assert.equal(new Set(droites).size, 1, `bouton « Importer dans… » à droite de chaque rangée : ${JSON.stringify(droites)}`);
  await antor.screenshot({ path: '/tmp/e33-390.png' });
  await antor.setViewportSize({ width: 1280, height: 800 });
});
