// ecrans: sons
// Black-box test of kanevas-sons-systeme-ecrans, written from its exit criterion and docs/ecrans.md « E-31 and E-32 on a system ».
// Real server in stub mode + real Chromium. The effects (rights, `bibliotheque_systeme`, `section_systeme`) are proved by src/routes/sons-systeme-routes-revue.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import Database from 'better-sqlite3';
import { type Any, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let dossier = '';
let browser: Any;
let antor: Any; // GM of the system and of Lame
let mira: Any; // GM of an attached universe, not of the system
let lea: Any; // player of Lame
let admin: Any;
let sid = 0;
let lame = 0;
let umira = 0;

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichier = (name: string, buffer: Buffer) => ({ name, mimeType: 'audio/ogg', buffer });
const api = (page: Any, method: string, url: string, corps?: object) =>
  page.evaluate(
    async ([m, u, c]: [string, string, object | undefined]) => {
      const r = await fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: c ? JSON.stringify(c) : undefined });
      return { status: r.status, corps: r.status === 204 ? null : await r.json().catch(() => null) };
    },
    [method, url, corps] as [string, string, object | undefined],
  );
const idDe = async (page: Any, nom: string) => {
  await creerUnivers(page, nom);
  await page.getByRole('heading', { name: nom, level: 1 }).waitFor();
  return Number(new URL(page.url()).pathname.split('/').pop());
};

before(async () => {
  if (skipBrowser) return;
  dossier = mkdtempSync(join(tmpdir(), 'sons-systeme-e2e-'));
  srv = await startServer({ DB_PATH: join(dossier, 'k.db') });
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  mira = (await connecte(browser, srv.base, 'Mira')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  admin = (await connecte(browser, srv.base, 'admin')).page;
  lame = await idDe(antor, 'Brume');
  umira = await idDe(mira, 'Landes');
  const s = await api(antor, 'POST', `/api/univers/${lame}/systeme-nouveau`, { nom: 'Zeta' });
  assert.equal(s.status, 201, JSON.stringify(s));
  sid = s.corps.id;
  const m = await api(admin, 'POST', `/api/instance/systemes/${sid}/membres`, { username: 'antor' });
  assert.equal(m.status, 201, JSON.stringify(m));
  assert.equal((await api(mira, 'PUT', `/api/univers/${umira}/systeme`, { systemeId: sid })).status, 204);
  const db = new Database(join(dossier, 'k.db'));
  const compte = (u: string) => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'joueur')").run(lame, compte('lea'));
  db.close();
}, { timeout: 150000 });

after(async () => {
  await browser?.close();
  srv?.stop();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('MJ du système : l’entrée « Sons » de la barre ouvre E-31 vide, il ajoute un son, ouvre sa fiche et ferme « Ouvert aux joueurs »', opts, async () => {
  await antor.goto(`/systemes/${sid}/parametres`);
  await antor.getByRole('link', { name: rxExact('Sons') }).click();
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  assert.equal(new URL(antor.url()).pathname, `/systemes/${sid}/sons`);
  await antor.getByText(rx('Aucun son dans ce système — Ajouter un son')).waitFor();

  await antor.locator('input[type=file]').setInputFiles(fichier('Orage lointain.ogg', audio(16 * 1024)));
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Orage lointain') }) });
  await ligne.waitFor();
  // In the system's own list, a row carries no « Système » pill.
  assert.ok(!(await ligne.innerText()).includes('Système'));
  await antor.screenshot({ path: '/tmp/sons-systeme-e31.png' });

  await ligne.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await antor.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  assert.equal(new URL(antor.url()).pathname.startsWith(`/systemes/${sid}/sons/`), true);
  const interrupteur = antor.getByRole('switch', { name: rx('Ouvert aux joueurs') });
  await interrupteur.waitFor();
  // A deposit into a library is open to players by default here (route default); close it and wait for the server to hold it.
  if ((await interrupteur.getAttribute('aria-checked')) !== 'false') await interrupteur.click();
  await antor.waitForFunction(
    async (s: number) => (await (await fetch(`/api/systemes/${s}/sons`)).json()).sons[0].visibilite === 'mj',
    sid,
  );
});

test('MJ de l’univers rattaché : voit le son avec « Système » et « MJ seul », corrige sa description, aucun contrôle dans « Partie du système »', opts, async () => {
  await mira.goto(`/univers/${umira}/sons`);
  await mira.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const ligne = mira.locator('li').filter({ has: mira.getByRole('link', { name: rxExact('Orage lointain') }) });
  await ligne.waitFor();
  const t = await ligne.innerText();
  assert.ok(t.includes('Système') && t.includes('MJ seul'), t);
  await mira.screenshot({ path: '/tmp/sons-systeme-e31-univers.png' });

  await ligne.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await mira.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  const cle = decodeURIComponent(new URL(mira.url()).pathname.split('/').pop()!);
  await mira.getByRole('textbox', { name: rx('Description') }).fill('Un orage au loin, pour les nuits de veille');
  await mira.getByRole('textbox', { name: rx('Nom') }).first().click(); // blur: saved at once
  await mira.waitForFunction(
    async ([u, c]: [number, string]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).description === 'Un orage au loin, pour les nuits de veille',
    [umira, cle],
  );

  const panneau = mira.locator('section, div').filter({ has: mira.getByRole('heading', { name: rxExact('Partie du système') }) }).last();
  await panneau.getByRole('heading', { name: rxExact('Partie du système') }).waitFor();
  await mira.getByText('Seuls les MJ du système la modifient.').waitFor();
  // Maquette e15: the help line comes before the values, and a closed sound reads « Non (MJ seul) ».
  const ordre = await panneau.evaluate((el: Element) => {
    const note = [...el.querySelectorAll('p')].find((p) => p.textContent?.includes('Seuls les MJ du système'));
    const dl = el.querySelector('dl');
    return !!note && !!dl && !!(note.compareDocumentPosition(dl) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  assert.ok(ordre, 'la ligne d’aide précède les valeurs');
  assert.ok((await panneau.innerText()).includes('Non (MJ seul)'));
  assert.equal(await panneau.locator('input, textarea, select, button, [role=switch]').count(), 0, 'aucun contrôle, même désactivé');
  assert.equal(await mira.getByRole('button', { name: rx('Retirer') }).count(), 0);
  assert.equal(await mira.getByRole('switch', { name: rx('Ouvert aux joueurs') }).count(), 0);
  await mira.screenshot({ path: '/tmp/sons-systeme-e32-univers.png' });
  // 390 px: the title folds instead of being cut.
  await mira.setViewportSize({ width: 390, height: 800 });
  try {
    await mira.goto(`/univers/${umira}/sons`);
    await mira.getByRole('link', { name: rxExact('Orage lointain') }).click();
    const h1 = mira.getByRole('heading', { name: 'Orage lointain', level: 1 });
    await h1.waitFor();
    const tronque = await h1.evaluate((el: HTMLElement) => el.scrollWidth > el.clientWidth + 1);
    assert.equal(tronque, false, 'titre non coupé');
    assert.equal(await mira.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await mira.screenshot({ path: '/tmp/sons-systeme-e32-390.png' });
  } finally {
    await mira.setViewportSize({ width: 1280, height: 800 });
  }
});

test('joueur de l’univers rattaché : le son fermé n’est pas dans sa liste ; membre non MJ du système : ni entrée « Sons » ni page', opts, async () => {
  await lea.goto(`/univers/${lame}/sons`);
  await lea.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await lea.getByText(rx('Aucun son pour l’instant')).waitFor();
  assert.ok(!(await lea.locator('body').innerText()).includes('Orage lointain'));

  // Mira is GM of an attached universe, not of the system: no entry, and the address answers as an unknown one.
  await mira.goto(`/systemes/${sid}/univers`);
  await mira.getByRole('heading', { level: 1 }).first().waitFor();
  assert.equal(await mira.getByRole('link', { name: rxExact('Sons') }).count(), 0);
  await mira.goto(`/systemes/${sid}/sons`);
  await mira.getByText('Page introuvable.').waitFor();
  assert.equal(await mira.getByRole('heading', { name: 'Sons', level: 1 }).count(), 0);
  await mira.screenshot({ path: '/tmp/sons-systeme-introuvable.png' });
});

test('son inconnu du système : « Ce son n’est plus disponible. » et retour à la liste', opts, async () => {
  // An unknown sound of the system: the Alerte and the way back to the list, never a blank page.
  await antor.goto(`/systemes/${sid}/sons/inconnu-xyz`);
  await antor.getByText('Ce son n’est plus disponible.').waitFor();
  await antor.getByRole('link', { name: rx('Retour à la liste') }).click();
  assert.equal(new URL(antor.url()).pathname, `/systemes/${sid}/sons`);
});

test('E-31 d’un système à 390 px : l’entrée « Sons » reste atteignable et la page ne déborde pas', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  try {
    await antor.goto(`/systemes/${sid}/sons`);
    await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
    const debord = await antor.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(debord, false);
    await antor.screenshot({ path: '/tmp/sons-systeme-390.png' });
  } finally {
    await antor.setViewportSize({ width: 1280, height: 800 });
  }
});
