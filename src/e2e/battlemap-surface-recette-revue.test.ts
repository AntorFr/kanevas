// ecrans: cartes, sons
// Review of the two gaps the acceptance run sent back on kanevas-navigation-univers-surfaces-battlemap, written from B-163 / B-174 and
// from P-46's failure path (navigation-surfaces.md, « Switching »): the sounds' bar never covers the map's zoom, and « Jouer » with the
// server out of reach stays on « Préparer », a new press trying again.
//
// TEST PLAN
//   zoom, bar playing : E-28 and E-29 at 1280x800, 834x1112, 1194x834 (touch) and 390x780 (touch): the three zoom buttons are what a
//                       click reaches, and their box stays above the bar; at 390 px with the side panel closed and open
//   joueuse           : Léa on E-29 with the bar playing: the zoom is reachable and does not cross « Suivre le MJ »
//   offline           : E-29 never opened in the tab, nothing pending: stays, not busy, « Connexion perdue », no error page; network back:
//                       the same press arrives
//   5xx               : the map read answers 500: stays; answers again: arrives
//   code missing      : the map reads but E-29's code cannot be fetched: stays; fetched again: the same press arrives
//   code list         : every code or style file the first press asks for is announced by the page; each one missing alone (cut or
//                       404) keeps « Préparer », and the same press arrives once it is served again
//   tool bar          : below 760 px the drawing tools' bar never covers the zoom (E-29 MJ at 360, 390, 759 px, mouse and finger,
//                       side panel closed and open, sounds' bar playing; E-28 where it edits, 600 and 759 px)
//   one sign          : E-29, network cut while the stream stays open, MJ and player: one sign of it under the pill, none once back
//   wait              : a gesture made while the switch reads the map is sent before E-28 is left
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, rxExact, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

/** A real WAV of `secondes` seconds (8 kHz, 8 bit mono, silence) that Chromium decodes; never versioned, built here. */
const wav = (secondes: number) => {
  const donnees = Buffer.alloc(8000 * secondes, 128);
  const e = Buffer.alloc(44);
  e.write('RIFF', 0);
  e.writeUInt32LE(36 + donnees.length, 4);
  e.write('WAVEfmt ', 8);
  e.writeUInt32LE(16, 16);
  e.writeUInt16LE(1, 20);
  e.writeUInt16LE(1, 22);
  e.writeUInt32LE(8000, 24);
  e.writeUInt32LE(8000, 28);
  e.writeUInt16LE(1, 32);
  e.writeUInt16LE(8, 34);
  e.write('data', 36);
  e.writeUInt32LE(donnees.length, 40);
  return Buffer.concat([e, donnees]);
};

describe('E-28 / E-29 : le zoom sous la barre des sons, et « Jouer » quand le serveur ne répond pas', { skip: skipBrowser }, () => {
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
    const s = await antor.request.post(`/api/univers/${uid}/sons?nom=Nappe&type=fond&visibilite=joueurs`, {
      data: wav(600), headers: { 'content-type': 'application/octet-stream' }, timeout: 120000,
    });
    assert.equal(s.status(), 200, await s.text());
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const nouvelle = async (titre: string): Promise<number> => {
    const r = await antor.request.post(`${api}/cartes`, { data: { titre, largeur: 30, hauteur: 20 } });
    assert.equal(r.status(), 201);
    const id = ((await r.json()) as Any).id;
    assert.equal((await antor.request.patch(`${api}/cartes/${id}`, { data: { version: 1, visible: true } })).status(), 200);
    return id;
  };
  const carte = (cid: number) => `/univers/${uid}/outils/battlemap/cartes/${cid}`;
  const editeur = async (page: Any, cid: number) => {
    await page.goto(carte(cid));
    await page.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(page);
  };
  // In-app move: a reload would stop the sound.
  const aller = (page: Any, adresse: string) => page.evaluate((a: string) => { history.pushState(null, '', a); dispatchEvent(new PopStateEvent('popstate')); }, adresse);
  const barre = (page: Any) => page.getByRole('region', { name: 'Lecteur de sons' });
  const jouerUnSon = async (page: Any) => {
    await page.goto(`/univers/${uid}/sons`);
    await page.getByRole('button', { name: rxExact('Écouter Nappe') }).first().click();
    await barre(page).waitFor();
  };

  /** The three zoom buttons: what a click at their centre reaches, and where they sit against the bar. */
  const zoomLibre = async (page: Any, ou: string) => {
    await barre(page).waitFor();
    await page.locator('.canevas-zoom').waitFor();
    // The frame measures the bar (`--h-pied`) after it is drawn.
    await page.waitForFunction(() => {
      const z = document.querySelector('.canevas-zoom')!.getBoundingClientRect();
      const p = document.getElementById('pied-cadre')!.getBoundingClientRect();
      return p.height > 0 && z.bottom <= p.top + 1;
    }, null, { timeout: 5000 }).catch(() => undefined);
    const vu = await page.evaluate(() => {
      const pied = document.getElementById('pied-cadre')!.getBoundingClientRect();
      return {
        pied: { y: pied.top, h: pied.height },
        boutons: [...document.querySelectorAll('.canevas-zoom button')].map((b) => {
          const r = b.getBoundingClientRect();
          const sur = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return {
            nom: b.getAttribute('aria-label'),
            libre: !!sur && b.contains(sur),
            sur: sur ? `${sur.tagName}.${(sur as HTMLElement).getAttribute('class')}` : null,
            dedans: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
            bas: r.bottom,
          };
        }),
      };
    });
    assert.ok(vu.pied.h > 0, `${ou} : la barre est affichée`);
    assert.ok(vu.boutons.length >= 3, `${ou} : trois boutons de zoom, ${JSON.stringify(vu.boutons)}`);
    for (const b of vu.boutons) {
      assert.ok(b.dedans, `${ou} : « ${b.nom} » dans la fenêtre ${JSON.stringify(b)}`);
      assert.ok(b.libre, `${ou} : « ${b.nom} » recouvert par ${b.sur}`);
      assert.ok(b.bas <= vu.pied.y + 1, `${ou} : « ${b.nom} » (bas ${b.bas}) au-dessus de la barre (haut ${vu.pied.y})`);
    }
  };
  const panneau = (page: Any) => page.locator('.panneau-surface.droite, .panneau-surface.bas:has([role="tab"])');
  const basculerPanneau = async (page: Any) => {
    await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    await page.getByRole('menuitem', { name: 'Panneau' }).click();
  };

  for (const [l, h, tactile] of [[1280, 800, false], [834, 1112, true], [1194, 834, true], [390, 780, true]] as const) {
    it(`${l}x${h} : barre en lecture, les trois boutons de zoom restent cliquables sur E-28 et E-29`, async () => {
      const cid = await nouvelle(`Zoom ${l}`);
      const ctx = await browser.newContext({ baseURL: srv.base, storageState: await antor.context().storageState(), viewport: { width: l, height: h }, hasTouch: tactile, isMobile: tactile });
      try {
        const page = await ctx.newPage();
        await jouerUnSon(page);
        for (const [ecran, adresse] of [['E-28', carte(cid)], ['E-29', `${carte(cid)}/jeu`]] as const) {
          await aller(page, adresse);
          await page.locator('.canevas-zoom').waitFor();
          await attendre(page);
          await zoomLibre(page, `${ecran} à ${l} px`);
          // E-28 is read-only below 600 px: only E-29 has a side panel to open there.
          if (l < 760 && ecran === 'E-29') {
            const avant = await panneau(page).first().isVisible().catch(() => false);
            await basculerPanneau(page);
            await panneau(page).first().waitFor({ state: avant ? 'hidden' : 'visible' });
            await zoomLibre(page, `${ecran} à ${l} px, panneau ${avant ? 'fermé' : 'ouvert'}`);
          }
        }
      } finally {
        await ctx.close();
      }
    });
  }

  it('joueuse, 390 et 1280 px : barre en lecture, zoom cliquable et disjoint de « Suivre le MJ »', async () => {
    const cid = await nouvelle('Zoom Léa');
    await editeur(antor, cid);
    await antor.getByRole('radiogroup', { name: 'Mode de l’outil' }).getByRole('radio', { name: 'Jouer' }).click();
    await antor.waitForURL(/\/jeu$/);
    await antor.locator('.canevas-zoom').waitFor();
    for (const [l, h] of [[390, 780], [1280, 800]] as const) {
      await lea.setViewportSize({ width: l, height: h });
      await jouerUnSon(lea);
      await aller(lea, `${carte(cid)}/jeu`);
      await zoomLibre(lea, `joueuse à ${l} px`);
      const suivre = lea.getByText('Suivre le MJ');
      await suivre.waitFor();
      const s = await suivre.boundingBox();
      const z = await lea.locator('.canevas-zoom').boundingBox();
      assert.ok(!(s.x < z.x + z.width && z.x < s.x + s.width && s.y < z.y + z.height && z.y < s.y + s.height), `à ${l} px : « Suivre le MJ » ${JSON.stringify(s)} coupe le zoom ${JSON.stringify(z)}`);
    }
  });

  // « Jouer » when the server does not answer. Each test opens its own tab, where E-29 was never loaded.
  const onglet = async () => {
    const ctx = await browser.newContext({ baseURL: srv.base, storageState: await antor.context().storageState(), viewport: { width: 1280, height: 800 } });
    return { ctx, page: await ctx.newPage() };
  };
  const controle = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  const jouer = (page: Any) => controle(page).getByRole('radio', { name: 'Jouer' }).click();
  // The press is over once the control is no longer busy and shows « Préparer » again.
  const reste = async (page: Any, cid: number) => {
    await page.waitForFunction(() => {
      const c = document.querySelector('[role="radiogroup"][aria-label="Mode de l’outil"]');
      return !!c && c.getAttribute('aria-busy') !== 'true';
    }, null, { timeout: 20000 });
    assert.match(page.url(), new RegExp(`/cartes/${cid}$`));
    assert.equal(await controle(page).getByRole('radio', { name: 'Préparer' }).isChecked(), true);
    assert.equal(await page.getByText('Unexpected Application Error').count(), 0);
    assert.equal(await page.getByLabel('Carte', { exact: true }).count(), 1, 'l’éditeur est toujours là');
  };
  const arrive = async (page: Any, cid: number) => {
    await page.waitForURL(new RegExp(`/cartes/${cid}/jeu$`), { timeout: 20000 });
    await page.getByRole('tab', { name: 'Pions' }).waitFor();
    assert.equal(await page.getByText('Unexpected Application Error').count(), 0);
    assert.equal(await page.getByText('Impossible de charger la partie.').count(), 0);
  };

  it('réseau coupé, rien en attente, E-29 jamais ouvert : « Jouer » reste sur « Préparer » ; réseau revenu, le même appui arrive', async () => {
    const cid = await nouvelle('Hors ligne');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      await ctx.setOffline(true);
      await page.getByText('Connexion perdue.', { exact: false }).waitFor();
      await jouer(page);
      await reste(page, cid);
      await jouer(page);
      await reste(page, cid);
      await ctx.setOffline(false);
      await jouer(page);
      await arrive(page, cid);
    } finally {
      await ctx.close();
    }
  });

  it('la lecture de la carte répond 500 : « Jouer » reste ; elle répond de nouveau : il arrive', async () => {
    const cid = await nouvelle('Panne serveur');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      await page.route(`**${api}/cartes/${cid}`, (r: Any) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"panne"}' }));
      await jouer(page);
      await reste(page, cid);
      await page.unroute(`**${api}/cartes/${cid}`);
      await jouer(page);
      await arrive(page, cid);
    } finally {
      await ctx.close();
    }
  });

  it('la carte se lit mais le code d’E-29 ne se charge pas : « Jouer » reste ; il se charge de nouveau : le même appui arrive', async () => {
    const cid = await nouvelle('Code absent');
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      let bloques = 0;
      await page.route('**/assets/jeu-*', (r: Any) => { bloques++; return r.abort(); });
      await jouer(page);
      await reste(page, cid);
      assert.ok(bloques > 0, 'le code d’E-29 a bien été demandé et refusé');
      await page.unroute('**/assets/jeu-*');
      await jouer(page);
      await arrive(page, cid);
    } finally {
      await ctx.close();
    }
  });

  // The page names the files of E-29's code (index.html): a file the list forgot would be fetched by the import alone, and its failure
  // kept by the browser until a reload.
  const codeAnnonce = (page: Any): Promise<string[]> => page.evaluate(() => document.querySelector<HTMLMetaElement>('meta[name="kanevas-code-jeu"]')?.content.split(' ') ?? []);

  it('tout fichier de code ou de style que « Jouer » fait demander pour la première fois est annoncé par la page', async () => {
    const cid = await nouvelle('Liste du code');
    const { ctx, page } = await onglet();
    try {
      const demandes: string[] = [];
      page.on('request', (r: Any) => { const c = new URL(r.url()).pathname; if (/^\/assets\/.*\.(js|css)$/.test(c)) demandes.push(c); });
      await editeur(page, cid);
      const avant = new Set(demandes);
      const annonces = await codeAnnonce(page);
      await jouer(page);
      await arrive(page, cid);
      await attendre(page);
      const nouveaux = [...new Set(demandes)].filter((c) => !avant.has(c));
      assert.ok(nouveaux.some((c) => c.endsWith('.css')) && nouveaux.some((c) => c.endsWith('.js')), JSON.stringify(nouveaux));
      assert.deepEqual(nouveaux.filter((c) => !annonces.includes(c)), []);
    } finally {
      await ctx.close();
    }
  });

  it('chaque fichier du code d’E-29 manquant seul (feuille de style, morceau importé) : « Jouer » reste ; servi de nouveau, le même appui arrive, habillé', async () => {
    const cid = await nouvelle('Un seul fichier');
    const premier = await onglet();
    await editeur(premier.page, cid);
    const fichiers = await codeAnnonce(premier.page);
    await premier.ctx.close();
    assert.ok(fichiers.some((f) => f.endsWith('.css')) && fichiers.filter((f) => f.endsWith('.js')).length > 1, JSON.stringify(fichiers));
    for (const [i, fichier] of fichiers.entries()) {
      const { ctx, page } = await onglet();
      try {
        await editeur(page, cid);
        let refus = 0;
        // One file out of two answers 404 (gone after a deploy), the others are cut.
        await page.route(`**${fichier}`, (r: Any) => { refus++; return i % 2 ? r.fulfill({ status: 404, body: '' }) : r.abort(); });
        await jouer(page);
        await reste(page, cid);
        assert.ok(refus > 0, `${fichier} : demandé et refusé`);
        await page.unroute(`**${fichier}`);
        await jouer(page);
        await arrive(page, cid);
        const styles = await page.evaluate(() => [...document.styleSheets].filter((s) => /\/assets\/jeu-[^/]*\.css$/.test(s.href ?? '')).map((s) => s.cssRules.length));
        assert.ok(styles.length === 1 && styles[0]! > 0, `${fichier} : la feuille d’E-29 est là, ${JSON.stringify(styles)}`);
      } finally {
        await ctx.close();
      }
    }
  });

  it('un geste fait pendant que la bascule lit la carte est enregistré avant de quitter « Préparer »', async () => {
    const cid = await nouvelle('Pendant l’attente');
    const lire = async () => ((await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any).document.calques.length;
    const calques = await lire();
    const { ctx, page } = await onglet();
    try {
      await editeur(page, cid);
      let liberer: () => void = () => undefined;
      const tenue = new Promise<void>((ok) => { liberer = ok; });
      let signaler: () => void = () => undefined;
      const partie = new Promise<void>((ok) => { signaler = ok; });
      await page.route(`**${api}/cartes/${cid}`, async (r: Any) => { signaler(); await tenue; await r.continue(); });
      await jouer(page);
      await partie;
      await page.getByRole('tab', { name: 'Calques' }).click();
      await page.getByRole('button', { name: 'Nouveau calque' }).click();
      await page.getByRole('menuitem', { name: 'Calque d’objets' }).click();
      liberer();
      await arrive(page, cid);
      assert.equal(await lire(), calques + 1, 'le calque est enregistré');
    } finally {
      await ctx.close();
    }
  });

  /** The tools' bar and the zoom do not share a pixel, and a click at the centre of each zoom button reaches it. */
  const sansRecouvrement = async (page: Any, ou: string) => {
    await page.locator('.colonne-outils.flottante').waitFor();
    await page.locator('.canevas-zoom').waitFor();
    // The frame measures the sounds' bar (`--h-pied`) after it is drawn.
    await page.waitForFunction(() => {
      const z = document.querySelector('.canevas-zoom')!.getBoundingClientRect();
      const p = document.getElementById('pied-cadre')?.getBoundingClientRect();
      return !p || p.height === 0 || z.bottom <= p.top + 1;
    }, null, { timeout: 5000 }).catch(() => undefined);
    const vu = await page.evaluate(() => {
      const boite = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom }; };
      return {
        barre: boite('.colonne-outils.flottante'),
        zoom: boite('.canevas-zoom'),
        caches: [...document.querySelectorAll('.canevas-zoom button')].filter((b) => {
          const r = b.getBoundingClientRect();
          return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }).map((b) => b.getAttribute('aria-label')),
      };
    });
    const { barre: o, zoom: z } = vu;
    assert.ok(!(o.x < z.d && z.x < o.d && o.y < z.b && z.y < o.b), `${ou} : la barre d’outils ${JSON.stringify(o)} recouvre le zoom ${JSON.stringify(z)}`);
    assert.deepEqual(vu.caches, [], `${ou} : boutons de zoom recouverts`);
  };

  for (const [l, h, tactile] of [[360, 740, true], [390, 844, true], [390, 844, false], [759, 1000, true]] as const) {
    it(`B-163 · ${l}x${h}, ${tactile ? 'au doigt' : 'à la souris'} : la barre d’outils ne recouvre pas le zoom, panneau fermé ou ouvert, avec ou sans son`, async () => {
      const cid = await nouvelle(`Barre ${l} ${tactile}`);
      const ctx = await browser.newContext({ baseURL: srv.base, storageState: await antor.context().storageState(), viewport: { width: l, height: h }, hasTouch: tactile, isMobile: tactile });
      try {
        const page = await ctx.newPage();
        const tour = async (son: string) => {
          await page.getByRole('tab', { name: 'Pions' }).or(page.locator('.colonne-outils.flottante')).first().waitFor();
          await attendre(page);
          await sansRecouvrement(page, `E-29 à ${l} px ${son}`);
          const avant = await panneau(page).first().isVisible().catch(() => false);
          await basculerPanneau(page);
          await panneau(page).first().waitFor({ state: avant ? 'hidden' : 'visible' });
          await sansRecouvrement(page, `E-29 à ${l} px ${son}, panneau ${avant ? 'fermé' : 'ouvert'}`);
        };
        await page.goto(`${carte(cid)}/jeu`);
        await tour('sans son');
        await jouerUnSon(page);
        await aller(page, `${carte(cid)}/jeu`);
        await barre(page).waitFor();
        await tour('son en lecture');
        // E-28 edits from 600 px.
        if (l >= 600) {
          await aller(page, carte(cid));
          await page.getByLabel('Carte', { exact: true }).waitFor();
          await attendre(page);
          await sansRecouvrement(page, `E-28 à ${l} px son en lecture`);
        }
      } finally {
        await ctx.close();
      }
    });
  }

  for (const qui of ['Antor', 'Léa']) {
    it(`P-46 · E-29, ${qui} : réseau coupé, flux encore ouvert : un seul signe sous la pastille ; réseau revenu, plus aucun`, async () => {
      const cid = await nouvelle(`Un signe ${qui}`);
      assert.ok((await antor.request.post(`${api}/cartes/${cid}/table`)).ok());
      const source = qui === 'Antor' ? antor : lea;
      const ctx = await browser.newContext({ baseURL: srv.base, storageState: await source.context().storageState(), viewport: { width: 1280, height: 800 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${carte(cid)}/jeu`);
        await page.getByLabel('Carte', { exact: true }).waitFor();
        await attendre(page);
        const signes = page.locator('.bandeaux-surface').getByText(/Reconnexion…|Connexion perdue/).filter({ visible: true });
        assert.equal(await signes.count(), 0);
        await ctx.setOffline(true);
        await signes.first().waitFor();
        assert.equal(await signes.count(), 1, JSON.stringify(await signes.allInnerTexts()));
        await ctx.setOffline(false);
        await signes.first().waitFor({ state: 'detached' });
      } finally {
        await ctx.close();
      }
    });
  }
});
