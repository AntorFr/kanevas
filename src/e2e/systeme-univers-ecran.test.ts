// ecrans: systeme-univers
// temoin: systeme-univers
// Écran de kanevas-espace-systeme-univers-ecran (E-41, docs/ecrans.md) : « Vos univers » d'un système, lu par ce que le compte voit.
// Les droits (aucun nom d'un univers sans rôle) ont leur porte dans l'API des systèmes ; ici, ce que l'utilisateur lit.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-univers-ecran : « Vos univers » d’un système', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, lea: Any, mira: Any, teo: Any;
  let sid = 0;
  const ids: number[] = [];
  const LONG = 'Nom très long '.repeat(6).slice(0, 79) + 'Z';

  before(async () => {
    s = await startServer();
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    lea = await connecte(browser, s.base, 'Léa');
    mira = await connecte(browser, s.base, 'Mira');
    teo = await connecte(browser, s.base, 'Teo');
    for (const c of [antor, lea, mira, teo]) c.page.setDefaultTimeout(30000);
    const nouveau = async (nom: string) => {
      const r = await antor.ctx.request.post('/api/univers', { data: { nom, description: 'd' } });
      assert.equal(r.status(), 201);
      return (await r.json()).id as number;
    };
    // Zeta is attached to 12 universes Léa reads (11 as a player, one as a GM, one with an 80-character name) and to « Caché » where she has no role.
    const premier = await nouveau('Joueur 1');
    const sys = await antor.ctx.request.post(`/api/univers/${premier}/systeme-nouveau`, { data: { nom: 'Zeta' } });
    assert.equal(sys.status(), 201);
    sid = (await sys.json()).id;
    ids.push(premier);
    for (let i = 2; i <= 10; i++) ids.push(await nouveau(`Joueur ${i}`));
    ids.push(await nouveau(LONG));
    ids.push(await nouveau('Forge-Lune'));
    const cache = await nouveau('Caché');
    for (const id of [...ids, cache]) {
      if (id !== premier) assert.equal((await antor.ctx.request.put(`/api/univers/${id}/systeme`, { data: { systemeId: sid } })).status(), 204);
    }
    for (const id of ids) {
      const role = id === ids[11] ? 'mj' : 'joueur';
      assert.equal((await antor.ctx.request.post(`/api/univers/${id}/membres`, { data: { username: 'lea', role } })).status(), 201);
    }
    // Mira: a GM of Zeta only (no universe); a second system with no universe at all.
    const admin = await connecte(browser, s.base, 'Admin');
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } })).status(), 201);
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  async function va(p: Any, adresse: string): Promise<string> {
    await p.goto(adresse);
    await attendre(p);
    return p.locator('body').innerText();
  }

  it('Léa lit « Vos univers », sa ligne, douze cartes avec leur rôle, « Caché » nulle part ; chaque carte mène à son univers', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    const t = await va(p, `/systemes/${sid}/univers`);
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    assert.match(t, /Les univers où vous jouez avec ce système\./);
    const cartes = p.getByRole('list', { name: 'Vos univers' }).getByRole('link');
    assert.equal(await cartes.count(), 12);
    assert.doesNotMatch(t, /Caché/);
    await p.getByRole('link', { name: 'Forge-Lune — MJ', exact: true }).waitFor();
    await p.getByRole('link', { name: 'Joueur 3 — Joueur', exact: true }).waitFor();
    // the long name: cut at 24 characters, whole in the tooltip
    const long = p.getByRole('link', { name: `${LONG} — Joueur`, exact: true });
    assert.equal(await long.getAttribute('title'), LONG);
    const vu = await long.locator('.nom-u').innerText();
    assert.equal(Array.from(vu).length, 25);
    assert.ok(vu.endsWith('…'));
    // the barre says where we are
    assert.match(await p.getByRole('complementary', { name: 'Barre latérale' }).innerText(), /Vos univers/);
    await p.screenshot({ path: '/tmp/kanevas-systeme-univers-lea.png', fullPage: true });
    await p.setViewportSize({ width: 390, height: 800 });
    const xs = new Set<number>();
    for (const i of [0, 1, 2]) xs.add(Math.round((await cartes.nth(i).boundingBox()).x));
    assert.equal(xs.size, 1, 'une colonne à 390 px');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'pas de défilement horizontal');
    await p.screenshot({ path: '/tmp/kanevas-systeme-univers-lea-390.png', fullPage: true });
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.screenshot({ path: '/tmp/kanevas-systeme-univers-lea-sombre.png', fullPage: true });
    await p.emulateMedia({ colorScheme: 'light' });
    await p.getByRole('link', { name: 'Forge-Lune — MJ', exact: true }).click();
    await p.waitForURL(`**/univers/${ids[11]}**`);
  });

  it('aucun total d’univers n’y paraît : le nombre des univers rattachés dirait, par différence avec les cartes, qu’il y en a un où Léa n’a pas de rôle', { timeout: 120000 }, async () => {
    const t = await va(lea.page, `/systemes/${sid}/univers`);
    await lea.page.getByRole('heading', { name: 'Vos univers' }).waitFor();
    assert.doesNotMatch(t, /\d+\s+univers/i);
    assert.doesNotMatch(t, /utilisé par/);
  });

  it('un MJ du système sans univers et un compte sans rôle lisent « Page introuvable. »', { timeout: 120000 }, async () => {
    await va(mira.page, `/systemes/${sid}/univers`);
    await mira.page.getByText('Page introuvable.').waitFor();
    await va(teo.page, `/systemes/${sid}/univers`);
    await teo.page.getByText('Page introuvable.').waitFor();
    assert.doesNotMatch(await teo.page.locator('body').innerText(), /Joueur 1|Forge-Lune|Caché/);
  });

  it('la barre : « Vos univers » en tête et courante pour Léa, ?mode=joueur porté ; absente pour Mira (MJ sans univers) et l’admin seul', { timeout: 120000 }, async () => {
    const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}/univers`);
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    // after the two fixed outside-universe links, « Vos univers » opens the system's own group
    const libelles = (await barre(p).locator('a.item').allInnerTexts()).map((t: string) => t.trim());
    // the fixed links are « Systèmes de jeu » and, for a GM somewhere, « Sonothèque » (E-33)
    const dehors = Math.max(libelles.indexOf('Systèmes de jeu'), libelles.indexOf('Sonothèque'));
    assert.ok(dehors >= 0);
    assert.equal(libelles[dehors + 1], 'Vos univers', 'en tête du groupe du système');
    assert.equal(await barre(p).getByRole('link', { name: 'Vos univers' }).getAttribute('aria-current'), 'page', 'marquée courante');
    // un seul item courant dans la barre : « Systèmes de jeu » ne se marque pas sur une sous-page
    assert.equal(await barre(p).locator('a[aria-current="page"]').count(), 1);
    assert.equal(await barre(p).getByRole('link', { name: 'Systèmes de jeu' }).getAttribute('aria-current'), null);
    // le groupe fixe est fermé par un filet sous sa dernière entrée
    assert.equal(await barre(p).locator('.groupe-fixe').evaluate((e: Element) => getComputedStyle(e).borderBottomWidth), '1px');
    // plus de puces sous le titre
    assert.doesNotMatch(await p.locator('body').innerText(), /Dans vos univers/);
    // ?mode=joueur is carried by the entry
    await va(p, `/systemes/${sid}/univers?mode=joueur`);
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    assert.match((await barre(p).getByRole('link', { name: 'Vos univers' }).getAttribute('href')) ?? '', /\/systemes\/\d+\/univers\?mode=joueur$/);
    // 390 px: the « Menu » drawer carries the entry
    await p.setViewportSize({ width: 390, height: 800 });
    await va(p, `/systemes/${sid}/univers`);
    await p.getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('link', { name: 'Vos univers' }).first().waitFor();
    await p.screenshot({ path: '/tmp/kanevas-systeme-univers-tiroir-390.png' });
    await p.setViewportSize({ width: 1280, height: 800 });
    // Mira (GM of the system, no universe) and the admin alone: no entry
    await va(mira.page, `/systemes/${sid}/parametres`);
    await barre(mira.page).getByRole('link', { name: 'Paramètres' }).waitFor();
    assert.equal(await barre(mira.page).getByRole('link', { name: 'Vos univers' }).count(), 0);
    const admin = await connecte(browser, s.base, 'Admin');
    admin.page.setDefaultTimeout(30000);
    await va(admin.page, `/systemes/${sid}/membres`);
    await barre(admin.page).getByRole('link', { name: 'Membres' }).waitFor();
    assert.equal(await barre(admin.page).getByRole('link', { name: 'Vos univers' }).count(), 0);
    await va(admin.page, `/systemes/${sid}/univers`);
    await admin.page.getByText('Page introuvable.').waitFor();
  });

  it('l’échec du chargement propose « Réessayer », qui recharge', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    let panne = true;
    await p.route(`**/api/systemes/${sid}*`, (r: Any) => (panne && r.request().method() === 'GET' && !r.request().url().includes('/types') ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
    await p.goto(`/systemes/${sid}/univers`);
    await p.getByText('Impossible de charger ce système.').waitFor();
    panne = false;
    await p.getByRole('main').getByRole('button', { name: 'Réessayer' }).click();
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    await p.unroute(`**/api/systemes/${sid}*`);
  });
});
