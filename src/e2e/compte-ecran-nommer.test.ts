// ecrans: compte
// temoin: compte
// E-connexion-2 « Mon compte » (B-connexion-5, P-connexion-1, AD-connexion-4/8): the three names of the account, seen on screen.
// Named failures: the menu keeps the old name after a save; a filled login/mail changes without the warning (or an empty one warns);
// the refusal of a taken mail disappears or empties the input; the actions are not stacked at 360 px.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, creerUnivers, launch, ouvrirMenuUnivers, rxExact, skipBrowser, startServer } from './harnais.test.js';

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

const boutonCompte = (p: Any) => p.locator('header.haute .compte-haut .menu-declencheur');

async function ouvrirMonCompte(p: Any) {
  await p.goto('/');
  await attendre(p);
  await boutonCompte(p).click();
  await p.getByRole('menuitem', { name: 'Mon compte' }).click();
  await p.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
}

test('(a) pseudo « Léa la Brave » enregistré : toast, menu du compte à jour ; 40 caractères tronqués avec infobulle entière', opts, async () => {
  await ouvrirMonCompte(lea);
  const enregistrer = lea.getByRole('button', { name: rxExact('Enregistrer') });
  const annuler = lea.getByRole('button', { name: rxExact('Annuler') });
  assert.equal(await enregistrer.isDisabled(), true);
  assert.equal(await annuler.isDisabled(), true);
  await lea.getByLabel('Pseudo').fill('Léa la Brave');
  assert.equal(await enregistrer.isDisabled(), false);
  await enregistrer.click();
  await lea.getByText('Compte enregistré').waitFor();
  await boutonCompte(lea).click();
  await lea.getByRole('menu').getByText('Léa la Brave').first().waitFor();
  await lea.keyboard.press('Escape');

  const long = 'Léa la Brave, protectrice du royaume ok';
  assert.equal(Array.from(long).length, 39);
  const quarante = long + '!';
  assert.equal(Array.from(quarante).length, 40);
  await lea.getByLabel('Pseudo').fill(quarante);
  await enregistrer.click();
  await lea.getByText('Compte enregistré').first().waitFor();
  await boutonCompte(lea).click();
  const nom = lea.getByRole('menu').locator('b[title]').first();
  await nom.waitFor();
  assert.equal(await nom.getAttribute('title'), quarante);
  assert.equal(await nom.evaluate((e: Any) => e.scrollWidth > e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis'), true);
  await lea.keyboard.press('Escape');
  await attendre(lea);
});

test('(b) adresse vide remplie : aucun avertissement ; identifiant modifié : avertissement, qui disparaît à la valeur remise', opts, async () => {
  await ouvrirMonCompte(lea);
  const mail = lea.getByLabel('Adresse email');
  assert.equal(await mail.inputValue(), '');
  await mail.fill('lea@exemple.org');
  assert.equal(await lea.getByText(AVERT_LOGIN).count() + await lea.getByText(AVERT_MAIL).count(), 0);
  await lea.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await lea.getByText('Compte enregistré').first().waitFor();
  assert.equal(await lea.getByText(AVERT_LOGIN).count() + await lea.getByText(AVERT_MAIL).count(), 0);

  const login = lea.getByLabel('Identifiant de connexion');
  const avant = await login.inputValue();
  assert.notEqual(avant, '');
  await login.fill(avant + 'x');
  await lea.getByText(AVERT_LOGIN).waitFor();
  // below the login field, not the mail one
  const yLogin = (await login.boundingBox()).y;
  const yAvert = (await lea.getByText(AVERT_LOGIN).boundingBox()).y;
  const yMail = (await mail.boundingBox()).y;
  assert.ok(yAvert > yLogin && yAvert < yMail);
  await lea.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/econnexion-2-avert-login.png`, fullPage: true });
  await lea.setViewportSize({ width: 360, height: 800 });
  await lea.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/econnexion-2-avert-login-360.png`, fullPage: true });
  assert.equal(await lea.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await lea.setViewportSize({ width: 1280, height: 800 });
  await login.fill(avant);
  await lea.getByText(AVERT_LOGIN).waitFor({ state: 'detached' });
  // a filled mail modified warns too
  await mail.fill('autre@exemple.org');
  await lea.getByText(AVERT_MAIL).waitFor();
  await lea.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/econnexion-2-avert-mail.png`, fullPage: true });
  await lea.getByRole('button', { name: rxExact('Annuler') }).click();
  assert.equal(await mail.inputValue(), 'lea@exemple.org');
  assert.equal(await lea.getByText(AVERT_LOGIN).count() + await lea.getByText(AVERT_MAIL).count(), 0);
});

test('(c) Teo saisit le mail de Léa : « Erreur : Cette adresse email est déjà prise. » sous le champ, la saisie reste', opts, async () => {
  await teo.goto('/compte');
  await teo.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  const mail = teo.getByLabel('Adresse email');
  await mail.fill('lea@exemple.org');
  await teo.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await teo.getByText('Erreur : Cette adresse email est déjà prise.').waitFor();
  assert.equal(await mail.inputValue(), 'lea@exemple.org');
  assert.equal(await teo.getByText('Compte enregistré').count(), 0);
});

test('AD-connexion-9 : Teo écrit le pseudo « LEA » : « Erreur : Ce pseudo est déjà pris. » sous le champ, la saisie reste', opts, async () => {
  await teo.goto('/compte');
  await teo.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  const pseudo = teo.getByLabel('Pseudo');
  await pseudo.fill('LEA');
  await teo.getByRole('button', { name: rxExact('Enregistrer') }).click();
  const erreur = teo.getByText('Erreur : Ce pseudo est déjà pris.');
  await erreur.waitFor();
  const yPseudo = (await pseudo.boundingBox()).y;
  const yErreur = (await erreur.boundingBox()).y;
  const yLogin = (await teo.getByLabel('Identifiant de connexion').boundingBox()).y;
  assert.ok(yErreur > yPseudo && yErreur < yLogin, `erreur à ${yErreur}, pseudo ${yPseudo}, identifiant ${yLogin}`);
  assert.equal(await pseudo.inputValue(), 'LEA');
  assert.equal(await teo.getByText('Compte enregistré').count(), 0);
  await teo.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/econnexion-2-pseudo-pris.png`, fullPage: true });
});

test('(d) à 360 px les actions sont empilées, « Enregistrer » d’abord', opts, async () => {
  await ouvrirMonCompte(lea);
  await lea.setViewportSize({ width: 360, height: 800 });
  await lea.getByLabel('Pseudo').fill('Autre pseudo');
  const e = await lea.getByRole('button', { name: rxExact('Enregistrer') }).boundingBox();
  const a = await lea.getByRole('button', { name: rxExact('Annuler') }).boundingBox();
  assert.ok(a.y >= e.y + e.height - 1, 'Annuler sous Enregistrer');
  assert.ok(Math.abs(a.x - e.x) < 2, 'même colonne');
  assert.equal(await lea.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
});

test('identifiant et mail vidés ensemble : refus hors champ « Gardez au moins un identifiant ou une adresse email. », saisie gardée, rien d’enregistré', opts, async () => {
  await lea.setViewportSize({ width: 1280, height: 800 });
  await lea.goto('/compte');
  await lea.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  const login = lea.getByLabel('Identifiant de connexion');
  const mail = lea.getByLabel('Adresse email');
  await lea.getByText('Connecté par :').waitFor();
  await mail.and(lea.locator('[value="lea@exemple.org"]')).waitFor();
  const l0 = await login.inputValue();
  await login.fill('');
  await mail.fill('');
  assert.equal(await lea.getByText(AVERT_LOGIN).count(), 1, 'vider l’identifiant avertit');
  assert.equal(await lea.getByText(AVERT_MAIL).count(), 1, 'vider l’adresse avertit');
  await lea.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await lea.getByText('Gardez au moins un identifiant ou une adresse email.').waitFor();
  assert.equal(await login.inputValue(), '');
  assert.equal(await lea.getByText('Compte enregistré').count(), 0);
  await lea.getByRole('button', { name: rxExact('Annuler') }).click();
  assert.equal(await login.inputValue(), l0);
  assert.equal(await mail.inputValue(), 'lea@exemple.org');
});

test('E-connexion-2 : connexion perdue à l’enregistrement, « Enregistrer » se désactive et la saisie reste', opts, async () => {
  const lea = (await connecte(browser, srv.base, 'Mira')).page;
  assert.equal((await lea.context().request.patch('/api/moi', { data: { pseudo: 'Max' } })).status(), 200);
  await lea.goto('/compte');
  await lea.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  await lea.getByLabel('Pseudo').and(lea.locator('[value="Max"]')).waitFor();
  // The save and the reconnection probe both fail: the connection stays lost.
  await lea.route('**/healthz', (route: Any) => route.abort());
  await lea.route('**/api/moi', (route: Any) => (route.request().method() === 'PATCH' ? route.abort() : route.continue()));
  await lea.getByLabel('Pseudo').fill('Maxime');
  const enregistrer = lea.getByRole('button', { name: rxExact('Enregistrer') });
  await enregistrer.click();
  await lea.locator('button[aria-disabled="true"]', { hasText: 'Enregistrer' }).waitFor();
  assert.equal(await lea.getByLabel('Pseudo').inputValue(), 'Maxime');
  assert.equal(await lea.getByText('Compte enregistré').count(), 0);
  await lea.unroute('**/api/moi');
  await lea.unroute('**/healthz');
});

test('E-connexion-2 : le compte ne se charge pas, « Impossible de charger votre compte. » puis « Réessayer » le montre', opts, async () => {
  const p = (await connecte(browser, srv.base, 'Antor')).page;
  let panne = true;
  await p.route('**/api/moi', (route: Any) => (panne ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.continue()));
  await p.goto('/compte');
  await p.getByText('Impossible de charger votre compte.').waitFor();
  panne = false;
  await p.getByRole('button', { name: 'Réessayer' }).click();
  await p.getByLabel('Identifiant de connexion').and(p.locator('[value="antor"]')).waitFor();
});

test('E-connexion-2 : au-delà de 40 caractères « Enregistrer » est inactif ; un échec d’enregistrement se lit au-dessus des boutons, la saisie reste', opts, async () => {
  const { page: p, ctx } = await connecte(browser, srv.base, 'antor');
  await p.goto('/compte');
  await p.getByLabel('Identifiant de connexion').and(p.locator('[value="antor"]')).waitFor();
  const pseudo = p.getByLabel('Pseudo');
  const enregistrer = p.getByRole('button', { name: rxExact('Enregistrer') });
  await pseudo.fill('a'.repeat(41));
  await p.getByText('41/40').waitFor();
  assert.equal(await enregistrer.isDisabled(), true);
  await pseudo.fill('Antor le Sage');
  await p.getByText('13/40').waitFor();
  assert.equal(await enregistrer.isDisabled(), false);

  const echec = async (corps: string, message: string) => {
    await p.route('**/api/moi', (route: Any) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 500, contentType: 'application/json', body: corps })
        : route.continue());
    await enregistrer.click();
    const lu = p.getByText(message);
    await lu.waitFor();
    assert.ok((await lu.boundingBox()).y < (await enregistrer.boundingBox()).y, `${message} au-dessus des boutons`);
    assert.equal(await pseudo.inputValue(), 'Antor le Sage');
    assert.equal(await p.getByText('Compte enregistré').count(), 0);
    await p.unroute('**/api/moi');
  };
  await echec('{"message":"Erreur interne."}', 'Erreur interne.');
  await echec('{}', 'Impossible d’enregistrer.');
  await ctx.close();
});

test('E-1 : avec un pseudo, l’accueil vide dit « Connecté en tant que » le pseudo et demande de donner l’identifiant', opts, async () => {
  const { page: p, ctx } = await connecte(browser, srv.base, 'teo');
  await p.goto('/compte');
  await p.getByLabel('Identifiant de connexion').and(p.locator('[value="teo"]')).waitFor();
  await p.getByLabel('Pseudo').fill('Dame Brume');
  const reponse = p.waitForResponse((r: Any) => r.url().endsWith('/api/moi') && r.request().method() === 'PATCH');
  await p.getByRole('button', { name: rxExact('Enregistrer') }).click();
  assert.equal((await reponse).status(), 200);
  await p.getByText('Compte enregistré').waitFor();
  await p.goto('/');
  await p.getByText('Donnez votre identifiant à votre MJ').waitFor();
  assert.ok((await p.locator('body').innerText()).includes('Connecté en tant que Dame Brume'));
  assert.equal(await p.locator('.accueil-vide .identifiant [title]').first().getAttribute('title'), 'teo');
  await ctx.close();
});

test('E-connexion-2 : tant que le compte n’est pas lu, des champs d’attente et aucun champ à saisir', opts, async () => {
  const { page: p, ctx } = await connecte(browser, srv.base, 'Antor');
  let rendre: () => void = () => {};
  const attente = new Promise<void>((r) => (rendre = r));
  await p.route('**/api/moi', async (route: Any) => {
    await attente;
    await route.continue();
  });
  await p.goto('/compte');
  await p.getByLabel('Chargement de votre compte').locator('.squelette').first().waitFor();
  assert.equal(await p.getByLabel('Identifiant de connexion').count(), 0);
  assert.equal(await p.getByRole('button', { name: rxExact('Enregistrer') }).count(), 0);
  rendre();
  await p.getByLabel('Identifiant de connexion').and(p.locator('[value="antor"]')).waitFor();
  assert.equal(await p.getByLabel('Chargement de votre compte').count(), 0);
  await ctx.close();
});

// Named failure: the universe menu lacks « Mon compte », puts it under the tokens, stays open or goes elsewhere.
async function monCompteDepuisLeMenuUnivers(largeur: number, hauteur: number) {
  const { page: p, ctx } = await connecte(browser, srv.base, 'Antor');
  await creerUnivers(p, `Univers du menu ${largeur}`);
  await p.waitForURL(/\/univers\/[^/]+$/);
  await p.setViewportSize({ width: largeur, height: hauteur });
  const menu = await ouvrirMenuUnivers(p);
  const bloc = menu.getByRole('region', { name: 'Compte' });
  const compte = bloc.getByRole('link', { name: rxExact('Mon compte') });
  const jetons = bloc.getByRole('link', { name: rxExact('Mes jetons d’API') });
  assert.equal(await compte.locator('svg.lucide-user-round').count(), 1);
  await compte.scrollIntoViewIfNeeded();
  const c = await compte.boundingBox();
  const j = await jetons.boundingBox();
  assert.ok(c.y + c.height <= j.y + 1, `« Mon compte » (${c.y}) au-dessus de « Mes jetons d’API » (${j.y})`);
  await p.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/menu-univers-mon-compte-${largeur}.png` });
  await compte.click();
  await menu.waitFor({ state: 'hidden' });
  await p.waitForURL((u: URL) => u.pathname === '/compte');
  await p.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  await ctx.close();
}

test('(e) menu d’univers au bureau (1280 px) : « Mon compte » au-dessus des jetons, le choisir ferme le menu et ouvre /compte', opts, () => monCompteDepuisLeMenuUnivers(1280, 800));

test('(e) menu d’univers au téléphone (390 px) : « Mon compte » au-dessus des jetons, le choisir ferme le menu et ouvre /compte', opts, () => monCompteDepuisLeMenuUnivers(390, 844));

// B-connexion-9 on screen: what the person reads when they clear a sign-in value, and when they write one that another
// account left. Named failures: clearing a set login or mail warns nobody (only a change does); a reserved value is
// refused elsewhere than under its field, or in words that say it is a former one.
async function ouvrirMonCompteDirect(p: Any) {
  await p.goto('/compte');
  await p.getByRole('heading', { name: 'Mon compte', level: 1 }).waitFor();
  await p.getByLabel('Identifiant de connexion').waitFor();
}
const capture = (p: Any, nom: string) => p.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/${nom}.png`, fullPage: true });

test('E-connexion-2 : vider un identifiant ou une adresse déjà remplis avertit sous le champ, à 390 px sans défilement horizontal', opts, async () => {
  const mira = (await connecte(browser, srv.base, 'Mira')).page;
  await ouvrirMonCompteDirect(mira);
  await mira.getByLabel('Adresse email').fill('mira@exemple.org');
  await mira.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await mira.getByText('Compte enregistré').first().waitFor();
  await ouvrirMonCompteDirect(mira);
  await mira.setViewportSize({ width: 390, height: 844 });
  assert.equal(await mira.getByText(AVERT_LOGIN).count() + await mira.getByText(AVERT_MAIL).count(), 0);
  await mira.getByLabel('Identifiant de connexion').fill('');
  await mira.getByText(AVERT_LOGIN).waitFor();
  await mira.getByLabel('Adresse email').fill('');
  await mira.getByText(AVERT_MAIL).waitFor();
  assert.equal(await mira.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  await capture(mira, 'econnexion-2-champs-vides-390');
  await mira.setViewportSize({ width: 1280, height: 800 });
});

test('E-connexion-2 : un identifiant quitté par un autre compte est refusé sous son champ avec les mots d’une valeur prise', opts, async () => {
  const mira = (await connecte(browser, srv.base, 'Mira')).page;
  const antor = (await connecte(browser, srv.base, 'Antor')).page;
  await ouvrirMonCompteDirect(mira);
  const login = mira.getByLabel('Identifiant de connexion');
  assert.equal(await login.inputValue(), 'mira');
  await login.fill('mira.b');
  await mira.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await mira.getByText('Compte enregistré').first().waitFor();

  await ouvrirMonCompteDirect(antor);
  const autre = antor.getByLabel('Identifiant de connexion');
  await autre.fill('mira');
  await antor.getByRole('button', { name: rxExact('Enregistrer') }).click();
  const erreur = antor.getByText('Erreur : Cet identifiant est déjà pris.');
  await erreur.waitFor();
  const yLogin = (await autre.boundingBox()).y;
  const yErreur = (await erreur.boundingBox()).y;
  const yMail = (await antor.getByLabel('Adresse email').boundingBox()).y;
  assert.ok(yErreur > yLogin && yErreur < yMail, `erreur à ${yErreur}, identifiant ${yLogin}, adresse ${yMail}`);
  assert.equal(await autre.inputValue(), 'mira');
  await capture(antor, 'econnexion-2-identifiant-reserve');
});

// E-4 and E-5 with an account that has no login (a guest's case): it is named by its mail, and the screen still knows it
// is the reader who left (E-4: back to E-1; E-5: the universe stays selected and its count follows).
// Named failure: the screen recognises « myself » by the login only, so an account without one stays on a members page
// it can no longer read, or keeps offering to open it.
test('AD-connexion-4 · un compte sans identifiant qui se retire : E-4 le ramène à « Mes univers », E-5 garde l’univers choisi sans « Ouvrir »', opts, async () => {
  const mira = (await connecte(browser, srv.base, 'Mira')).page;
  const admin = (await connecte(browser, srv.base, 'Admin')).page;
  const antor = (await connecte(browser, srv.base, 'Antor')).page;
  const sansIdentifiant = async (p: Any, mail: string) => {
    const r = await p.request.patch('/api/moi', { data: { pseudo: '', mail, login: '' } });
    assert.equal(r.status(), 200, await r.text());
    const moi = await r.json();
    assert.deepEqual([moi.username, moi.nom, moi.identifiant], [null, mail, mail]);
  };
  await sansIdentifiant(mira, 'mira.invitee@exemple.org');
  await sansIdentifiant(admin, 'maitre@exemple.org');
  const cree = await antor.request.post('/api/univers', { data: { nom: 'Les Passants' } });
  assert.equal(cree.status(), 201, await cree.text());
  const univers = (await cree.json()).id;
  for (const username of ['mira.invitee@exemple.org', 'maitre@exemple.org']) {
    const r = await antor.request.post(`/api/univers/${univers}/membres`, { data: { username, role: 'mj' } });
    assert.equal(r.status(), 201, await r.text());
  }

  const retirer = async (p: Any, nom: string) => {
    await p.getByRole('button', { name: rxExact(`Retirer ${nom}`) }).click();
    await p.getByText(`Retirer ${nom} de Les Passants ?`).waitFor();
    const reponse = p.waitForResponse((r: Any) => r.request().method() === 'DELETE' && r.url().includes('/membres/'));
    // the confirmation button carries the name as its visible label; the row's own only says « Retirer »
    await p.getByRole('button', { name: rxExact(`Retirer ${nom}`) }).last().click();
    assert.equal((await reponse).status(), 204);
  };

  await mira.goto(`/univers/${univers}/membres`);
  await mira.getByRole('heading', { name: 'Membres', level: 1 }).waitFor();
  await retirer(mira, 'mira.invitee@exemple.org');
  await mira.waitForURL((u: URL) => u.pathname === '/');
  await mira.getByRole('heading', { name: 'Mes univers' }).waitFor();
  await attendre(mira);
  assert.equal(await mira.getByText('Les Passants').count(), 0);

  await admin.goto(`/administration/univers/${univers}`);
  const ligne = admin.getByRole('link', { name: /Les Passants/ });
  await ligne.getByText('2 membres').waitFor();
  const ouvrir = admin.getByRole('link', { name: rxExact('Ouvrir') });
  await ouvrir.waitFor(); // a member: « Ouvrir » leads to the universe
  await retirer(admin, 'maitre@exemple.org');
  await ligne.getByText('1 membre', { exact: true }).waitFor();
  await ouvrir.waitFor({ state: 'detached' }); // no longer a member: nothing to open
  assert.equal(new URL(admin.url()).pathname, `/administration/univers/${univers}`);
});
