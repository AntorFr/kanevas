// ecrans: fiche
// Screen test of kanevas-tableau-liens at the level of the assembled feature (B-32, B-33, B-36, E-9), written from the
// need alone: a link chosen in the list inside a table cell shows as a link, the row keeps its three cells, the link
// opens the sheet and the target names who mentions it. The effects (stored text, rights, forms) are proved through
// their door in `src/routes/liens-tableaux-ensemble-besoin.test.ts`; here, what the user sees.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, launch, skipBrowser, startServer } from './harnais.test.js';
import { comptes, json } from './monde-aide.test.js';

const opts = { skip: skipBrowser };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let C: Awaited<ReturnType<typeof comptes>>;

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  C = await comptes(srv, browser);
});
after(async () => {
  await browser?.close();
  srv?.stop();
});

async function post(url: string, data: unknown): Promise<Any> {
  const r = await C.antor.ctx.request.post(url, { data });
  assert.ok(r.status() < 300, `${url} -> ${r.status()} ${await r.text()}`);
  return json(r);
}

/** Texts of each row's cells, as displayed. */
async function rangees(portee: Any): Promise<string[][]> {
  const table = portee.getByRole('table');
  await table.waitFor();
  return table.getByRole('row').evaluateAll((lignes: Element[]) =>
    lignes.map((l) => [...l.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim())));
}

test('E-9 : un lien choisi dans la liste d’une case s’affiche, la ligne garde ses cases, le lien ouvre la fiche qui nomme sa mention', opts, async () => {
  const u = await post('/api/univers', { nom: 'Tableaux' });
  const b = `/api/univers/${u.id}`;
  await post(`${b}/membres`, { username: 'lea', role: 'joueur' });
  const fiche = async (titre: string, joueursLisent: boolean, contenu = 'x') => {
    const f = await post(`${b}/fiches`, { type: 'lieu', titre });
    const s = await post(`${b}/fiches/${f.id}/sections`, { titre: 'Table', contenu });
    const r = await C.antor.ctx.request.patch(`${b}/fiches/${f.id}/sections/${s.id}`, { data: { joueursLisent } });
    assert.ok(r.status() < 300, await r.text());
    return { id: f.id as number, section: s.id as number };
  };
  const aldric = await fiche('Maître Aldric', true);
  const secret = await fiche('Guilde des Brumes', false);
  const equipage = await fiche('Équipage', true);

  const page = await C.antor.ctx.newPage();
  await page.goto(`${srv.base}/univers/${u.id}/fiche/${equipage.id}`);
  const section = page.locator('section.sec').filter({ has: page.getByRole('heading', { name: 'Table', exact: true }) }).last();
  await section.getByRole('button', { name: 'Modifier', exact: true }).click();
  const champ = page.getByLabel('Contenu de « Table »');
  await champ.fill(`| Nom | Rôle | Lieu |\n|---|---|---|\n| [[${secret.id}|La Guilde]] | Employeur | Port |\n| `);
  await champ.press('Control+End');
  await champ.pressSequentially('[[');
  const liste = page.getByRole('listbox', { name: 'Fiches à lier' });
  await liste.waitFor();
  await page.keyboard.type('Aldr');
  await liste.getByRole('option', { name: /Maître Aldric/ }).click();
  await champ.pressSequentially(' | Pilote | Pont |');
  assert.ok((await champ.inputValue()).endsWith(`| [[${aldric.id}|Maître Aldric]] | Pilote | Pont |`), await champ.inputValue());

  const attendu = [
    ['Nom', 'Rôle', 'Lieu'],
    ['La Guilde', 'Employeur', 'Port'],
    ['Maître Aldric', 'Pilote', 'Pont'],
  ];
  await page.getByRole('radio', { name: 'Aperçu', exact: true }).click();
  await section.getByRole('link', { name: 'Maître Aldric' }).waitFor();
  assert.deepEqual(await rangees(section), attendu);
  await page.screenshot({ path: '/tmp/liens-tableaux-apercu.png', fullPage: true });

  await section.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await section.getByRole('button', { name: 'Modifier', exact: true }).waitFor();
  assert.deepEqual(await rangees(section), attendu);
  await page.screenshot({ path: '/tmp/liens-tableaux-lecture-mj.png', fullPage: true });

  const lea = await C.lea.ctx.newPage();
  await lea.goto(`${srv.base}/univers/${u.id}/fiche/${equipage.id}`);
  assert.deepEqual(await rangees(lea), attendu);
  assert.equal(await lea.getByRole('table').getByRole('link').count(), 1, 'seul le lien lisible');
  assert.equal(await lea.getByRole('table').getByRole('link', { name: 'La Guilde' }).count(), 0);
  await lea.screenshot({ path: '/tmp/liens-tableaux-lecture-joueuse.png', fullPage: true });

  await lea.getByRole('table').getByRole('link', { name: 'Maître Aldric' }).click();
  await lea.getByRole('heading', { level: 1, name: 'Maître Aldric' }).waitFor();
  assert.ok(lea.url().endsWith(`/univers/${u.id}/fiche/${aldric.id}`), lea.url());
  const mentions = lea.getByRole('region', { name: 'Mentionnée dans' });
  await mentions.getByRole('link', { name: /Équipage/ }).waitFor();
  await lea.screenshot({ path: '/tmp/liens-tableaux-mention.png', fullPage: true });
});
