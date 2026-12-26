// ecrans: membres, administration, systeme-membres
// AD-connexion-7, E-4 : le MJ tape « Zo », choisit « Zoé » (le nom affiché d'un compte), « Ajouter » : « Zoé » est listée Joueur.
// La suite du même test mesure l'aide du champ : sous le champ et au-dessus de « Rôle » sur E-4 (360, 390) et E-5 (360), la ligne alignée à 1280.
// Puis, à 360, 390 et 760 px sur E-4 et E-5 : champ sur toute la largeur, « Rôle » et « Ajouter » ensemble sur la ligne d'en dessous.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { type Any, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const AIDE = 'Identifiant, adresse email ou nom affiché.';
const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let p: Any;

type Rect = { left: number; right: number; top: number; bottom: number };
const coupe = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Rectangles of the add form « Ajouter un membre » (E-4 and E-5) at a width. */
async function mesurer(page: Any, largeur: number) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await attendre(page);
  const form = page.getByRole('form', { name: 'Ajouter un membre' });
  await form.getByText(AIDE).waitFor();
  return form.evaluate((f: Any, texte: string) => {
    const r = (e: Any) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
    const role = f.querySelector('select');
    return {
      form: r(f),
      champ: r(f.querySelector('input')),
      aide: r([...f.querySelectorAll('p')].find((p: Any) => p.textContent === texte)),
      libelle: r([...f.querySelectorAll('label')].find((l: Any) => l.htmlFor === role.id)),
      role: r(role),
      bouton: r(f.querySelector('button[type=submit]')),
    };
  }, AIDE) as Promise<Record<'form' | 'champ' | 'aide' | 'libelle' | 'role' | 'bouton', Rect>>;
}

async function aideEntreChampEtRole(page: Any, ecran: string, largeur: number) {
  const m = await mesurer(page, largeur);
  const ou = `${ecran} à ${largeur} px : ${JSON.stringify(m)}`;
  assert.ok(!coupe(m.aide, m.champ), `l’aide coupe le champ, ${ou}`);
  assert.ok(!coupe(m.aide, m.libelle), `l’aide coupe « Rôle », ${ou}`);
  assert.ok(!coupe(m.aide, m.role), `l’aide coupe la liste des rôles, ${ou}`);
  assert.ok(m.aide.top >= m.champ.bottom - 0.5 && m.aide.bottom <= m.libelle.top + 0.5, `l’aide n’est pas entre le champ et « Rôle », ${ou}`);
}

/** Livre (4), 760px and under: the field takes the form's width, role and button share the line below it. */
async function roleEtBoutonSousLeChamp(page: Any, ecran: string, largeur: number) {
  const m = await mesurer(page, largeur);
  const ou = `${ecran} à ${largeur} px : ${JSON.stringify(m)}`;
  assert.ok(Math.abs(m.champ.left - m.form.left) <= 2 && Math.abs(m.champ.right - m.form.right) <= 2, `le champ n’a pas toute la largeur, ${ou}`);
  assert.ok(Math.abs(m.role.top - m.bouton.top) <= 2, `« Rôle » et « Ajouter » ne sont pas à la même hauteur, ${ou}`);
  assert.ok(m.role.top >= m.aide.bottom - 0.5, `« Rôle » n’est pas sous le champ et son aide, ${ou}`);
  assert.ok(m.bouton.left >= m.role.right - 0.5, `« Ajouter » n’est pas à droite de « Rôle », ${ou}`);
  assert.ok(m.bouton.right <= m.form.right + 0.5, `« Ajouter » sort du formulaire, ${ou}`);
  assert.ok(m.form.left >= 0 && m.form.right <= largeur + 0.5, `le formulaire sort de l’écran, ${ou}`);
}

async function ligneAlignee(page: Any, ecran: string) {
  const m = await mesurer(page, 1280);
  const hauts = [m.champ.top, m.role.top, m.bouton.top];
  assert.ok(Math.max(...hauts) - Math.min(...hauts) <= 2, `${ecran} à 1280 px : champ, Rôle et Ajouter à ${hauts}`);
  assert.ok(m.aide.top >= m.champ.bottom - 0.5 && !coupe(m.aide, m.role), `${ecran} à 1280 px : l’aide n’est pas sous le champ`);
}

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  const zoe = await connecte(browser, srv.base, 'Léa');
  const r = await zoe.ctx.request.patch('/api/moi', { data: { pseudo: 'Zoé' } });
  assert.equal(r.status(), 200);
  p = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(p, 'Nom affiché');
  await p.getByRole('heading', { name: 'Nom affiché', level: 1 }).waitFor();
  await allerMembres(p);
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-4 : « Zo » propose « Zoé », la choisir puis « Ajouter » liste « Zoé » Joueur ; le texte d’aide est affiché', opts, async () => {
  assert.ok(await p.getByText('Identifiant, adresse email ou nom affiché.').isVisible());
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('Zo');
  const option = p.getByRole('option', { name: 'Zoé' });
  await option.waitFor();
  assert.equal(await p.getByRole('option', { name: 'lea' }).count(), 0);
  await option.click();
  assert.equal(await champ.inputValue(), 'Zoé');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de Zoé').waitFor();
  assert.match(await p.getByLabel('Rôle de Zoé').evaluate((e: Any) => e.value ?? e.textContent), /joueur/i);
  await attendre(p);

  await ligneAlignee(p, 'E-4');
  for (const largeur of [360, 390]) await aideEntreChampEtRole(p, 'E-4', largeur);
  for (const largeur of [360, 390, 760]) await roleEtBoutonSousLeChamp(p, 'E-4', largeur);
  const liste = await (await p.context().request.get('/api/univers')).json();
  const univers = (liste.univers ?? liste).find((u: Any) => u.nom === 'Nom affiché')?.id;
  assert.ok(univers, JSON.stringify(liste));
  const admin = (await connecte(browser, srv.base, 'Admin')).page;
  await admin.goto(`/administration/univers/${univers}`);
  await ligneAlignee(admin, 'E-5');
  await aideEntreChampEtRole(admin, 'E-5', 360);
  for (const largeur of [360, 390, 760]) await roleEtBoutonSousLeChamp(admin, 'E-5', largeur);
});

// Deux comptes au pseudo « Max » : choisir une ligne proposée ajoute ce compte-là, le texte « Max » seul n'ajoute personne.
describe('homonymes', () => {
  const REFUS = 'Plusieurs comptes portent ce nom : saisissez son adresse email.';
  let srv: Awaited<ReturnType<typeof startServer>>;
  let browser: Any;
  let mj: Any;
  let admin: Any;
  let uid = 0;
  let sid = 0;

  before(async () => {
    srv = await startServer();
    browser = await launch();
    for (const compte of ['Léa', 'Teo']) {
      const s = await connecte(browser, srv.base, compte);
      assert.equal((await s.ctx.request.patch('/api/moi', { data: { pseudo: 'Max' } })).status(), 200);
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
});
