// ecrans: systeme
// kanevas-espace-systeme-barre-contexte (E-15, AD-espace-systeme-5) : les états de la barre d'un système, lus sur l'écran ; jamais le système précédent pour un autre :sid.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

import { type Any, connecte, launch, startServer } from './harnais.test.ts';

const aFermer: Array<() => Promise<void> | void> = [];
after(async () => {
  for (const f of aFermer.reverse()) await f();
});

describe('kanevas-espace-systeme-barre-contexte : la barre d’un système (navigateur)', () => {
  it('erreur + « Réessayer » ; « Aucun type de fiche activé. » ; chargement d’un autre système sans montrer le précédent', async () => {
    const s = await startServer();
    const browser = await launch();
    aFermer.push(async () => {
      await browser.close();
      s.stop();
    });
    const antor = await connecte(browser, s.base, 'Antor');
    const crees: number[] = [];
    for (const nom of ['Alpha', 'Beta']) {
      // a universe has one system: two universes, one system each
      const u = await antor.ctx.request.post('/api/univers', { data: { nom: `Univers ${nom}`, description: 'd' } });
      assert.equal(u.status(), 201);
      const r = await antor.ctx.request.post(`/api/univers/${(await u.json()).id}/systeme-nouveau`, { data: { nom } });
      assert.equal(r.status(), 201);
      crees.push((await r.json()).id);
    }
    const [a, b] = crees;
    const page: Any = antor.page;
    page.setDefaultTimeout(60000);
    let casse = true;
    await page.route(new RegExp(`/api/systemes/${a}$`), async (route: Any) => {
      if (casse) return route.fulfill({ status: 500, body: '{}' });
      // the real answer, with no activated type: the empty state is the one the server's data would give
      const reel = await (await route.fetch()).json();
      return route.fulfill({ json: { ...reel, types: reel.types.map((t: { type: string }) => ({ ...t, active: false })) } });
    });
    await page.goto(`/systemes/${a}`);
    const alerte = page.getByRole('alert').filter({ hasText: 'Impossible de charger les types.' });
    await alerte.waitFor();
    assert.equal(await page.getByText('Système de jeu', { exact: true }).count(), 0, 'pas de section « Système de jeu » avant que le rôle soit connu');
    casse = false;
    await page.getByRole('button', { name: 'Réessayer' }).first().click();
    await page.getByText('Aucun type de fiche activé.').waitFor();
    assert.equal(await alerte.count(), 0);
    // another :sid whose read never answers: the bar says « loading », never the previous system's state
    await page.route(new RegExp(`/api/systemes/${b}$`), () => {});
    await page.evaluate((to: string) => {
      history.pushState({}, '', to);
      dispatchEvent(new PopStateEvent('popstate'));
    }, `/systemes/${b}`);
    await page.getByRole('status', { name: 'Chargement des types' }).waitFor();
    assert.equal(await page.getByText('Aucun type de fiche activé.').count(), 0);
  });
});
