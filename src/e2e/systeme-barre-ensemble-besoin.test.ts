// ecrans: systeme, systeme-ancien, systeme-fiche, systeme-parametres, systeme-membres
// sujet: cadre
// Ensemble de kanevas-espace-systeme-barre, écrit depuis le critère de sortie de la fiche (tel qu’amendé le 2026-12-01) et docs/ecrans.md E-15 :
// un système se parcourt par sa barre ; la barre et « Paramètres » suivent la matrice rôle × entrée ; les anciennes adresses atterrissent selon la règle.
// L’attendu est écrit en dur depuis le besoin, pas depuis le code.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-barre, besoin assemblé : la barre d’un système par rôle, l’atterrissage, les anciennes adresses', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, lea: Any, mira: Any, admin: Any, teo: Any;
  let uid = 0; // « Brume » : Antor MJ, Léa joueuse
  let sid = 0; // « Zeta », rattaché à Brume ; MJ du système : Mira seule
  let uid2 = 0; // « Cendre » : Antor MJ
  let sid2 = 0; // « Eta », rattaché à Cendre ; MJ du système : Antor (et MJ de Cendre)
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
    const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
    assert.equal(u.status(), 201);
    uid = (await u.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${uid}/membres`, { data: { username: 'lea' } })).status(), 201);
    const sys = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Zeta' } });
    assert.equal(sys.status(), 201);
    sid = (await sys.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } })).status(), 201);
    const f = await mira.ctx.request.post(`/api/systemes/${sid}/fiches`, { data: { type: 'objet', titre: 'Lame d’aube' } });
    assert.equal(f.status(), 201);
    fid = (await f.json()).id;
    const u2 = await antor.ctx.request.post('/api/univers', { data: { nom: 'Cendre', description: 'd' } });
    assert.equal(u2.status(), 201);
    uid2 = (await u2.json()).id;
    const sys2 = await antor.ctx.request.post(`/api/univers/${uid2}/systeme-nouveau`, { data: { nom: 'Eta' } });
    assert.equal(sys2.status(), 201);
    sid2 = (await sys2.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid2}/membres`, { data: { username: 'antor' } })).status(), 201);
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
  const chemin = (p: Any) => new URL(p.url()).pathname + new URL(p.url()).search;
  async function va(p: Any, adresse: string): Promise<void> {
    await p.goto(adresse);
    await attendre(p);
  }
  const corps = (p: Any): Promise<string> => p.locator('body').innerText();

  it('B-149 nominal : la barre du MJ du système, types sous « Éléments » puis « Système de jeu » sans « Membres » ni onglet, « Accès par API » en dernier', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await va(p, `/systemes/${sid}/types/personnage`);
    await p.getByRole('heading', { level: 1, name: 'Zeta' }).waitFor();
    const b = barre(p);
    await b.getByRole('link', { name: 'Paramètres', exact: true }).waitFor();
    const t = await b.innerText();
    assert.match(t, /Éléments/);
    assert.match(t, /Système de jeu/);
    assert.ok(t.indexOf('Éléments') < t.indexOf('Système de jeu'), 'les types précèdent la section « Système de jeu »');
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).count(), 1);
    assert.equal(await b.getByRole('link', { name: 'Objets', exact: true }).count(), 1);
    assert.equal(await b.getByRole('link', { name: 'Membres', exact: true }).count(), 0);
    const entrees = await b.getByRole('link').allInnerTexts();
    assert.equal(entrees[entrees.length - 1], 'Accès par API', 'E-40 : dernière entrée de « Système de jeu »');
    assert.equal(await b.getByText(/Vos univers/).count(), 0, 'pas de « Vos univers » dans cette tranche');
    assert.equal(await p.getByRole('tab').count(), 0);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-barre-mj.png' });
  });

  it('B-150 : la fiche d’un élément garde la barre, son type courant, sans puce « Dans vos univers »', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await va(p, `/systemes/${sid}/fiches/${fid}`);
    await p.getByRole('heading', { level: 1, name: 'Lame d’aube' }).waitFor();
    const b = barre(p);
    assert.equal(await b.getByRole('link', { name: 'Objets', exact: true }).getAttribute('aria-current'), 'page');
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).getAttribute('aria-current'), null);
    assert.equal(await b.getByRole('link', { name: 'Paramètres', exact: true }).count(), 1);
    assert.doesNotMatch(await corps(p), /Dans vos univers/);
    // la fiche s’ouvre aussi depuis la liste du type
    await va(p, `/systemes/${sid}/types/objet`);
    await p.getByRole('link', { name: 'Lame d’aube' }).click();
    await p.waitForURL(`**/systemes/${sid}/fiches/${fid}`);
    await p.getByRole('heading', { level: 1, name: 'Lame d’aube' }).waitFor();
  });

  it('B-149 lecteur : Léa, joueuse d’un univers rattaché, parcourt les types, sans « Paramètres » ni « Membres », et ces adresses lui disent « Page introuvable. »', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}/types/objet`);
    await p.getByRole('heading', { level: 1, name: 'Zeta' }).waitFor();
    const t = await barre(p).innerText();
    assert.match(t, /Éléments/);
    assert.doesNotMatch(t, /Paramètres|Membres|Accès par API/);
    assert.equal(await p.getByRole('button', { name: 'Nouvel élément' }).count(), 0);
    await va(p, `/systemes/${sid}/parametres`);
    await p.getByText('Page introuvable.').waitFor();
    await va(p, `/systemes/${sid}/membres`);
    await p.getByText('Page introuvable.').waitFor();
  });

  it('B-153 MJ d’un univers rattaché, non MJ du système : Antor lit les types en lecture seule, avec « Outils » et « Responsable » ; « Transférer la responsabilité » y est, et pas sur une liste de type', { timeout: 120000 }, async () => {
    // Antor est MJ de Brume, rattaché à Zeta, dont il n’est pas MJ.
    const p: Any = antor.page;
    await va(p, `/systemes/${sid}/parametres`);
    await p.getByRole('link', { name: 'Paramètres', exact: true }).first().waitFor();
    await p.getByText(/Responsable : /).first().waitFor();
    const c = await corps(p);
    assert.match(c, /Carte dynamique · essai/);
    assert.match(c, /Transférer la responsabilité/);
    assert.match(c, /Lecture seule/);
    await p.getByRole('switch', { name: /Objet/ }).waitFor();
    assert.equal(await p.getByRole('switch', { name: /Objet/ }).isDisabled(), true, 'types en lecture seule pour qui n’est pas MJ du système');
    await p.screenshot({ path: '/tmp/kanevas-ensemble-parametres-mj-univers.png' });
    await va(p, `/systemes/${sid}/types/personnage`);
    await p.getByRole('heading', { level: 1, name: 'Zeta' }).waitFor();
    assert.doesNotMatch(await corps(p), /Transférer la responsabilité/, '« Transférer la responsabilité » est dans « Paramètres », pas ailleurs');
    // en ?mode=joueur l’entrée disparaît, l’adresse aussi
    await va(p, `/systemes/${sid}/types/personnage?mode=joueur`);
    await p.getByRole('heading', { level: 1, name: 'Zeta' }).waitFor();
    assert.equal(await barre(p).getByRole('link', { name: 'Paramètres', exact: true }).count(), 0);
    await va(p, `/systemes/${sid}/parametres?mode=joueur`);
    await p.getByText('Page introuvable.').waitFor();
  });

  it('B-153 MJ du système sans rôle d’univers : Mira a les interrupteurs de types écrits, ni « Outils » ni « Responsable » ; même en ?mode=joueur', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    for (const adresse of [`/systemes/${sid}/parametres`, `/systemes/${sid}/parametres?mode=joueur`]) {
      await va(p, adresse);
      await p.getByRole('switch', { name: /Objet/ }).waitFor();
      const c = await corps(p);
      assert.doesNotMatch(c, /Carte dynamique · essai/, adresse);
      assert.doesNotMatch(c, /Responsable : /, adresse);
      assert.doesNotMatch(c, /Transférer la responsabilité/, adresse);
      assert.equal(await p.getByRole('switch', { name: /Objet/ }).isDisabled(), false, 'le MJ du système écrit les types');
    }
  });

  it('B-153 MJ du système et d’un univers rattaché : Antor sur Eta a « Outils » et « Responsable » ; en ?mode=joueur il garde « Paramètres » (types) et perd les deux', { timeout: 120000 }, async () => {
    const p: Any = antor.page;
    await va(p, `/systemes/${sid2}/parametres`);
    await p.getByRole('switch', { name: /Objet/ }).waitFor();
    await p.getByText(/Responsable : /).first().waitFor();
    let c = await corps(p);
    assert.match(c, /Carte dynamique · essai/);
    assert.match(c, /Transférer la responsabilité/);
    assert.equal(await p.getByRole('switch', { name: /Objet/ }).isDisabled(), false);
    await va(p, `/systemes/${sid2}/parametres?mode=joueur`);
    await p.getByRole('switch', { name: /Objet/ }).waitFor();
    c = await corps(p);
    assert.doesNotMatch(c, /Carte dynamique · essai/);
    assert.doesNotMatch(c, /Responsable : /);
    assert.equal(await barre(p).getByRole('link', { name: 'Paramètres', exact: true }).count(), 1, 'le MJ du système garde « Paramètres » en mode joueur');
    assert.equal(await barre(p).getByRole('link', { name: 'Paramètres', exact: true }).getAttribute('href'), `/systemes/${sid2}/parametres?mode=joueur`);
  });

  it('B-152 + critère amendé : l’admin sans rôle n’a que « Membres » et y atterrit ; ?type=outils y atterrit aussi, ?mode=joueur gardé', { timeout: 180000 }, async () => {
    const p: Any = admin.page;
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    const b = barre(p);
    await b.getByRole('link', { name: 'Membres', exact: true }).waitFor();
    const t = await b.innerText();
    assert.doesNotMatch(t, /Paramètres|Éléments|Accès par API/);
    assert.equal(await b.getByRole('link', { name: 'Membres', exact: true }).getAttribute('aria-current'), 'page');
    await p.screenshot({ path: '/tmp/kanevas-ensemble-admin-membres.png' });
    await va(p, `/systemes/${sid}?type=outils`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    await va(p, `/systemes/${sid}?type=outils&mode=joueur`);
    await p.waitForURL(`**/systemes/${sid}/membres?mode=joueur`);
    await va(p, `/systemes/${sid}?type=mj`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
    await va(p, `/systemes/${sid}?type=elements`);
    await p.waitForURL(`**/systemes/${sid}/membres`);
  });

  it('B-152 exclusions : l’admin sans rôle lit « Page introuvable. » sur Paramètres, un type et la fiche d’un élément', { timeout: 120000 }, async () => {
    const p: Any = admin.page;
    for (const adresse of [`/systemes/${sid}/parametres`, `/systemes/${sid}/types/objet`, `/systemes/${sid}/fiches/${fid}`]) {
      await va(p, adresse);
      await p.getByText('Page introuvable.').waitFor();
      assert.equal(await barre(p).getByRole('link', { name: 'Membres', exact: true }).count(), 1, adresse);
    }
  });

  it('B-155 anciennes adresses du MJ du système : nu, ?type=elements, /univers/:id/systeme sur le premier type ; ?type=outils sur « Paramètres » ; ?mode=joueur gardé', { timeout: 180000 }, async () => {
    const p: Any = mira.page;
    for (const adresse of [`/systemes/${sid}`, `/systemes/${sid}?type=elements`]) {
      await va(p, adresse);
      await p.waitForURL(`**/systemes/${sid}/types/personnage`);
    }
    await va(p, `/systemes/${sid}?type=elements&mode=joueur`);
    await p.waitForURL(`**/systemes/${sid}/types/personnage?mode=joueur`);
    await va(p, `/systemes/${sid}?type=outils`);
    await p.waitForURL(`**/systemes/${sid}/parametres`);
    await va(p, `/systemes/${sid}?type=outils&mode=joueur`);
    await p.waitForURL(`**/systemes/${sid}/parametres?mode=joueur`);
    // Antor, MJ de Brume : l’ancienne adresse de l’univers mène au premier type, le mode joueur est gardé
    const a: Any = antor.page;
    await va(a, `/univers/${uid}/systeme`);
    await a.waitForURL(`**/systemes/${sid}/types/personnage`);
    await va(a, `/univers/${uid}/systeme?mode=joueur`);
    await a.waitForURL(`**/systemes/${sid}/types/personnage?mode=joueur`);
    // « Outils » ne revient pas au premier clic : ?type=outils pour Antor mène à « Paramètres » et rien n’est un onglet
    await va(a, `/systemes/${sid}?type=outils`);
    await a.waitForURL(`**/systemes/${sid}/parametres`);
    assert.equal(await a.getByRole('tab').count(), 0);
  });

  it('B-155 échecs : ?type=mj pour un non-admin et un type inconnu disent « Page introuvable. » ; Léa sur ?type=outils atterrit sur le premier type ; Teo, sans rôle, ne lit rien', { timeout: 180000 }, async () => {
    for (const [c, adresse] of [
      [mira, `/systemes/${sid}?type=mj`],
      [lea, `/systemes/${sid}?type=mj`],
      [antor, `/systemes/${sid}?type=mj`],
      [mira, `/systemes/${sid}/types/inconnu`],
      [teo, `/systemes/${sid}`],
      [teo, `/systemes/${sid}/parametres`],
      [teo, `/univers/${uid}/systeme`],
    ] as Any[]) {
      await va(c.page, adresse);
      await c.page.getByText('Page introuvable.').waitFor();
    }
    await va(lea.page, `/systemes/${sid}?type=outils`);
    await lea.page.waitForURL(`**/systemes/${sid}/types/personnage`);
    assert.equal(chemin(lea.page), `/systemes/${sid}/types/personnage`);
  });

  it('B-149 bord : sans type activé, le MJ du système atterrit sur « Paramètres » et la barre dit « Aucun type de fiche activé. » ; Léa atterrit sur « Vos univers »', { timeout: 180000 }, async () => {
    const lues = await (await mira.ctx.request.get(`/api/systemes/${sid}`)).json();
    for (const ty of lues.types.filter((x: Any) => x.active)) {
      assert.equal((await mira.ctx.request.put(`/api/systemes/${sid}/types/${ty.type}`, { data: { active: false } })).status(), 200);
    }
    await va(mira.page, `/systemes/${sid}`);
    await mira.page.waitForURL(`**/systemes/${sid}/parametres`);
    await barre(mira.page).getByText('Aucun type de fiche activé.').waitFor();
    await va(lea.page, `/systemes/${sid}`);
    await lea.page.waitForURL(`**/systemes/${sid}/univers`);
    await lea.page.getByRole('heading', { name: 'Vos univers' }).waitFor();
    // un type désactivé n’est plus une page de liste
    await va(mira.page, `/systemes/${sid}/types/personnage`);
    await mira.page.getByText('Page introuvable.').waitFor();
  });
});
