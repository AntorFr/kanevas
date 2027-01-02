// ecrans: carte
// Review tests of kanevas-navigation-univers-surfaces-cartes, written from its exit criterion and docs/ecrans.md
// « Surface frame » (E-11 Map, matrix) and AD-surfaces-6 / AD-surfaces-7: E-11 fills the screen, its text and lists live in the
// panel, its commands are in the frame's layers. Real server in stub mode + real Chromium; expected texts are literals.
// The effects (rights, renaming) are proved by the routes' own tests: here only what is on screen.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, ajouterMembre, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';
let api = '';
let illustree = 0;
let graphe = 0;
let cachee = 0;

const requete = async (page: Any, methode: string, url: string, data?: unknown) => {
  const r = await page.request.fetch(url, { method: methode, data });
  return { status: r.status(), body: (await r.json().catch(() => null)) as Any };
};
const ouvrir = async (page: Any, id: number) => {
  await page.goto(`/univers/${uid}/cartes/${id}`);
  await page.locator('.carte-zone, h1, [role=alert]').first().waitFor();
  await attendre(page);
};
const boite = (page: Any, sel: string) => page.locator(sel).first().evaluate((e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; });
const commandes = (page: Any) => page.locator('.commandes').getByRole('button', { name: 'Commandes' });

// Every element under a grid of points belongs to a layer of the frame (AD-surfaces-7); no documents bar, no `main.principal`, no breadcrumb.
const grille = (page: Any) => page.evaluate(() => {
  const couches = '.pastille-cadre, .commandes, .panneaux-surface, .bandeaux-surface, .surface, #pied-cadre, [class*="bouchon"]';
  const cadre = document.querySelector('.cadre-surface')!;
  const hors: string[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 8; j++) {
      const x = Math.round(((i + 0.5) / 12) * innerWidth), y = Math.round(((j + 0.5) / 8) * innerHeight);
      for (const e of document.elementsFromPoint(x, y)) {
        if (e === cadre || e.contains(cadre) || e.closest(couches) || e.closest('[role="dialog"], [role="alertdialog"]')) continue;
        hors.push(`${x},${y} ${e.tagName}.${(e as HTMLElement).className}`);
      }
    }
  }
  return hors;
});
/** The nodes or tokens whose centre is covered by something else (the pill, the commands, an open panel). */
const recouverts = (page: Any) => page.evaluate(() => {
  const out: string[] = [];
  for (const n of document.querySelectorAll('.carte-cadre .carte-token')) {
    const r = n.getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!el || !(n === el || n.contains(el))) out.push(`${n.getAttribute('aria-label')} sous ${(el as HTMLElement | null)?.className || el?.tagName}`);
  }
  return out;
});

describe('E-11 en cadre surface (revue de kanevas-navigation-univers-surfaces-cartes)', { skip: skipBrowser }, () => {
  before(async () => {
    srv = await startServer();
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    lea = (await connecte(browser, srv.base, 'Léa')).page;
    await creerUnivers(antor, 'Brume');
    await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
    uid = new URL(antor.url()).pathname.split('/').pop()!;
    api = `/api/univers/${uid}`;
    await allerMembres(antor);
    await ajouterMembre(antor, 'lea');
    await antor.getByText('lea', { exact: true }).first().waitFor();
    const fiche = async (type: string, titre: string, lisent: boolean) => {
      const f = (await requete(antor, 'POST', `${api}/fiches`, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}) })).body.id as number;
      const s = (await requete(antor, 'POST', `${api}/fiches/${f}/sections`, { titre: 'Présentation', contenu: 'x' })).body;
      await requete(antor, 'PATCH', `${api}/fiches/${f}/sections/${s.id}`, { joueursLisent: lisent });
      return f;
    };
    const aldric = await fiche('personnage', 'Maître Aldric', true);
    const guilde = await fiche('faction', 'La Guilde', true);
    const lames = await fiche('faction', 'Les Lames Grises', true);
    const ombres = await fiche('faction', 'Les Ombres de Fer', true);
    const rel = (await requete(antor, 'GET', `${api}/fiches/${lames}`)).body.sections[0].id;
    await requete(antor, 'POST', `${api}/fiches/${lames}/sections/${rel}/relations`, { cibleFicheId: guilde, type: 'rival de' });
    illustree = (await requete(antor, 'POST', `${api}/cartes`, { titre: 'La ville de Brume', forme: 'illustree' })).body.id;
    await requete(antor, 'PATCH', `${api}/cartes/${illustree}`, { visible: true });
    await requete(antor, 'POST', `${api}/cartes/${illustree}/elements`, { ficheId: aldric, x: 30, y: 40 });
    graphe = (await requete(antor, 'POST', `${api}/cartes`, { titre: 'Les factions', forme: 'graphe' })).body.id;
    await requete(antor, 'PATCH', `${api}/cartes/${graphe}`, { visible: true });
    for (const f of [lames, ombres, guilde]) await requete(antor, 'POST', `${api}/cartes/${graphe}/elements`, { ficheId: f });
    cachee = (await requete(antor, 'POST', `${api}/cartes`, { titre: 'Les caves', forme: 'illustree' })).body.id;
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  it('1280 px, carte illustrée : plein écran, pastille « Cartes · titre », aucun contrôle de modes, panneau ouvert avec ses trois onglets', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, illustree);
    const c = await boite(antor, '.cadre-surface');
    assert.deepEqual([c.x, c.y, c.w, c.h], [0, 0, 1280, 800]);
    const pastille = ((await antor.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, /Cartes · La ville de Brume/);
    assert.equal(await antor.locator('main.principal').count(), 0);
    assert.equal(await antor.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 0, 'aucun contrôle de modes');
    assert.equal(await antor.getByRole('radiogroup', { name: 'Mode d’affichage' }).count(), 1, 'la bascule MJ / Joueur reste');
    const panneau = antor.getByRole('group', { name: 'Panneau de la carte' });
    await panneau.waitFor();
    assert.deepEqual(await antor.getByRole('tab').allTextContents(), ['Sur la carte', 'Texte', 'Propriétés']);
    // The map is fitted and centred in the whole surface: its frame is as large as the surface allows.
    const m = await boite(antor, '.carte-cadre');
    assert.ok(m.w >= 1280 * 0.95 || m.h >= 800 * 0.95, `la carte occupe l’écran : ${m.w}x${m.h}`);
    assert.ok(Math.abs(m.x + m.w / 2 - 640) < 2 && Math.abs(m.y + m.h / 2 - 400) < 2, `carte centrée : ${JSON.stringify(m)}`);
    await antor.screenshot({ path: '/tmp/e11-surface-1280.png' });
  });

  it('1280 px : « Panneau » ferme le panneau puis le rouvre ; « Renommer » est dans « Commandes » et renomme la carte (porte : le titre lu à l’API)', async () => {
    await ouvrir(antor, illustree);
    const panneau = antor.getByRole('group', { name: 'Panneau de la carte' });
    await panneau.waitFor();
    await antor.getByRole('button', { name: rxExact('Panneau') }).click();
    await panneau.waitFor({ state: 'detached' });
    await antor.getByRole('button', { name: rxExact('Panneau') }).click();
    await panneau.waitFor();
    assert.equal(await antor.getByRole('button', { name: rxExact('Renommer') }).count(), 0, '« Renommer » n’est pas dans la rangée');
    await commandes(antor).click();
    const lignes = (await antor.getByRole('menuitem').allTextContents()) as string[];
    assert.ok(lignes.includes('Renommer') && lignes.includes('Masquer aux joueurs'), lignes.join(' | '));
    await antor.getByRole('menuitem', { name: rxExact('Renommer') }).click();
    const dlg = antor.getByRole('dialog');
    await dlg.getByLabel('Titre').fill('La ville de Brume');
    await dlg.getByRole('button', { name: rxExact('Enregistrer') }).click();
    await dlg.waitFor({ state: 'detached' });
    await antor.locator('.titre-cadre').filter({ hasText: 'La ville de Brume' }).waitFor();
    assert.equal((await requete(antor, 'GET', `${api}/cartes/${illustree}`)).body.carte.titre, 'La ville de Brume');
  });

  it('AD-surfaces-7 : sur une carte illustrée et sur un graphe, rien d’autre que les couches du cadre n’est dessiné sur la surface', async () => {
    for (const id of [illustree, graphe]) {
      await antor.setViewportSize({ width: 1280, height: 800 });
      await ouvrir(antor, id);
      assert.deepEqual(await grille(antor), [], `carte ${id}`);
      assert.equal(await antor.locator('main.principal').count(), 0);
      assert.equal(await antor.locator('nav[aria-label*="Ariane"], .ariane, .barre-haute').count(), 0, 'ni barre des documents ni fil d’Ariane');
    }
  });

  it('ordre du clavier : pastille, commandes, panneau, puis la surface', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, illustree);
    await antor.locator('body').click({ position: { x: 5, y: 5 } });
    const rang = ['.pastille-cadre', '.commandes', '.panneaux-surface', '.surface'];
    const vus: number[] = [];
    for (let i = 0; i < 40; i++) {
      await antor.keyboard.press('Tab');
      const r = await antor.evaluate((sels: string[]) => sels.findIndex((s) => document.activeElement?.closest(s)), rang);
      if (r < 0) continue;
      if (vus.length > 0 && r < vus[vus.length - 1]!) break; // the focus came back round to the pill: one pass is enough
      vus.push(r);
    }
    assert.ok(vus.length >= 4, `quelques arrêts : ${vus}`);
    assert.deepEqual([...vus].sort((a, b) => a - b), vus, `ordre des couches au clavier : ${vus}`);
    assert.ok(vus.includes(0) && vus.includes(1) && vus.includes(2), `pastille, commandes et panneau atteints : ${vus}`);
  });

  it('390 px : le panneau est fermé à l’ouverture, « Commandes » porte « Panneau », la feuille monte du bas ; rien ne dépasse', async () => {
    await antor.setViewportSize({ width: 390, height: 844 });
    try {
      await ouvrir(antor, illustree);
      assert.equal(await antor.getByRole('group', { name: 'Panneau de la carte' }).count(), 0);
      assert.deepEqual(await grille(antor), []);
      await commandes(antor).click();
      await antor.getByRole('menuitem', { name: rxExact('Panneau') }).click();
      const feuille = antor.getByRole('group', { name: 'Panneau de la carte' });
      await feuille.waitFor();
      const f = await boite(antor, '.panneau-surface.droite');
      assert.ok(f.b >= 844 - 2 && f.y > 844 / 3, `la feuille monte du bas : ${JSON.stringify(f)}`);
      assert.ok(f.x >= 0 && f.r <= 390 + 1, `dans l’écran : ${JSON.stringify(f)}`);
      assert.ok(await antor.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'pas de défilement horizontal');
      await antor.screenshot({ path: '/tmp/e11-surface-390.png' });
    } finally {
      await antor.setViewportSize({ width: 1280, height: 720 });
    }
  });

  it('390 px : la barre de sélection du MJ reste dans l’écran, ses deux commandes sont atteignables', async () => {
    await antor.setViewportSize({ width: 390, height: 844 });
    try {
      await ouvrir(antor, illustree);
      await antor.getByRole('button', { name: rxExact('Maître Aldric') }).click();
      const barre = antor.getByRole('toolbar');
      await barre.waitFor();
      const b = await boite(antor, '.barre-element');
      assert.ok(b.x >= 0 && b.r <= 390 + 1, `la barre est dans l’écran : ${JSON.stringify(b)}`);
      for (const nom of ['Fiche', 'Retirer de la carte']) {
        const cible = barre.getByRole('button', { name: rxExact(nom) });
        const r = await cible.boundingBox();
        assert.ok(r && r.x >= 0 && r.x + r.width <= 391, `« ${nom} » hors de l’écran : ${JSON.stringify(r)}`);
        const touche = await cible.evaluate((e: HTMLElement) => {
          const q = e.getBoundingClientRect();
          const sur = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
          return !!sur && (e === sur || e.contains(sur));
        });
        assert.equal(touche, true, `« ${nom} » recouvert`);
      }
    } finally {
      await antor.setViewportSize({ width: 1280, height: 720 });
    }
  });

  it('834 px : la carte tient dans la surface, le panneau est ouvert, rien ne déborde', async () => {
    await antor.setViewportSize({ width: 834, height: 1112 });
    try {
      await ouvrir(antor, illustree);
      await antor.getByRole('group', { name: 'Panneau de la carte' }).waitFor();
      assert.deepEqual(await grille(antor), []);
      const m = await boite(antor, '.carte-cadre');
      assert.ok(m.x >= -1 && m.r <= 834 + 1, `la carte tient en largeur : ${JSON.stringify(m)}`);
      assert.ok(await antor.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await antor.screenshot({ path: '/tmp/e11-surface-834.png' });
    } finally {
      await antor.setViewportSize({ width: 1280, height: 720 });
    }
  });

  it('graphe, 1280 px : « Liens » est le premier onglet, pas de « Fond », et aucun nœud n’est caché par la pastille, les commandes ou le panneau', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, graphe);
    assert.deepEqual(await antor.getByRole('tab').allTextContents(), ['Liens', 'Texte', 'Propriétés']);
    assert.equal(await antor.getByRole('button', { name: rxExact('Fond') }).count(), 0, 'pas de « Fond » sur un graphe');
    assert.equal(await antor.getByRole('button', { name: rxExact('Ajouter une fiche') }).count(), 1);
    assert.equal(await antor.locator('.graphe .carte-token').count(), 3);
    assert.deepEqual(await recouverts(antor), [], 'chaque nœud est atteignable au toucher');
    // The graph fills the surface: its frame is as tall as its zone (not a 380 px strip stuck at the top).
    const { zone, cadre } = await antor.evaluate(() => {
      const z = document.querySelector('.graphe-zone')!.getBoundingClientRect();
      const c = document.querySelector('.graphe-zone .carte-cadre')!.getBoundingClientRect();
      return { zone: z.height, cadre: c.height };
    });
    assert.ok(zone > 500, `la zone du graphe occupe la surface (${zone})`);
    assert.ok(cadre >= zone - 2, `le cadre remplit la hauteur de la zone (${cadre} pour ${zone})`);
    await antor.screenshot({ path: '/tmp/e11-surface-graphe-1280.png' });
  });

  it('graphe, 390 px, feuille fermée : aucun nœud n’est caché par la pastille ou les commandes', async () => {
    await antor.setViewportSize({ width: 390, height: 844 });
    try {
      await ouvrir(antor, graphe);
      assert.equal(await antor.locator('.graphe .carte-token').count(), 3);
      assert.deepEqual(await recouverts(antor), []);
    } finally {
      await antor.setViewportSize({ width: 1280, height: 720 });
    }
  });

  for (const pointeur of ['fin', 'tactile'] as const) {
    it(`760 à 999 px, pointeur ${pointeur}, noms de 80 caractères : la loupe reste dans la pastille et ouvre E-44, « Cartes » est entier, la pastille et les commandes sont disjointes`, async () => {
      const ctx = pointeur === 'tactile' ? await browser.newContext({ baseURL: srv.base, hasTouch: true, isMobile: true, viewport: { width: 760, height: 900 } }) : null;
      const page = ctx ? (await ctx.newPage()) : antor;
      const long = 'Titre très long '.repeat(6).slice(0, 80);
      const renommer = async (univers: string, ville: string, factions: string) => {
        assert.equal((await requete(antor, 'PATCH', api, { nom: univers, description: '' })).status < 300, true);
        assert.equal((await requete(antor, 'PATCH', `${api}/cartes/${illustree}`, { titre: ville })).status < 300, true);
        assert.equal((await requete(antor, 'PATCH', `${api}/cartes/${graphe}`, { titre: factions })).status < 300, true);
      };
      try {
        if (ctx) {
          await page.goto('/connexion-bouchon');
          await page.getByRole('button', { name: /^Se connecter en tant que Antor$/i }).click();
          await attendre(page);
        }
        await renommer(long, long, long);
        for (const id of [illustree, graphe]) {
          for (const largeur of [760, 834, 900, 999]) {
            const ou = `carte ${id === graphe ? 'graphe' : 'illustrée'}, ${largeur} px`;
            await page.setViewportSize({ width: largeur, height: 900 });
            await ouvrir(page, id);
            assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), pointeur === 'tactile');
            const loupe = page.locator('.pastille-cadre').getByRole('button', { name: rxExact('Rechercher') });
            assert.equal(await loupe.isVisible(), true, `${ou} : la loupe est visible`);
            const l = await boite(page, '.pastille-cadre button[aria-label="Rechercher"]');
            const p = await boite(page, '.pastille-cadre');
            const c = await boite(page, '.commandes');
            const sceau = await boite(page, '.pastille-cadre .bouton-univers');
            const minimum = pointeur === 'tactile' ? 44 : 36;
            assert.ok(l.w >= minimum - 0.5 && l.h >= minimum - 0.5, `${ou} : cible de la loupe ${l.w}x${l.h}`);
            assert.ok(l.x >= p.x && l.r <= p.r + 0.5, `${ou} : la loupe dans la pastille ${JSON.stringify({ l, p })}`);
            assert.ok(sceau.w >= 30, `${ou} : le sceau reste (${sceau.w})`);
            assert.ok(p.r <= c.x + 0.5, `${ou} : pastille (→${p.r}) / commandes (${c.x}→)`);
            assert.ok(c.r <= largeur + 0.5, `${ou} : les commandes dans l’écran`);
            const outil = await page.locator('.pastille-cadre .nom-outil .tronque').evaluate((e: HTMLElement) => ({ texte: e.textContent, vu: e.clientWidth, plein: e.scrollWidth }));
            assert.ok(outil.texte === 'Cartes' && outil.vu > 0 && outil.plein <= outil.vu, `${ou} : « Cartes » entier ${JSON.stringify(outil)}`);
            if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/loupe-${pointeur}-${id}-${largeur}.png` });
            // A plain click: Playwright refuses it if something covers the button.
            await loupe.click({ timeout: 5000 });
            const palette = page.getByRole('dialog');
            await palette.waitFor();
            await page.keyboard.press('Escape');
            await palette.waitFor({ state: 'detached' });
          }
        }
      } finally {
        await renommer('Brume', 'La ville de Brume', 'Les factions');
        await ctx?.close();
        await antor.setViewportSize({ width: 1280, height: 720 });
      }
    });
  }

  it('Léa : ni « Propriétés », ni « Renommer », ni « Ajouter une fiche », ni « Fond », ni bascule de Mode ; « Panneau » seul', async () => {
    for (const id of [illustree, graphe]) {
      await ouvrir(lea, id);
      assert.equal(await lea.getByRole('tab', { name: rxExact('Propriétés') }).count(), 0);
      assert.equal(await lea.getByRole('radiogroup').count(), 0);
      assert.equal(await commandes(lea).count(), 0, 'aucune commande secondaire');
      for (const nom of ['Renommer', 'Ajouter une fiche', 'Fond', 'Masquer aux joueurs', 'Montrer aux joueurs']) assert.equal(await lea.getByRole('button', { name: rxExact(nom) }).count(), 0, nom);
      assert.equal(await lea.getByRole('button', { name: rxExact('Panneau') }).count(), 1);
      assert.deepEqual(await grille(lea), []);
    }
  });

  it('carte cachée : Léa lit « Page introuvable. » en cadre documents ; Antor en mode Joueur lit la phrase du MJ, en cadre documents aussi', async () => {
    await ouvrir(lea, cachee);
    await lea.getByText('Page introuvable.').first().waitFor();
    assert.equal(await lea.locator('.cadre-surface').count(), 0, 'cadre documents, pas la surface');
    await ouvrir(antor, cachee);
    await antor.getByRole('radio', { name: rxExact('Mode Joueur') }).check();
    await antor.getByText('Les joueurs ne voient pas cette carte : elle n’est pas visible.').waitFor();
    assert.equal(await antor.locator('.cadre-surface').count(), 0, 'cadre documents, pas la surface');
    await antor.getByRole('button', { name: rxExact('Quitter le mode Joueur') }).click();
    await antor.locator('.cadre-surface').waitFor();
    assert.equal(await antor.getByRole('radio', { name: rxExact('Mode MJ') }).getAttribute('aria-checked'), 'true');
  });
});
