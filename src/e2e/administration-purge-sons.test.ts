// ecrans: administration
// Browser test of kanevas-sons-administration-ecrans-purge (E-38, B-131, B-134, P-35 step 3), written from the exit criterion and
// docs/ecrans.md « E-38 Purge des sons », not from the code. The effects (named ids only, 400 on a bad list, `effaces` / `absents` /
// `echecs`, the 404 of a non-admin) are proved through their door in src/routes/instance-sons.test.ts; here only what is seen.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, creerUnivers, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-5 panneau « Purge des sons » (E-38)', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;

  before(async () => {
    srv = await startServer();
    browser = await launch();
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const ouvrir = async (compte: string) => {
    const s = await connecte(browser, srv.base, compte);
    await s.page.goto('/administration');
    await attendre(s.page);
    return s;
  };
  const audio = (n: number, graine: number) => {
    const b = Buffer.alloc(n, graine);
    Buffer.from('OggS').copy(b);
    return b;
  };
  const deposer = (page: Any, univers: number, nom: string, graine: number): Promise<Any> =>
    page.evaluate(
      async ([u, n, g]: [number, string, number]) => {
        const b = new Uint8Array(4096).fill(g);
        b.set([0x4f, 0x67, 0x67, 0x53]);
        const r = await fetch(`/api/univers/${u}/sons?nom=${encodeURIComponent(n)}&type=fond`, {
          method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: b,
        });
        return r.json();
      },
      [univers, nom, graine],
    );
  const remplacer = (page: Any, univers: number, son: Any, graine: number): Promise<number> =>
    page.evaluate(
      async ([u, s, g]: [number, Any, number]) => {
        const b = new Uint8Array(4096).fill(g);
        b.set([0x4f, 0x67, 0x67, 0x53]);
        const r = await fetch(`/api/univers/${u}/sons/${s.cle}/fichier?version=${s.version}`, {
          method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: b,
        });
        return r.status;
      },
      [univers, son, graine],
    );
  const retirer = (page: Any, univers: number, cle: string): Promise<number> =>
    page.evaluate(async ([u, c]: [number, string]) => (await fetch(`/api/univers/${u}/sons/${c}`, { method: 'DELETE' })).status, [univers, cle]);
  const purge = async (page: Any): Promise<Any[]> => ((await (await page.request.get('/api/instance/sons/purge')).json()) as Any).lignes;

  // Fails if a session that is not the instance admin sees the panel or anything but « Page introuvable. ».
  it('une session non administrateur lit « Page introuvable. » et ne voit pas le panneau', async () => {
    const { page, ctx } = await ouvrir('Antor');
    await page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Purge des sons' }).count(), 0);
    await ctx.close();
  });

  // Fails if nothing-orphan is not said, or, once there are lines, if a box starts ticked, a « tout cocher » exists, the shared line
  // does not say « 0 Mo », only the ticked ids are erased, a line gone meanwhile is an error instead of « 1 déjà effacé ».
  it('coche un son et un fichier inutilisé, les efface sans toucher aux autres ; fichier partagé « 0 Mo » ; « 1 déjà effacé »', async () => {
    const { page, ctx } = await ouvrir('Admin');
    const p = page.getByRole('region', { name: 'Purge des sons' });
    await p.getByText('Aucun son à purger').waitFor();

    await creerUnivers(page, 'Purge');
    await page.getByRole('heading', { name: 'Purge', level: 1 }).waitFor();
    const u = Number(new URL(page.url()).pathname.split('/').pop());
    const a = await deposer(page, u, 'Orage cible', 11);
    const b = await deposer(page, u, 'Vent resté', 12);
    const c = await deposer(page, u, 'Partagé orphelin', 13);
    const d = await deposer(page, u, 'Partagé gardé', 16);
    assert.equal(await remplacer(page, u, d, 13), 200);
    const e = await deposer(page, u, 'Ancien fichier', 14);
    assert.equal(await remplacer(page, u, e, 15), 200);
    for (const s of [a, b, c, e]) assert.equal(await retirer(page, u, s.cle), 204);
    assert.ok(d.cle);

    await page.goto('/administration');
    await attendre(page);
    const sons = p.getByRole('region', { name: 'Sons sans bibliothèque' });
    const fichiers = p.getByRole('region', { name: 'Fichiers inutilisés' });
    await sons.getByRole('checkbox', { name: 'Orage cible' }).waitFor();
    await fichiers.getByRole('checkbox', { name: 'Fichier inutilisé 1' }).waitFor();

    // Every box starts unticked, nothing to tick all, the button is inactive.
    assert.equal(await p.getByRole('checkbox', { checked: true }).count(), 0);
    assert.equal(await p.getByText(/tout cocher/i).count(), 0);
    await p.getByText('Rien de coché').waitFor();
    assert.equal(await p.getByRole('button', { name: 'Effacer les sons cochés' }).isDisabled(), true);

    // The shared bytes: 0 Mo and its reason.
    const partage = sons.locator('li', { hasText: 'Partagé orphelin' });
    await partage.getByText('0 Mo').waitFor();
    await partage.getByText('fichier partagé avec un son conservé').waitFor();

    await sons.getByRole('checkbox', { name: 'Orage cible' }).check();
    await fichiers.getByRole('checkbox', { name: 'Fichier inutilisé 1' }).check();
    await p.getByText('1 son et 1 fichier cochés', { exact: false }).waitFor();
    const avant = await purge(page);
    await p.getByRole('button', { name: 'Effacer les sons cochés' }).click();
    const fenetre = page.getByRole('alertdialog');
    await fenetre.getByText('Effacer 1 son et 1 fichier', { exact: false }).waitFor();
    await fenetre.getByRole('button', { name: 'Annuler' }).waitFor();
    // Cancelling erases nothing.
    await fenetre.getByRole('button', { name: 'Annuler' }).click();
    await fenetre.waitFor({ state: 'detached' });
    assert.equal((await purge(page)).length, avant.length);

    // Between the confirmation window and the click, the box's sound comes back into a library: « déjà effacé » (not orphan any more), no error.
    await p.getByRole('button', { name: 'Effacer les sons cochés' }).click();
    const idA = avant.find((l: Any) => l.genre === 'son' && l.nom === 'Orage cible').id;
    assert.ok(idA);
    assert.equal((await page.request.post(`/api/univers/${u}/sons/${a.cle}/importer`, { data: {} })).status(), 200);
    await fenetre.getByRole('button', { name: 'Effacer', exact: true }).click();
    await p.getByText('1 fichier effacé. 1 déjà effacé.').waitFor();
    assert.equal(await p.getByText(/pas abouti|pas pu/).count(), 0);

    // Only the ticked ones went: the others stay listed and in the table.
    await sons.getByRole('checkbox', { name: 'Vent resté' }).waitFor();
    await sons.getByRole('checkbox', { name: 'Partagé orphelin' }).waitFor();
    assert.equal(await sons.getByRole('checkbox', { name: 'Orage cible' }).count(), 0);
    // Replacing « Partagé gardé » left its former file unused: that one line stays, unticked.
    assert.equal(await fichiers.getByRole('checkbox').count(), 1);
    const reste = await purge(page);
    assert.deepEqual(reste.filter((l: Any) => l.genre === 'son').map((l: Any) => l.nom).sort(), ['Ancien fichier', 'Partagé orphelin', 'Vent resté']);
    assert.equal(reste.filter((l: Any) => l.genre === 'octets').length, 1);
    assert.equal(await p.getByRole('checkbox', { checked: true }).count(), 0);

    // The shared sound goes alone, its bytes stay for the kept sound: the confirmation says what leaves, then the status line.
    await sons.getByRole('checkbox', { name: 'Partagé orphelin' }).check();
    await p.getByRole('button', { name: 'Effacer les sons cochés' }).click();
    await fenetre.getByText('Effacer 1 son, 0 Mo', { exact: false }).waitFor();
    await fenetre.getByRole('button', { name: 'Effacer', exact: true }).click();
    await p.getByText('1 son effacé.').waitFor();
    assert.deepEqual((await purge(page)).filter((l: Any) => l.genre === 'son').map((l: Any) => l.nom).sort(), ['Ancien fichier', 'Vent resté']);
    const r = await page.request.get(`/api/univers/${u}/sons/${d.cle}/fichier`);
    assert.equal(r.status(), 200, 'the kept sound still plays');
    assert.ok((await r.body()).length >= 4096);
    await ctx.close();
  });
  // Fails if the table has no heading row (Type, Libère, Sections for sounds; Libère for files) or if a column drifts from one line to the next.
  it('le tableau a ses en-têtes de colonnes et des colonnes alignées d’une ligne à l’autre', async () => {
    const { page, ctx } = await ouvrir('Admin');
    const p = page.getByRole('region', { name: 'Purge des sons' });
    await creerUnivers(page, 'Purge en-têtes');
    await page.getByRole('heading', { name: 'Purge en-têtes', level: 1 }).waitFor();
    const u = Number(new URL(page.url()).pathname.split('/').pop());
    const x = await deposer(page, u, 'Court', 21);
    const y = await deposer(page, u, 'Un nom de son beaucoup plus long que le premier pour décaler la ligne', 22);
    const z = await deposer(page, u, 'Fichier orphelin', 23);
    assert.equal(await remplacer(page, u, z, 24), 200);
    for (const s of [x, y, z]) assert.equal(await retirer(page, u, s.cle), 204);
    await page.goto('/administration');
    await attendre(page);
    const sons = p.getByRole('region', { name: 'Sons sans bibliothèque' });
    const fichiers = p.getByRole('region', { name: 'Fichiers inutilisés' });
    await sons.getByRole('checkbox', { name: 'Court' }).waitFor();
    await fichiers.getByRole('checkbox').first().waitFor();
    for (const t of ['Type', 'Libère', 'Sections']) await sons.getByText(t, { exact: true }).first().waitFor({ state: 'visible' });
    await fichiers.getByText('Libère', { exact: true }).first().waitFor({ state: 'visible' });
    const colonnes = async (groupe: Any, classe: string) =>
      (await groupe.locator(classe).evaluateAll((es: Element[]) => es.map((e) => Math.round(e.getBoundingClientRect().left)))) as number[];
    const taillesSons = await colonnes(sons, '.lc-taille');
    assert.ok(taillesSons.length >= 2);
    assert.equal(new Set(taillesSons).size, 1, 'size column aligned across sound lines');
    assert.equal(new Set(await colonnes(sons, '.lc-detail')).size, 1, 'sections column aligned');
    const tete = await sons.locator('.lc-entete span').evaluateAll((es: Element[]) => es.map((e) => ({ t: e.textContent, l: Math.round(e.getBoundingClientRect().left) })));
    assert.equal(tete.find((h: Any) => h.t === 'Libère')?.l, taillesSons[0], 'heading above its column');
    await ctx.close();
  });
});
