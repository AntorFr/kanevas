// ecrans: fiche, cartes
// sujet: cadre
// kanevas-navigation-univers-menu-assistant : le bouton de l'assistant (E-12) vit dans l'emplacement #assistant-bouton de la barre du haut.
//
// TEST PLAN (valeurs écrites à la main, depuis le critère de la fiche)
//   fiche     : Antor, 1280 px, sur une fiche : le dernier contrôle focalisable de la barre du haut est « Demander à Kanevas » ; son clic ouvre le panneau
//   cartes    : même chose sur la galerie « Cartes »
//   flottant  : aucun bouton ne flotte hors de la barre (le seul « Demander à Kanevas » est dans la barre, 36 px)
//   tactile   : 390 px : 44 px de côté
//   affichage : sur l'affichage de table E-30 (compte de table), pas de bouton
//   panne visée : un bouton resté flottant ; un bouton qui n'est plus le dernier ; un bouton resté sur un écran sans emplacement
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { pngPlat } from '../bouchon/png-plat.js';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

describe('E-12 Le bouton de l’assistant dans la barre du haut', { skip: skipBrowser }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let table: Any;
  let uid = 0;
  let cid = 0;
  let fiche = '';

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    table = (await connecte(browser, srv.base, 'Léa')).page;
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    const api = `/api/univers/${uid}/outils/battlemap`;
    const c = await antor.request.post(`${api}/cartes`, { data: { titre: 'Station Orak', largeur: 12, hauteur: 8 } });
    assert.equal(c.status(), 201);
    cid = ((await c.json()) as Any).id;
    assert.equal((await antor.request.patch(`${api}/cartes/${cid}`, { data: { version: 1, visible: true } })).status(), 200);
    const f = await antor.request.post(`/api/univers/${uid}/fiches`, { data: { type: 'lieu', titre: 'Port-Sel' } });
    assert.equal(f.status(), 201, await f.text());
    fiche = `/univers/${uid}/fiche/${((await f.json()) as Any).id}`;
  }, { timeout: 120000 });

  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  /** Focusable controls of the top bar, in document order, as `{nom, dansEmplacement}`. */
  const barre = (page: Any): Promise<Any[]> => page.evaluate(() => {
    const haute = document.querySelector('header.haute-doc')!;
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [...haute.querySelectorAll(sel)]
      .filter((e) => (e as HTMLElement).getClientRects().length > 0)
      .map((e) => ({
        nom: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim(),
        dansEmplacement: !!e.closest('#assistant-bouton'),
        l: Math.round(e.getBoundingClientRect().width),
        h: Math.round(e.getBoundingClientRect().height),
      }));
  });

  for (const [nom, adresse] of [['une fiche', () => fiche], ['la galerie « Cartes »', () => `/univers/${uid}/cartes`]] as const) {
    it(`sur ${nom} : le bouton est le dernier contrôle de la barre, ouvre le panneau, et rien ne flotte`, async () => {
      await antor.setViewportSize({ width: 1280, height: 800 });
      await antor.goto(adresse());
      await attendre(antor);
      const bouton = antor.locator('#assistant-bouton').getByRole('button', { name: 'Demander à Kanevas' });
      await bouton.waitFor();
      const controles = await barre(antor);
      assert.ok(controles.length >= 3, `la barre porte plusieurs contrôles (${JSON.stringify(controles)})`);
      const dernier = controles[controles.length - 1];
      assert.equal(dernier.dansEmplacement, true, `dernier contrôle de la barre : ${JSON.stringify(dernier)}`);
      assert.equal(dernier.nom, 'Demander à Kanevas');
      assert.equal(controles.filter((c) => c.dansEmplacement).length, 1);
      assert.deepEqual([dernier.l, dernier.h], [36, 36]);
      // the only « Demander à Kanevas » of the page lives in the bar: nothing floats at the bottom right
      assert.equal(await antor.getByRole('button', { name: 'Demander à Kanevas' }).count(), 1);
      assert.equal(await antor.locator('.asst-bouton').count(), 0);
      assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
      await bouton.click();
      assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
      await antor.getByRole('textbox').last().waitFor();
      await antor.screenshot({ path: `/tmp/assistant-barre-${nom.includes('Cartes') ? 'cartes' : 'fiche'}.png` });
      // the open panel sits over the right end of the bar: it is closed by its own « Fermer »
      await antor.getByRole('button', { name: 'Fermer' }).click();
      await antor.getByRole('textbox').last().waitFor({ state: 'detached' });
      assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
    });
  }

  it('au toucher (390 px) : le bouton fait 44 px et reste le dernier de la barre', async () => {
    await antor.setViewportSize({ width: 390, height: 844 });
    await antor.goto(fiche);
    await attendre(antor);
    await antor.locator('#assistant-bouton').getByRole('button', { name: 'Demander à Kanevas' }).waitFor();
    const controles = await barre(antor);
    const dernier = controles[controles.length - 1];
    assert.equal(dernier.dansEmplacement, true);
    assert.deepEqual([dernier.l, dernier.h], [44, 44]);
    await antor.screenshot({ path: '/tmp/assistant-barre-390.png' });
  });

  it('affichage de table E-30 : pas de bouton de l’assistant', async () => {
    await table.setViewportSize({ width: 1280, height: 800 });
    // the assistant is available to this member: its answer arrives, and still no button appears
    const dispo = table.waitForResponse((r: Any) => new URL(r.url()).pathname === `/api/univers/${uid}/assistant` && r.status() === 200);
    await table.goto(`/univers/${uid}/outils/battlemap/cartes/${cid}/affichage`);
    await dispo;
    await attendre(table);
    await table.screenshot({ path: '/tmp/assistant-barre-e30.png' });
    assert.equal(await table.locator('#assistant-bouton').count(), 0);
    assert.equal(await table.getByRole('button', { name: 'Demander à Kanevas' }).count(), 0);
    await table.screenshot({ path: '/tmp/assistant-barre-e30.png' });
  });
});
