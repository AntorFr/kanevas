// ecrans: cartes
// sujet: cadre
// Review of kanevas-navigation-univers-annexe-battlemap (E-29 with E-43 open): « None of the three covers another » (docs/ecrans.md).
//
// TEST PLAN
//   largeurs : with E-43 open on a linked token, the zoom control (.canevas-zoom) and the selection bar
//              never intersect the annex panel (.panneau-annexe), at 1280, 834 and 390 px; « Fiche » stays whole.
// Failure named: a CSS selector that does not reach the positioned element leaves the zoom under the panel.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

describe('E-29 + E-43 : le zoom et la barre de sélection ne passent pas sous la fiche', { skip: skipBrowser }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let uid = 0;
  let api = '';

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    api = `/api/univers/${uid}/outils/battlemap`;
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const coupe = (a: Any, b: Any): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it('à 1280, 834 et 390 px, ni le zoom ni la barre « Fiche » ne passent sous E-43', async () => {
    for (const [l, h] of [[1280, 800], [834, 800], [390, 844]] as const) {
      const r = await antor.request.post(`${api}/cartes`, { data: { titre: `Zoom ${l}`, largeur: 30, hauteur: 20 } });
      assert.equal(r.status(), 201);
      const c = ((await r.json()) as Any).id;
      assert.ok((await antor.request.post(`${api}/cartes/${c}/table`)).status() < 300);
      await antor.setViewportSize({ width: l, height: h });
      await antor.goto(`/univers/${uid}/outils/battlemap/cartes/${c}/jeu`);
      await attendre(antor);
      const fiches = (await (await antor.request.get(`/api/univers/${uid}/fiches`)).json()) as Any;
      const fid = (fiches.fiches ?? fiches.items ?? fiches)[0].id;
      const cmd = await antor.request.post(`${api}/cartes/${c}/table/commandes`, {
        data: { version: ((await (await antor.request.get(`${api}/cartes/${c}/table`)).json()) as Any).version, commandes: [{ type: 'ajouter_pion', id: 'gob', nom: 'Gobelin', x: 15, y: 10, fiche_id: String(fid) }] },
      });
      assert.ok(cmd.status() < 300, await cmd.text());
      await antor.goto(`/univers/${uid}/outils/battlemap/cartes/${c}/jeu`);
      await attendre(antor);
      const cv = antor.locator('canvas').first();
      await cv.waitFor();
      const b = (await cv.boundingBox()) as Any;
      const cote = 70 * Math.min(b.width / (30 * 70), b.height / (20 * 70)) * 0.92;
      await antor.mouse.click(b.x + b.width / 2 + cote * 0.5, b.y + b.height / 2 + cote * 0.5);
      await antor.getByRole('button', { name: 'Fiche', exact: true }).click();
      const panneau = antor.locator('.panneau-annexe');
      await panneau.waitFor();
      await panneau.getByRole('heading').first().waitFor();
      const pb = (await panneau.boundingBox()) as Any;
      const zoom = (await antor.locator('.canevas-zoom').boundingBox()) as Any;
      assert.ok(zoom, 'le zoom est affiché');
      assert.ok(!coupe(zoom, pb), `${l} px, zoom: ${JSON.stringify(zoom)} recouvert par E-43 ${JSON.stringify(pb)}`);
      const barre = antor.locator('.panneau-surface.bas');
      if (await barre.count()) {
        const bb = (await barre.first().boundingBox()) as Any;
        assert.ok(!coupe(bb, pb), `barre ${JSON.stringify(bb)} recouverte par E-43 ${JSON.stringify(pb)}`);
      }
    }
  });
});
