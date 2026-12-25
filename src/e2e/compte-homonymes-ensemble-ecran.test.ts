// ecrans: membres, administration, systeme-membres, compte
// Besoin « seconde connexion » (ajout d'un compte par son nom affiché, « Mon compte »), vu à l'écran : deux comptes au pseudo
// « Max » ; choisir une ligne proposée ajoute ce compte-là, le texte « Max » seul n'ajoute personne.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, startServer } from './harnais.test.js';

const opts = { timeout: 120000 };
const REFUS = 'Plusieurs comptes portent ce nom : saisissez son adresse email.';
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let mj: Any;
let admin: Any;
let lea: Any;
let uid = 0;
let sid = 0;

before(async () => {
  srv = await startServer();
  browser = await launch();
  for (const compte of ['Léa', 'Teo']) {
    const s = await connecte(browser, srv.base, compte);
    assert.equal((await s.ctx.request.patch('/api/moi', { data: { pseudo: 'Max' } })).status(), 200);
    if (compte === 'Léa') lea = s.page;
  }
  mj = await connecte(browser, srv.base, 'Antor');
  await creerUnivers(mj.page, 'Homonymes');
  await mj.page.getByRole('heading', { name: 'Homonymes', level: 1 }).waitFor();
  const corps = await (await mj.ctx.request.get('/api/univers')).json();
  uid = (corps.univers ?? corps).find((u: Any) => u.nom === 'Homonymes').id;
  const sys = await mj.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Zeta' } });
  assert.equal(sys.status(), 201);
  sid = (await sys.json()).id;
  admin = await connecte(browser, srv.base, 'Admin');
}, { timeout: 180000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

const champ = (p: Any) => p.getByRole('combobox', { name: 'Identifiant du compte' });
// The add form of E-4 and E-5 is named; E-15 has a single « Ajouter ».
const ajouter = (p: Any) =>
  p.url().includes('/systemes/')
    ? p.getByRole('button', { name: rxExact('Ajouter') })
    : p.getByRole('form', { name: 'Ajouter un membre' }).getByRole('button', { name: rxExact('Ajouter') });
const lus = async (s: Any, url: string) => (await (await s.ctx.request.get(url)).json()) as { username: string }[] & { membres?: { username: string }[] };
const logins = async (s: Any, url: string) => {
  const c = await lus(s, url);
  return (c.membres ?? c).map((m) => m.username).sort();
};

/** Types « Max » without picking, is refused; then picks the second « Max » offered and adds it. */
async function choisirUnHomonyme(p: Any) {
  await champ(p).fill('Max');
  await p.getByRole('option', { name: 'Max' }).nth(1).waitFor();
  await ajouter(p).click();
  await p.getByRole('alert').filter({ hasText: REFUS }).waitFor();
  await champ(p).fill('');
  await champ(p).fill('Ma');
  await p.getByRole('option', { name: 'Max' }).nth(1).waitFor();
  assert.equal(await p.getByRole('option', { name: 'Max' }).count(), 2);
  await p.getByRole('option', { name: 'Max' }).nth(1).click();
  assert.equal(await champ(p).inputValue(), 'Max');
  const reponse = p.waitForResponse((r: Any) => r.request().method() === 'POST' && r.url().includes('/membres'));
  await ajouter(p).click();
  assert.equal((await reponse).status(), 201);
  await attendre(p);
}

test('E-4 : « Max » tapé n’ajoute personne ; le « Max » choisi dans la liste est ajouté', opts, async () => {
  await allerMembres(mj.page);
  await choisirUnHomonyme(mj.page);
  await mj.page.getByLabel('Rôle de Max').waitFor();
  const membres = await logins(mj, `/api/univers/${uid}/membres`);
  assert.equal(membres.length, 2);
  assert.ok(membres.includes('antor') && (membres.includes('lea') || membres.includes('teo')), String(membres));
});

test('E-4 : une ligne choisie puis le texte retapé à la main n’ajoute pas le compte choisi avant', opts, async () => {
  const p = mj.page;
  // One « Max » is left to offer; the typed text still names two accounts.
  await champ(p).fill('Ma');
  await p.getByRole('option', { name: 'Max' }).click();
  await champ(p).fill('Ma');
  await champ(p).fill('Max');
  await ajouter(p).click();
  await p.getByRole('alert').filter({ hasText: REFUS }).waitFor();
  assert.equal((await logins(mj, `/api/univers/${uid}/membres`)).length, 2);
});

test('E-5 : le « Max » choisi dans la liste est ajouté par l’admin', opts, async () => {
  const p = admin.page;
  // Empties the universe of its « Max » so that two are offered again.
  const c = await lus(admin, `/api/instance/univers/${uid}/membres`);
  for (const m of (c.membres ?? c) as Any[]) {
    if (m.username !== 'antor') await admin.ctx.request.delete(`/api/instance/univers/${uid}/membres/${m.compteId}`);
  }
  await p.goto(`/administration/univers/${uid}`);
  await p.getByText('1 membre', { exact: false }).first().waitFor();
  await choisirUnHomonyme(p);
  await p.getByLabel('Rôle de Max').waitFor();
  assert.equal((await logins(admin, `/api/instance/univers/${uid}/membres`)).length, 2);
});

test('E-15 : le « Max » choisi dans la liste devient MJ du système', opts, async () => {
  const p = admin.page;
  await p.goto(`/systemes/${sid}/membres`);
  await champ(p).waitFor();
  const avant = (await logins(admin, `/api/instance/systemes/${sid}/membres`)).length;
  await choisirUnHomonyme(p);
  await p.getByRole('button', { name: 'Retirer Max' }).waitFor();
  assert.equal((await logins(admin, `/api/instance/systemes/${sid}/membres`)).length, avant + 1);
});

test('E-connexion-2 : connexion perdue à l’enregistrement, « Enregistrer » se désactive et la saisie reste', opts, async () => {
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
  const p = (await connecte(browser, srv.base, 'Mira')).page;
  let panne = true;
  await p.route('**/api/moi', (route: Any) => (panne ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.continue()));
  await p.goto('/compte');
  await p.getByText('Impossible de charger votre compte.').waitFor();
  panne = false;
  await p.getByRole('button', { name: 'Réessayer' }).click();
  await p.getByLabel('Identifiant de connexion').and(p.locator('[value="mira"]')).waitFor();
});
