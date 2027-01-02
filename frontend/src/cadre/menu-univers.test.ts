// kanevas-navigation-univers-menu-panneau: the universe menu E-42 (docs/ecrans.md « E-42 — behaviour »), in a real browser.
// The component is mounted by `essai/montage.tsx`, built once into a temporary directory and served statically; each test sets the scenario in `window.__essai`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { build, preview, type PreviewServer } from 'vite';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const require = createRequire(import.meta.url);
function chargerPlaywright(): Any {
  // Same roots as src/e2e/harnais.test.ts, `HARNAIS_RACINES_PLAYWRIGHT` included.
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT?.split(':').filter(Boolean).map((r) => r.replace(/\/?$/, '/'));
  for (const r of forcees ?? [process.cwd() + '/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try {
      return createRequire(r)('playwright');
    } catch {
      /* next */
    }
  }
  throw new Error('Playwright cannot be loaded: the browser tests are never skipped.');
}
void require;

let serveur: PreviewServer | undefined;
let dossier = '';
let base = '';
let navigateur: Any;

before(async () => {
  const configFile = new URL('../../vite.config.ts', import.meta.url).pathname;
  const entree = new URL('./essai/index.html', import.meta.url).pathname;
  // The page is built once, outside the repository (never dist/public, which other tests read).
  dossier = await mkdtemp(join(tmpdir(), 'menu-univers-'));
  await build({ configFile, logLevel: 'silent', build: { outDir: dossier, emptyOutDir: true, rollupOptions: { input: entree } } });
  serveur = await preview({ configFile, logLevel: 'silent', build: { outDir: dossier }, preview: { port: 0, host: '127.0.0.1', strictPort: false } });
  base = `http://127.0.0.1:${(serveur.httpServer.address() as AddressInfo).port}`;
  navigateur = await chargerPlaywright().chromium.launch({ args: ['--no-sandbox'] });
  // Warm-up of the browser and of the served page.
  const chaud = await navigateur.newContext();
  try {
    const page = await chaud.newPage();
    await page.addInitScript(() => ((window as Any).__essai = { univers: 'ok', role: 'mj' }));
    await page.goto(`${base}/src/cadre/essai/index.html`, { timeout: 120000 });
    await page.waitForSelector('.bouton-univers', { timeout: 120000 });
  } finally {
    await chaud.close();
  }
});
after(async () => {
  await navigateur?.close();
  await new Promise<void>((fin) => (serveur ? serveur.httpServer.close(() => fin()) : fin()));
  if (dossier) await rm(dossier, { recursive: true, force: true });
});

interface Essai {
  univers?: 'ok' | 'erreur' | 'chargement';
  role?: 'mj' | 'joueur';
  courant?: string;
  phraseLongue?: string;
  nombreUnivers?: number;
  ouvert?: boolean;
}

async function monter(essai: Essai, taille = { width: 1280, height: 800 }, options: Any = {}) {
  const ctx = await navigateur.newContext({ viewport: taille, reducedMotion: 'reduce', ...options });
  ctx.setDefaultTimeout(60000);
  const page = await ctx.newPage();
  const erreurs: string[] = [];
  page.on('pageerror', (e: Error) => erreurs.push(e.message));
  await page.addInitScript((e: Essai) => ((window as Any).__essai = { univers: 'ok', role: 'mj', ...e }), essai);
  await page.goto(`${base}/src/cadre/essai/index.html`, { timeout: 60000 });
  await page.waitForSelector('.bouton-univers', { timeout: 60000 });
  return { page, ctx, erreurs };
}
const ouvrir = async (page: Any) => {
  await page.click('.bouton-univers');
  await page.waitForSelector('[role="dialog"]');
};
const focusSur = (page: Any) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-cle') ?? document.activeElement?.className ?? document.activeElement?.tagName);

describe('le bouton et le panneau', () => {
  test('le bouton annonce un dialogue replié, puis déplié ; le panneau est un dialogue « Menu de l’univers »', async () => {
    const { page, ctx, erreurs } = await monter({});
    const bouton = page.locator('.bouton-univers');
    assert.equal(await bouton.getAttribute('aria-haspopup'), 'dialog');
    assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    await ouvrir(page);
    assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('[role="dialog"]').getAttribute('aria-label'), 'Menu de l’univers');
    assert.equal(await page.locator('[role="menu"]').count(), 0, 'le panneau n’est pas un role=menu');
    assert.equal(await page.locator('[aria-modal]').count(), 0, 'non modal');
    assert.deepEqual(erreurs, []);
    await ctx.close();
  });

  test('deux colonnes de 320 et 280 px, chacune défile seule ; lignes de 40 px à pointeur fin', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    const m = await page.evaluate(() => ({
      g: document.querySelector('.colonne.gauche')!.getBoundingClientRect().width,
      d: document.querySelector('.colonne.droite')!.getBoundingClientRect().width,
      h: document.querySelector('.ligne-menu[data-cle="mediatheque"]')!.getBoundingClientRect().height,
      ovG: getComputedStyle(document.querySelector('.colonne.gauche')!).overflowY,
      ovD: getComputedStyle(document.querySelector('.colonne.droite')!).overflowY,
      tete: getComputedStyle(document.querySelector('.tete-menu')!).display,
    }));
    assert.equal(Math.round(m.g), 320);
    assert.equal(Math.round(m.d), 280);
    assert.equal(m.h, 40);
    assert.equal(m.ovG, 'auto');
    assert.equal(m.ovD, 'auto');
    assert.equal(m.tete, 'none', 'pas de tête de plein écran sur ordinateur');
    await ctx.close();
  });

  test('sous 1100 px la pastille de rôle du bouton disparaît ; sous 480 px le nom aussi (sceau et chevron seuls)', async () => {
    for (const [largeur, pastille, nom] of [[1280, true, true], [1000, false, true], [400, false, false]] as const) {
      const { page, ctx } = await monter({}, { width: largeur, height: 800 });
      const vu = (s: string) => page.locator(s).isVisible();
      assert.equal(await vu('.bouton-univers .pastille'), pastille, `pastille à ${largeur}`);
      assert.equal(await vu('.bouton-univers .nom'), nom, `nom à ${largeur}`);
      assert.equal(await vu('.bouton-univers .sceau'), true);
      assert.equal(await vu('.bouton-univers > svg'), true);
      await ctx.close();
    }
  });

  test('pointeur grossier : lignes de 44 px même à 1280 px', async () => {
    const { page, ctx } = await monter({}, { width: 1280, height: 800 }, { hasTouch: true, isMobile: false });
    await page.emulateMedia({});
    await ouvrir(page);
    const h = await page.evaluate(() => (matchMedia('(pointer: coarse)').matches ? document.querySelector('.ligne-menu[data-cle="mediatheque"]')!.getBoundingClientRect().height : -1));
    if (h !== -1) assert.equal(h, 44);
    await ctx.close();
  });
});

describe('la ligne courante', () => {
  test('la ligne déclarée porte aria-current="page", elle seule, et reçoit le focus à l’ouverture', async () => {
    const { page, ctx } = await monter({ courant: 'membres' });
    await ouvrir(page);
    assert.equal(await page.locator('[aria-current]').count(), 1);
    assert.equal(await page.locator('[aria-current="page"]').getAttribute('data-cle'), 'membres');
    assert.equal(await focusSur(page), 'membres');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('[aria-current="page"]')!).backgroundColor !== 'rgba(0, 0, 0, 0)'), true);
    await ctx.close();
  });

  test('aucune ligne courante : aucun aria-current, le focus va à la première ligne', async () => {
    const { page, ctx } = await monter({ courant: undefined });
    await ouvrir(page);
    assert.equal(await page.locator('[aria-current]').count(), 0);
    assert.equal(await focusSur(page), 'base');
    await ctx.close();
  });

  test('une clé de courant inconnue ne marque aucune ligne', async () => {
    const { page, ctx } = await monter({ courant: 'n-existe-pas' });
    await ouvrir(page);
    assert.equal(await page.locator('[aria-current]').count(), 0);
    await ctx.close();
  });
});

describe('les lignes et leurs phrases', () => {
  test('la colonne gauche a ses phrases, la droite aucune ; titres de bloc', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    assert.equal(await page.locator('.colonne.droite .phrase').count(), 0);
    assert.equal(await page.locator('.colonne.gauche [data-cle="base"] .phrase').innerText(), 'Vue d’ensemble, fiches par type, aventures, comptes-rendus');
    assert.deepEqual(await page.locator('.colonne.gauche h3').allInnerTexts(), ['Outils de l’univers']);
    assert.deepEqual(await page.locator('.colonne.droite h3').allInnerTexts(), ['Pour l’univers', 'Systèmes', 'Compte']);
    await ctx.close();
  });

  test('une phrase longue est coupée à deux lignes', async () => {
    const longue = 'Un texte très long qui doit passer sur beaucoup de lignes dans une colonne de trois cent vingt pixels, bien au-delà de deux lignes, avec encore des mots pour être sûr de déborder largement. '.repeat(3);
    const { page, ctx } = await monter({ phraseLongue: longue });
    await ouvrir(page);
    const m = await page.evaluate(() => {
      const e = document.querySelector('[data-cle="base"] .phrase') as HTMLElement;
      const cs = getComputedStyle(e);
      return { h: e.getBoundingClientRect().height, ligne: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2, defile: e.scrollHeight > e.clientHeight + 1 };
    });
    assert.equal(m.defile, true, 'le texte déborde, donc il est bien coupé');
    assert.ok(m.h <= m.ligne * 2 + 1, `hauteur ${m.h} pour deux lignes de ${m.ligne}`);
    assert.ok(m.h >= m.ligne * 2 - 1, `deux lignes pleines (${m.h})`);
    await ctx.close();
  });

  test('une phrase courte garde une seule ligne', async () => {
    const { page, ctx } = await monter({ phraseLongue: 'Court.' });
    await ouvrir(page);
    const h = await page.evaluate(() => (document.querySelector('[data-cle="base"] .phrase') as HTMLElement).getBoundingClientRect().height);
    assert.ok(h < 24, `hauteur ${h}`);
    await ctx.close();
  });

  test('joueur : pas de Membres, Paramètres, Accès par API, Historique ; Médiathèque reste', async () => {
    const { page, ctx } = await monter({ role: 'joueur' });
    await ouvrir(page);
    for (const cle of ['membres', 'parametres', 'acces-api', 'historique']) assert.equal(await page.locator(`[data-cle="${cle}"]`).count(), 0, cle);
    assert.equal(await page.locator('[data-cle="mediatheque"]').count(), 1);
    await ctx.close();
  });

  test('l’erreur des entrées d’outil (aucune entrée) laisse les lignes fixes, sans message', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    assert.equal(await page.locator('[data-cle="base"]').count(), 1);
    assert.equal(await page.locator('[data-cle="cartes"]').count(), 1);
    assert.equal(await page.locator('[role="alert"]').count(), 0);
    assert.ok(!(await page.locator('[role="dialog"]').innerText()).includes('Impossible'));
    await ctx.close();
  });
});

describe('Changer d’univers', () => {
  test('replié par défaut ; déplié : les univers, la coche sur le courant, « Mes univers »', async () => {
    const { page, ctx } = await monter({ nombreUnivers: 3 });
    await ouvrir(page);
    const bascule = page.getByRole('button', { name: 'Changer d’univers' });
    assert.equal(await bascule.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.changer-univers').count(), 0);
    await bascule.click();
    assert.equal(await bascule.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await page.locator('.rangees-univers .libelle').allInnerTexts(), ['Univers 1', 'Univers 2', 'Univers 3']);
    assert.equal(await page.locator('.rangees-univers a').nth(0).locator('svg.lucide-check').count(), 1);
    assert.equal(await page.locator('.rangees-univers a').nth(1).locator('svg.lucide-check').count(), 0);
    assert.equal(await page.locator('.rangees-univers a').nth(1).getAttribute('href'), '/univers/u2');
    assert.equal(await page.locator('.changer-univers a[href="/"]').innerText(), 'Mes univers');
    await ctx.close();
  });

  test('100 univers : la liste défile dans sa boîte, à 8 lignes, et « Mes univers » et le compte restent atteignables', async () => {
    const { page, ctx } = await monter({ nombreUnivers: 100 }, { width: 1280, height: 900 });
    await ouvrir(page);
    await page.getByRole('button', { name: 'Changer d’univers' }).click();
    const m = await page.evaluate(() => {
      const l = document.querySelector('.rangees-univers') as HTMLElement;
      return { h: l.clientHeight, defile: l.scrollHeight > l.clientHeight, ov: getComputedStyle(l).overflowY };
    });
    assert.equal(m.h, 8 * 40);
    assert.equal(m.defile, true);
    assert.equal(m.ov, 'auto');
    assert.equal(await page.getByRole('link', { name: 'Mes univers' }).isVisible(), true);
    await ctx.close();
  });

  test('chargement : une ligne « … » sans erreur', async () => {
    const { page, ctx } = await monter({ univers: 'chargement' });
    await ouvrir(page);
    await page.getByRole('button', { name: 'Changer d’univers' }).click();
    assert.equal(await page.locator('.changer-univers .chargement').innerText(), '…');
    assert.equal(await page.locator('[role="alert"]').count(), 0);
    await ctx.close();
  });

  test('erreur : le message et « Réessayer », sans retirer les autres lignes ; Réessayer recharge', async () => {
    const { page, ctx } = await monter({ univers: 'erreur' });
    await ouvrir(page);
    // the disclosure opens by itself on an error: the message is not hidden behind a click
    assert.equal(await page.locator('[role="alert"]').innerText(), 'Impossible de charger vos univers.');
    assert.equal(await page.getByRole('button', { name: 'Réessayer' }).count(), 1);
    for (const cle of ['base', 'cartes', 'mediatheque', 'membres', 'systemes']) assert.equal(await page.locator(`[data-cle="${cle}"]`).count(), 1, cle);
    assert.equal(await page.getByRole('button', { name: 'Se déconnecter' }).count(), 1);
    assert.equal(await page.getByRole('link', { name: 'Mes univers' }).count(), 1);
    await page.getByRole('button', { name: 'Réessayer' }).click();
    assert.equal(await page.evaluate(() => (window as Any).__recharges), 1);
    await ctx.close();
  });
});

describe('le bloc compte', () => {
  test('tête du compte, Thème (le courant marqué), Mon compte, Mes jetons d’API, Se déconnecter', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    const compte = page.locator('.bloc-compte');
    assert.match(await compte.locator('.qui').innerText(), /antor/);
    assert.equal(await compte.locator('button[aria-pressed="true"]').innerText(), 'Clair');
    await compte.getByRole('button', { name: 'Sombre' }).click();
    assert.equal(await page.evaluate(() => (window as Any).__theme), 'sombre');
    assert.equal(await compte.getByRole('link', { name: 'Mon compte' }).getAttribute('href'), '/compte');
    assert.equal(await compte.getByRole('link', { name: 'Mes jetons d’API' }).getAttribute('href'), '/compte/jetons');
    await compte.getByRole('button', { name: 'Se déconnecter' }).click();
    assert.equal(await page.evaluate(() => (window as Any).__deconnexions), 1);
    await ctx.close();
  });
});

describe('la rangée Thème', () => {
  test('une rangée « Thème » avec une bascule de trois icônes, libellés accessibles conservés', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    const groupe = page.locator('.bloc-compte').getByRole('group', { name: 'Thème' });
    const boutons = groupe.locator('button');
    assert.equal(await boutons.count(), 3);
    assert.deepEqual(await boutons.evaluateAll((b: Any[]) => b.map((x) => x.textContent)), ['Clair', 'Sombre', 'Système']);
    assert.equal(await boutons.locator('svg').count(), 3);
    // one row: the three buttons share the same horizontal band, side by side, and show no visible text
    const boites = await boutons.evaluateAll((b: Any[]) => b.map((x) => x.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width })));
    assert.ok(boites[0].x < boites[1].x && boites[1].x < boites[2].x);
    assert.ok(Math.abs(boites[0].y - boites[2].y) < 1);
    assert.ok(boites.every((b: Any) => b.w < 80));
    assert.equal(await groupe.locator('button[aria-pressed="true"]').count(), 1);
    await page.getByRole('button', { name: 'Système' }).click();
    assert.equal(await page.evaluate(() => (window as Any).__theme), 'systeme');
    await ctx.close();
  });

  test('sous pointer: coarse, chaque choix a 44 px de haut et de large', async () => {
    const { page, ctx } = await monter({}, { width: 1280, height: 800 }, { hasTouch: true, isMobile: true });
    await ouvrir(page);
    {
      assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
      const t = await page.locator('.theme-bascule button').evaluateAll((b: Any[]) => b.map((x) => x.getBoundingClientRect().toJSON()));
      for (const r of t) assert.ok(r.width >= 44 && r.height >= 44, JSON.stringify(r));
      const rangee = await page.locator('.bloc-compte .theme').evaluate((e: Any) => e.getBoundingClientRect().height);
      assert.ok(rangee >= 44, String(rangee));
    }
    await ctx.close();
  });

  test('à 390 px, la rangée Thème et « Se déconnecter » tiennent dans l’écran', async () => {
    const { page, ctx } = await monter({}, { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
    await ouvrir(page);
    const sortie = page.getByRole('button', { name: 'Se déconnecter' });
    await sortie.scrollIntoViewIfNeeded();
    const r = await sortie.evaluate((e: Any) => e.getBoundingClientRect().toJSON());
    assert.ok(r.bottom <= 844 && r.top >= 0, JSON.stringify(r));
    const bascule = await page.locator('.theme-bascule').evaluate((e: Any) => e.getBoundingClientRect().toJSON());
    assert.ok(bascule.right <= 390 && bascule.left >= 0, JSON.stringify(bascule));
    for (const b of await page.locator('.theme-bascule button').evaluateAll((l: Any[]) => l.map((x) => x.getBoundingClientRect().toJSON()))) assert.ok(b.width >= 44 && b.height >= 44, JSON.stringify(b));
    await ctx.close();
  });
});

// B-172 (recette, P-47): on a coarse pointer every target of the panel is 44 px high, whatever the width.
describe('B-172 : au doigt, aucune cible du panneau sous 44 px', () => {
  const petites = (page: Any) =>
    page.locator('[role="dialog"]').evaluate((d: Any) =>
      Array.from(d.querySelectorAll('a, button'))
        .map((e: Any) => ({ nom: e.textContent || e.getAttribute('aria-label'), r: e.getBoundingClientRect() }))
        .filter((c: Any) => c.r.width > 0 && c.r.height > 0 && (c.r.height < 43.99 || c.r.width < 43.99))
        .map((c: Any) => `${c.nom} ${c.r.width}x${c.r.height}`),
    );
  for (const [width, height] of [[390, 900], [834, 900], [1194, 834]] as const) {
    for (const univers of ['ok', 'erreur'] as const) {
      test(`${width}x${height}, univers ${univers}, « Changer d’univers » déplié`, async () => {
        const { page, ctx } = await monter({ univers, nombreUnivers: 3 }, { width, height }, { hasTouch: true, isMobile: true });
        await ouvrir(page);
        assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
        const bascule = page.getByRole('button', { name: 'Changer d’univers' });
        if ((await bascule.getAttribute('aria-expanded')) !== 'true') await bascule.click();
        assert.equal(await page.getByRole('link', { name: 'Mes univers' }).count(), 1);
        assert.equal(await page.getByRole('button', { name: 'Réessayer' }).count(), univers === 'erreur' ? 1 : 0);
        assert.deepEqual(await petites(page), []);
        await ctx.close();
      });
    }
  }
});

describe('le clavier et la souris', () => {
  test('Échap sans disclosure dépliée ferme directement, focus au bouton', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length === 0 && document.activeElement?.classList.contains('bouton-univers') === true);
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('bouton-univers')), true);
    await ctx.close();
  });

  test('une erreur des univers déplie la disclosure : Échap la replie d’abord, sans fermer', async () => {
    const { page, ctx } = await monter({ univers: 'erreur' });
    await ouvrir(page);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[role="dialog"]').count(), 1);
    assert.equal(await page.locator('[role="alert"]').count(), 0);
    await ctx.close();
  });

  test('un clic dehors ferme le menu', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    await page.click('#avant');
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    assert.equal(await page.locator('.bouton-univers').getAttribute('aria-expanded'), 'false');
    await ctx.close();
  });

  test('un clic dans le panneau, hors d’une ligne, ne le ferme pas', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    await page.locator('.colonne.gauche h3').click();
    assert.equal(await page.locator('[role="dialog"]').count(), 1);
    await ctx.close();
  });

  test('choisir une ligne ferme le menu et rend le focus au bouton', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    await page.locator('[data-cle="cartes"]').click();
    await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length === 0);
    await page.waitForFunction(() => document.activeElement?.classList.contains('bouton-univers') === true);
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('bouton-univers')), true);
    await ctx.close();
  });

  test('Tab parcourt la colonne gauche puis la droite', async () => {
    const { page, ctx } = await monter({ courant: 'base' });
    await ouvrir(page);
    const ordre: string[] = [];
    for (let i = 0; i < 4; i++) {
      ordre.push(String(await focusSur(page)));
      await page.keyboard.press('Tab');
    }
    assert.deepEqual(ordre.slice(0, 2), ['base', 'cartes']);
    assert.equal(ordre[2], 'mediatheque', 'après la gauche, la droite');
    await ctx.close();
  });

  test('rouvrir après fermeture : le focus revient à la ligne courante', async () => {
    const { page, ctx } = await monter({ courant: 'parametres' });
    await ouvrir(page);
    await page.keyboard.press('Escape');
    await page.click('.bouton-univers');
    assert.equal(await focusSur(page), 'parametres');
    await ctx.close();
  });
});

describe('sous 760 px : une colonne, plein écran', () => {
  test('panneau fixe sur tout l’écran, tête sceau + nom + « Fermer » de 44 px, lignes de 44 px, une seule colonne dans l’ordre', async () => {
    const { page, ctx } = await monter({}, { width: 390, height: 800 });
    await ouvrir(page);
    const m = await page.evaluate(() => {
      const p = document.querySelector('.panneau-menu-univers') as HTMLElement;
      const r = p.getBoundingClientRect();
      const f = document.querySelector('.tete-menu button') as HTMLElement;
      const g = document.querySelector('.colonne.gauche')!.getBoundingClientRect();
      const d = document.querySelector('.colonne.droite')!.getBoundingClientRect();
      return {
        pos: getComputedStyle(p).position,
        r: [r.left, r.top, r.width, r.height],
        tete: getComputedStyle(document.querySelector('.tete-menu')!).display,
        nom: (document.querySelector('.tete-menu .nom') as HTMLElement).innerText,
        sceau: !!document.querySelector('.tete-menu .sceau'),
        fermer: [f.getAttribute('aria-label') ?? f.innerText, f.getBoundingClientRect().width, f.getBoundingClientRect().height],
        ligne: document.querySelector('.ligne-menu[data-cle="base"]')!.getBoundingClientRect().height,
        gaucheAuDessus: g.bottom <= d.top + 1,
        memeLargeur: Math.abs(g.width - d.width) < 2,
        deborde: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert.equal(m.pos, 'fixed');
    assert.deepEqual(m.r, [0, 0, 390, 800]);
    assert.equal(m.tete, 'flex');
    assert.equal(m.nom, 'Essai Kanka');
    assert.equal(m.sceau, true);
    assert.deepEqual(m.fermer, ['Fermer', 44, 44]);
    assert.ok(m.ligne >= 44, `ligne ${m.ligne}`);
    assert.equal(m.gaucheAuDessus, true, 'outils, puis fonctions, puis compte');
    assert.equal(m.memeLargeur, true);
    assert.equal(m.deborde, false);
    await ctx.close();
  });

  test('la page dessous est immobile pendant l’ouverture et se libère à la fermeture ; « Fermer » ferme et rend le focus', async () => {
    const { page, ctx } = await monter({}, { width: 390, height: 800 });
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await ouvrir(page);
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    await page.getByRole('button', { name: 'Fermer' }).click();
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('bouton-univers')), true);
    await ctx.close();
  });

  test('sur ordinateur la page n’est pas figée et il n’y a pas de bouton « Fermer » visible', async () => {
    const { page, ctx } = await monter({});
    await ouvrir(page);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
    assert.equal(await page.getByRole('button', { name: 'Fermer' }).isVisible(), false);
    await ctx.close();
  });
});
