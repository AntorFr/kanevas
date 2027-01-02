// ecrans: cartes, carte
// sujet: cadre
// Ensemble tests of kanevas-navigation-univers-surfaces, written from the fiche (« Livre », « Critère de sortie »), docs/parcours.md (P-46, P-47, B-163,
// B-169, B-171, B-172) and docs/ecrans.md (« Screen details for `kanevas-navigation-univers-surfaces` »), never from the diff. Stub mode, real server, real Chromium.
// The effects are not the feature's (no datum, no right changes): the tests only read what Antor (GM) and Léa (player) see.
//
// TEST PLAN
//   B-163 nominal  : Antor opens a battle map (E-28) at 1280 x 800: the map fills the whole screen, the pill reads « Cartes », its « Rechercher » opens E-44
//                    over the map, « Préparer | Jouer » is top right, the assistant is the last command
//   B-169 nominal  : « Jouer » switches on the spot (address of E-29, « Jouer » checked), the visible part of the map does not jump (a marker keeps its place and size
//                    after a zoom), the browser's back does not return to « Préparer »
//   B-169 échec    : Léa has no « Préparer » and no mode control on E-29; E-28's address answers « Page introuvable. »
//   B-169 exclusion: a map of E-11 (illustrated and graph) has no mode control ; the toggle « Mode d'affichage » stays
//   B-171 nominal  : on E-11 and E-29 the assistant button is the last control of the commands row
//   B-163 exclusion: nothing but the pill, the commands, the panels, the banners, the surface and the sounds' bar is drawn (grid of points), no main.principal, no breadcrumb
//   B-172 bords    : 390 px: the pill has no universe name, the commands are the « Commandes » menu (holding « Préparer » and « Jouer ») and the assistant,
//                    the side panel rises from the bottom (its bottom edge is the viewport's); 760 px: pill and commands do not overlap
//   captures       : battle map and E-11 map, dark and light, 1280 / 834 / 390, written to the folder named by KANEVAS_CAPTURES (default /tmp/captures-surfaces)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { pngPlat } from '../bouchon/png-plat.js';
import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.js';

const CAPTURES = process.env.KANEVAS_CAPTURES ?? '/tmp/captures-surfaces';
const ASSISTANT = /Demander à Kanevas/;

describe('Surfaces : battle map et cartes d’E-11 en cadre surface (E-28, E-29, E-11)', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let uid = 0;
  let api = '';
  let carte = 0; // battle map, visible to players, one marker element
  let illustree = 0;
  let graphe = 0;

  before(async () => {
    mkdirSync(CAPTURES, { recursive: true });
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
    api = `/api/univers/${uid}`;
    const bm = `${api}/outils/battlemap`;
    const a = await antor.request.post(`${bm}/assets`, { multipart: { categorie: 'objet', fichier: { name: 'balise.png', mimeType: 'image/png', buffer: pngPlat([200, 20, 220], 32) } } });
    assert.equal(a.status(), 201);
    const assetId = (((await (await antor.request.get(`${bm}/assets`)).json()) as Any).assets as Any[])[0].id;
    const c = await antor.request.post(`${bm}/cartes`, { data: { titre: 'Station Orak', largeur: 30, hauteur: 20 } });
    assert.equal(c.status(), 201);
    carte = ((await c.json()) as Any).id;
    await antor.goto(`/univers/${uid}/outils/battlemap/cartes/${carte}`);
    await antor.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(antor);
    await antor.getByRole('tab', { name: 'Bibliothèque' }).click();
    await antor.getByText('balise', { exact: false }).first().click();
    const b = await antor.getByLabel('Carte', { exact: true }).boundingBox();
    await antor.mouse.click(b.x + b.width / 2 + 40, b.y + b.height / 2 + 30);
    await antor.getByText('Enregistré', { exact: true }).waitFor();
    void assetId;
    const v = await antor.request.patch(`${bm}/cartes/${carte}`, { data: { version: 2, visible: true } });
    if (v.status() !== 200) {
      const doc = (await (await antor.request.get(`${bm}/cartes/${carte}`)).json()) as Any;
      const v2 = await antor.request.patch(`${bm}/cartes/${carte}`, { data: { version: doc.version, visible: true } });
      assert.equal(v2.status(), 200, 'carte visible aux joueurs');
    }
    const mk = async (titre: string, forme: string) => {
      const r = await antor.request.post(`${api}/cartes`, { data: { titre, forme } });
      assert.equal(r.status(), 201);
      const id = ((await r.json()) as Any).id;
      await antor.request.patch(`${api}/cartes/${id}`, { data: { visible: true } });
      return id as number;
    };
    illustree = await mk('Anse-aux-Sels', 'illustree');
    graphe = await mk('Les factions', 'graphe');
  }, { timeout: 240000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const editeur = () => `/univers/${uid}/outils/battlemap/cartes/${carte}`;
  const ouvrir = async (page: Any, chemin: string, attente: () => Any) => {
    await page.goto(chemin);
    await attente().waitFor();
    await attendre(page);
  };
  const boite = (page: Any, sel: string) => page.locator(sel).first().evaluate((e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; });
  const groupeModes = (page: Any) => page.getByRole('radiogroup', { name: /Mode de l.outil/ });
  const carteEl = (page: Any) => page.getByLabel('Carte', { exact: true });

  it('B-163 · Antor ouvre la battle map : plein écran, pastille « Cartes », « Préparer » et « Jouer » en haut à droite, ni main.principal ni fil d’Ariane', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, editeur(), () => carteEl(antor));
    const zone = await carteEl(antor).boundingBox();
    assert.ok(zone.x <= 1 && zone.y <= 1 && zone.width >= 1278 && zone.height >= 798, `la carte couvre l’écran : ${JSON.stringify(zone)}`);
    assert.equal(await antor.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), true, 'aucun défilement de la page');
    const pastille = ((await antor.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, /Cartes/);
    assert.match(pastille, /Station Orak/);
    assert.equal(await antor.locator('main.principal').count(), 0);
    assert.equal(await antor.getByRole('navigation', { name: /Fil d.Ariane/i }).count(), 0, 'pas de fil d’Ariane');
    const modes = groupeModes(antor);
    assert.deepEqual(await modes.getByRole('radio').allInnerTexts(), ['Préparer', 'Jouer']);
    assert.equal(await modes.getByRole('radio', { name: 'Préparer' }).isChecked(), true);
    const m = await modes.boundingBox();
    assert.ok(m.x > 640 && m.y < 80, `le contrôle de modes est en haut à droite : ${JSON.stringify(m)}`);
    await antor.screenshot({ path: `${CAPTURES}/e28-1280-test.png` });
  });

  it('B-163 · le bouton de recherche de la pastille ouvre E-44 au-dessus de la carte, Échap le ferme et la carte reste', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, editeur(), () => carteEl(antor));
    await antor.locator('.pastille-cadre').getByRole('button', { name: 'Rechercher' }).click();
    const boiteRecherche = antor.getByRole('dialog').first();
    await boiteRecherche.waitFor();
    const r = await boiteRecherche.boundingBox();
    assert.ok(r.width > 200, 'E-44 est affiché');
    const dessus = await antor.evaluate(([x, y]: number[]) => { const e = document.elementFromPoint(x, y); return !!e?.closest('[role="dialog"]'); }, [r.x + r.width / 2, r.y + r.height / 2]);
    assert.equal(dessus, true, 'E-44 est au-dessus de la carte');
    await antor.keyboard.press('Escape');
    await boiteRecherche.waitFor({ state: 'hidden' });
    assert.equal(await carteEl(antor).isVisible(), true);
    assert.match(antor.url(), /cartes\/\d+$/);
  });

  it('B-169 · « Jouer » bascule sur place : adresse d’E-29, « Jouer » coché, la vue ne saute pas, le retour arrière ne revient pas à « Préparer »', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await antor.goto(`/univers/${uid}/cartes`);
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    await ouvrir(antor, editeur(), () => carteEl(antor));
    // zoom on the map, then find the marker's colour in the screenshot
    const z = await carteEl(antor).boundingBox();
    await antor.mouse.move(z.x + z.width / 2 + 40, z.y + z.height / 2 + 30);
    for (let i = 0; i < 4; i++) await antor.mouse.wheel(0, -300);
    await attendre(antor);
    const marqueur = async () => {
      const png = (await antor.screenshot()).toString('base64');
      return antor.evaluate(async (b64: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = 90; y < c.height; y++) for (let x = 80; x < Math.min(c.width, 960); x++) {
          const i = (y * c.width + x) * 4;
          if (Math.abs(d[i] - 195) < 40 && d[i + 1] < 70 && Math.abs(d[i + 2] - 190) < 45) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        return x1 < 0 ? null : { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
      }, png);
    };
    const avant = await marqueur();
    assert.ok(avant && avant.w > 40, `le marqueur zoomé est visible en « Préparer » : ${JSON.stringify(avant)}`);
    const reponse = antor.waitForURL(new RegExp(`/outils/battlemap/cartes/${carte}/jeu`));
    await groupeModes(antor).getByRole('radio', { name: 'Jouer' }).click();
    await reponse;
    await carteEl(antor).waitFor();
    await attendre(antor);
    assert.equal(await groupeModes(antor).getByRole('radio', { name: 'Jouer' }).isChecked(), true);
    const apres = await marqueur();
    assert.ok(apres, 'le marqueur est visible en « Jouer »');
    assert.ok(Math.abs(apres.cx - avant.cx) <= 6 && Math.abs(apres.cy - avant.cy) <= 6, `la vue ne saute pas : ${JSON.stringify(avant)} -> ${JSON.stringify(apres)}`);
    assert.ok(Math.abs(apres.w - avant.w) <= 6, `le zoom est gardé : ${avant.w} -> ${apres.w}`);
    await antor.goBack();
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    assert.doesNotMatch(antor.url(), new RegExp(`battlemap/cartes/${carte}`), 'le retour arrière quitte la battle map au lieu de revenir à « Préparer »');
  });

  it('B-169 · retour à « Préparer » par le contrôle, et le bouton de l’assistant est la dernière commande sur E-28 comme sur E-29', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    for (const chemin of [editeur(), `${editeur()}/jeu`]) {
      await ouvrir(antor, chemin, () => carteEl(antor));
      const dernier = await antor.locator('.commandes').evaluate((e: HTMLElement) => {
        const bs = [...e.querySelectorAll('button, [role="radio"], a')].filter((b) => (b as HTMLElement).offsetParent !== null);
        const b = bs[bs.length - 1] as HTMLElement;
        return `${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`;
      });
      assert.match(dernier, ASSISTANT, `dernière commande de ${chemin} : ${dernier}`);
    }
    await groupeModes(antor).getByRole('radio', { name: 'Préparer' }).click();
    await antor.waitForURL(new RegExp(`/outils/battlemap/cartes/${carte}$`));
    await carteEl(antor).waitFor();
  });

  it('B-169 · Léa n’a pas « Préparer » : E-29 sans contrôle de modes, l’adresse d’E-28 répond « Page introuvable. »', async () => {
    await lea.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(lea, `${editeur()}/jeu`, () => carteEl(lea));
    assert.equal(await lea.getByRole('radio', { name: 'Préparer' }).count(), 0);
    assert.equal(await groupeModes(lea).count(), 0, 'aucun contrôle de modes pour la joueuse');
    assert.equal(await lea.locator('main.principal').count(), 0);
    await lea.goto(editeur());
    await lea.getByText('Page introuvable.').waitFor();
    assert.equal(await lea.getByRole('radio', { name: 'Préparer' }).count(), 0);
  });

  const carteE11 = async (forme: 'illustree' | 'graphe', titre: string) => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await antor.goto(`/univers/${uid}/cartes/${forme === 'illustree' ? illustree : graphe}`);
    await antor.locator('.pastille-cadre').waitFor();
    await attendre(antor);
    const pastille = ((await antor.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, new RegExp(`Cartes · ${titre}`));
    assert.equal(await groupeModes(antor).count(), 0, 'pas de paire de modes sur une carte d’E-11');
    assert.equal(await antor.getByRole('radio', { name: 'Préparer' }).count(), 0);
    assert.equal(await antor.getByRole('radio', { name: 'Jouer' }).count(), 0);
    assert.equal(await antor.getByRole('radiogroup', { name: /Mode d.affichage/ }).count(), 1);
    const b = await boite(antor, '.cadre-surface');
    assert.deepEqual([b.x, b.y, b.w, b.h], [0, 0, 1280, 800]);
    assert.equal(await antor.locator('main.principal').count(), 0);
    const dernier = await antor.locator('.commandes').evaluate((e: HTMLElement) => {
      const bs = [...e.querySelectorAll('button, [role="radio"], a')].filter((x) => (x as HTMLElement).offsetParent !== null);
      const x = bs[bs.length - 1] as HTMLElement;
      return `${x.getAttribute('aria-label') ?? ''} ${x.textContent ?? ''}`;
    });
    assert.match(dernier, ASSISTANT);
  };

  it('B-169 / B-171 · une carte illustrée d’E-11 : pastille « Cartes · Anse-aux-Sels », aucun contrôle de modes, bascule Mode MJ / Joueur gardée, assistant en dernier', () => carteE11('illustree', 'Anse-aux-Sels'));

  it('B-169 / B-171 · une carte graphe d’E-11 : pastille « Cartes · Les factions », aucun contrôle de modes, bascule Mode MJ / Joueur gardée, assistant en dernier', () => carteE11('graphe', 'Les factions'));

  it('B-163 · exclusion : sur la battle map et sur une carte d’E-11, rien d’autre que les couches du cadre n’est dessiné', async () => {
    const grille = (page: Any) => page.evaluate(() => {
      const couches = '.pastille-cadre, .commandes, .panneaux-surface, .bandeaux-surface, .surface, #pied-cadre, [class*="bouchon"]';
      const cadre = document.querySelector('.cadre-surface')!;
      const hors: string[] = [];
      for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) {
        const x = Math.round(((i + 0.5) / 16) * innerWidth), y = Math.round(((j + 0.5) / 10) * innerHeight);
        for (const e of document.elementsFromPoint(x, y)) {
          if (e === cadre || e.contains(cadre) || e.closest(couches) || e.closest('[role="dialog"], [role="alertdialog"]')) continue;
          hors.push(`${x},${y} ${e.tagName}.${(e as HTMLElement).className}`);
        }
      }
      return hors;
    });
    await antor.setViewportSize({ width: 1280, height: 800 });
    for (const [chemin, att] of [[editeur(), () => carteEl(antor)], [`${editeur()}/jeu`, () => carteEl(antor)], [`/univers/${uid}/cartes/${illustree}`, () => antor.locator('.pastille-cadre')]] as const) {
      await ouvrir(antor, chemin, att);
      assert.deepEqual(await grille(antor), [], `éléments hors des couches du cadre sur ${chemin}`);
    }
  });

  it('B-172 · 760 px, nom d’univers et titre très longs : la pastille et les commandes ne se chevauchent pas (E-28, E-29, E-11)', async () => {
    const long = 'Titre très long '.repeat(6).slice(0, 80);
    const r = await antor.request.patch(`${api}/cartes/${illustree}`, { data: { titre: long } });
    assert.ok(r.status() < 300, `renommer : ${r.status()}`);
    await antor.setViewportSize({ width: 760, height: 800 });
    for (const [chemin, att] of [[editeur(), () => carteEl(antor)], [`${editeur()}/jeu`, () => carteEl(antor)], [`/univers/${uid}/cartes/${illustree}`, () => antor.locator('.pastille-cadre')]] as const) {
      await ouvrir(antor, chemin, att);
      const p = await boite(antor, '.pastille-cadre');
      const c = await boite(antor, '.commandes');
      assert.ok(p.r <= c.x + 0.5 || p.b <= c.y + 0.5 || c.r <= p.x + 0.5 || c.b <= p.y + 0.5, `${chemin}: pastille ${JSON.stringify(p)} / commandes ${JSON.stringify(c)}`);
    }
    await antor.request.patch(`${api}/cartes/${illustree}`, { data: { titre: 'Anse-aux-Sels' } });
  });

  it('B-172 · 390 px, E-29 : les commandes de la rangée sont « Commandes » et l’assistant, rien d’autre', async () => {
    await antor.setViewportSize({ width: 390, height: 800 });
    await ouvrir(antor, `${editeur()}/jeu`, () => carteEl(antor));
    const visibles = await antor.locator('.commandes').evaluate((e: HTMLElement) => [...e.querySelectorAll('button, [role="radio"], a')].filter((b) => (b as HTMLElement).offsetParent !== null).map((b) => `${b.getAttribute('aria-label') ?? ''}|${(b.textContent ?? '').trim()}`));
    assert.equal(visibles.length, 2, `commandes visibles à 390 px : ${visibles.join(' ; ')}`);
    assert.match(visibles[0], /Commandes/);
    assert.match(visibles[1], ASSISTANT);
  });

  it('B-172 · 390 px, E-28 : seuls « Commandes » et l’assistant sont dans la rangée, « Préparer » et « Jouer » sont dans le menu, la pastille n’a pas le nom de l’univers', async () => {
    await antor.setViewportSize({ width: 390, height: 800 });
    await ouvrir(antor, editeur(), () => carteEl(antor));
    const visibles = await antor.locator('.commandes').evaluate((e: HTMLElement) => [...e.querySelectorAll('button, [role="radio"], a')].filter((b) => (b as HTMLElement).offsetParent !== null).map((b) => `${b.getAttribute('aria-label') ?? ''}|${(b.textContent ?? '').trim()}`));
    assert.ok(visibles.length >= 2 && /Commandes/.test(visibles.join(' ')) && ASSISTANT.test(visibles[visibles.length - 1]), `commandes visibles : ${visibles.join(' ; ')}`);
    assert.equal(await groupeModes(antor).count(), 0, 'le contrôle de modes n’est plus dans la rangée');
    await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    const menu = antor.getByRole('menu');
    await menu.waitFor();
    assert.equal(await menu.getByRole('radio', { name: 'Préparer' }).count(), 1, '« Préparer » est dans le menu « Commandes »');
    assert.equal(await menu.getByRole('radio', { name: 'Jouer' }).count(), 1);
    await antor.keyboard.press('Escape');
    const pastille = ((await antor.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, /Cartes/);
    assert.doesNotMatch(pastille, /Éneria/, 'sous 760 px la pastille n’a pas le nom de l’univers');
  });

  it('B-172 · 390 px, carte d’E-11 : le panneau ouvert par « Panneau » est une feuille qui touche le bas de l’écran', async () => {
    await antor.setViewportSize({ width: 390, height: 800 });
    await antor.goto(`/univers/${uid}/cartes/${illustree}`);
    await antor.locator('.pastille-cadre').waitFor();
    await attendre(antor);
    await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    await antor.getByRole('menuitem', { name: 'Panneau' }).click();
    const feuille = antor.getByRole('group', { name: 'Panneau de la carte' });
    await feuille.waitFor();
    const f = await feuille.boundingBox();
    assert.ok(f.y > 800 * 0.4, `la feuille est dans la moitié basse : ${JSON.stringify(f)}`);
    assert.ok(f.y + f.height >= 800 - 90, `la feuille repose sur le bas : ${JSON.stringify(f)}`);
    assert.ok(f.width >= 380, 'pleine largeur');
  });

  it('captures · battle map et carte d’E-11, sombre et clair, 1280 / 834 / 390', async () => {
    for (const theme of ['dark', 'light'] as const) {
      for (const w of [1280, 834, 390]) {
        await antor.emulateMedia({ colorScheme: theme });
        await antor.setViewportSize({ width: w, height: w === 390 ? 800 : 900 });
        await ouvrir(antor, editeur(), () => carteEl(antor));
        await antor.screenshot({ path: `${CAPTURES}/battlemap-${w}-${theme}.png` });
        await antor.goto(`/univers/${uid}/cartes/${illustree}`);
        await antor.locator('.pastille-cadre').waitFor();
        await attendre(antor);
        await antor.screenshot({ path: `${CAPTURES}/carte-e11-${w}-${theme}.png` });
      }
    }
  });
});
