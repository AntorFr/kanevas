// ecrans: recherche, fiches
// Tests d'écran de kanevas-systemes-jeu-recherche, écrits depuis le critère de la fiche et docs/ecrans.md (E-17, E-8, B-117,
// P-27 étape 5) : ce que la lectrice voit. Les effets (origine, système, filtre, codes) ont leur porte dans
// src/routes/systemes-recherche-ensemble-besoin.test.ts. Mise en place par les routes ; chaque geste attend la réponse de sa porte.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, startServer } from './harnais.test.ts';

const aFermer: Array<() => Promise<void> | void> = [];
after(async () => {
  for (const f of aFermer.reverse()) await f();
});

const NOM_LONG = 'Système des Mondes Lointains et des Étoiles Perdues Zeta';
const CASE = 'Masquer les éléments du système';
const reponseListe = (p: Any, avecFiltre: boolean) =>
  p.waitForResponse((r: Any) => r.request().method() === 'GET' && /\/api\/univers\/[^/]+\/fiches\?/.test(r.url()) && r.url().includes('origine=univers') === avecFiltre);

// Antor est MJ de « Lame » (Léa y est joueuse), de « Brume » (rattachée, sans copie ni fiche propre) et de « Fjord » (système au nom long) ;
// Téo est MJ d'« Ailleurs », sans système. Zeta, dont Mira est MJ, porte « Pistolet laser » (original) et « Pistolet à plasma »
// (personnalisé dans Lame) ; Lame a « Le Pistolero ».
let w: Any;
describe('kanevas-systemes-jeu-recherche : écrans E-17 et E-8', () => {
  before(async () => {
    const s = await startServer();
    const browser = await launch();
    aFermer.push(async () => {
      await browser.close();
      s.stop();
    });
    const antor = await connecte(browser, s.base, 'Antor');
    const lea = await connecte(browser, s.base, 'Léa');
    const mira = await connecte(browser, s.base, 'Mira');
    const teo = await connecte(browser, s.base, 'Teo');
    const admin = await connecte(browser, s.base, 'Admin');
    for (const c of [antor, lea, mira, teo, admin]) c.page.setDefaultTimeout(60000);
    const ok = async (r: Any, code: number) => {
      assert.equal(r.status(), code, await r.text());
      return r;
    };
    const mk = async (c: Any, nom: string) => (await (await ok(await c.ctx.request.post('/api/univers', { data: { nom, description: 'd' } }), 201)).json()).id as number;
    const lame = await mk(antor, 'Lame');
    await ok(await antor.ctx.request.post(`/api/univers/${lame}/membres`, { data: { username: 'lea' } }), 201);
    const sid = (await (await ok(await antor.ctx.request.post(`/api/univers/${lame}/systeme-nouveau`, { data: { nom: 'Zeta' } }), 201)).json()).id as number;
    const brume = await mk(antor, 'Brume');
    await ok(await antor.ctx.request.put(`/api/univers/${brume}/systeme`, { data: { systemeId: sid } }), 204);
    await ok(await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } }), 201);
    const element = async (client: Any, base: string, titre: string) =>
      (await (await ok(await client.ctx.request.post(`${base}/fiches`, { data: { type: 'objet', titre, sections: [{ titre: 'Description', joueursLisent: true }] } }), 201)).json()).id as number;
    await element(mira, `/api/systemes/${sid}`, 'Pistolet laser');
    const plasma = await element(mira, `/api/systemes/${sid}`, 'Pistolet à plasma');
    await ok(await antor.ctx.request.post(`/api/univers/${lame}/fiches/${plasma}/personnaliser`), 201);
    await element(antor, `/api/univers/${lame}`, 'Le Pistolero');
    const fjord = await mk(antor, 'Fjord');
    const sidLong = (await (await ok(await antor.ctx.request.post(`/api/univers/${fjord}/systeme-nouveau`, { data: { nom: NOM_LONG } }), 201)).json()).id as number;
    await ok(await admin.ctx.request.post(`/api/instance/systemes/${sidLong}/membres`, { data: { username: 'mira' } }), 201);
    await element(mira, `/api/systemes/${sidLong}`, 'Pistolet des glaces');
    const ailleurs = await mk(teo, 'Ailleurs');
    await element(teo, `/api/univers/${ailleurs}`, 'Pistolet de Téo');
    w = { antor, lea, teo, lame, brume, fjord, ailleurs };
  }, { timeout: 300000 });

  it('E-17 : Léa cherche « pisto », voit la pastille « Zeta » sur le pistolet laser, « Personnalisé » sur la copie, rien sur la fiche de l’univers ; la case retire le pistolet laser seul et l’adresse porte le filtre', { timeout: 300000 }, async () => {
    const p: Any = w.lea.page;
    await p.goto(`/univers/${w.lame}/recherche`);
    await attendre(p);
    const envoi = reponseListe(p, false);
    await p.getByRole('searchbox').or(p.getByRole('textbox')).first().fill('pisto');
    assert.equal((await envoi).status(), 200);
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    await p.getByRole('link', { name: /Pistolet à plasma/ }).first().waitFor();
    await p.getByRole('link', { name: /Le Pistolero/ }).first().waitFor();
    const rang = (titre: string) => p.getByRole('listitem').filter({ has: p.getByRole('link', { name: new RegExp(titre) }) }).last();
    assert.match(await rang('Pistolet laser').innerText(), /Zeta/, 'pastille du système sur l’élément resté à l’original');
    assert.doesNotMatch(await rang('Pistolet laser').innerText(), /Personnalisé/);
    assert.match(await rang('Pistolet à plasma').innerText(), /Personnalisé/);
    assert.doesNotMatch(await rang('Pistolet à plasma').innerText(), /Zeta/, 'la copie ne porte pas la pastille du système');
    assert.doesNotMatch(await rang('Le Pistolero').innerText(), /Zeta|Personnalisé/);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-recherche-pastilles.png' });

    const filtre = reponseListe(p, true);
    await p.getByRole('checkbox', { name: CASE }).click();
    assert.equal((await filtre).status(), 200);
    await p.getByRole('link', { name: /Pistolet laser/ }).waitFor({ state: 'detached' });
    await p.getByRole('link', { name: /Pistolet à plasma/ }).first().waitFor();
    await p.getByRole('link', { name: /Le Pistolero/ }).first().waitFor();
    assert.match(p.url(), /sans-systeme=1/);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-recherche-sans-systeme.png' });

    await p.reload();
    await p.getByRole('checkbox', { name: CASE }).waitFor();
    assert.equal(await p.getByRole('checkbox', { name: CASE }).isChecked(), true, 'recharger l’adresse garde la case cochée');
    await p.getByRole('link', { name: /Pistolet à plasma/ }).first().waitFor();
    assert.equal(await p.getByRole('link', { name: /Pistolet laser/ }).count(), 0);
  });

  it('E-17 : « laser » avec la case cochée donne « Aucun résultat sans les éléments du système. » et le bouton « Afficher les éléments du système » ramène la ligne, décoche la case et retire le paramètre', { timeout: 300000 }, async () => {
    const p: Any = w.lea.page;
    await p.goto(`/univers/${w.lame}/recherche?q=laser&sans-systeme=1`);
    await p.getByRole('status').filter({ hasText: 'Aucun résultat sans les éléments du système.' }).waitFor();
    assert.equal(await p.getByRole('checkbox', { name: CASE }).isChecked(), true);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-recherche-vide-filtre.png' });
    const retour = reponseListe(p, false);
    await p.getByRole('button', { name: 'Afficher les éléments du système' }).click();
    assert.equal((await retour).status(), 200);
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    assert.equal(await p.getByRole('checkbox', { name: CASE }).isChecked(), false);
    assert.doesNotMatch(p.url(), /sans-systeme/);
    assert.equal(await p.evaluate(() => (document.activeElement as HTMLInputElement | null)?.type), 'checkbox', 'le focus revient sur la case');
    assert.equal(await p.getByText('Aucun résultat sans les éléments du système.').count(), 0);
  });

  it('E-17 : sans système attaché (Téo), « pisto » ne montre ni case ni pastille', { timeout: 300000 }, async () => {
    const p: Any = w.teo.page;
    await p.goto(`/univers/${w.ailleurs}/recherche?q=pisto`);
    await p.getByRole('link', { name: /Pistolet de Téo/ }).first().waitFor();
    assert.equal(await p.getByRole('checkbox', { name: CASE }).count(), 0);
    assert.equal(await p.getByText(CASE).count(), 0);
    assert.equal(await p.getByText('Zeta').count(), 0);
  });

  it('E-17 : Antor en mode joueur voit la même pastille et la même case que Léa', { timeout: 300000 }, async () => {
    const p: Any = w.antor.page;
    await p.goto(`/univers/${w.lame}/recherche?q=pisto`);
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    await p.getByRole('checkbox', { name: CASE }).waitFor();
    assert.match(await p.getByRole('listitem').filter({ has: p.getByRole('link', { name: /Pistolet laser/ }) }).last().innerText(), /Zeta/);
  });

  it('E-8 : sur la liste des objets, la case retire le pistolet laser et garde la copie « Personnalisé », et l’adresse porte le filtre', { timeout: 300000 }, async () => {
    const p: Any = w.antor.page;
    await p.goto(`/univers/${w.lame}/fiches/objets`);
    await attendre(p);
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    const filtre = reponseListe(p, true);
    await p.getByRole('checkbox', { name: CASE }).click();
    assert.equal((await filtre).status(), 200);
    await p.getByRole('link', { name: /Pistolet laser/ }).waitFor({ state: 'detached' });
    await p.getByRole('link', { name: /Pistolet à plasma/ }).first().waitFor();
    assert.match(await p.getByRole('main').innerText(), /Personnalisé/);
    assert.match(p.url(), /sans-systeme=1/);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-liste-sans-systeme.png' });
  });

  it('E-8 : avec la case cochée, « Effacer les filtres » la décoche et retire le paramètre (P-27 étape 5, critère de la fiche)', { timeout: 120000 }, async () => {
    const p: Any = w.antor.page;
    await p.goto(`/univers/${w.lame}/fiches/objets?sans-systeme=1`);
    await p.getByRole('link', { name: /Pistolet à plasma/ }).first().waitFor();
    await p.getByRole('button', { name: 'Effacer les filtres' }).click({ timeout: 10000 });
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    assert.equal(await p.getByRole('checkbox', { name: CASE }).isChecked(), false);
    assert.doesNotMatch(p.url(), /sans-systeme/);
  });

  it('E-8 : dans Brume, dont les seuls objets sont des éléments, la case cochée donne le message, le bouton et « Nouveau objet » ; le bouton rend les éléments', { timeout: 300000 }, async () => {
    const p: Any = w.antor.page;
    await p.goto(`/univers/${w.brume}/fiches/objets?sans-systeme=1`);
    await p.getByText('Aucun résultat sans les éléments du système.').waitFor();
    await p.getByRole('button', { name: 'Afficher les éléments du système' }).waitFor();
    await p.getByRole('button', { name: /Nouv(eau|el) objet/ }).or(p.getByRole('link', { name: /Nouv(eau|el) objet/ })).first().waitFor();
    await p.screenshot({ path: '/tmp/kanevas-ensemble-liste-vide-filtre.png' });
    await p.getByRole('button', { name: 'Afficher les éléments du système' }).click();
    await p.getByRole('link', { name: /Pistolet laser/ }).first().waitFor();
    assert.doesNotMatch(p.url(), /sans-systeme/);
  });

  it('E-17 à 390 px, nom de système de 56 caractères : la pastille est coupée avec « … » (infobulle complète) et la page ne déborde pas horizontalement', { timeout: 300000 }, async () => {
    const p: Any = w.antor.page;
    await p.setViewportSize({ width: 390, height: 800 });
    await p.goto(`/univers/${w.fjord}/recherche?q=pistolet`);
    await p.getByRole('link', { name: /Pistolet des glaces/ }).first().waitFor();
    await p.getByRole('checkbox', { name: CASE }).waitFor();
    assert.equal(NOM_LONG.length, 56);
    assert.equal(await p.getByTitle(NOM_LONG).count() > 0, true, 'l’infobulle porte le nom complet');
    const debord = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(debord <= 0, `débordement horizontal de ${debord}px`);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-recherche-390.png' });
    await p.setViewportSize({ width: 1280, height: 800 });
  });
});
