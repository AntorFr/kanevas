// ecrans: sons
// Black-box tests of kanevas-sons-bibliotheque-ecrans, written from its exit criterion and docs/ecrans.md « E-31 », « E-32 ».
// Real server in stub mode + real Chromium. The effects (rights, 409, 413) are proved by src/routes/sons-routes-revue.test.ts.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerMembres, allerMenu, connecte, creerUnivers, launch, ouvrirMenuUnivers, rx, rxExact, skipBrowser, startServer, texte } from './harnais.test.js';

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
const fichier = (name: string, buffer: Buffer) => ({ name, mimeType: 'audio/ogg', buffer });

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

test('MJ : dépose, voit « Orage lointain » (Musique, MJ seul), l’entend, doublon, fichier refusé, fiche', opts, async () => {
  await antor.goto(`/univers/${uid}`);
  await allerMenu(antor, 'Sons');
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await antor.getByText(rx('Aucun son — Ajouter un son')).waitFor();

  await antor.locator('input[type=file]').setInputFiles(fichier('Orage lointain.ogg', audio(16 * 1024)));
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Orage lointain') }) });
  await ligne.waitFor();
  const t = await ligne.innerText();
  assert.ok(t.includes('Musique') && t.includes('MJ seul'), t);
  await antor.screenshot({ path: '/tmp/e31-liste-mj.png' });

  await antor.locator('input[type=file]').setInputFiles(fichier('Autre nom.ogg', audio(16 * 1024)));
  await antor.getByText(rx('Ce fichier existe déjà : Orage lointain')).waitFor();
  assert.ok(await antor.getByRole('button', { name: rxExact('Importer celui-là') }).count());
  await antor.screenshot({ path: '/tmp/e31-doublon.png' });
  await antor.getByRole('button', { name: rxExact('Fermer') }).click();

  await antor.locator('input[type=file]').setInputFiles({ name: 'notes.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ceci est du texte, pas de l’audio') });
  await antor.getByText(rx('Ce fichier n’est pas un son reconnu (mp3, ogg, flac, wav, m4a).')).waitFor();
  assert.equal(await antor.locator('li').filter({ hasText: 'notes' }).count(), 0);

  await ligne.getByRole('button', { name: rx('Écouter Orage lointain') }).click();
  await antor.getByRole('button', { name: rx('Arrêter Orage lointain') }).first().waitFor();

  await ligne.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await antor.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).waitFor();
  // The bar keeps the sound while the page changes.
  assert.ok(await antor.getByRole('button', { name: rx('Arrêter Orage lointain') }).count());
  await antor.screenshot({ path: '/tmp/e32-fiche-mj.png' });
});

test('joueur : ne voit pas le son « MJ seul », la fiche est « Son introuvable » ; ouvert, il le voit en lecture seule', opts, async () => {
  const cle = await antor.evaluate(async (u: string) => (await (await fetch(`/api/univers/${u}/sons`)).json()).sons[0].cle, uid);
  await lea.goto(`/univers/${uid}/sons`);
  await lea.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await lea.getByText(rx('Aucun son pour l’instant')).waitFor();
  assert.ok(!(await texte(lea)).includes('Orage lointain'));
  await lea.goto(`/univers/${uid}/sons/${cle}`);
  await lea.getByRole('heading', { name: 'Son introuvable' }).waitFor();
  assert.ok(await lea.getByRole('link', { name: rxExact('Retour aux sons') }).count());

  await antor.goto(`/univers/${uid}/sons/${cle}`);
  await antor.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  await antor.getByRole('switch', { name: rx('Ouvert aux joueurs') }).click();
  // Saved at once: wait for the server to hold it before the player reloads.
  await antor.waitForFunction(
    async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).visibilite === 'joueurs',
    [uid, cle],
  );

  await lea.goto(`/univers/${uid}/sons`);
  await lea.getByRole('link', { name: rxExact('Orage lointain') }).click();
  await lea.getByRole('heading', { name: 'Orage lointain', level: 1 }).waitFor();
  assert.equal(await lea.locator('input, textarea, select').count(), 0);
  assert.equal(await lea.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).count(), 0);
  assert.ok(await lea.getByRole('button', { name: rxExact('Écouter') }).count());
  await lea.screenshot({ path: '/tmp/e32-fiche-joueur.png' });
});

test('joueur : « Son introuvable » reste affiché quand la réponse de `/api/moi` arrive après le refus du son', opts, async () => {
  let lacher!: () => void;
  const retenue = new Promise<void>((r) => (lacher = r));
  let lectures = 0;
  await lea.route('**/api/moi', async (route: Any) => {
    await retenue;
    await route.continue();
  });
  // A second read, if the page starts one, stays unanswered: the faulty page then stays on « Chargement du son… ».
  // The frame may put the universe's key in the address: any universe segment.
  await lea.route('**/api/univers/*/sons/absent*', async (route: Any) => {
    if (++lectures === 1) await route.continue();
  });
  try {
    await lea.goto(`/univers/${uid}/sons/absent`);
    const titre = lea.getByRole('heading', { name: 'Son introuvable' });
    const retour = lea.getByRole('link', { name: rxExact('Retour aux sons') });
    await titre.waitFor();
    lacher();
    // The account's name in the universe menu says the answer of `/api/moi` has been taken in.
    const menu = await ouvrirMenuUnivers(lea);
    await menu.getByText('lea', { exact: true }).first().waitFor();
    await lea.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.ok(await titre.isVisible(), await texte(lea));
    assert.ok(await retour.isVisible(), await texte(lea));
    assert.equal(lectures, 1);
  } finally {
    lacher();
    await lea.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

// The GM's page on an existing sound: every answer of the frame held until the sheet is shown.
test('MJ : la fiche d’un son n’est lue qu’une fois quand `/api/moi` et la liste des univers arrivent après elle', opts, async () => {
  const cle = await antor.evaluate(async (u: string) => (await (await fetch(`/api/univers/${u}/sons`)).json()).sons[0].cle, uid);
  let lacher!: () => void;
  const retenue = new Promise<void>((r) => (lacher = r));
  let lectures = 0;
  const retenir = async (route: Any) => {
    await retenue;
    await route.continue();
  };
  await antor.route('**/api/moi', retenir);
  await antor.route('**/api/univers', retenir);
  await antor.route(`**/api/univers/*/sons/${cle}*`, async (route: Any) => {
    lectures++;
    await route.continue();
  });
  try {
    await antor.goto(`/univers/${uid}/sons/${cle}`);
    const titre = antor.getByRole('heading', { name: 'Orage lointain', level: 1 });
    await titre.waitFor();
    const moiArrivee = antor.waitForResponse('**/api/moi');
    const listeArrivee = antor.waitForResponse('**/api/univers');
    lacher();
    await moiArrivee;
    await listeArrivee;
    const menu = await ouvrirMenuUnivers(antor);
    await menu.getByText('antor', { exact: true }).first().waitFor();
    await antor.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.ok(await titre.isVisible(), await texte(antor));
    assert.equal(lectures, 1);
  } finally {
    lacher();
    await antor.unrouteAll({ behavior: 'ignoreErrors' });
  }
});
