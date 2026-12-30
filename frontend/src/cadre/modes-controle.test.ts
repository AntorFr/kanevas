// kanevas-navigation-univers-surfaces-modes — critère de sortie, le contrôle dans le vrai cadre surface, en DOM réel (Chromium de
// Playwright, comme toast-action.test.ts ; sans lui le fichier est sauté, la suite complète le joue). Un faux écran à deux modes
// « A » (/u/1/a) et « B » (/u/1/b) ; l'API est interceptée, aucun serveur.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function chargerPlaywright(): Any | null {
  for (const r of [process.cwd() + '/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try {
      const pw = createRequire(r)('playwright');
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

const ENTREE = `
import { createElement as h, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Eye, Hammer } from 'lucide-react';
import { FournisseurCadre, useVue } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import { useAvantBascule, useVueSurface } from '/src/cadre/surface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';

const q = new URLSearchParams(window.__cfg || '');
const MODES = [
  { cle: 'a', libelle: 'Préparer', icone: Hammer, chemin: '/u/:id/a', role: 'mj', horsModeJoueur: true },
  { cle: 'b', libelle: 'Jouer', icone: Eye, chemin: '/u/:id/b' },
];
const modes = q.get('un') ? [MODES[1]] : q.get('aucun') ? undefined : MODES;
window.etats = [];
window.rect = { x: 3, y: -4, largeur: 12, hauteur: 7 };
window.avant = null;
window.montages = [];

function Ecran({ nom }) {
  const loc = useLocation();
  useVueSurface(() => window.rect);
  useAvantBascule(() => (window.avant ? window.avant() : undefined));
  useEffect(() => { window.montages.push(nom); }, []);
  window.etats.push({ nom, state: loc.state, search: loc.search });
  return h('p', { id: 'ecran' }, 'écran ' + nom);
}
function Cadre() {
  const { setMode } = useVue();
  window.setMode = setMode;
  return h(CadreSurface, { outil: 'cartes', modes, role: q.get('role') || 'mj' }, h(Outlet));
}
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/u/:id/a', element: h(Ecran, { nom: 'A' }) }),
      h(Route, { path: '/u/:id/b', element: h(Ecran, { nom: 'B' }) }),
    )))))),
);
`;

let vite: ViteDevServer;
// Own dependency cache: the default node_modules/.vite is rewritten by every other Vite server of the suite.
let cacheDir = '';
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
  // The history starts with a prior entry, so a replaced entry and a pushed one differ in `history.length`.
  await p.addInitScript((c: string) => ((window as Any).__cfg = c), requete);
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}/vide.html`);
  await p.goto(`${base}${chemin}`);
  await p.waitForSelector('#ecran');
  return p;
}
const controle = (p: Any) => p.locator('[role=radiogroup][aria-label="Mode de l’outil"]');

describe('Contrôle de modes du cadre surface (composant, DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cacheDir = mkdtempSync(join(tmpdir(), 'kanevas-vite-modes-controle-'));
    vite = await createServer({
      cacheDir,
      configFile: false,
      root: `${import.meta.dirname}/../..`,
      plugins: [
        react(),
        {
          name: 'essai-modes',
          resolveId: (id) => (id === '/essai-modes.tsx' ? '\0essai-modes.tsx' : null),
          load: (id) => (id === '\0essai-modes.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              const url = (req.url ?? '').split('?')[0]!;
              if (url === '/vide.html') return void (res.setHeader('content-type', 'text/html'), res.end('<!doctype html><title>vide</title>'));
              // Any address of the fake universe serves the same page (SPA fallback).
              if (url !== '/essai.html' && !url.startsWith('/u/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-modes.tsx"></script></body></html>'));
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
    if (cacheDir) rmSync(cacheDir, { recursive: true, force: true });
  });

  test('deux modes ouverts au MJ : le contrôle est dans .commandes, radiogroup nommé, « Préparer » coché', async () => {
    const p = await page('/u/1/a');
    assert.equal(await p.locator('.commandes').locator('[role=radiogroup]').count(), 1);
    assert.equal(await controle(p).count(), 1);
    assert.deepEqual(await controle(p).locator('[role=radio]').allTextContents(), ['Préparer', 'Jouer']);
    assert.equal(await controle(p).locator('[aria-checked=true]').textContent(), 'Préparer');
    // before the Mode toggle of the frame (it is in the first slot)
    assert.equal(await p.evaluate("!!document.querySelector('.commandes-modes [role=radiogroup]')"), true);
    await p.close();
  });

  test('un seul mode ouvert (déclaré, ou ouvert à la joueuse) : aucun contrôle ; sans modes : aucun contrôle', async () => {
    for (const [requete, chemin] of [['?un=1', '/u/1/b'], ['?role=joueur', '/u/1/b'], ['?aucun=1', '/u/1/a']] as const) {
      const p = await page(chemin, requete);
      assert.equal(await controle(p).count(), 0, requete);
      assert.equal(await p.locator('.commandes [role=radio]').count(), 0, requete);
      await p.close();
    }
  });

  test('un MJ qui passe en Mode Joueur perd « Préparer » : plus de contrôle', async () => {
    const p = await page('/u/1/a');
    assert.equal(await controle(p).count(), 1);
    await p.evaluate("window.setMode('joueur')");
    await p.waitForFunction("!document.querySelector('[role=radiogroup]')");
    await p.close();
  });

  test('« Jouer » remplace l’entrée d’historique, garde ?mode=joueur et porte state.vue = le rectangle de useVueSurface', async () => {
    const p = await page('/u/1/a?mode=joueur');
    // the mode is the GM's own here (not in player mode), so both modes show; the query rides along anyway
    const avant = await p.evaluate('history.length');
    await controle(p).locator('[role=radio]', { hasText: 'Jouer' }).click();
    await p.waitForFunction("location.pathname === '/u/1/b'");
    assert.equal(await p.evaluate('location.search'), '?mode=joueur');
    assert.equal(await p.evaluate('history.length'), avant, 'replace, pas push');
    assert.deepEqual(await p.evaluate('history.state.usr.vue'), { x: 3, y: -4, largeur: 12, hauteur: 7 });
    assert.equal(await p.locator('#ecran').textContent(), 'écran B');
    await p.goBack();
    await p.waitForFunction("location.pathname === '/vide.html'");
    assert.equal(await p.evaluate('location.pathname'), '/vide.html', 'le retour arrière ne ramène pas à A');
    await p.close();
  });

  test('sans ?mode=joueur, l’adresse de B n’en a pas ; sans useVueSurface lisible (rect null) pas d’état de vue', async () => {
    const p = await page('/u/1/a');
    await p.evaluate('window.rect = null');
    await controle(p).locator('[role=radio]', { hasText: 'Jouer' }).click();
    await p.waitForFunction("location.pathname === '/u/1/b'");
    assert.equal(await p.evaluate('location.search'), '');
    assert.equal(await p.evaluate('history.state.usr ?? null'), null);
    await p.close();
  });

  test('useAvantBascule en attente : le contrôle est aria-busy sur le mode demandé, et ne navigue qu’après la résolution', async () => {
    const p = await page('/u/1/a');
    await p.evaluate("window.avant = () => new Promise((ok) => { window.finir = ok; })");
    await controle(p).locator('[role=radio]', { hasText: 'Jouer' }).click();
    await p.waitForFunction("document.querySelector('[role=radiogroup]').getAttribute('aria-busy') === 'true'");
    assert.equal(await controle(p).locator('[aria-checked=true]').textContent(), 'Jouer', 'reste sur le mode demandé');
    assert.equal(await p.evaluate('location.pathname'), '/u/1/a', 'pas encore navigué');
    await p.evaluate('window.finir()');
    await p.waitForFunction("location.pathname === '/u/1/b'");
    assert.equal(await controle(p).getAttribute('aria-busy'), null);
    await p.close();
  });

  test('useAvantBascule rejeté : l’écran reste où il est, le contrôle revient sur « Préparer », plus occupé', async () => {
    const p = await page('/u/1/a');
    await p.evaluate("window.avant = () => Promise.reject(new Error('refus'))");
    await controle(p).locator('[role=radio]', { hasText: 'Jouer' }).click();
    await p.waitForFunction("document.querySelector('[role=radiogroup]').getAttribute('aria-busy') === null");
    assert.equal(await p.evaluate('location.pathname'), '/u/1/a');
    assert.equal(await controle(p).locator('[aria-checked=true]').textContent(), 'Préparer');
    // and the control works again afterwards
    await p.evaluate('window.avant = null');
    await controle(p).locator('[role=radio]', { hasText: 'Jouer' }).click();
    await p.waitForFunction("location.pathname === '/u/1/b'");
    await p.close();
  });

  test('un second clic pendant l’attente ne lance pas une seconde attente', async () => {
    const p = await page('/u/1/a');
    await p.evaluate("window.n = 0; window.avant = () => { window.n++; return new Promise((ok) => { window.finir = ok; }); }");
    const jouer = controle(p).locator('[role=radio]', { hasText: 'Jouer' });
    await jouer.click();
    await jouer.click();
    await p.locator('[role=radio]', { hasText: 'Préparer' }).click();
    assert.equal(await p.evaluate('window.n'), 1);
    await p.evaluate('window.finir()');
    await p.waitForFunction("location.pathname === '/u/1/b'");
    await p.close();
  });

  test('les flèches passent d’un segment à l’autre (radiogroup)', async () => {
    const p = await page('/u/1/a');
    await controle(p).locator('[aria-checked=true]').focus();
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction("location.pathname === '/u/1/b'");
    await p.close();
  });

  test('sous 760 px le contrôle est la première ligne du menu « Commandes », pas dans la barre', async () => {
    const p = await page('/u/1/a', '', 390);
    assert.equal(await p.locator('.commandes-modes [role=radiogroup]').count(), 0, 'pas dans la barre');
    await p.getByRole('button', { name: 'Commandes' }).click();
    assert.equal(await controle(p).count(), 1);
    assert.equal(await p.evaluate("!!document.querySelector('[role=menu] [role=radiogroup]') || !!document.querySelector('[role=radiogroup]')"), true);
    await p.close();
  });
});
