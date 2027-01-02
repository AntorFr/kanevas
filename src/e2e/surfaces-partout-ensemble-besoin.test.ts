// ecrans: cartes, carte, outil, sons
// Ensemble tests of kanevas-navigation-univers-surfaces, written from the fiche (« Livre », « Critère de sortie »), P-46 step 2b, P-47 step 2, B-161,
// B-163, B-171, B-172, B-174 and docs/systemes/socle/navigation-surfaces.md (« The surface frame », « Matrix »), never from the diff.
// Stub mode, real server, real Chromium. Rights are proved at their door before the screen is read.
//
// TEST PLAN
//   P-46 2b nominal : Léa opens one of her designs from the list: the workshop is the surface, « Résultats » floats at the right, the assistant is
//                     last, « Conceptions » brings her back to the list, a documents page
//   B-163 exclusion : over E-11, E-28, E-29 and E-22, nothing but the frame's layers
//   refus           : an account with no role, on the four surface addresses: « Page introuvable. », documents page, no pill
//   refus           : the battle map tool disabled: its two addresses answer in the documents frame
//   B-163 bords     : E-28, E-29, E-22, 760 to 1280 px, coarse pointer, 80-character names: the seal and the search stay in the pill
//   B-174           : a sound playing stays in the foot of the surfaces, the same bar through « Préparer » → « Jouer » and back
//   B-172 tactile   : E-29 (GM, player) and E-22, 834 px coarse pointer: pill, commands and « Suivre le MJ » are 44 px;
//                     390 px: the lines of « Commandes » are 44 px
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, rxExact, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

/** A real WAV (8 kHz, 8 bit mono, silence) built here, never versioned. */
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

describe('Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let teo: Any;
  let uid = 0;
  let api = '';
  let sid = 0;
  let carte = 0;
  let illustree = 0;
  let conception = 0; // « Vent d'Orak », Léa's design

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    lea = (await connecte(browser, srv.base, 'Léa')).page;
    teo = (await connecte(browser, srv.base, 'Teo')).page;
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    api = `/api/univers/${uid}`;
    const c = await antor.request.post(`${api}/outils/battlemap/cartes`, { data: { titre: 'Hangar', largeur: 30, hauteur: 20 } });
    assert.equal(c.status(), 201);
    carte = ((await c.json()) as Any).id;
    assert.equal((await antor.request.patch(`${api}/outils/battlemap/cartes/${carte}`, { data: { version: 1, visible: true } })).status(), 200);
    assert.equal((await antor.request.post(`${api}/outils/battlemap/cartes/${carte}/table`)).ok(), true);
    const i = await antor.request.post(`${api}/cartes`, { data: { titre: 'La rade', forme: 'illustree' } });
    assert.equal(i.status(), 201);
    illustree = ((await i.json()) as Any).id;
    await antor.request.patch(`${api}/cartes/${illustree}`, { data: { visible: true } });
    const liste = (await (await lea.request.get(`${api}/outils/swn/vaisseaux/conceptions`)).json()) as Any;
    conception = (liste.conceptions as Any[]).find((x) => x.titre === "Vent d'Orak").ficheId;
    const s = await antor.request.post(`${api}/sons?nom=Nappe&type=fond&visibilite=joueurs`, {
      data: wav(600), headers: { 'content-type': 'application/octet-stream' }, timeout: 120000,
    });
    assert.equal(s.status(), 200, await s.text());
  }, { timeout: 240000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const vaisseaux = () => `/univers/${uid}/outils/swn/vaisseaux`;
  const editeur = () => `/univers/${uid}/outils/battlemap/cartes/${carte}`;
  const aller = (page: Any, adresse: string) => page.evaluate((a: string) => { history.pushState(null, '', a); dispatchEvent(new PopStateEvent('popstate')); }, adresse);
  const onglet = async (source: Any, options: Any) => {
    const ctx = await browser.newContext({ baseURL: srv.base, storageState: await source.context().storageState(), ...options });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    return { ctx, page };
  };
  const ouvrirConception = async (page: Any) => {
    await page.goto(`${vaisseaux()}?fiche=${conception}`);
    await page.locator('.cadre-surface').waitFor();
    await page.getByRole('heading', { name: "Vent d'Orak" }).waitFor();
    await attendre(page);
  };

  it('P-46 · Léa ouvre une de ses conceptions : surface, « Résultats » à droite, assistant en dernier ; « Conceptions » ramène à la liste, un document', async () => {
    await lea.setViewportSize({ width: 1280, height: 800 });
    await lea.goto(vaisseaux());
    await lea.getByRole('link', { name: "Vent d'Orak" }).click();
    await lea.locator('.cadre-surface').waitFor();
    await lea.getByRole('button', { name: 'Recalculer' }).or(lea.getByRole('button', { name: 'Enregistrer' })).first().waitFor();
    await attendre(lea);
    assert.equal(await lea.locator('main.principal').count(), 0);
    await lea.locator('.pastille-cadre').filter({ hasText: 'Concepteur de vaisseaux' }).filter({ hasText: "Vent d'Orak" }).waitFor();
    const panneau = await lea.locator('.panneaux-surface').getByRole('button', { name: 'Enregistrer' }).boundingBox();
    assert.ok(panneau.x > 1280 - 340, `« Résultats » flotte à droite : ${JSON.stringify(panneau)}`);
    assert.equal(await lea.locator('.commandes').evaluate((e: HTMLElement) => e.lastElementChild!.id), 'assistant-bouton');
    assert.equal(await lea.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 0, 'aucun contrôle de modes');
    assert.equal(await lea.getByRole('radiogroup', { name: 'Mode d’affichage' }).count(), 0, 'pas de bascule de Mode pour la joueuse');
    await lea.locator('.commandes').getByRole('button', { name: 'Conceptions' }).or(lea.locator('.commandes').getByRole('link', { name: 'Conceptions' })).click();
    await lea.locator('main.principal').waitFor();
    assert.equal(await lea.locator('.cadre-surface').count(), 0);
    await lea.getByRole('link', { name: "Vent d'Orak" }).waitFor();
  });

  // The stub banner is matched by its own classes: the frame's root also carries « avec-bouchon », which would excuse everything inside it.
  for (const [ecran, adresse] of [
    ['E-11', () => `/univers/${uid}/cartes/${illustree}`],
    ['E-28', editeur],
    ['E-29', () => `${editeur()}/jeu`],
    ['E-22', () => `${vaisseaux()}?fiche=${conception}`],
  ] as const) {
    it(`B-163 · exclusion : sur ${ecran}, rien d’autre que les couches du cadre n’est dessiné`, async () => {
      await antor.setViewportSize({ width: 1280, height: 800 });
      await antor.goto(adresse());
      await antor.locator('.cadre-surface .commandes #assistant-bouton button').waitFor();
      await antor.locator('.surface *').first().waitFor({ state: 'attached' });
      await attendre(antor);
      // A piece drawn over the surface but letting clicks through would be missed by the hit test: every element takes the pointer.
      await antor.addStyleTag({ content: '* { pointer-events: auto !important; }' });
      const hors = await antor.evaluate(() => {
        const couches = '.pastille-cadre, .commandes, .panneaux-surface, .bandeaux-surface, .surface, #pied-cadre, .bandeau.bouchon';
        const cadre = document.querySelector('.cadre-surface')!;
        const dehors = new Set<string>();
        for (let i = 0; i < 24; i++) {
          for (let j = 0; j < 16; j++) {
            const x = Math.round(((i + 0.5) / 24) * innerWidth), y = Math.round(((j + 0.5) / 16) * innerHeight);
            for (const e of document.elementsFromPoint(x, y)) {
              if (e === cadre || e.contains(cadre) || e.closest(couches)) continue;
              dehors.add(`${e.tagName}.${(e as HTMLElement).className}`);
            }
          }
        }
        return [...dehors];
      });
      assert.deepEqual(hors, []);
      assert.equal(await antor.getByRole('navigation', { name: /Fil d.Ariane/i }).count(), 0);
    });
  }

  it('un compte sans rôle : les quatre adresses de surface répondent « Page introuvable. » en document, sans pastille', async () => {
    for (const [ecran, adresse] of [
      ['E-11', `/univers/${uid}/cartes/${illustree}`],
      ['E-28', editeur()],
      ['E-29', `${editeur()}/jeu`],
      ['E-22', `${vaisseaux()}?fiche=${conception}`],
    ] as const) {
      await teo.goto(adresse);
      await teo.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
      await attendre(teo);
      assert.equal(await teo.locator('.cadre-surface').count(), 0, `${ecran} : pas de cadre surface`);
      assert.equal(await teo.locator('.pastille-cadre').count(), 0, `${ecran} : pas de pastille`);
      assert.equal(await teo.getByText('Éneria d\'essai').count(), 0, `${ecran} : le nom de l’univers n’est pas dit`);
    }
  });

  it('B-174 · un son en lecture reste en pied des surfaces, le même son continue de « Préparer » à « Jouer » et retour', async () => {
    const { ctx, page } = await onglet(antor, { viewport: { width: 1280, height: 800 } });
    try {
      // Every start and stop of a sound is counted, whichever of the two ways the player takes (media element or Web Audio).
      // As a source text: a function compiled by tsx would call a helper the page does not have.
      await ctx.addInitScript(`
        window.kvSon = [];
        for (const [proto, nom, marque] of [
          [HTMLMediaElement.prototype, 'play', 'depart'], [HTMLMediaElement.prototype, 'pause', 'arret'],
          [AudioBufferSourceNode.prototype, 'start', 'depart'], [AudioScheduledSourceNode.prototype, 'stop', 'arret'],
        ]) {
          const origine = proto[nom];
          proto[nom] = function (...a) { window.kvSon.push(marque); return origine.apply(this, a); };
        }
      `);
      await page.goto(`/univers/${uid}/sons`);
      await page.getByRole('button', { name: rxExact('Écouter Nappe') }).first().click();
      const barre = page.getByRole('region', { name: 'Lecteur de sons' });
      await barre.waitFor();
      const journal = () => page.evaluate(() => (window as unknown as { kvSon: string[] }).kvSon.join());
      await page.waitForFunction(() => (window as unknown as { kvSon: string[] }).kvSon.includes('depart'));
      await attendre(page);
      const enLecture = await journal();
      const verifier = async (ou: string) => {
        await page.locator('#pied-cadre').getByRole('region', { name: 'Lecteur de sons' }).waitFor();
        await attendre(page);
        const b = await barre.boundingBox();
        assert.ok(b.y + b.height >= 799 && b.x <= 1 && b.width >= 1278, `${ou} : en pied, pleine largeur ${JSON.stringify(b)}`);
        assert.equal(await journal(), enLecture, `${ou} : ni arrêt ni nouveau départ du son`);
      };
      await aller(page, `/univers/${uid}/cartes/${illustree}`);
      await verifier('E-11');
      await aller(page, `${vaisseaux()}?fiche=${conception}`);
      await verifier('E-22');
      await aller(page, editeur());
      await page.getByLabel('Carte', { exact: true }).waitFor();
      await verifier('E-28');
      const modes = page.getByRole('radiogroup', { name: 'Mode de l’outil' });
      await modes.getByRole('radio', { name: 'Jouer' }).click();
      await page.waitForURL(/\/jeu$/);
      await page.getByRole('tab', { name: 'Pions' }).waitFor();
      await verifier('E-29');
      await modes.getByRole('radio', { name: 'Préparer' }).click();
      await page.waitForURL(new RegExp(`/cartes/${carte}$`));
      await page.getByRole('tab', { name: 'Calques' }).waitFor();
      await verifier('E-28 au retour');
    } finally {
      await ctx.close();
    }
  });

  /** Every visible control of the pill, of the commands and of « Suivre le MJ » that is smaller than 44 px. */
  const petits = (page: Any) => page.evaluate(() => {
    const zones = [document.querySelector('.pastille-cadre'), document.querySelector('.commandes')];
    if (zones.some((z) => !z)) return ['ni pastille ni commandes'];
    const suivre = [...document.querySelectorAll('label, [role="switch"]')].filter((e) => /Suivre le MJ/.test((e as HTMLElement).innerText));
    const cibles = [...zones.flatMap((z) => [...(z?.querySelectorAll('button, [role="radio"], a') ?? [])]), ...suivre.slice(0, 1)];
    return cibles.flatMap((c) => {
      const r = c.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1 || (r.width >= 43.5 && r.height >= 43.5)) return [];
      return [`${(c as HTMLElement).innerText.trim() || c.getAttribute('aria-label')} ${Math.round(r.width)}x${Math.round(r.height)}`];
    });
  });

  for (const [ecran, qui, source, adresse, attente] of [
    ['E-29', 'le MJ', () => antor, () => `${editeur()}/jeu`, (p: Any) => p.getByRole('tab', { name: 'Pions' })],
    ['E-29', 'la joueuse', () => lea, () => `${editeur()}/jeu`, (p: Any) => p.getByText('Suivre le MJ')],
    ['E-22', 'la joueuse', () => lea, () => `${vaisseaux()}?fiche=${conception}`, (p: Any) => p.getByRole('heading', { name: "Vent d'Orak" })],
    ['E-22', 'le MJ', () => antor, () => `${vaisseaux()}?fiche=${conception}`, (p: Any) => p.getByRole('heading', { name: "Vent d'Orak" })],
  ] as const) {
    it(`B-172 · pointeur tactile, 834 px, ${ecran}, ${qui} : pastille et commandes font au moins 44 px`, async () => {
      const { ctx, page } = await onglet(source(), { viewport: { width: 834, height: 1112 }, hasTouch: true, isMobile: true });
      try {
        await page.goto(adresse());
        await attente(page).waitFor();
        await page.locator('#assistant-bouton button').waitFor();
        await attendre(page);
        assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
        assert.deepEqual(await petits(page), []);
      } finally {
        await ctx.close();
      }
    });
  }

  for (const [ecran, adresse] of [['E-29', () => `${editeur()}/jeu`], ['E-22', () => `${vaisseaux()}?fiche=${conception}`], ['E-11', () => `/univers/${uid}/cartes/${illustree}`]] as const) {
    it(`B-172 · 390 px au doigt, ${ecran} : chaque ligne du menu « Commandes » fait au moins 44 px`, async () => {
      const { ctx, page } = await onglet(antor, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      try {
        await page.goto(adresse());
        await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
        const lignes = page.getByRole('menu').getByRole('menuitem');
        await lignes.first().waitFor();
        const hautes = await lignes.evaluateAll((l: HTMLElement[]) => l.map((e) => [e.innerText.trim(), Math.round(e.getBoundingClientRect().height)]));
        assert.ok(hautes.length > 0);
        assert.deepEqual(hautes.filter(([, h]) => (h as number) < 44), []);
      } finally {
        await ctx.close();
      }
    });
  }

  // B-163: « universe ▾ · the tool · the search »; « The width budget »: « the search button and the seal never go ». From the 760 px
  // threshold to a wide desktop, with an 80-character universe and an 80-character title, under a coarse pointer (the widest commands).
  for (const [ecran, adresse, attente] of [
    ['E-28', editeur, (p: Any) => p.getByRole('tab', { name: 'Calques' })],
    ['E-29', () => `${editeur()}/jeu`, (p: Any) => p.getByRole('tab', { name: 'Pions' })],
    ['E-22', () => `${vaisseaux()}?fiche=${conception}`, (p: Any) => p.locator('.panneaux-surface').getByRole('button', { name: 'Enregistrer' })],
  ] as const) {
    it(`B-163 · ${ecran}, de 760 à 1280 px au doigt, noms de 80 caractères : le sceau et la loupe restent dans la pastille, la loupe ouvre E-44`, async () => {
      const long = 'Titre très long '.repeat(6).slice(0, 80);
      const renommer = async (univers: string, hangar: string, vaisseau: string) => {
        assert.equal((await antor.request.patch(api, { data: { nom: univers, description: '' } })).status(), 200);
        const c = (await (await antor.request.get(`${api}/outils/battlemap/cartes/${carte}`)).json()) as Any;
        const version = c.version ?? c.carte?.version;
        assert.equal((await antor.request.patch(`${api}/outils/battlemap/cartes/${carte}`, { data: { version, titre: hangar } })).status(), 200);
        assert.equal((await antor.request.patch(`${api}/fiches/${conception}`, { data: { titre: vaisseau } })).status(), 200);
      };
      const { ctx, page } = await onglet(antor, { viewport: { width: 760, height: 900 }, hasTouch: true, isMobile: true });
      try {
        await renommer(long, long, long);
        for (const largeur of [760, 820, 839, 840, 900, 970, 1040, 1110, 1180, 1280]) {
          const ou = `${ecran}, ${largeur} px`;
          await page.setViewportSize({ width: largeur, height: 900 });
          await page.goto(adresse());
          await attente(page).waitFor();
          await page.locator('.commandes #assistant-bouton button').waitFor();
          await page.locator('.pastille-cadre').getByRole('link', { name: ecran === 'E-22' ? 'Concepteur de vaisseaux' : 'Cartes' }).waitFor();
          await attendre(page);
          assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
          const loupe = page.locator('.pastille-cadre').getByRole('button', { name: rxExact('Rechercher') });
          assert.equal(await loupe.isVisible(), true, `${ou} : la loupe est visible`);
          const l = await loupe.boundingBox();
          const p = await page.locator('.pastille-cadre').boundingBox();
          const c = await page.locator('.commandes').boundingBox();
          const sceau = await page.locator('.pastille-cadre .bouton-univers').boundingBox();
          assert.ok(l.width >= 43.5 && l.height >= 43.5, `${ou} : cible de la loupe ${l.width}x${l.height}`);
          assert.ok(l.x >= p.x && l.x + l.width <= p.x + p.width + 0.5, `${ou} : la loupe dans la pastille ${JSON.stringify({ l, p })}`);
          assert.ok(sceau.width >= 30, `${ou} : le sceau reste (${sceau.width})`);
          assert.ok(p.x + p.width <= c.x + 0.5, `${ou} : pastille (→${p.x + p.width}) / commandes (${c.x}→)`);
          assert.ok(c.x + c.width <= largeur + 0.5, `${ou} : les commandes dans l’écran`);
          // A plain click: Playwright refuses it if something covers the button.
          await loupe.click({ timeout: 5000 });
          await page.getByRole('dialog').waitFor();
          await page.keyboard.press('Escape');
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        }
      } finally {
        await renommer("Éneria d'essai", 'Hangar', "Vent d'Orak");
        await ctx.close();
      }
    });
  }

  // Last: it turns the tool off for the whole system.
  it('l’outil désactivé : E-28 et E-29 répondent « Page introuvable. » en document, sans pastille', async () => {
    assert.ok((await antor.request.put(`/api/systemes/${sid}/outils/battlemap/cartes/activation`, { data: { active: false } })).status() < 300);
    assert.equal((await antor.request.get(`${api}/outils/battlemap/cartes/${carte}`)).status(), 404);
    await antor.setViewportSize({ width: 1280, height: 800 });
    for (const adresse of [editeur(), `${editeur()}/jeu`]) {
      await antor.goto(adresse);
      await antor.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
      await attendre(antor);
      assert.equal(await antor.locator('.cadre-surface').count(), 0, adresse);
      assert.equal(await antor.locator('.pastille-cadre').count(), 0, adresse);
    }
  });
});
