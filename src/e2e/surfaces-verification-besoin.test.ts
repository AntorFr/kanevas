// ecrans: cartes, carte
// temoin: cartes, carte
// sujet: cadre
// Verification tests of kanevas-navigation-univers-surfaces, written from the fiche (« Livre », « Critère de sortie »), docs/parcours.md (P-46, P-47, B-163,
// B-169, B-172) — never from the diff. Stub mode, real server, real Chromium. No datum or right changes: the tests read what Antor (GM) and Léa (player) see.
//
// TEST PLAN
//   B-172 nominal  : on a coarse pointer (touch) at 834 px, every control of the pill and of the commands on a battle map (E-28) is at least 44 px x 44 px
//   B-172 bords    : same on a map of E-11 (illustrated), at 834 px, coarse pointer
//   B-169 bords    : reloading E-29 (« Jouer ») keeps « Jouer » checked ; going back from it leaves the map, never lands on E-28's « Préparer »
//   B-163 exclusion: on the battle map, with the panel opened, the map keeps the whole screen (the panel floats, it never pushes)
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { pngPlat } from '../bouchon/png-plat.js';
import { type Any, attendre, connecte, launch, startServer, type Server } from './harnais.test.js';

describe('Surfaces, vérification : cibles tactiles, rechargement de « Jouer », panneaux flottants (E-28, E-29, E-11)', { timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let tactile: Any;
  let uid = 0;
  let carte = 0;
  let illustree = 0;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    const ctx = await browser.newContext({ baseURL: srv.base, hasTouch: true, viewport: { width: 834, height: 1112 } });
    tactile = await ctx.newPage();
    tactile.setDefaultTimeout(30000);
    await tactile.goto('/connexion-bouchon');
    await tactile.getByRole('button', { name: /^Se connecter en tant que Antor$/i }).click();
    await attendre(tactile);
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    void pngPlat;
    const bm = `/api/univers/${uid}/outils/battlemap`;
    const c = await antor.request.post(`${bm}/cartes`, { data: { titre: 'Dock Sept', largeur: 30, hauteur: 20 } });
    assert.equal(c.status(), 201);
    carte = ((await c.json()) as Any).id;
    const i = await antor.request.post(`/api/univers/${uid}/cartes`, { data: { titre: 'Marais de Vel', forme: 'illustree' } });
    assert.equal(i.status(), 201);
    illustree = ((await i.json()) as Any).id;
  }, { timeout: 240000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const editeur = () => `/univers/${uid}/outils/battlemap/cartes/${carte}`;
  const petits = (page: Any) => page.evaluate(() => {
    const zones = [document.querySelector('.pastille-cadre'), ...Array.from(document.querySelectorAll('.cadre-surface [role="radiogroup"], .cadre-surface header, .cadre-surface [class*="commandes"]'))];
    const fautifs: string[] = [];
    for (const z of zones) {
      if (!z) continue;
      for (const b of Array.from(z.querySelectorAll('button, [role="radio"], a'))) {
        const r = (b as HTMLElement).getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.width < 43.5 || r.height < 43.5) fautifs.push(`${(b as HTMLElement).innerText.trim() || (b as HTMLElement).getAttribute('aria-label')} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return { coarse: matchMedia('(pointer: coarse)').matches, fautifs: Array.from(new Set(fautifs)) };
  });

  it('B-172 · pointeur tactile, 834 px, E-28 : toutes les cibles de la pastille et des commandes font au moins 44 px', async () => {
    await tactile.goto(editeur());
    await tactile.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(tactile);
    await tactile.getByRole('radiogroup', { name: /Mode de l.outil/ }).waitFor();
    const r = await petits(tactile);
    assert.equal(r.coarse, true, 'le pointeur émulé est grossier');
    assert.deepEqual(r.fautifs, []);
  });

  it('B-172 · pointeur tactile, 834 px, carte d’E-11 : toutes les cibles de la pastille et des commandes font au moins 44 px', async () => {
    await tactile.goto(`/univers/${uid}/cartes/${illustree}`);
    await tactile.getByRole('button', { name: 'Panneau' }).waitFor();
    await attendre(tactile);
    const r = await petits(tactile);
    assert.equal(r.coarse, true);
    assert.deepEqual(r.fautifs, []);
  });

  it('B-169 · E-29 rechargée garde « Jouer » coché ; le retour arrière quitte la carte', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await antor.goto(`/univers/${uid}/cartes`);
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    await antor.goto(editeur());
    await antor.getByLabel('Carte', { exact: true }).waitFor();
    const modes = () => antor.getByRole('radiogroup', { name: /Mode de l.outil/ });
    await modes().getByRole('radio', { name: 'Jouer' }).click();
    await antor.waitForURL(new RegExp(`/cartes/${carte}/jeu`));
    await antor.reload();
    await antor.getByLabel('Carte', { exact: true }).waitFor();
    assert.equal(await modes().getByRole('radio', { name: 'Jouer' }).isChecked(), true);
    assert.equal(await modes().getByRole('radio', { name: 'Préparer' }).isChecked(), false);
    await antor.goBack();
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    assert.doesNotMatch(antor.url(), new RegExp(`/cartes/${carte}`));
  });

  it('B-163 · le panneau d’une carte d’E-11 flotte : ouvert ou fermé, la carte garde la même boîte', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await antor.goto(`/univers/${uid}/cartes/${illustree}`);
    const panneau = antor.getByRole('button', { name: 'Panneau' });
    await panneau.waitFor();
    await attendre(antor);
    const fond = () => antor.evaluate(() => {
      const c = document.querySelector('.cadre-surface') as HTMLElement;
      const r = c.getBoundingClientRect();
      return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
    });
    const avant = await fond();
    assert.deepEqual(avant, [0, 0, 1280, 800]);
    await panneau.click();
    await attendre(antor);
    assert.deepEqual(await fond(), [0, 0, 1280, 800]);
  });
});
