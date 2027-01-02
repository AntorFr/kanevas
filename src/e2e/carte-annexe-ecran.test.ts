// ecrans: carte
// sujet: cadre
// Black-box tests of kanevas-navigation-univers-annexe-cartes (E-11, AD-annexe-4, AD-annexe-6), written from its exit
// criterion: every role selects a token or a node, « Fiche » opens the sheet at the side (E-43), « Ouvrir la fiche » then
// « Retour à la carte » give the selection and the tab back, a map hidden meanwhile answers « Page introuvable. ».
// Real server in stub mode + real Chromium; expected texts are literals.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  connecte,
  creerUnivers,
  launch,
  rx,
  rxExact,
  skipBrowser,
  startServer,
  texte,
} from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';
let aldric = 0;
let guilde = 0;
let illustree = 0;
let graphe = 0;

async function api(page: Any, method: string, path: string, data?: unknown) {
  const r = await page.request.fetch(path, { method, data });
  return { status: r.status(), body: await r.json().catch(() => null) };
}
const base = (cid: number) => `/api/univers/${uid}/cartes/${cid}`;
async function ouvrir(page: Any, cid: number) {
  await page.goto(`/univers/${uid}/cartes/${cid}`);
  await page.locator('.carte-zone, h1, [role=alert]').first().waitFor();
  await attendre(page);
}
const token = (page: Any, titre: string) => page.locator('.carte-token').filter({ has: page.locator('span', { hasText: titre }) }).first();
const barre = (page: Any) => page.getByRole('toolbar', { name: rx('Actions de ') });
const appuyes = (page: Any) => page.locator('.carte-token[aria-pressed=true]').count();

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
  const lisible = async (fid: number) => {
    const sec = (await api(antor, 'POST', `/api/univers/${uid}/fiches/${fid}/sections`, { titre: 'Présentation', contenu: 'Texte public.\n\n:::mj\nSecret du MJ\n:::' })).body;
    assert.equal((await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${fid}/sections/${sec.id}`, { joueursLisent: true })).status, 200);
  };
  aldric = (await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'personnage', titre: 'Maître Aldric', charge: { pj: false } })).body.id;
  guilde = (await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'faction', titre: 'La Guilde' })).body.id;
  await lisible(aldric);
  await lisible(guilde);
  illustree = (await api(antor, 'POST', `/api/univers/${uid}/cartes`, { titre: 'La ville de Brume', forme: 'illustree', visible: true })).body.id;
  graphe = (await api(antor, 'POST', `/api/univers/${uid}/cartes`, { titre: 'Les factions', forme: 'graphe', visible: true })).body.id;
  assert.equal((await api(antor, 'PATCH', base(illustree), { visible: true })).status, 200);
  assert.equal((await api(antor, 'PATCH', base(graphe), { visible: true })).status, 200);
  assert.equal((await api(antor, 'POST', `${base(illustree)}/elements`, { ficheId: aldric, x: 40, y: 40 })).status, 201);
  assert.equal((await api(antor, 'POST', `${base(graphe)}/elements`, { ficheId: guilde })).status, 201);
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-11 Léa touche une épingle : elle se sélectionne, la barre dit son titre et « Fiche », sans « Retirer de la carte » ; la carte reste là', opts, async () => {
  await ouvrir(lea, illustree);
  const avant = lea.url();
  await token(lea, 'Maître Aldric').click();
  await barre(lea).waitFor();
  assert.equal(lea.url(), avant, 'le toucher ne navigue pas');
  assert.equal(await appuyes(lea), 1);
  assert.deepEqual((await barre(lea).innerText()).split('\n').map((l: string) => l.trim()).filter(Boolean), ['Maître Aldric', 'Personnage', 'Fiche']);
  assert.equal(await barre(lea).getByRole('button', { name: rx('Retirer') }).count(), 0);
  assert.equal(await lea.getByRole('link', { name: rxExact('Ouvrir la fiche') }).count(), 0);
  assert.equal(await lea.locator('a.carte-token').count(), 0, 'plus de lien : un bouton sélectionnable');
});

test('E-11 Léa ne déplace pas l’épingle : le glisser et les flèches ne changent aucune position', opts, async () => {
  await ouvrir(lea, illustree);
  const avant = (await api(antor, 'GET', base(illustree))).body.elements[0];
  const t = token(lea, 'Maître Aldric');
  const b = await t.boundingBox();
  await lea.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await lea.mouse.down();
  await lea.mouse.move(b.x + b.width / 2 + 120, b.y + b.height / 2 + 60, { steps: 6 });
  await lea.mouse.up();
  await t.focus();
  await lea.keyboard.press('ArrowRight');
  await lea.keyboard.press('Shift+ArrowDown');
  await attendre(lea);
  const apres = (await api(antor, 'GET', base(illustree))).body.elements[0];
  assert.deepEqual([apres.x, apres.y], [avant.x, avant.y]);
  const apresPage = (await api(lea, 'PATCH', `${base(illustree)}/elements/${avant.id}`, { x: 1, y: 1 })).status;
  assert.ok(apresPage === 403 || apresPage === 404, `écriture de Léa refusée : ${apresPage}`);
});

test('E-11 Échap et un clic sur la carte vide vident la sélection', opts, async () => {
  await ouvrir(lea, illustree);
  await token(lea, 'Maître Aldric').click();
  await barre(lea).waitFor();
  await lea.keyboard.press('Escape');
  await barre(lea).waitFor({ state: 'detached' });
  assert.equal(await appuyes(lea), 0);
  await token(lea, 'Maître Aldric').click();
  await barre(lea).waitFor();
  const c = await lea.locator('.carte-cadre').boundingBox();
  // An empty spot, clear of the banner on top, of the token (at 40 %) and of the bar at the bottom.
  await lea.mouse.click(c.x + c.width * 0.15, c.y + c.height * 0.2);
  await barre(lea).waitFor({ state: 'detached' });
  assert.equal(await appuyes(lea), 0);
});

test('E-11 Léa : « Fiche » ouvre E-43 sans bloc MJ ; « Ouvrir la fiche » puis « Retour à la carte » rendent l’épingle sélectionnée, E-43 fermé', opts, async () => {
  await ouvrir(lea, illustree);
  await token(lea, 'Maître Aldric').click();
  await barre(lea).getByRole('button', { name: rxExact('Fiche') }).click();
  const ouvrirFiche = lea.getByRole('button', { name: rxExact('Ouvrir la fiche') });
  await ouvrirFiche.waitFor();
  await lea.getByText('Texte public.').first().waitFor();
  const t = await texte(lea);
  assert.ok(t.includes('Texte public.'), 'la fiche est lue à côté');
  assert.ok(!t.includes('Secret du MJ'), 'aucun bloc MJ pour Léa');
  assert.ok(lea.url().includes(`/cartes/${illustree}`), 'E-43 ne change pas de page');
  await lea.screenshot({ path: '/tmp/carte-annexe-lea-e43.png' });
  await ouvrirFiche.click();
  await lea.waitForURL(rx(`/fiche/${aldric}`));
  await lea.getByRole('heading', { name: 'Maître Aldric', level: 1 }).waitFor();
  await lea.getByRole('link', { name: rxExact('Retour à la carte') }).or(lea.getByRole('button', { name: rxExact('Retour à la carte') })).first().click();
  await lea.waitForURL(rx(`/cartes/${illustree}`));
  await lea.locator('.carte-token[aria-pressed=true]').waitFor();
  await barre(lea).waitFor();
  assert.equal(await lea.getByRole('button', { name: rxExact('Ouvrir la fiche') }).count(), 0, 'E-43 est fermé au retour');
});

test('E-11 Antor : l’onglet du panneau et le nœud du graphe sélectionné reviennent avec « Retour à la carte »', opts, async () => {
  await ouvrir(antor, graphe);
  await antor.getByRole('tab', { name: rxExact('Propriétés') }).click();
  await antor.locator('.graphe .carte-token[aria-label="La Guilde"]').click();
  await antor.getByRole('toolbar').getByRole('button', { name: rxExact('Fiche') }).click();
  await antor.getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await antor.waitForURL(rx(`/fiche/${guilde}`));
  await antor.getByRole('link', { name: rxExact('Retour à la carte') }).or(antor.getByRole('button', { name: rxExact('Retour à la carte') })).first().click();
  await antor.waitForURL(rx(`/cartes/${graphe}`));
  await antor.locator('.graphe .carte-token[aria-pressed=true]').waitFor();
  assert.equal(await antor.getByRole('tab', { name: rxExact('Propriétés') }).getAttribute('aria-selected'), 'true');
  assert.equal(await antor.getByRole('button', { name: rxExact('Ouvrir la fiche') }).count(), 0);
});

test('E-11 un lien de l’onglet « Sur la carte » mène à E-9 avec « Retour à la carte »', opts, async () => {
  await ouvrir(antor, illustree);
  await antor.getByRole('tab', { name: rxExact('Sur la carte') }).click();
  await antor.locator('.carte-sur').getByRole('link', { name: rxExact('Maître Aldric') }).click();
  await antor.waitForURL(rx(`/fiche/${aldric}`));
  await antor.getByRole('link', { name: rxExact('Retour à la carte') }).or(antor.getByRole('button', { name: rxExact('Retour à la carte') })).first().waitFor();
});

test('E-11 la carte cachée par Antor pendant que Léa lit la fiche entière : « Page introuvable. » au retour, rien de l’état gardé', opts, async () => {
  await ouvrir(lea, illustree);
  await token(lea, 'Maître Aldric').click();
  await barre(lea).getByRole('button', { name: rxExact('Fiche') }).click();
  await lea.getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await lea.waitForURL(rx(`/fiche/${aldric}`));
  assert.equal((await api(antor, 'PATCH', base(illustree), { visible: false })).status, 200);
  try {
    await lea.getByRole('link', { name: rxExact('Retour à la carte') }).or(lea.getByRole('button', { name: rxExact('Retour à la carte') })).first().click();
    await lea.getByText(rx('Page introuvable.')).waitFor();
    assert.equal(await lea.locator('.carte-token').count(), 0);
    assert.equal(await barre(lea).count(), 0, 'rien de l’état gardé');
    assert.ok(!(await texte(lea)).includes('Maître Aldric'), 'ni titre ni sélection');
  } finally {
    await api(antor, 'PATCH', base(illustree), { visible: true });
  }
});
