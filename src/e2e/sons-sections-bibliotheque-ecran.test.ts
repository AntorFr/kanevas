// ecrans: sons
// Review of kanevas-sons-sections-ecrans-bibliotheque, from the exit criterion: E-32 « Utilisé dans » and the removal of a placed sound.
// The effects (son_utilise, vu, rights) are proved by src/routes/sons-sections-routes-revue.test.ts; here only what the user sees.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerMembres, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function api(page: Any, method: string, url: string, body?: unknown, ok = true): Promise<Any> {
  const r = await page.evaluate(
    async ([m, u, b]: [string, string, unknown]) => {
      const res = await fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
      return { status: res.status, corps: res.status === 204 ? null : await res.json().catch(() => null) };
    },
    [method, url, body] as [string, string, unknown],
  );
  if (ok) assert.ok(r.status < 300, `${method} ${url} -> ${r.status}`);
  return r.corps;
}

async function deposer(nom: string, graine: number, visibilite = 'joueurs'): Promise<string> {
  const octets = [...audio(4000, graine)];
  const r = await antor.evaluate(
    async ([u, n, v, o]: [string, string, string, number[]]) => {
      const res = await fetch(`/api/univers/${u}/sons?nom=${encodeURIComponent(n)}&type=fond&visibilite=${v}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array(o) });
      return { status: res.status, corps: await res.json() };
    },
    [uid, nom, visibilite, octets] as [string, string, string, number[]],
  );
  assert.equal(r.status, 200);
  return r.corps.cle as string;
}

async function ficheAvecSections(titre: string, sections: { titre: string; joueurs: boolean }[]): Promise<{ id: number; sections: number[] }> {
  const f = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre });
  const ids: number[] = [];
  for (const s of sections) {
    const c = await api(antor, 'POST', `/api/univers/${uid}/fiches/${f.id}/sections`, { titre: s.titre, contenu: 'Texte.' });
    if (s.joueurs) await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${f.id}/sections/${c.id}`, { joueursLisent: true });
    ids.push(c.id);
  }
  return { id: f.id, sections: ids };
}
const placer = (f: { id: number }, section: number, cle: string) => api(antor, 'PUT', `/api/univers/${uid}/fiches/${f.id}/sections/${section}/sons`, { sons: [{ son: cle, libelle: 'Fond' }] });
const ouvrirSon = async (page: Any, cle: string, nom: string) => {
  await page.goto(`/univers/${uid}/sons/${cle}`);
  await page.getByRole('heading', { name: nom, level: 1 }).waitFor();
};

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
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
});

test('E-32 : un son placé dans deux sections montre « Utilisé dans » avec les deux ; le dialogue de retrait les liste, Annuler garde le son, « Retirer « Pluie » » le retire', opts, async () => {
  const cle = await deposer('Pluie', 1);
  const f = await ficheAvecSections('Taverne', [{ titre: 'Ambiance', joueurs: true }, { titre: 'Orage', joueurs: true }]);
  for (const s of f.sections) await placer(f, s, cle);
  await ouvrirSon(antor, cle, 'Pluie');
  const util = antor.getByRole('region', { name: rx('Utilisé dans') });
  await util.waitFor();
  assert.equal(await util.getByText(rx('Ambiance')).count(), 1);
  assert.equal(await util.getByText(rx('Orage')).count(), 1);
  assert.equal(await util.getByText(rx('Taverne')).count(), 2);

  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const boite = antor.getByRole('alertdialog');
  await boite.waitFor();
  assert.equal(await boite.getByText(rx('Taverne — Ambiance')).count(), 1);
  assert.equal(await boite.getByText(rx('Taverne — Orage')).count(), 1);
  const retirer = boite.getByRole('button', { name: rxExact('Retirer « Pluie »') });
  assert.equal(await retirer.count(), 1);
  assert.equal(await boite.getByRole('button', { name: rxExact('Annuler') }).evaluate((e: Any) => e === document.activeElement), true, 'Annuler a le focus');
  await antor.screenshot({ path: '/tmp/rev-e32-dialogue.png' });

  await boite.getByRole('button', { name: rxExact('Annuler') }).click();
  await boite.waitFor({ state: 'detached' });
  const encore = await api(antor, 'GET', `/api/univers/${uid}/sons/${cle}`);
  assert.equal(encore.nom, 'Pluie');

  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  await antor.getByRole('alertdialog').waitFor();
  const del = antor.waitForResponse((r: Any) => r.request().method() === 'DELETE' && /\/sons\//.test(r.url()));
  await antor.getByRole('alertdialog').getByRole('button', { name: rxExact('Retirer « Pluie »') }).click();
  assert.equal((await del).status(), 204);
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
});

test('E-32 : un son sans entrée n’a pas « Utilisé dans » et se retire sans liste de sections', opts, async () => {
  const cle = await deposer('Vent', 2);
  await ouvrirSon(antor, cle, 'Vent');
  assert.equal(await antor.getByRole('region', { name: rx('Utilisé dans') }).count(), 0);
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const boite = antor.getByRole('alertdialog');
  await boite.waitFor();
  assert.equal(await boite.getByRole('button', { name: rxExact('Retirer') }).count(), 1);
  assert.equal(await boite.locator('li').count(), 0);
  await boite.getByRole('button', { name: rxExact('Retirer') }).click();
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
});

test('E-32 : le joueur ne voit dans « Utilisé dans » que la section qu’il lit', opts, async () => {
  const cle = await deposer('Cloches', 3);
  const f = await ficheAvecSections('Chapelle', [{ titre: 'Nef', joueurs: true }, { titre: 'Crypte secrète', joueurs: false }]);
  for (const s of f.sections) await placer(f, s, cle);
  await ouvrirSon(lea, cle, 'Cloches');
  const util = lea.getByRole('region', { name: rx('Utilisé dans') });
  await util.waitFor();
  assert.equal(await util.getByText(rx('Nef')).count(), 1);
  assert.equal(await lea.getByText(rx('Crypte')).count(), 0);
  assert.equal(await lea.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).count(), 0);
});

test('E-32 : au-delà de 50 sections « Voir la suite » charge la page suivante, et le dialogue de retrait les liste toutes', opts, async () => {
  const cle = await deposer('Foule', 4);
  const f = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre: 'Marché' });
  const ids: number[] = [];
  for (let i = 1; i <= 52; i++) ids.push((await api(antor, 'POST', `/api/univers/${uid}/fiches/${f.id}/sections`, { titre: `S${String(i).padStart(2, '0')}`, contenu: 'x' })).id);
  for (const s of ids) await placer(f, s, cle);
  await ouvrirSon(antor, cle, 'Foule');
  const util = antor.getByRole('region', { name: rx('Utilisé dans') });
  await util.waitFor();
  assert.equal(await util.locator('li').count(), 50);
  await util.getByRole('button', { name: rxExact('Voir la suite') }).click();
  await antor.waitForFunction(() => document.querySelectorAll('.son-utilise li').length === 52);
  assert.equal(await util.getByRole('button', { name: rxExact('Voir la suite') }).count(), 0);

  await ouvrirSon(antor, cle, 'Foule');
  await util.waitFor();
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const boite = antor.getByRole('alertdialog');
  await boite.waitFor();
  assert.equal(await boite.locator('li').count(), 52, 'le dialogue montre toutes les sections, pas la première page');
  const corps: Any[] = [];
  antor.on('request', (r: Any) => { if (r.method() === 'DELETE') corps.push(r.postData()); });
  await boite.getByRole('button', { name: rxExact('Retirer « Foule »') }).click();
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
  assert.equal(JSON.parse(corps[0]).vu.length, 52);
});

test('E-32 : une section posée pendant que le dialogue est ouvert l’ajoute à la liste, le son reste, et la confirmation suivante le retire', opts, async () => {
  const cle = await deposer('Brouillard', 5);
  const f = await ficheAvecSections('Marais', [{ titre: 'Rives', joueurs: true }, { titre: 'Gué', joueurs: true }]);
  await placer(f, f.sections[0]!, cle);
  await ouvrirSon(antor, cle, 'Brouillard');
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const boite = antor.getByRole('alertdialog');
  await boite.waitFor();
  assert.equal(await boite.locator('li').count(), 1);
  await placer(f, f.sections[1]!, cle);
  await boite.getByRole('button', { name: rxExact('Retirer « Brouillard »') }).click();
  await antor.waitForFunction(() => document.querySelectorAll('[role=alertdialog] li').length === 2);
  assert.equal(await boite.getByText(rx('Marais — Gué')).count(), 1);
  assert.equal((await api(antor, 'GET', `/api/univers/${uid}/sons/${cle}`)).nom, 'Brouillard', 'rien n’a été retiré');
  await antor.screenshot({ path: '/tmp/rev-e32-relance.png' });
  await boite.getByRole('button', { name: rxExact('Retirer « Brouillard »') }).click();
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
});

test('E-32 à 390 px : le dialogue de retrait tient dans l’écran, ses boutons sont atteignables', opts, async () => {
  const cle = await deposer('Rivière', 6);
  const f = await ficheAvecSections('Gué de la Rivière aux Mille Reflets', [{ titre: 'Ambiance du matin très brumeux', joueurs: true }, { titre: 'Orage', joueurs: true }]);
  for (const s of f.sections) await placer(f, s, cle);
  await antor.setViewportSize({ width: 390, height: 800 });
  await ouvrirSon(antor, cle, 'Rivière');
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const boite = antor.getByRole('alertdialog');
  await boite.waitFor();
  const r = await boite.boundingBox();
  assert.ok(r.x >= 0 && r.x + r.width <= 390, `boîte dans la largeur : ${JSON.stringify(r)}`);
  assert.ok(await boite.getByRole('button', { name: rxExact('Retirer « Rivière »') }).isVisible());
  assert.equal(await antor.evaluate(() => document.documentElement.scrollWidth <= 390), true, 'pas de défilement horizontal');
  await antor.screenshot({ path: '/tmp/rev-e32-390.png' });
  await antor.setViewportSize({ width: 1280, height: 800 });
});
