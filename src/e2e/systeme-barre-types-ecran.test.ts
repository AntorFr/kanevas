// ecrans: systeme, systeme-ancien, systeme-fiche, systeme-parametres, systeme-membres
// temoin: systeme-fiche, systeme-ancien
// sujet: cadre
// Écran de kanevas-espace-systeme-barre-ecrans-types, écrit depuis le critère de la fiche (docs/ecrans.md, E-15 refondu) :
// un système se parcourt par sa barre, sans onglet ni puce ; l'atterrissage et les anciennes adresses suivent la règle.
// Les droits (refus de l'API) ont leur porte dans src/routes/systemes*.test.ts ; ici, ce que l'utilisateur voit.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-barre-ecrans-types : la barre d’un système, l’atterrissage, les anciennes adresses', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, lea: Any, mira: Any, admin: Any, teo: Any;
  let uid = 0;
  let sid = 0;
  let fid = 0;

  before(async () => {
    s = await startServer();
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    lea = await connecte(browser, s.base, 'Léa');
    mira = await connecte(browser, s.base, 'Mira');
    admin = await connecte(browser, s.base, 'Admin');
    teo = await connecte(browser, s.base, 'Teo');
    for (const c of [antor, lea, mira, admin, teo]) c.page.setDefaultTimeout(30000);
    // Antor is a GM of the universe « Brume », Léa a player of it, Mira a GM of its system « Zeta » only, Teo no one.
    const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
    assert.equal(u.status(), 201);
    uid = (await u.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${uid}/membres`, { data: { username: 'lea' } })).status(), 201);
    const sys = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Zeta' } });
    assert.equal(sys.status(), 201);
    sid = (await sys.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } })).status(), 201);
    const f = await mira.ctx.request.post(`/api/systemes/${sid}/fiches`, { data: { type: 'objet', titre: 'Épée d’aube' } });
    assert.equal(f.status(), 201);
    fid = (await f.json()).id;
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
  const chemin = (p: Any) => new URL(p.url()).pathname + new URL(p.url()).search;
  async function va(p: Any, adresse: string): Promise<string> {
    await p.goto(adresse);
    await attendre(p);
    return p.locator('body').innerText();
  }

  it('Mira (MJ du système) passe d’un type à l’autre et aux Paramètres par la barre, sans onglet ; la fiche garde la barre avec son type', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/types/personnage`);
    await p.getByRole('heading', { level: 1, name: 'Zeta' }).waitFor();
    const b = barre(p);
    const t = await b.innerText();
    assert.match(t, /Éléments/);
    assert.match(t, /Paramètres/);
    assert.doesNotMatch(t, /Membres/, 'Membres est à l’admin');
    assert.equal(await p.getByRole('tab').count(), 0, 'plus d’onglet');
    assert.equal(await p.getByRole('tablist').count(), 0);
    const corps = await p.locator('body').innerText();
    assert.match(corps, /Référentiel commun · utilisé par 1 univers/);
    assert.doesNotMatch(corps, /Dans vos univers/, 'plus de puce d’univers');
    assert.equal(await p.getByText('Lecture seule').count(), 0, 'le MJ du système écrit');
    await p.getByText('Aucun élément de ce type.').waitFor();
    await p.getByRole('button', { name: 'Nouvel élément' }).waitFor();
    assert.equal(await p.getByRole('heading', { level: 2, name: 'Personnages' }).count(), 1, 'le pluriel du type titre la liste');
    assert.equal(await p.getByLabel('Type d’élément').count(), 0, 'plus de sélecteur de type');
    await p.screenshot({ path: '/tmp/kanevas-barre-types-mira.png' });

    await b.getByRole('link', { name: 'Objets', exact: true }).click();
    await p.waitForURL(`**/systemes/${sid}/types/objet`);
    await p.getByRole('link', { name: 'Épée d’aube' }).waitFor();
    assert.equal(await p.getByRole('link', { name: 'Épée d’aube' }).count(), 1);
    assert.equal(await b.getByRole('link', { name: 'Objets', exact: true }).getAttribute('aria-current'), 'page');
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).getAttribute('aria-current'), null);

    await p.getByRole('link', { name: 'Épée d’aube' }).click();
    await p.getByRole('heading', { level: 1, name: 'Épée d’aube' }).waitFor();
    assert.match(chemin(p), new RegExp(`/systemes/${sid}/fiches/${fid}$`));
    assert.equal(await barre(p).getByRole('link', { name: 'Objets', exact: true }).getAttribute('aria-current'), 'page', 'la fiche garde son type courant dans la barre');
    assert.equal(await barre(p).getByRole('link', { name: 'Personnages', exact: true }).count(), 1, 'la barre garde tous les types');
    assert.doesNotMatch(await p.locator('body').innerText(), /Dans vos univers/);

    await barre(p).getByRole('link', { name: 'Paramètres', exact: true }).click();
    await p.waitForURL(`**/systemes/${sid}/parametres`);
    await p.getByRole('switch', { name: /Objet/ }).waitFor();
  });

  it('Léa (joueuse d’un univers rattaché) parcourt les types : « Lecture seule », ni « Nouvel élément », ni « Paramètres », ni « Membres »', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/types/personnage`);
    await p.getByText('Aucun élément de ce type.').waitFor();
    const t = await barre(p).innerText();
    assert.match(t, /Éléments/);
    assert.doesNotMatch(t, /Paramètres|Membres/);
    assert.match(await p.locator('body').innerText(), /Lecture seule/);
    assert.equal(await p.getByRole('button', { name: 'Nouvel élément' }).count(), 0);
    await barre(p).getByRole('link', { name: 'Objets', exact: true }).click();
    await p.waitForURL(`**/systemes/${sid}/types/objet`);
    // the element has no section the players read: the reader's list holds nothing of it
    await p.getByText('Aucun élément de ce type.').waitFor();
    assert.equal(await p.getByRole('button', { name: 'Nouvel élément' }).count(), 0);
    await p.screenshot({ path: '/tmp/kanevas-barre-types-lea.png' });
  });

  it('l’admin sans rôle sur le système atterrit sur « Membres », seule entrée de sa barre ; ?type=mj y mène aussi', { timeout: 120000 }, async () => {
    const p: Any = admin.page;
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    const t = await barre(p).innerText();
    assert.match(t, /Membres/);
    assert.doesNotMatch(t, /Paramètres|Éléments/);
    await va(p, `/systemes/${sid}?type=mj&mode=joueur`);
    await p.waitForURL(`**/systemes/${sid}/membres?mode=joueur`);
    await va(p, `/systemes/${sid}?type=outils`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    await va(p, `/systemes/${sid}?type=elements`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    await va(p, `/systemes/${sid}/types/personnage`);
    await p.getByText('Page introuvable.').waitFor();
  });

  it('anciennes adresses : ?type=elements|outils|mj et /univers/:id/systeme atterrissent selon la règle, ?mode=joueur gardé', { timeout: 180000 }, async () => {
    const m: Any = mira.page;
    await va(m, `/systemes/${sid}?type=elements`);
    await m.waitForURL(`**/systemes/${sid}/types/personnage`);
    // « Paramètres » du MJ du système, y compris en mode joueur (types) ; « Outils » n’y a pas de bloc.
    await va(m, `/systemes/${sid}?type=outils`);
    await m.waitForURL(`**/systemes/${sid}/parametres`);
    await va(m, `/systemes/${sid}?type=outils&mode=joueur`);
    await m.waitForURL(`**/systemes/${sid}/parametres?mode=joueur`);
    await va(m, `/systemes/${sid}?type=elements&mode=joueur`);
    await m.waitForURL(`**/systemes/${sid}/types/personnage?mode=joueur`);
    assert.equal(await m.getByRole('link', { name: 'Objets', exact: true }).getAttribute('href'), `/systemes/${sid}/types/objet?mode=joueur`, 'chaque entrée porte ?mode=joueur');
    // ?type=mj : « Membres » est à l’admin, un non-admin lit « Page introuvable. »
    await va(m, `/systemes/${sid}?type=mj`);
    await m.getByText('Page introuvable.').waitFor();
    // Léa n’a pas « Paramètres » : ?type=outils atterrit sur le premier type
    const l: Any = lea.page;
    await va(l, `/systemes/${sid}?type=outils`);
    await l.waitForURL(`**/systemes/${sid}/types/personnage`);
    await va(l, `/systemes/${sid}?type=mj`);
    await l.getByText('Page introuvable.').waitFor();
    // Antor, MJ de l’univers rattaché : l’ancienne adresse de l’univers mène à la règle, le mode joueur est gardé
    const a: Any = antor.page;
    await va(a, `/univers/${uid}/systeme`);
    await a.waitForURL(`**/systemes/${sid}/types/personnage`);
    await va(a, `/univers/${uid}/systeme?mode=joueur`);
    await a.waitForURL(`**/systemes/${sid}/types/personnage?mode=joueur`);
    await va(a, `/systemes/${sid}?type=outils`);
    await a.waitForURL(`**/systemes/${sid}/parametres`);
    await va(a, `/systemes/${sid}?type=outils&mode=joueur`);
    await a.waitForURL(`**/systemes/${sid}/types/personnage?mode=joueur`);
    assert.equal(await barre(a).getByRole('link', { name: 'Paramètres', exact: true }).count(), 0, 'en mode joueur, pas de « Paramètres » pour qui n’est pas MJ du système');
  });

  it('un type inconnu et un compte sans lien lisent « Page introuvable. »', { timeout: 120000 }, async () => {
    const m: Any = mira.page;
    await va(m, `/systemes/${sid}/types/inconnu`);
    await m.getByText('Page introuvable.').waitFor();
    const t: Any = teo.page;
    await va(t, `/systemes/${sid}`);
    await t.getByText('Page introuvable.').waitFor();
    await va(t, `/univers/${uid}/systeme`);
    await t.getByText('Page introuvable.').waitFor();
  });

  it('un joueur sans type activé n’a que « Vos univers » et y atterrit', { timeout: 120000 }, async () => {
    const lues = await (await mira.ctx.request.get(`/api/systemes/${sid}`)).json();
    for (const ty of lues.types.filter((x: Any) => x.active)) {
      assert.equal((await mira.ctx.request.put(`/api/systemes/${sid}/types/${ty.type}`, { data: { active: false } })).status(), 200);
    }
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/univers`);
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    assert.equal(await barre(p).getByRole('link', { name: 'Paramètres' }).count(), 0);
    assert.equal(await barre(p).getByRole('link', { name: 'Membres' }).count(), 0);
    // un type désactivé n’est plus une page pour le MJ non plus
    await va(mira.page, `/systemes/${sid}/types/objet`);
    await mira.page.getByText('Page introuvable.').waitFor();
    // et le MJ du système atterrit sur « Paramètres », où il les rallume
    await va(mira.page, `/systemes/${sid}`);
    await mira.page.waitForURL(`**/systemes/${sid}/parametres`);
  });
});
