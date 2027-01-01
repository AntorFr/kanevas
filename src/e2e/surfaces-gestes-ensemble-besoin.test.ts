// ecrans: cartes
// Ensemble tests of kanevas-navigation-univers-surfaces, written from P-46 (failure paths), P-47 (failure paths, rotation), B-163, B-169 and
// docs/systemes/socle/navigation-surfaces.md (« The mode control », « Each surface, piece by piece »), never from the diff. Stub mode, real server, real Chromium.
// What a gesture writes is read back at its door (the battle map's routes); the screen only shows what the GM and the player see.
//
// TEST PLAN
//   P-46 échec    : the map changed elsewhere then « Jouer » → stays on « Préparer », not busy, « Cette carte a changé »; « Recharger », the same press arrives
//   P-46 échec    : a write refused by the door then « Jouer » → stays, the gesture's alert; the door answering again, a new press arrives
//   E-28 gestes   : « Visible des joueurs » moved to « Commandes » still opens the map to the player (door); the rename of « Propriétés » shows in the pill (door)
//   long content  : an 80-character title is cut at 220 px in the pill, has its tooltip, is not focusable
//   loading       : while the universe loads, the pill of a surface shows « … » and no universe name
//   P-47 rotation : a turn (834x1112 ↔ 1112x834, 390x844 ↔ 844x390) keeps the page: same canvas node, same zoom, same mode
//   E-29 perdue   : the server goes away (player, GM) → one sign only, under the pill (never doubled by a « Connexion perdue » band), the map stays
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, rx, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

describe('Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation)', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let uid = 0;
  let api = '';

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    lea = (await connecte(browser, srv.base, 'Léa')).page;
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
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const nouvelle = async (titre: string, visible = true): Promise<number> => {
    const r = await antor.request.post(`${api}/cartes`, { data: { titre, largeur: 30, hauteur: 20 } });
    assert.equal(r.status(), 201);
    const id = ((await r.json()) as Any).id;
    if (visible) assert.equal((await antor.request.patch(`${api}/cartes/${id}`, { data: { version: 1, visible: true } })).status(), 200);
    return id;
  };
  const porte = async (cid: number) => (await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any;
  const carte = (cid: number) => `/univers/${uid}/outils/battlemap/cartes/${cid}`;
  const editeur = async (page: Any, cid: number) => {
    await page.goto(carte(cid));
    await page.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(page);
  };
  const onglet = async (largeur = 1280, hauteur = 800, source: Any = antor) => {
    const ctx = await browser.newContext({ baseURL: srv.base, storageState: await source.context().storageState(), viewport: { width: largeur, height: hauteur } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    return { ctx, page };
  };
  const controle = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  const jouer = (page: Any) => controle(page).getByRole('radio', { name: 'Jouer' }).click();
  const ajouterCalque = async (page: Any) => {
    await page.getByRole('tab', { name: 'Calques' }).click();
    await page.getByRole('button', { name: 'Nouveau calque' }).click();
    await page.getByRole('menuitem', { name: 'Calque d’objets' }).click();
  };
  const resteSurPreparer = async (page: Any, cid: number) => {
    await page.waitForFunction(() => document.querySelector('.commandes [role="radiogroup"]')?.getAttribute('aria-busy') !== 'true', null, { timeout: 20000 });
    assert.match(page.url(), new RegExp(`/cartes/${cid}$`));
    assert.equal(await controle(page).getByRole('radio', { name: 'Préparer' }).isChecked(), true);
  };
  const arrive = async (page: Any, cid: number) => {
    await page.waitForURL(new RegExp(`/cartes/${cid}/jeu$`), { timeout: 20000 });
    await page.getByRole('tab', { name: 'Pions' }).waitFor();
    assert.equal(await controle(page).getByRole('radio', { name: 'Jouer' }).isChecked(), true);
  };

  it('P-46 · la carte a changé ailleurs : « Jouer » reste sur « Préparer » avec « Cette carte a changé » ; après « Recharger », le même appui arrive', async () => {
    const cid = await nouvelle('Changée ailleurs');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      const v = (await porte(cid)).version;
      assert.equal((await antor.request.patch(`${api}/cartes/${cid}`, { data: { version: v, titre: 'Changée par un autre' } })).status(), 200);
      await ajouterCalque(page);
      await jouer(page);
      await page.getByText(rx('Cette carte a changé')).first().waitFor();
      await resteSurPreparer(page, cid);
      await page.getByRole('button', { name: 'Recharger' }).click();
      await page.getByText(rx('Cette carte a changé')).first().waitFor({ state: 'hidden' });
      await attendre(page);
      await jouer(page);
      await arrive(page, cid);
    } finally {
      await ctx.close();
    }
  });

  it('P-46 · une écriture refusée : « Jouer » reste sur « Préparer » avec l’alerte du geste ; un nouvel appui, la porte acceptant, arrive', async () => {
    const cid = await nouvelle('Écriture refusée');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      const motif = `**${api}/cartes/${cid}/commandes`;
      await page.route(motif, (r: Any) => r.fulfill({ status: 400, contentType: 'application/json', body: '{"code":"invalide","message":"Refusé."}' }));
      await ajouterCalque(page);
      await jouer(page);
      await page.getByText(rx("Ce geste n'a pas pu être enregistré : il a été annulé.")).first().waitFor();
      await resteSurPreparer(page, cid);
      await page.unroute(motif);
      await jouer(page);
      await arrive(page, cid);
    } finally {
      await ctx.close();
    }
  });

  it('E-28 · « Visible des joueurs », passé dans « Commandes », ouvre toujours la carte à la joueuse (vérifié par la porte)', async () => {
    const cid = await nouvelle('Cachée d’abord', false);
    assert.equal((await lea.request.get(`${api}/cartes/${cid}/table`)).status(), 404);
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
      const entree = page.getByRole('menuitem', { name: /^Visible des joueurs/ });
      const reponse = page.waitForResponse((r: Any) => r.url().endsWith(`/cartes/${cid}`) && r.request().method() === 'PATCH');
      await entree.click();
      assert.equal((await reponse).status(), 200);
      assert.equal((await porte(cid)).visible, true);
      assert.notEqual((await lea.request.get(`${api}/cartes/${cid}/table`)).status(), 404);
    } finally {
      await ctx.close();
    }
  });

  it('E-28 · le titre se renomme dans « Propriétés » : la pastille dit le nouveau titre, la porte le garde', async () => {
    const cid = await nouvelle('Avant le nom');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      await page.getByRole('tab', { name: 'Propriétés' }).click();
      const nom = page.getByLabel('Nom', { exact: true });
      await nom.fill('Après le nom');
      const reponse = page.waitForResponse((r: Any) => r.url().endsWith(`/cartes/${cid}`) && r.request().method() === 'PATCH');
      await nom.press('Enter');
      assert.equal((await reponse).status(), 200);
      await page.locator('.pastille-cadre').getByText('Après le nom', { exact: true }).waitFor();
      assert.equal((await porte(cid)).titre, 'Après le nom');
    } finally {
      await ctx.close();
    }
  });

  it('B-163 · un titre de 80 caractères est coupé à 220 px dans la pastille, avec son infobulle, sans recevoir le focus', async () => {
    const titre = 'Le pont inférieur de la station Orak et ses trois sas, niveau des citernes nord.!'.slice(0, 80);
    assert.equal(titre.length, 80);
    const cid = await nouvelle(titre);
    const { ctx, page } = await onglet(1680, 900);
    try {
      await editeur(page, cid);
      const el = page.locator('.pastille-cadre').getByText(titre, { exact: true });
      await el.waitFor();
      const vu = await el.evaluate((e: HTMLElement) => {
        const s = getComputedStyle(e);
        return {
          largeur: e.getBoundingClientRect().width,
          coupe: e.scrollWidth > e.clientWidth,
          points: s.textOverflow,
          infobulle: e.closest('[title]')?.getAttribute('title') ?? null,
          focusable: e.matches('a,button,input,select,textarea,[tabindex]') || e.closest('.pastille-cadre a, .pastille-cadre button') !== null,
        };
      });
      assert.ok(vu.largeur > 0 && vu.largeur <= 220.5, `largeur du titre : ${vu.largeur}`);
      assert.deepEqual([vu.coupe, vu.points, vu.infobulle, vu.focusable], [true, 'ellipsis', titre, false]);
    } finally {
      await ctx.close();
    }
  });

  it('B-163 · pendant le chargement des univers, la pastille d’une surface montre « … » et aucun nom d’univers', async () => {
    const cid = await nouvelle('Chargement');
    const { ctx, page } = await onglet();
    let liberer: () => void = () => undefined;
    const tenue = new Promise<void>((ok) => { liberer = ok; });
    try {
      await page.route(/\/api\/univers$/, async (r: Any) => { await tenue; await r.continue(); });
      await page.goto(carte(cid));
      const pastille = page.locator('.pastille-cadre');
      await pastille.getByText('…', { exact: true }).waitFor();
      assert.equal(((await pastille.innerText()) as string).includes('Éneria'), false);
      liberer();
      await pastille.getByText('Éneria d\'essai', { exact: false }).waitFor();
    } finally {
      liberer();
      await ctx.close();
    }
  });

  const zoom = (page: Any) => page.locator('.canevas-zoom-valeur').first().innerText();
  const tourner = async (page: Any, largeur: number, hauteur: number) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.waitForFunction(([l, h]: number[]) => innerWidth === l && innerHeight === h, [largeur, hauteur]);
    await attendre(page);
  };
  const marquer = (page: Any) => page.getByLabel('Carte', { exact: true }).evaluate((e: HTMLElement) => { (e as unknown as { kvMarque: number }).kvMarque = 1; });
  const marque = (page: Any) => page.getByLabel('Carte', { exact: true }).evaluate((e: HTMLElement) => (e as unknown as { kvMarque?: number }).kvMarque ?? 0);
  const zoomer = async (page: Any) => {
    const b = await page.getByLabel('Carte', { exact: true }).boundingBox();
    const avant = await zoom(page);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.wheel(0, -600);
    await page.waitForFunction((a: string) => (document.querySelector('.canevas-zoom-valeur') as HTMLElement).innerText !== a, avant);
    return zoom(page);
  };

  for (const [nom, adresse, debout, couche] of [
    ['E-28, iPad', '', [834, 1112], [1112, 834]],
    ['E-29, iPad', '/jeu', [834, 1112], [1112, 834]],
    ['E-29, téléphone', '/jeu', [390, 844], [844, 390]],
  ] as const) {
    it(`P-47 · ${nom} : tourner l’appareil et revenir garde la page, la carte et son zoom`, async () => {
      const cid = await nouvelle(`Rotation ${nom}`);
      const { ctx, page } = await onglet(debout[0], debout[1]);
      try {
        await page.goto(carte(cid) + adresse);
        await page.getByLabel('Carte', { exact: true }).waitFor();
        await page.locator('.canevas-zoom-valeur').first().waitFor();
        await attendre(page);
        const z = await zoomer(page);
        await marquer(page);
        await tourner(page, couche[0], couche[1]);
        assert.deepEqual([await marque(page), await zoom(page)], [1, z], 'après la rotation');
        await tourner(page, debout[0], debout[1]);
        assert.deepEqual([await marque(page), await zoom(page)], [1, z], 'après le retour');
        assert.match(page.url(), new RegExp(`/cartes/${cid}${adresse}$`));
      } finally {
        await ctx.close();
      }
    });
  }

  // The server really goes away (stopped), on a server of its own: emulated offline leaves the live stream open in Chromium.
  for (const qui of ['Léa', 'Antor']) {
    it(`P-46 · E-29, ${qui} perd le serveur : un seul signe de connexion perdue, sous la pastille, la carte reste`, async () => {
      const autre = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
      let ctxs: Any[] = [];
      try {
        const mj = await connecte(browser, autre.base, 'Antor');
        const lui = qui === 'Antor' ? mj : await connecte(browser, autre.base, qui);
        ctxs = [mj.ctx, lui.ctx];
        const u = ((await (await mj.page.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
        const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
        for (const outil of ['assets', 'cartes']) {
          for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
            assert.ok((await mj.page.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d })).status() < 300);
          }
        }
        const base = `/api/univers/${u.id}/outils/battlemap/cartes`;
        const cid = ((await (await mj.page.request.post(base, { data: { titre: 'Sas trois', largeur: 30, hauteur: 20 } })).json()) as Any).id;
        assert.equal((await mj.page.request.patch(`${base}/${cid}`, { data: { version: 1, visible: true } })).status(), 200);
        assert.equal((await mj.page.request.post(`${base}/${cid}/table`)).ok(), true);
        const page = lui.page;
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto(`/univers/${u.id}/outils/battlemap/cartes/${cid}/jeu`);
        await page.getByLabel('Carte', { exact: true }).waitFor();
        await attendre(page);
        autre.stop();
        // P-46: « Reconnexion… » under the pill; the GM's E-29 words it « Connexion perdue. » (battlemap/jeu.md, States).
        // Only what is drawn under the pill: a visually hidden status elsewhere is not a second sign.
        const signes = page.locator('.bandeaux-surface').getByText(/Reconnexion…|Connexion perdue/).filter({ visible: true });
        await signes.first().waitFor({ timeout: 45000 });
        // The frame and the screen notice the loss at different times: watch the page for a minute, the sign never doubles.
        const b = await signes.first().boundingBox();
        const p = await page.locator('.pastille-cadre').boundingBox();
        assert.ok(b.y >= p.y + p.height - 1 && b.x < 640, `sous la pastille, à gauche : ${JSON.stringify({ b, p })}`);
        const double = await page
          .waitForFunction(
            () => (((document.querySelector('.bandeaux-surface') as HTMLElement | null)?.innerText ?? '').match(/Reconnexion…|Connexion perdue/g) ?? []).length > 1,
            null,
            { timeout: 60_000 },
          )
          .then(() => true, () => false);
        assert.equal(double, false, `un seul signe de connexion perdue : ${JSON.stringify(await signes.allInnerTexts())}`);
        assert.equal(await signes.count(), 1, 'le signe reste tant que le serveur est absent');
        assert.equal(await page.getByLabel('Carte', { exact: true }).isVisible(), true);
      } finally {
        for (const c of ctxs) await c.close().catch(() => undefined);
        autre.stop();
      }
    });
  }
});
