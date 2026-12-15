// ecrans: sons, administration
// Ensemble screen tests of kanevas-sons-bibliotheque, from the card and docs/ecrans.md (E-31, E-34, E-5 « Limites »), parcours P-33 step 2, P-34.
// The effects (rights, 413, 409, ranges) are proved by src/routes/sons-bibliotheque-ensemble.test.ts; here only what the user sees.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerListe, allerMembres, connecte, creerFiche, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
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
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  admin = (await connecte(browser, srv.base, 'admin')).page;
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

test('E-31 + E-34 : le MJ joue un son d’un clic, ouvre une fiche puis la carte — la barre le liste toujours ; « Tout couper » la vide', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  assert.equal(await antor.getByRole('button', { name: rx('Arrêter') }).count(), 0, 'rien ne joue : pas de barre');
  const deposee = antor.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await antor.locator('input[type=file]').setInputFiles(fichier('Taverne animée.ogg', audio(20 * 1024)));
  await deposee;
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Taverne animée') }) });
  await ligne.waitFor();
  await ligne.getByRole('button', { name: rx('Écouter Taverne animée') }).click();
  await antor.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  await antor.screenshot({ path: '/tmp/e34-barre-liste.png' });

  await creerFiche(antor, 'personnage', 'Maître Aldric');
  await antor.getByRole('heading', { name: 'Maître Aldric', level: 1 }).waitFor();
  await antor.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  await antor.screenshot({ path: '/tmp/e34-barre-fiche.png' });

  await antor.getByRole('complementary', { name: 'Barre latérale' }).getByRole('link', { name: rxExact('Cartes') }).click();
  await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
  await antor.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  await antor.screenshot({ path: '/tmp/e34-barre-carte.png' });

});

test('E-34 : « Tout couper » se clique, au bureau, malgré le bouton de l’assistant, et la barre se vide', opts, async () => {
  await antor.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  // clic réel (sans force) : un bouton recouvert par un autre n'est pas atteignable par l'utilisateur
  await antor.getByRole('button', { name: rxExact('Tout couper') }).click({ timeout: 5000 });
  await antor.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor({ state: 'detached' });
  assert.equal(await antor.getByRole('button', { name: rxExact('Tout couper') }).count(), 0, 'la barre disparaît quand rien ne joue');
});

test('E-34 : le joueur entend un son ouvert depuis E-31, la barre le suit d’une page à l’autre et il l’arrête lui-même', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  const cle = await antor.evaluate(async (u: string) => (await (await fetch(`/api/univers/${u}/sons`)).json()).sons[0].cle, uid);
  await antor.goto(`/univers/${uid}/sons/${cle}`);
  await antor.getByRole('heading', { name: 'Taverne animée', level: 1 }).waitFor();
  const sauve = antor.waitForResponse((r: Any) => r.url().includes(`/sons/${cle}`) && r.request().method() === 'PATCH');
  await antor.getByRole('switch', { name: rx('Ouvert aux joueurs') }).click();
  await sauve;

  await lea.goto(`/univers/${uid}/sons`);
  const ligne = lea.locator('li').filter({ has: lea.getByRole('link', { name: rxExact('Taverne animée') }) });
  await ligne.waitFor();
  assert.equal(await lea.getByRole('button', { name: rxExact('Ajouter un son') }).count(), 0, 'le joueur ne dépose pas');
  await ligne.getByRole('button', { name: rx('Écouter Taverne animée') }).click();
  await lea.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  await allerListe(lea, 'lieu');
  await lea.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor();
  await lea.screenshot({ path: '/tmp/e34-barre-joueur.png' });
  await lea.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().click();
  await lea.getByRole('button', { name: rx('Arrêter Taverne animée') }).first().waitFor({ state: 'detached' });
});

test('E-34 : la barre du lecteur tient le pied de la fenêtre, avec et sans arbre, et suit jusqu’à la Sonothèque', opts, async () => {
  const page = (await connecte(browser, srv.base, 'Antor')).page;
  await page.goto(`/univers/${uid}/sons`);
  await page.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const deposee = page.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await page.locator('input[type=file]').setInputFiles(fichier('Pied de fenêtre.ogg', audio(12 * 1024, 7)));
  await deposee;
  const ligne = page.locator('li').filter({ has: page.getByRole('link', { name: rxExact('Pied de fenêtre') }) });
  await ligne.waitFor();
  await ligne.getByRole('button', { name: rx('Écouter Pied de fenêtre') }).click();
  const arreter = page.getByRole('button', { name: rx('Arrêter Pied de fenêtre') }).first();
  await arreter.waitFor();

  // In-app move (no reload: a reload would stop the sound).
  const aller = (chemin: string) =>
    page.evaluate((c: string) => {
      history.pushState({}, '', c);
      dispatchEvent(new PopStateEvent('popstate'));
    }, chemin);
  const auPied = async (etiquette: string) => {
    const f = page.viewportSize();
    const b = await page.getByRole('region', { name: 'Lecteur de sons' }).boundingBox();
    assert.ok(b, `${etiquette} : la barre est là`);
    assert.ok(Math.abs(b.x) <= 1 && Math.abs(b.width - f.width) <= 1, `${etiquette} : largeur de la fenêtre (${b.width} pour ${f.width})`);
    assert.ok(Math.abs(b.y + b.height - f.height) <= 1, `${etiquette} : bas de la fenêtre (${b.y + b.height} pour ${f.height})`);
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await allerListe(page, 'lieu');
  const liste = new URL(page.url()).pathname + new URL(page.url()).search; // a page with a tree, reached in-app at any width
  for (const [largeur, hauteur] of [[1280, 800], [390, 800]]) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await aller(liste);
    await arreter.waitFor();
    await auPied(`${largeur} px, avec arbre`);
    await page.screenshot({ path: `/tmp/e34-pied-arbre-${largeur}.png` });
    await aller(`/univers/${uid}/sons`);
    await page.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
    await arreter.waitFor();
    await auPied(`${largeur} px, sans arbre`);
    await page.screenshot({ path: `/tmp/e34-pied-sans-arbre-${largeur}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await aller(liste);
  await arreter.click({ timeout: 5000 });
  await arreter.waitFor({ state: 'detached' });

  // Rejouer, puis passer à la Sonothèque (cadre du dehors) : la barre n'est pas démontée.
  await page.goto(`/univers/${uid}/sons`);
  await ligne.getByRole('button', { name: rx('Écouter Pied de fenêtre') }).click();
  await arreter.waitFor();
  await aller('/sons');
  await page.getByRole('heading', { name: 'Sonothèque', level: 1 }).waitFor();
  await page.getByRole('region', { name: 'Lecteur de sons' }).waitFor();
  await arreter.waitFor();
});

test('E-5 « Limites » : la note dit « S’applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent. »', opts, async () => {
  await admin.goto('/administration');
  const lim = admin.getByRole('region', { name: 'Limites' });
  await lim.waitFor();
  await lim.getByLabel('Taille maximale d’un fichier (Mo)', { exact: true }).waitFor();
  await lim.getByText('S’applique aux prochains envois de sons, de fichiers et de fonds de carte ; les fichiers déjà posés restent.', { exact: true }).waitFor({ timeout: 5000 });
});

test('E-5 « Limites » : l’administrateur règle « Taille maximale d’un fichier (Mo) » avec la note de la conception ; le MJ n’y accède pas', opts, async () => {
  await admin.goto('/administration');
  const lim = admin.getByRole('region', { name: 'Limites' });
  await lim.waitFor();
  const champ = lim.getByLabel('Taille maximale d’un fichier (Mo)', { exact: true });
  await champ.waitFor();
  assert.equal(await champ.inputValue(), '75');
  await champ.fill('2');
  const enregistre = admin.waitForResponse((r: Any) => r.url().includes('/api/instance/reglages') && r.request().method() === 'PUT');
  await lim.getByRole('button', { name: 'Enregistrer' }).click();
  await enregistre;
  await lim.getByText('Limite enregistrée.').waitFor();
  await admin.screenshot({ path: '/tmp/e5-limites.png' });

  // la nouvelle limite refuse au dépôt un fichier de 3 Mo : « Fichier trop lourd (limite 2 Mo) »
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const refuse = antor.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await antor.locator('input[type=file]').setInputFiles(fichier('Énorme.ogg', audio(3 * 1024 * 1024, 9)));
  assert.equal((await refuse).status(), 413);
  await antor.getByText(rx('Fichier trop lourd (limite 2 Mo)')).waitFor();
  await antor.screenshot({ path: '/tmp/e31-trop-lourd.png' });

  const mj = (await connecte(browser, srv.base, 'Antor')).page;
  await mj.goto('/administration');
  await mj.getByText('Page introuvable.').waitFor();
});

test('E-32 : « Retirer de la bibliothèque » demande confirmation, « Annuler » garde le son, « Retirer » ramène à E-31 avec « Son retiré de la bibliothèque »', opts, async () => {
  const antor = (await connecte(browser, srv.base, 'Antor')).page;
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const deposee = antor.waitForResponse((r: Any) => /\/sons(\?|$)/.test(r.url()) && r.request().method() === 'POST');
  await antor.locator('input[type=file]').setInputFiles(fichier('Cloche à retirer.ogg', audio(8 * 1024, 5)));
  assert.equal((await deposee).status(), 200);
  await antor.getByRole('link', { name: rxExact('Cloche à retirer') }).click();
  await antor.getByRole('heading', { name: 'Cloche à retirer', level: 1 }).waitFor();
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  await antor.getByText(rx('Retirer Cloche à retirer de la bibliothèque de cet univers ?')).waitFor();
  await antor.screenshot({ path: '/tmp/e32-retrait-dialogue.png' });

  await antor.getByRole('button', { name: rxExact('Annuler') }).click();
  await antor.getByText(rx('Retirer Cloche à retirer de la bibliothèque de cet univers ?')).waitFor({ state: 'hidden' });
  assert.ok(await antor.getByRole('heading', { name: 'Cloche à retirer', level: 1 }).count());

  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  const retire = antor.waitForResponse((r: Any) => r.request().method() === 'DELETE' && /\/sons\//.test(r.url()));
  await antor.getByRole('button', { name: rxExact('Retirer') }).click();
  assert.equal((await retire).status(), 204);
  await antor.getByText(rx('Son retiré de la bibliothèque')).waitFor();
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  assert.equal(await antor.getByRole('link', { name: rxExact('Cloche à retirer') }).count(), 0);
  await antor.screenshot({ path: '/tmp/e31-apres-retrait.png' });
});
