// The centre variant of the surface frame (`CentreSurface`): a screen fills the middle of the top row, between the pill and the
// commands. Outside a frame the content is drawn in place (server render). In the real frame (Playwright's Chromium, as
// `modes-controle.test.ts`; without it those tests are skipped): the place exists only while a screen fills it, the row touches
// the top of the window, the commands are folded into « Commandes », and nothing of it stays for the next surface.
// Two fake screens under one frame: « A » (/u/1/a) fills the centre, « B » (/u/1/b) does not. The API is intercepted, no server.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function chargerPlaywright(): Any | null {
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT;
  const racines = forcees !== undefined ? forcees.split(':').filter(Boolean) : [process.cwd(), '/usr/lib/node_modules', '/usr/local/lib/node_modules'];
  for (const r of racines) {
    try {
      const pw = createRequire(r.replace(/\/?$/, '/'))('playwright');
      const chemin = pw.chromium.executablePath();
      if (chemin && existsSync(chemin)) return pw;
    } catch {
      /* next */
    }
  }
  return null;
}
const pw = chargerPlaywright();
const opts = { skip: pw ? false : 'Playwright or its Chromium is missing' };

test('hors cadre surface, CentreSurface rend ses enfants sur place', async () => {
  const require = createRequire(import.meta.url);
  const { createElement: h } = require('react') as typeof import('react');
  const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
  const cacheRendu = mkdtempSync(join(tmpdir(), 'kanevas-vite-centre-rendu-'));
  const vite = await createServer({ configFile: false, cacheDir: cacheRendu, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
  try {
    const { CentreSurface } = (await vite.ssrLoadModule('./surface.tsx')) as typeof import('./surface');
    assert.equal(renderToStaticMarkup(h('header', null, h(CentreSurface, { classe: 'peau' }, h('nav', null, 'la barre')))), '<header><nav>la barre</nav></header>');
  } finally {
    await vite.close();
    rmSync(cacheRendu, { recursive: true, force: true });
  }
});

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router-dom';
import { Eye, Hammer, Rocket } from 'lucide-react';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import { CentreSurface, CommandesSurface } from '/src/cadre/surface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';

const q = new URLSearchParams(window.__cfg || '');
const MODES = [
  { cle: 'a', libelle: 'Préparer', icone: Hammer, chemin: '/u/:id/a', role: 'mj', horsModeJoueur: true },
  { cle: 'b', libelle: 'Jouer', icone: Eye, chemin: '/u/:id/b' },
];
window.choisis = [];
const commandes = () => h(CommandesSurface, {
  principales: [{ libelle: 'Voyage', icone: Rocket, appuye: true, onChoisir: () => window.choisis.push('voyage') }],
  secondaires: [{ libelle: 'Exporter', onChoisir: () => window.choisis.push('exporter') }],
});
function A() {
  return h('div', { id: 'ecran-a' },
    h(CentreSurface, q.get('peau') ? { classe: 'peau' } : {}, h('nav', { id: 'barre' }, h(Link, { to: '/u/1/b', id: 'vers-b' }, 'vers B'))),
    commandes());
}
function B() { return h('div', { id: 'ecran-b' }, h(Link, { to: '/u/1/a', id: 'vers-a' }, 'vers A'), commandes()); }
function Cadre() { return h(CadreSurface, { outil: 'cartes', modes: MODES, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/u/:id/a', element: h(A) }),
      h(Route, { path: '/u/:id/b', element: h(B) }),
    )))))),
);
`;

let vite: ViteDevServer;
// Its own cache of dependencies: two servers that optimise into the same folder at the same time break each other's page.
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

async function page(chemin: string, requete = '', largeur = 1280): Promise<Any> {
  const p = await browser.newPage({ viewport: { width: largeur, height: 800 } });
  await p.route('**/api/**', (r: Any) => {
    const u = r.request().url();
    const corps = u.includes('/api/moi') ? { username: 'a', groups: [], limites: { contenuSection: 1 } } : [{ id: 1, cle: 'u1', nom: 'Univers 1', description: '', role: 'mj' }];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corps) });
  });
  await p.addInitScript((c: string) => ((window as Any).__cfg = c), requete);
  // The skin a screen names: its own class on the frame's root, with the height of its row.
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>.peau { --h-centre: 80px; }</style>')));
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${chemin}`);
  await p.waitForSelector(chemin.endsWith('/a') ? '#barre' : '#ecran-b');
  return p;
}
const ordre = (p: Any): Promise<string[]> => p.evaluate("[...document.querySelector('.cadre-surface').children].map((e) => e.id || e.className.split(' ')[0])");
const SANS = ['pastille-cadre', 'commandes', 'panneaux-surface', 'bandeaux-surface', 'surface', 'pied-cadre'];
const AVEC = ['pastille-cadre', 'centre-surface', 'commandes', 'panneaux-surface', 'bandeaux-surface', 'surface', 'pied-cadre'];
const boite = (p: Any, s: string): Promise<{ x: number; y: number; l: number; h: number; d: number }> =>
  p.evaluate((sel: string) => {
    const r = document.querySelector(sel)!.getBoundingClientRect();
    return { x: r.left, y: r.top, l: r.width, h: r.height, d: r.right };
  }, s);

describe('Variante de centre du cadre surface (composant, DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-centre-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../..`,
      plugins: [
        react(),
        {
          name: 'essai-centre',
          resolveId: (id) => (id === '/essai-centre.tsx' ? '\0essai-centre.tsx' : null),
          load: (id) => (id === '\0essai-centre.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              const url = (req.url ?? '').split('?')[0]!;
              if (!url.startsWith('/u/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-centre.tsx"></script></body></html>'));
            });
          },
        },
      ],
      server: { port: 0, host: '127.0.0.1' },
      logLevel: 'silent',
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
  });
  after(async () => {
    await browser?.close();
    await vite?.close();
    if (cache) rmSync(cache, { recursive: true, force: true });
  });

  test('sans écran qui le remplit, le cadre est inchangé : pas de place centrale, la rangée garde ses commandes', async () => {
    const p = await page('/u/1/b');
    assert.deepEqual(await ordre(p), SANS);
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface');
    assert.equal((await boite(p, '.pastille-cadre')).y, 12);
    assert.equal(await p.locator('.commandes-modes [role=radiogroup]').count(), 1);
    assert.equal(await p.locator('.commandes-outil').getByRole('button', { name: 'Voyage' }).count(), 1);
    await p.close();
  });

  test('un écran remplit le centre : la place existe entre la pastille et les commandes, la rangée touche le haut de la fenêtre', async () => {
    const p = await page('/u/1/a');
    assert.deepEqual(await ordre(p), AVEC);
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface avec-centre');
    assert.equal(await p.evaluate("document.querySelector('.centre-surface').firstElementChild.id"), 'barre');
    const [pastille, centre, commandes] = await Promise.all(['.pastille-cadre', '.centre-surface', '.commandes'].map((s) => boite(p, s)));
    // Without a height of its own the row is as high as the pill.
    assert.deepEqual([pastille.y, pastille.h, centre.y, centre.h, commandes.y, commandes.h], [0, 46, 0, 46, 0, 46]);
    assert.ok(pastille.d <= centre.x && centre.d <= commandes.x);
    // The pill keeps its seal; the name of the universe is not drawn, and leaves no gap behind.
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.pastille-cadre .bouton-univers .nom')).display"), 'none');
    assert.equal(await p.locator('.pastille-cadre .bouton-univers').count(), 1);
    assert.ok(pastille.l < 80, `the pill is ${pastille.l} px wide`);
    await p.close();
  });

  test('la classe de l’écran est posée sur la racine, et sa hauteur est celle de la rangée ; la pastille et les commandes y sont centrées', async () => {
    const p = await page('/u/1/a', 'peau=1');
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface avec-centre peau');
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.cadre-surface')).position"), 'fixed');
    const [pastille, centre, commandes] = await Promise.all(['.pastille-cadre', '.centre-surface', '.commandes'].map((s) => boite(p, s)));
    assert.deepEqual([centre.y, centre.h, pastille.h, pastille.y, commandes.h, commandes.y], [0, 80, 46, 17, 46, 17]);
    await p.close();
  });

  test('les commandes sont repliées : « Commandes » porte le contrôle de modes, puis les commandes de la rangée, puis les secondaires', async () => {
    const p = await page('/u/1/a');
    assert.equal(await p.locator('.commandes [role=radiogroup]').count(), 0);
    assert.equal(await p.locator('.commandes-outil button').count(), 0);
    await p.getByRole('button', { name: 'Commandes' }).click();
    const modes = p.locator('[role=radiogroup][aria-label="Mode de l’outil"]');
    assert.deepEqual(await modes.locator('[role=radio]').allTextContents(), ['Préparer', 'Jouer']);
    assert.equal(await modes.locator('[aria-checked=true]').textContent(), 'Préparer');
    assert.deepEqual(await p.locator('[role=menu] :is([role=menuitem], [role=menuitemcheckbox])').allTextContents(), ['Voyage', 'Exporter']);
    assert.equal(await p.getByRole('menuitemcheckbox', { name: 'Voyage' }).getAttribute('aria-checked'), 'true');
    await p.getByRole('menuitemcheckbox', { name: 'Voyage' }).click();
    await p.getByRole('button', { name: 'Commandes' }).click();
    await p.getByRole('menuitem', { name: 'Exporter' }).click();
    assert.deepEqual(await p.evaluate('window.choisis'), ['voyage', 'exporter']);
    // The control changes the mode from the menu, as it does from the row.
    await p.getByRole('button', { name: 'Commandes' }).click();
    await modes.getByRole('radio', { name: 'Jouer' }).click();
    await p.waitForSelector('#ecran-b');
    await p.close();
  });

  test('quitter l’écran rend le cadre de toutes les surfaces, y revenir rend la variante ; l’emplacement de l’assistant n’est jamais remonté', async () => {
    const p = await page('/u/1/a', 'peau=1');
    await p.evaluate("document.getElementById('assistant-bouton').dataset.temoin = '1'");
    await p.locator('#vers-b').click();
    await p.waitForSelector('#ecran-b');
    assert.deepEqual(await ordre(p), SANS);
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface');
    assert.equal(await p.locator('.commandes-modes [role=radiogroup]').count(), 1);
    assert.equal(await p.locator('.commandes-outil').getByRole('button', { name: 'Voyage' }).count(), 1);
    await p.locator('#vers-a').click();
    await p.waitForSelector('.cadre-surface.avec-centre.peau #barre');
    assert.deepEqual(await ordre(p), AVEC);
    assert.equal(await p.evaluate("document.getElementById('assistant-bouton').dataset.temoin"), '1');
    await p.close();
  });

  test('sous 760 px la rangée se replie déjà d’elle-même : le contrôle de modes n’est qu’une fois dans « Commandes »', async () => {
    const p = await page('/u/1/a', '', 390);
    assert.deepEqual(await ordre(p), AVEC);
    await p.getByRole('button', { name: 'Commandes' }).click();
    assert.equal(await p.locator('[role=radiogroup][aria-label="Mode de l’outil"]').count(), 1);
    assert.deepEqual(await p.locator('[role=menu] :is([role=menuitem], [role=menuitemcheckbox])').allTextContents(), ['Voyage', 'Exporter']);
    await p.close();
  });

  test('aucune erreur de page pendant ces essais', () => {
    assert.deepEqual(erreurs, []);
  });
});
