// ecrans: sons
// Black-box tests of kanevas-sons-classement-ecrans, written from its exit criterion and docs/ecrans.md « E-31 », « E-32 ».
// Real server in stub mode + real Chromium. The effects (rights, 409, 413, filters) are proved by src/routes/sons-classement-revue.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import Database from 'better-sqlite3';
import { type Any, ajouterMembre, allerMembres, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer, texte } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let dossier = '';
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichier = (name: string, buffer: Buffer) => ({ name, mimeType: 'audio/ogg', buffer });
const son = (page: Any, cle: string) =>
  page.evaluate(async ([u, c]: string[]) => (await fetch(`/api/univers/${u}/sons/${c}`)).json(), [uid, cle]);

before(async () => {
  if (skipBrowser) return;
  dossier = mkdtempSync(join(tmpdir(), 'sons-classement-e2e-'));
  srv = await startServer({ DB_PATH: join(dossier, 'k.db') });
  // The stub world has the categories without values: two in « Émotion » for the screens.
  const db = new Database(join(dossier, 'k.db'));
  const emo = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").get() as { id: number };
  db.prepare('INSERT OR IGNORE INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1), (?, ?, 2)').run(emo.id, 'Calme', emo.id, 'Tendu');
  db.close();
  browser = await launch();
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(antor, 'Brume');
  await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
  uid = new URL(antor.url()).pathname.split('/').pop()!;
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea');
  await antor.getByText('lea', { exact: true }).first().waitFor();
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('MJ : règle type, étiquette, description, coche « Écouté », puis remplace le fichier (« Écouté » revient décoché)', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await antor.locator('input[type=file]').setInputFiles(fichier('Orage lointain.ogg', audio(16 * 1024, 1)));
  await antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Orage lointain') }) }).getByText('non écouté').waitFor();
  await antor.locator('input[type=file]').setInputFiles(fichier('Vent doux.ogg', audio(16 * 1024, 2)));
  await antor.getByRole('link', { name: rxExact('Vent doux') }).waitFor();

  await antor.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await antor.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  const cle = new URL(antor.url()).pathname.split('/').pop()!;

  await antor.getByLabel('Type').selectOption('bruitage');
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).type === 'bruitage', [uid, cle]);

  await antor.getByRole('group', { name: 'Émotion' }).getByRole('button', { name: rxExact('Tendu') }).click();
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).etiquettes['Émotion']?.[0] === 'Tendu', [uid, cle]);

  await antor.getByLabel(rx('Description')).fill('Sous la tempête');
  await antor.getByLabel(rx('Description')).blur();
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).description === 'Sous la tempête', [uid, cle]);

  await antor.getByRole('switch', { name: rx('Écouté') }).click();
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).ecoute === true, [uid, cle]);
  await antor.screenshot({ path: '/tmp/rev/e32-mj.png' });

  const avant = await son(antor, cle);
  assert.equal(avant.ecoute, true);
  await antor.locator('input[aria-label="Fichier de remplacement"]').setInputFiles(fichier('Nouveau.ogg', audio(20 * 1024, 9)));
  await antor.getByText('Fichier remplacé').waitFor();
  const apres = await son(antor, cle);
  assert.equal(apres.ecoute, false);
  assert.equal(apres.description, 'Sous la tempête');
  assert.notEqual(apres.taille, avant.taille);
  assert.equal(await antor.getByRole('switch', { name: rx('Écouté') }).getAttribute('aria-checked'), 'false');

  // Same bytes again: nothing changes, and it is said.
  await antor.locator('input[aria-label="Fichier de remplacement"]').setInputFiles(fichier('Nouveau.ogg', audio(20 * 1024, 9)));
  await antor.getByText(rx('Même fichier : rien n’a changé')).waitFor();

  // Refused: not an audio file.
  await antor.locator('input[aria-label="Fichier de remplacement"]').setInputFiles({ name: 'x.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('pas du son') });
  await antor.getByText(rx('Ce fichier n’est pas un son reconnu')).waitFor();
  assert.equal((await son(antor, cle)).taille, apres.taille);
});

test('MJ : change la clé (prise : « Cette clé est déjà prise »), puis une clé libre suit l’adresse', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('link', { name: rxExact('Vent doux') }).click();
  await antor.getByRole('heading', { name: 'Vent doux', level: 1 }).waitFor();
  const cle = new URL(antor.url()).pathname.split('/').pop()!;
  const autre = await antor.evaluate(async (u: string) => (await (await fetch(`/api/univers/${u}/sons`)).json()).sons.map((s: Any) => s.cle), uid);
  const prise = autre.find((c: string) => c !== cle);
  await antor.getByLabel(/^Clé/).fill(prise);
  await antor.getByLabel(/^Clé/).blur();
  await antor.getByText('Cette clé est déjà prise').waitFor();
  assert.equal((await son(antor, cle)).cle, cle);

  await antor.getByLabel(/^Clé/).fill('vent-neuf');
  await antor.getByLabel(/^Clé/).blur();
  await antor.waitForURL(/\/sons\/vent-neuf$/);
  assert.equal((await son(antor, 'vent-neuf')).nom, 'Vent doux');
});

test('MJ : étiquettes propres et Notes (bloc MJ) ; la liste trouve « sans étiquette dans Émotion » et « Non écouté »', opts, async () => {
  await antor.goto(`/univers/${uid}/sons/vent-neuf`);
  await antor.getByRole('heading', { name: 'Vent doux', level: 1 }).waitFor();
  await antor.getByLabel(/^Notes/).fill('Un **souffle**\n\n:::mj\nSecret du MJ\n:::');
  await antor.getByLabel(/^Notes/).blur();
  await antor.getByLabel('Notes rendues').getByText('souffle').waitFor();
  const s = await son(antor, 'vent-neuf');
  assert.ok(String(s.notesHtml).includes('souffle'));

  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('link', { name: rxExact('Vent doux') }).waitFor();
  await antor.getByRole('button', { name: /^Étiquettes$/ }).click();
  await antor.getByRole('menuitem', { name: rxExact('sans étiquette') }).nth(1).click().catch(() => {});
  const u = new URL(antor.url());
  assert.ok(u.searchParams.get('sans') === 'Émotion' || u.searchParams.get('sans')?.includes('Émotion'), u.search);
  // « Orage lointain » carries « Tendu » in Émotion: out; « Vent doux » has none: in.
  await antor.getByRole('link', { name: rxExact('Orage lointain') }).waitFor({ state: 'detached' });
  assert.equal(await antor.getByRole('link', { name: rxExact('Vent doux') }).count(), 1);
  await antor.screenshot({ path: '/tmp/rev/e31-sans.png' });

  // « Vent doux » is heard: « Non écouté » keeps only « Orage lointain » (its file was replaced, so it is not heard any more).
  await antor.goto(`/univers/${uid}/sons/vent-neuf`);
  await antor.getByRole('switch', { name: /Écouté/ }).click();
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).ecoute === true, [uid, 'vent-neuf']);
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('button', { name: rxExact('Non écouté') }).click();
  await antor.getByRole('link', { name: rxExact('Vent doux') }).waitFor({ state: 'detached' });
  assert.equal(await antor.getByRole('link', { name: rxExact('Orage lointain') }).count(), 1);
  assert.equal(new URL(antor.url()).searchParams.get('nonecoute'), '1');

  // Phone width: a row carrying several long own labels wraps inside the viewport, no sideways scroll.
  const patch = await antor.evaluate(async ([u, c]: string[]) => {
    const v = (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).version;
    return (await fetch(`/api/univers/${u}/sons/${c}/bibliotheque`, {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version: v, etiquettesPropres: ['Taverne enfumée', 'Forêt profonde', 'Marché animé', 'Cathédrale vide', 'Port de nuit'] }),
    })).status;
  }, [uid, 'vent-neuf']);
  assert.equal(patch, 200);
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('link', { name: rxExact('Vent doux') }).waitFor();
  const debord = await antor.evaluate(() => {
    const l = document.querySelector('.ligne-son-pastilles')!.getBoundingClientRect();
    const racine = document.documentElement;
    return { defilement: racine.scrollWidth - racine.clientWidth, droite: l.right, largeur: racine.clientWidth };
  });
  assert.ok(debord.defilement <= 0, JSON.stringify(debord));
  assert.ok(debord.droite <= debord.largeur, JSON.stringify(debord));
  await antor.screenshot({ path: '/tmp/rev/e31-390.png' });
  await antor.setViewportSize({ width: 1280, height: 720 });
});

test('joueuse : fiche ouverte en lecture, sans Clé, Écouté, Privé, remplacement ni bloc MJ des Notes ; la liste sans « Non écouté »', opts, async () => {
  await antor.goto(`/univers/${uid}/sons/vent-neuf`);
  await antor.getByRole('switch', { name: rx('Ouvert aux joueurs') }).click();
  await antor.waitForFunction(async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).visibilite === 'joueurs', [uid, 'vent-neuf']);

  await lea.goto(`/univers/${uid}/sons/vent-neuf`);
  await lea.getByRole('heading', { name: 'Vent doux', level: 1 }).waitFor();
  await lea.getByText('souffle').waitFor();
  const t = await texte(lea);
  assert.ok(!t.includes('Secret du MJ'), t);
  assert.ok(!/Clé|Écouté|Privé|Remplacer le fichier|Retirer/.test(t), t);
  assert.equal(await lea.locator('input').count(), 0);
  const api = await son(lea, 'vent-neuf');
  assert.ok(!JSON.stringify(api).includes('Secret du MJ'));
  await lea.screenshot({ path: '/tmp/rev/e32-joueuse.png' });

  await lea.goto(`/univers/${uid}/sons`);
  await lea.getByRole('link', { name: rxExact('Vent doux') }).waitFor();
  assert.equal(await lea.getByRole('button', { name: rxExact('Non écouté') }).count(), 0);
  assert.equal(await lea.getByRole('button', { name: rx('Étiquettes propres') }).count(), 0);
  assert.ok(!(await texte(lea)).includes('non écouté'));
});
