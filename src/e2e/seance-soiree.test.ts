// ecrans: seance-accueil, seance-jeu, seance-affichage
// temoin: seance-accueil, seance-jeu, seance-affichage
// One evening on two real screens, the GM's tablet and the television of the players, on the demonstration session of the stub.
// Only what no other test can see: that the two screens follow each other, that nothing of the GM reaches the television, and that
// the turned tablet keeps to its frame. What a gesture writes is proved at its door (`src/outils/table/`, `src/outils/swn/seance/`).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { type Any, attendreAbsent, attendreVisible, connecte, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180_000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let mj: Any;
let tele: Any;
let base = '';
/** Every text the television ever showed, read at each step. */
const montre: string[] = [];

const touche = (nom: string | RegExp, page = mj): Any => page.getByRole('button', { name: nom }).first();
const onglet = async (nom: string): Promise<void> => { await mj.getByRole('tab', { name: rxExact(nom) }).or(touche(rxExact(nom))).first().click(); };
/** Waits until the television says `texte`, and keeps all it shows. */
async function teleDit(texte: string): Promise<void> {
  await attendreVisible(tele.getByText(texte, { exact: true }).first());
  montre.push(await tele.locator('body').innerText());
}
async function teleTait(texte: string): Promise<void> {
  await attendreAbsent(tele.getByText(texte, { exact: true }).first());
  montre.push(await tele.locator('body').innerText());
}

/** Who plays, as the television has it: the key of the large head. */
const enTete = (): Promise<string | null> => tele.evaluate(() => (document.querySelector('.tsj-tete') as Any)?.dataset.tsjCle ?? null);
/** « Tour suivant » until `nom` plays: the opponents roll their own initiative, so one of them may stand before. */
async function jusquAuTourDe(nom: string): Promise<void> {
  const grand = tele.locator('.tsj-ordre-nom').getByText(nom, { exact: true });
  for (let tour = 0; tour < 5 && !(await grand.count()); tour++) {
    const avant = await enTete();
    await touche(/^Tour suivant/).click();
    await tele.waitForFunction((x: string | null) => ((document.querySelector('.tsj-tete') as Any)?.dataset.tsjCle ?? null) !== x, avant);
    montre.push(await tele.locator('body').innerText());
  }
  await attendreVisible(grand);
}

describe('une soirée de jeu, sur la tablette et sur la télévision', () => {
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    ({ page: mj } = await connecte(browser, srv.base, 'Antor'));
    await mj.setViewportSize({ width: 1366, height: 1024 });
    const lus = await (await mj.request.get(`${srv.base}/api/univers`)).json();
    const univers = (lus.univers ?? lus).find((x: Any) => x.nom === "Les Confins d'essai").id;
    base = `${srv.base}/univers/${univers}/outils/table/seance/la-balise-muette`;
    tele = await mj.context().newPage();
    await tele.setViewportSize({ width: 1280, height: 720 });
  });
  after(async () => { await browser?.close(); srv?.stop(); });

  test('la soirée s’ouvre, une scène se lance, et la télévision suit : image, tout masquer, remettre', opts, async () => {
    await mj.goto(`${base}/jeu`);
    await touche('Ouvrir la séance').click();
    await attendreVisible(touche(rxExact('Enchaîner')));
    await tele.goto(`${base}/affichage`);
    await touche(rxExact('Enchaîner')).click();
    const image = tele.locator('img').first();
    await attendreVisible(image);
    await touche(rxExact('Tout masquer')).click();
    await attendreAbsent(image);
    await touche(/^Remettre/).click();
    await attendreVisible(image);
    montre.push(await tele.locator('body').innerText());
  });

  test('un combat au sol : la télévision donne l’ordre et le tour, sans un chiffre du MJ, et le perd à la fin', opts, async () => {
    await touche(rxExact('Enchaîner')).click();
    await onglet('Combat');
    await touche(/^Préparer/).click();
    for (const n of ['8', '7', '3', '6']) await touche(rxExact(n)).click();
    await touche('Débuter le combat').click();
    await attendreVisible(touche(/^Tour suivant/));
    await mj.getByRole('button', { name: /^Initiative/ }).last().click();
    await teleDit('Round 1');
    await jusquAuTourDe('Ilse Varn');
    await jusquAuTourDe('Dorian Hale');
    await touche(rxExact('Finir')).click();
    await mj.getByRole('alertdialog').getByRole('button', { name: /^(Finir|Terminer)/ }).click();
    await teleTait('Round 1');
  });

  test('la tablette tournée vers les joueurs : l’aperçu tient dans la colonne, rien du MJ ne reste', opts, async () => {
    await touche(/^Cacher ce qui est au MJ/).click();
    await attendreVisible(touche('Revenir à mon écran'));
    const cadre = await mj.locator('.ts-regie-ecran').boundingBox();
    const apercu = await mj.locator('.ts-regie-ecran .ts-apercu').boundingBox();
    assert.ok(apercu.x >= cadre.x && apercu.x + apercu.width <= cadre.x + cadre.width + 0.5, JSON.stringify({ cadre, apercu }));
    assert.ok(cadre.x + cadre.width <= 1366);
    for (const nom of ['Notes', 'Personnages', 'Combat']) {
      await onglet(nom);
      const lu: string = await mj.locator('body').innerText();
      for (const secret of ['Rhea Maddox', 'MJ seul', 'Ensuite', 'Dés et journal']) assert.ok(!lu.toLowerCase().includes(secret.toLowerCase()), `${nom} : ${secret}`);
    }
    await touche('Revenir à mon écran').click();
    await attendreVisible(touche('Dés et journal'));
  });

  test('clore demande d’abord, rouvrir rend la soirée où elle était', opts, async () => {
    await touche('Commandes').click();
    await mj.getByRole('menuitem', { name: 'Clore la séance' }).click();
    await mj.getByRole('alertdialog').getByRole('button', { name: rxExact('Clore') }).click();
    await attendreVisible(mj.getByText('La séance est close : rien ne s’y écrit.'));
    await touche('Rouvrir la séance').click();
    await attendreAbsent(mj.getByText('La séance est close : rien ne s’y écrit.'));
    await attendreVisible(mj.getByText('Scène 2 en cours'));
  });

  test('de toute la soirée, la télévision n’a rien dit de ce qui est au MJ', opts, () => {
    const tout = montre.join('\n');
    assert.ok(tout.includes('Round 1'));
    assert.doesNotMatch(tout, /\bPV\b|\bCA\b|\bmoral\b|MJ|Méfiance|seuil/i);
  });
});
