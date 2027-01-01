// ecrans: demo-surface
// temoin: demo-surface
// sujet: cadre
// kanevas-navigation-univers-surfaces-cadre — le cadre « surface » sur l'écran de démonstration /univers/:id/demo-surface (bouchon, MJ d'« Essai Kanka »).
// Écrit depuis le critère de sortie de la fiche et docs/ecrans.md (« The width budget »), jamais depuis le code. Aucun effet à prouver par une porte :
// la tâche ne change ni donnée ni droit, seulement ce que l'utilisateur voit (le nom d'univers du dernier test passe par la route PATCH existante).
//
// TEST PLAN
//   nominal   : pastille (univers « / » outil · titre), « Rechercher » ouvre E-44 au-dessus de la surface, l'assistant est la dernière commande,
//               aucune main.principal ni barre du haut documents
//   ordre DOM : pastille, commandes, panneaux, bandeaux, surface, #pied-cadre ; panneau / commande / bandeau de l'écran dans leur couche
//   390 px    : un seul bouton « Commandes » et l'assistant ; le panneau monte du bas et ne couvre pas #pied-cadre ; pastille réduite au sceau, outil, recherche
//   760 px    : nom d'univers très long : boîtes de la pastille et de .commandes disjointes, titre caché ; pas de défilement de la page
//   exclusion : un joueur sur l'adresse n'a ni la bascule de Mode ni le contenu MJ ; l'adresse inconnue reste « Page introuvable. » en cadre documents
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.js';

const ESSAI = 4;
let srv: Server;
let browser: Any;
const boite = (page: Any, sel: string) => page.locator(sel).first().evaluate((e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; });

describe('E-demo-surface : le cadre surface (AD-surfaces-2, AD-surfaces-4)', { skip: skipBrowser }, () => {
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  async function ouvrir(largeur: number, hauteur = 800, compte = 'Antor') {
    const { ctx, page } = await connecte(browser, srv.base, compte);
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(`/univers/${ESSAI}/demo-surface`);
    await attendre(page);
    return { ctx, page };
  }

  test('1280 px : la pastille dit l’univers et l’outil, l’assistant est la dernière commande, ni main.principal ni barre du haut documents', async () => {
    const { ctx, page } = await ouvrir(1280);
    try {
      await page.locator('.pastille-cadre').waitFor();
      const texte = ((await page.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
      assert.match(texte, /Essai Kanka/);
      assert.match(texte, /Cartes/);
      assert.match(texte, /Surface de démonstration/);
      if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/surface-1280.png` });
      assert.equal(await page.locator('main.principal').count(), 0);
      assert.equal(await page.locator('.entete-documents, .barre-haute').count(), 0);
      assert.equal(await page.getByRole('navigation', { name: /Fil d’Ariane|Fil d'Ariane/ }).count(), 0);
      const dernier = await page.locator('.commandes').evaluate((e: HTMLElement) => e.lastElementChild!.id);
      assert.equal(dernier, 'assistant-bouton');
      // Le cadre occupe tout l'écran et la page ne défile pas.
      const c = await boite(page, '.cadre-surface');
      assert.deepEqual([c.x, c.w, c.h], [0, 1280, 800]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), true);
      // La rangée de commandes est en haut à droite, sans passer à la ligne.
      const r = await boite(page, '.commandes');
      assert.ok(r.r >= 1280 - 24 && r.y < 100, `commandes en haut à droite : ${JSON.stringify(r)}`);
      assert.ok(r.h <= 56, 'une seule rangée');
    } finally {
      await ctx.close();
    }
  });

  test('l’ordre du DOM : pastille, commandes, panneaux, bandeaux, surface, pied ; les composants de l’écran arrivent dans leur couche', async () => {
    const { ctx, page } = await ouvrir(1280);
    try {
      const ordre = await page.locator('.cadre-surface').evaluate((e: HTMLElement) => [...e.children].map((c) => c.id || c.className.split(' ')[0]));
      assert.deepEqual(ordre, ['pastille-cadre', 'commandes', 'panneaux-surface', 'bandeaux-surface', 'surface', 'pied-cadre']);
      assert.equal(await page.locator('.panneaux-surface .panneau-surface.droite[aria-label="Panneau de démonstration"]').count(), 1);
      assert.equal(await page.locator('.bandeaux-surface').getByText('Un bandeau sous la pastille.').count(), 1);
      const cmd = await page.locator('.commandes').evaluate((e: HTMLElement) => [...e.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim()));
      const iAjouter = cmd.indexOf('Ajouter');
      const iCommandes = cmd.indexOf('Commandes');
      assert.ok(iAjouter >= 0 && iCommandes > iAjouter, `Ajouter avant Commandes : ${cmd.join('|')}`);
      assert.equal(await page.locator('.commandes .commandes-outil').getByRole('button', { name: 'Ajouter' }).count(), 1);
      // Le panneau flotte sur la surface sans la pousser : la surface garde la taille de l'écran.
      const s = await boite(page, '.cadre-surface > .surface');
      assert.deepEqual([s.w, s.h], [1280, 800]);
      const p = await boite(page, '.panneau-surface.droite');
      assert.equal(Math.round(p.w), 300);
      assert.equal(Math.round(1280 - p.r), 12);
    } finally {
      await ctx.close();
    }
  });

  test('« Rechercher » ouvre E-44 au-dessus de la surface, « Échap » la ferme et le cadre reste', async () => {
    const { ctx, page } = await ouvrir(1280);
    try {
      await page.getByRole('button', { name: 'Rechercher' }).click();
      const d = page.getByRole('dialog', { name: 'Ouvrir…' });
      await d.waitFor();
      const dessus = await page.evaluate(() => {
        const r = document.querySelector('[role="dialog"][aria-label="Ouvrir…"]')!.getBoundingClientRect();
        const el = document.elementFromPoint(r.x + r.width / 2, r.y + 20);
        return !!el?.closest('[role="dialog"]');
      });
      assert.equal(dessus, true, 'E-44 est le plus haut à son point');
      await page.keyboard.press('Escape');
      await d.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.cadre-surface').count(), 1);
    } finally {
      await ctx.close();
    }
  });

  test('« / » ouvre E-44 sur une surface comme sur les documents', async () => {
    const { ctx, page } = await ouvrir(1280);
    try {
      await page.locator('body').press('/');
      await page.getByRole('dialog', { name: 'Ouvrir…' }).waitFor();
    } finally {
      await ctx.close();
    }
  });

  test('390 px : un seul bouton « Commandes » et l’assistant, le panneau est une feuille du bas qui ne couvre pas #pied-cadre', async () => {
    const { ctx, page } = await ouvrir(390, 844);
    try {
      await page.locator('.commandes').waitFor();
      const noms = await page.locator('.commandes').evaluate((e: HTMLElement) => [...e.children].flatMap((c) => (c.id === 'assistant-bouton' ? ['#assistant'] : [...c.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim()))));
      assert.deepEqual(noms.filter((n) => n !== ''), ['Commandes', '#assistant']);
      assert.equal(await page.locator('.commandes').getByRole('button', { name: 'Ajouter' }).count(), 0);
      // Le menu porte la commande principale, les secondaires et la bascule de Mode en ligne.
      if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/surface-390.png` });
      await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
      const lignes = ((await page.getByRole('menu').innerText()) as string).split('\n').map((l) => l.trim()).filter(Boolean);
      // La démonstration ne déclare pas la bascule de Mode (elle est posée par les écrans qui la portent) : pas de ligne « Mode … ».
      assert.deepEqual(lignes, ['Ajouter', 'Effacer', 'Grille']);
      await page.keyboard.press('Escape');
      // La pastille ne garde que le sceau, l'outil et la recherche.
      const p = await page.locator('.pastille-cadre').evaluate((e: HTMLElement) => [...e.querySelectorAll('*')].filter((x) => (x as HTMLElement).offsetParent !== null && (x.children.length === 0)).map((x) => (x.textContent ?? '').trim() || x.getAttribute('aria-label') || x.tagName));
      assert.ok(!p.some((t) => /Surface de démonstration|Essai Kanka/.test(t)), `pastille réduite : ${p.join('|')}`);
      assert.equal(await page.locator('.pastille-cadre').getByRole('button', { name: 'Rechercher' }).isVisible(), true);
      assert.equal(await page.locator('.pastille-cadre .nom-outil').isVisible(), true);
      // Feuille du bas, 46 dvh au plus, au-dessus de #pied-cadre.
      await page.evaluate(() => { document.getElementById('pied-cadre')!.innerHTML = '<div style="height:60px">pied</div>'; });
      await page.waitForFunction(() => document.getElementById('pied-cadre')!.offsetHeight >= 60);
      await page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
      const f = await boite(page, '.panneau-surface.droite');
      const pied = await boite(page, '#pied-cadre');
      assert.ok(f.b <= pied.y + 1, `la feuille (bas ${f.b}) ne couvre pas le pied (haut ${pied.y})`);
      assert.ok(f.h <= 0.46 * 844 + 1, `feuille ≤ 46 dvh : ${f.h}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'aucun débordement horizontal');
    } finally {
      await ctx.close();
    }
  });

  test('760 px, nom d’univers de 70 caractères : les boîtes de la pastille et de .commandes ne se coupent pas, le titre est caché', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    try {
      const nom = 'Un univers au nom démesurément long pour éprouver le budget de largeur';
      assert.equal(nom.length, 70);
      const avant = await (await page.request.get(`/api/univers/${ESSAI}`)).json();
      const m = await page.request.patch(`/api/univers/${ESSAI}`, { data: { nom, description: avant.description ?? '' } });
      assert.ok(m.ok(), `renommage : ${m.status()}`);
      await page.setViewportSize({ width: 760, height: 800 });
      await page.goto(`/univers/${ESSAI}/demo-surface`);
      await attendre(page);
      await page.locator('.pastille-cadre').waitFor();
      // The demo's title is fixed (24 characters): the 80-character title of the criterion is put in the span, the layout and its observer are what is tested.
      const titre80 = 'Un titre de quatre-vingts caractères pour éprouver la coupe de la pastille ok ok';
      assert.equal(titre80.length, 80);
      await page.locator('.pastille-cadre .titre-cadre').evaluate((e: HTMLElement, t: string) => { e.textContent = t; }, titre80);
      await page.waitForFunction(() => { const t = document.querySelector('.pastille-cadre .titre-cadre') as HTMLElement | null; return !!t && (getComputedStyle(t).visibility === 'hidden' || t.clientWidth < 48); });
      if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/surface-760.png` });
      const a = await boite(page, '.pastille-cadre');
      const b = await boite(page, '.commandes');
      assert.ok(a.r <= b.x, `la pastille (${a.x}→${a.r}) ne coupe pas les commandes (${b.x}→${b.r})`);
      assert.ok(b.r <= 760, 'les commandes restent dans l’écran');
      assert.ok(Math.abs(a.y - b.y) < 12, 'sur la même rangée');
      const titre = page.locator('.pastille-cadre .titre-cadre');
      assert.equal(await titre.evaluate((e: HTMLElement) => getComputedStyle(e).visibility === 'hidden' || e.clientWidth < 48), true, 'le titre cède d’abord');
      assert.equal(await page.getByRole('button', { name: 'Rechercher' }).isVisible(), true, 'la recherche reste');
      assert.equal(await page.locator('.commandes').getByRole('button', { name: 'Ajouter' }).isVisible(), true, 'les commandes ne rétrécissent pas');
      const sceau = await page.locator('.pastille-cadre .bouton-univers').first().isVisible();
      assert.equal(sceau, true);
      await page.request.patch(`/api/univers/${ESSAI}`, { data: { nom: avant.nom, description: avant.description ?? '' } });
    } finally {
      await ctx.close();
    }
  });

  test('390 px, nom d’outil long : l’outil se coupe avec « … », le sceau et la recherche gardent leur place, la pastille ne coupe pas les commandes', async () => {
    const { ctx, page } = await ouvrir(390, 844);
    try {
      await page.locator('.pastille-cadre .nom-outil').waitFor();
      await page.locator('.pastille-cadre .nom-outil .tronque').evaluate((e: HTMLElement) => { e.textContent = 'Concepteur de vaisseaux'; });
      await page.waitForFunction(() => { const t = document.querySelector('.pastille-cadre .nom-outil .tronque') as HTMLElement | null; return !!t && t.scrollWidth > t.clientWidth; });
      if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/surface-390-outil.png` });
      const pastille = await boite(page, '.pastille-cadre');
      const sceau = await boite(page, '.pastille-cadre .bouton-univers');
      const outil = await boite(page, '.pastille-cadre .nom-outil');
      const recherche = await boite(page, '.pastille-cadre button[aria-label="Rechercher"]');
      const commandes = await boite(page, '.commandes');
      assert.ok(sceau.w >= 30, `le sceau garde sa place : ${sceau.w}`);
      assert.ok(sceau.r <= outil.x + 1, `le sceau (→${sceau.r}) ne passe pas sous l’outil (${outil.x}→)`);
      assert.ok(outil.r <= recherche.x + 1, `l’outil (→${outil.r}) ne passe pas sous la recherche (${recherche.x}→)`);
      assert.ok(recherche.r <= pastille.r + 1 && recherche.w >= 36, 'la recherche reste dans la pastille');
      assert.ok(pastille.r <= commandes.x, `la pastille (→${pastille.r}) ne coupe pas les commandes (${commandes.x}→)`);
      assert.equal(await page.locator('.pastille-cadre .nom-outil .tronque').evaluate((e: HTMLElement) => getComputedStyle(e).textOverflow), 'ellipsis');
    } finally {
      await ctx.close();
    }
  });

  for (const largeur of [760, 834, 1280]) {
    test(`${largeur} px, nom d’univers long : le chevron du bouton d’univers reste visible, le nom s’abrège avec « … », rien ne se chevauche dans la pastille`, async () => {
      const { ctx, page } = await connecte(browser, srv.base, 'Antor');
      try {
        const nom = 'Éneria d’essai et son nom démesurément long pour la pastille du cadre';
        const avant = await (await page.request.get(`/api/univers/${ESSAI}`)).json();
        const m = await page.request.patch(`/api/univers/${ESSAI}`, { data: { nom, description: avant.description ?? '' } });
        assert.ok(m.ok(), `renommage : ${m.status()}`);
        try {
          await page.setViewportSize({ width: largeur, height: 800 });
          await page.goto(`/univers/${ESSAI}/demo-surface`);
          await attendre(page);
          await page.locator('.pastille-cadre .bouton-univers .nom').waitFor();
          await page.waitForFunction(() => document.querySelector('.pastille-cadre .bouton-univers .nom')?.textContent?.includes('Éneria'));
          const chevron = await page.locator('.pastille-cadre .bouton-univers > svg').first().evaluate((e: Element) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, v: getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' }; });
          assert.ok(chevron.v && chevron.w > 4 && chevron.h > 4, `chevron visible : ${JSON.stringify(chevron)}`);
          const nomEl = await page.locator('.pastille-cadre .bouton-univers .nom').evaluate((e: HTMLElement) => ({ coupe: e.scrollWidth > e.clientWidth, ell: getComputedStyle(e).textOverflow, ov: getComputedStyle(e).overflow, w: e.clientWidth }));
          assert.equal(nomEl.ell, 'ellipsis');
          assert.equal(nomEl.ov, 'hidden');
          assert.ok(nomEl.coupe, `le nom est coupé (abrégé) : ${JSON.stringify(nomEl)}`);
          // Les enfants directs de la pastille ne se chevauchent pas, et le nom ne déborde pas du bouton.
          const rects = await page.locator('.pastille-cadre').evaluate((e: HTMLElement) => {
            const vis = (x: Element) => { const r = x.getBoundingClientRect(); return getComputedStyle(x).visibility !== 'hidden' && r.width > 0; };
            const l = [...e.querySelectorAll('.bouton-univers > svg, .bouton-univers .nom, .sep, .nom-outil, .titre-cadre, .bouton-icone')].filter(vis).map((x) => { const r = x.getBoundingClientRect(); return { c: (x.getAttribute('class') ?? x.tagName) as string, x: r.x, r: r.right }; });
            const p = e.getBoundingClientRect();
            return { l, px: p.x, pr: p.right };
          });
          for (let i = 1; i < rects.l.length; i++) assert.ok(rects.l[i - 1]!.r <= rects.l[i]!.x + 1, `chevauchement ${rects.l[i - 1]!.c} / ${rects.l[i]!.c} : ${JSON.stringify(rects.l)}`);
          assert.ok(rects.l.every((x: { r: number }) => x.r <= rects.pr + 1), `rien ne sort de la pastille : ${JSON.stringify(rects)}`);
          // Dès 760 px, le nom de l'outil n'est jamais abrégé avant que l'univers le soit ; pas de « · » sans titre visible.
          const outilCoupe = await page.locator('.pastille-cadre .nom-outil .tronque').evaluate((e: HTMLElement) => e.scrollWidth > e.clientWidth);
          assert.equal(outilCoupe, false, 'le nom de l’outil reste entier');
          const orphelin = await page.locator('.pastille-cadre').evaluate((e: HTMLElement) => {
            const vis = (x: Element | null) => !!x && getComputedStyle(x).visibility !== 'hidden' && getComputedStyle(x).display !== 'none';
            const titre = e.querySelector('.titre-cadre');
            return [...e.querySelectorAll('.sep')].some((x) => x.textContent === '·' && vis(x) && !vis(titre));
          });
          assert.equal(orphelin, false, 'aucun « · » sans titre visible');
          const a = await boite(page, '.pastille-cadre');
          const b = await boite(page, '.commandes');
          assert.ok(a.r <= b.x, `pastille (${a.r}) / commandes (${b.x})`);
          if (process.env['CAPTURES_DIR']) await page.screenshot({ path: `${process.env['CAPTURES_DIR']}/rev-${largeur}.png` });
        } finally {
          await page.request.patch(`/api/univers/${ESSAI}`, { data: { nom: avant.nom, description: avant.description ?? '' } });
        }
      } finally {
        await ctx.close();
      }
    });
  }

  test('un joueur : pas de bascule de Mode, adresse ouverte en cadre surface', async () => {
    const { ctx, page } = await ouvrir(1280, 800, 'Léa');
    try {
      await page.locator('.cadre-surface').waitFor();
      assert.equal(await page.locator('.commandes').getByText(/Mode/).count(), 0);
      assert.equal(await page.locator('.commandes').getByRole('button', { name: 'Mode MJ' }).count(), 0);
    } finally {
      await ctx.close();
    }
  });

  test('l’écran déclare « surface » mais refuse (« Page introuvable. », hors bouchon) : la page de refus est en cadre documents, jamais en surface', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    try {
      // The server injects the stub flag into the shell; take it out of the HTML so the demonstration screen refuses itself.
      await page.route('**/univers/**', async (route: Any) => {
        if (route.request().resourceType() !== 'document') return route.continue();
        const reponse = await route.fetch();
        const corps = (await reponse.text()).replace(/<meta name="kanevas-bouchon"[^>]*>/, '');
        await route.fulfill({ response: reponse, body: corps });
      });
      await page.goto(`/univers/${ESSAI}/demo-surface`);
      await attendre(page);
      await page.getByText('Page introuvable.').waitFor();
      assert.equal(await page.locator('.cadre-surface').count(), 0);
      assert.equal(await page.locator('.pastille-cadre').count(), 0);
      assert.equal(await page.locator('main.principal').count(), 1);
    } finally {
      await ctx.close();
    }
  });

  test('une adresse inconnue reste « Page introuvable. » en cadre documents', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    try {
      await page.goto(`/univers/${ESSAI}/demo-surface-inconnue/x/y/z`);
      await attendre(page);
      await page.getByText('Page introuvable.').waitFor();
      assert.equal(await page.locator('.cadre-surface').count(), 0);
    } finally {
      await ctx.close();
    }
  });
});
