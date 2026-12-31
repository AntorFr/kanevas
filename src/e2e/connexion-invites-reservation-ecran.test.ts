// ecrans: compte
// E-connexion-2 « Mon compte » (B-connexion-9, B-connexion-11): what the person reads when they clear a sign-in value, and
// when they write one that another account left. Named failures: clearing a set login or mail warns nobody (only a change
// does); a reserved value is refused elsewhere than under its field, or in words that say it is a former one.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, connecte, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 120000 };
const AVERT_LOGIN =
  'Votre ancien identifiant, s’il vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par lui. Ensuite il redevient libre, et vous risquez de ne plus retrouver ce compte.';
const AVERT_MAIL =
  'Votre ancienne adresse, si elle vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par elle. Ensuite elle redevient libre, et vous risquez de ne plus retrouver ce compte.';
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let lea: Any;
let teo: Any;

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  teo = (await connecte(browser, srv.base, 'Teo')).page;
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

async function ouvrirMonCompte(p: Any) {
  await p.goto('/compte');
  await p.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  await p.getByLabel('Identifiant de connexion').waitFor();
}
const capture = (p: Any, nom: string) => p.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/${nom}.png`, fullPage: true });

test('E-connexion-2 : vider un identifiant ou une adresse déjà remplis avertit sous le champ, à 390 px sans défilement horizontal', opts, async () => {
  await ouvrirMonCompte(lea);
  await lea.getByLabel('Adresse email').fill('lea@exemple.org');
  await lea.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await lea.getByText('Compte enregistré').first().waitFor();
  await ouvrirMonCompte(lea);
  await lea.setViewportSize({ width: 390, height: 844 });
  assert.equal(await lea.getByText(AVERT_LOGIN).count() + await lea.getByText(AVERT_MAIL).count(), 0);
  await lea.getByLabel('Identifiant de connexion').fill('');
  await lea.getByText(AVERT_LOGIN).waitFor();
  await lea.getByLabel('Adresse email').fill('');
  await lea.getByText(AVERT_MAIL).waitFor();
  assert.equal(await lea.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  await capture(lea, 'econnexion-2-champs-vides-390');
  await lea.setViewportSize({ width: 1280, height: 800 });
});

test('E-connexion-2 : un identifiant quitté par un autre compte est refusé sous son champ avec les mots d’une valeur prise', opts, async () => {
  await ouvrirMonCompte(lea);
  const login = lea.getByLabel('Identifiant de connexion');
  assert.equal(await login.inputValue(), 'lea');
  await login.fill('lea.b');
  await lea.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await lea.getByText('Compte enregistré').first().waitFor();

  await ouvrirMonCompte(teo);
  const autre = teo.getByLabel('Identifiant de connexion');
  await autre.fill('lea');
  await teo.getByRole('button', { name: rxExact('Enregistrer') }).click();
  const erreur = teo.getByText('Erreur : Cet identifiant est déjà pris.');
  await erreur.waitFor();
  const yLogin = (await autre.boundingBox()).y;
  const yErreur = (await erreur.boundingBox()).y;
  const yMail = (await teo.getByLabel('Adresse email').boundingBox()).y;
  assert.ok(yErreur > yLogin && yErreur < yMail, `erreur à ${yErreur}, identifiant ${yLogin}, adresse ${yMail}`);
  assert.equal(await autre.inputValue(), 'lea');
  await capture(teo, 'econnexion-2-identifiant-reserve');
});
