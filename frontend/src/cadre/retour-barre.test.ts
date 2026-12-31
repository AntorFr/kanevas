// Review tests of kanevas-navigation-univers-annexe-retour: the real router (createBrowserRouter, as App.tsx), the real documents
// bar (`Cadre` → `BarreHaute` → `RetourSurface`) and a fake surface that publishes its view; Chromium of Playwright (the file is
// skipped without it, the full suite plays it). The API is intercepted, no server.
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
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Outlet, useNavigate } from 'react-router-dom';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurTypes } from '/src/types-contexte.tsx';
import { FournisseurSysteme } from '/src/systeme-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { Cadre } from '/src/Cadre.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import { useVueSurface } from '/src/cadre/surface.tsx';
import { useEtatDeVue, useQuitterSurface } from '/src/cadre/retour.ts';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';

window.rect = { x: 3, y: -4, largeur: 12, hauteur: 7 };
window.etatCourant = { selection: ['a', 'b'], panneau: { ouvert: true, onglet: 'notes' }, outil: 'mesure' };
window.appliques = [];

function Surface() {
  const { quitterSurface, ouvrirFiche } = useQuitterSurface();
  useVueSurface(() => window.rect);
  useEtatDeVue('la battle map', () => window.etatCourant, (e) => window.appliques.push(e));
  return h('div', { id: 'ecran' }, 'surface',
    h('button', { id: 'va-fiche', onClick: () => ouvrirFiche(5, { depuis: 'u1' }) }, 'fiche'),
    h('button', { id: 'va-ailleurs', onClick: () => quitterSurface('/univers/u1/doc') }, 'ailleurs'));
}
function CadreS() { return h(CadreSurface, { outil: 'cartes', modes: undefined, role: 'mj' }, h(Outlet)); }
function Doc() {
  const navigate = useNavigate();
  return h('div', { id: 'ecran' }, 'document', h('button', { id: 'lien', onClick: () => navigate('/univers/u1/doc2') }, 'lien'));
}
const routeur = createBrowserRouter([
  { element: h(FournisseurCadre, null, h(FournisseurTypes, null, h(FournisseurSysteme, null, h(FournisseurToasts, null, h(Outlet))))),
    children: [
      { element: h(CadreS), children: [{ path: '/univers/u1/surface', element: h(Surface) }] },
      { element: h(Cadre), children: [
        { path: '/univers/u1/fiche/:fid', element: h(Doc) },
        { path: '/univers/u1/doc', element: h(Doc) },
        { path: '/univers/u1/doc2', element: h(Doc) },
      ] },
    ] },
]);
createRoot(document.getElementById('racine')).render(h(RouterProvider, { router: routeur }));
`;

let vite: ViteDevServer;
// Own dependency cache: the default node_modules/.vite is rewritten by every other Vite server of the suite.
let cacheDir = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

async function page(chemin: string, largeur = 1280): Promise<Any> {
  const p = await browser.newPage({ viewport: { width: largeur, height: 800 } });
  await servir(p);
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}/vide.html`);
  await p.goto(`${base}${chemin}`);
  await p.waitForSelector('#ecran');
  return p;
}
async function servir(p: Any): Promise<void> {
  await p.route('**/api/**', (r: Any) => {
    const u = new URL(r.request().url()).pathname;
    const univers = { id: 1, cle: 'u1', nom: 'Univers 1', description: '', role: 'mj' };
    const corps = u.endsWith('/api/moi') ? { username: 'a', groups: [], limites: { contenuSection: 1 } } : u === '/api/univers' ? [univers] : u === '/api/univers/u1' ? univers : [];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corps) });
  });
}
const retour = (p: Any) => p.locator('button.retour-surface');

describe('« Retour à … » de la barre documents (composant, routeur réel, DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cacheDir = mkdtempSync(join(tmpdir(), 'kanevas-vite-retour-barre-'));
    vite = await createServer({
      cacheDir,
      configFile: false,
      root: `${import.meta.dirname}/../..`,
      plugins: [
        react(),
        {
          name: 'essai-retour',
          resolveId: (id) => (id === '/essai-retour.tsx' ? '\0essai-retour.tsx' : null),
          load: (id) => (id === '\0essai-retour.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              const url = (req.url ?? '').split('?')[0]!;
              if (url === '/vide.html') return void (res.setHeader('content-type', 'text/html'), res.end('<!doctype html><title>vide</title>'));
              if (!url.startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-retour.tsx"></script></body></html>'));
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

  test('sans state.retour : pas de bouton « Retour à … » dans la barre documents', async () => {
    const p = await page('/univers/u1/doc');
    await p.waitForSelector('header.haute-doc');
    assert.equal(await retour(p).count(), 0);
    await p.close();
  });

  test('ouvrirFiche : state.retour et state.vue/etat sous history.state.usr, « Retour à la battle map » avant la recherche', async () => {
    const p = await page('/univers/u1/surface');
    const cleSurface = await p.evaluate('history.state.key');
    await p.click('#va-fiche');
    await p.waitForFunction("location.pathname === '/univers/u1/fiche/5'");
    const usr = await p.evaluate('history.state.usr');
    assert.equal(usr.retour.adresse, '/univers/u1/surface');
    assert.equal(usr.retour.libelle, 'la battle map');
    assert.equal(typeof usr.retour.cle, 'string');
    assert.equal(await p.evaluate('history.state.vue ?? null'), null, 'rien à la racine de history.state');
    assert.equal(await p.evaluate('history.state.etat ?? null'), null);
    // the entry left was rewritten: its own state carries vue and etat
    await p.goBack();
    await p.waitForFunction("location.pathname === '/univers/u1/surface'");
    const surf = await p.evaluate('history.state');
    assert.deepEqual(surf.usr.vue, { x: 3, y: -4, largeur: 12, hauteur: 7 });
    assert.deepEqual(surf.usr.etat, { selection: ['a', 'b'], panneau: { ouvert: true, onglet: 'notes' }, outil: 'mesure' });
    assert.equal(surf.vue, undefined);
    assert.equal(usr.retour.cle, surf.key, 'la clé du retour est celle de l’entrée quittée après le replace');
    assert.notEqual(surf.key, cleSurface, 'un replace change la clé');
    await p.goForward();
    await p.waitForSelector('button.retour-surface');
    assert.equal(await retour(p).getAttribute('aria-label'), 'Retour à la battle map');
    // before the search button
    const ordre = await p.evaluate("[...document.querySelector('header.haute-doc').children].map((e) => e.className)");
    const iR = ordre.findIndex((c: string) => c.includes('retour-surface'));
    const iS = ordre.findIndex((c: string) => c.includes('recherche-haute'));
    assert.ok(iR >= 0 && iS > iR, JSON.stringify(ordre));
    await p.close();
  });

  test('« Retour à … » : -1 (une seule entrée de plus), la surface retrouve vue et état appliqués', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    const longueur = await p.evaluate('history.length');
    await retour(p).click();
    await p.waitForFunction("location.pathname === '/univers/u1/surface'");
    assert.equal(await p.evaluate('history.length'), longueur, 'navigate(-1) ne pousse rien');
    await p.waitForFunction('window.appliques.length > 0');
    assert.deepEqual(await p.evaluate('window.appliques[0]'), { selection: ['a', 'b'], panneau: { ouvert: true, onglet: 'notes' }, outil: 'mesure' });
    await p.close();
  });

  test('quitterSurface vers un document, puis un lien suivi dans ce document : la page suivante n’a pas de retour', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-ailleurs');
    await p.waitForSelector('button.retour-surface');
    await p.click('#lien');
    await p.waitForFunction("location.pathname === '/univers/u1/doc2'");
    // the pushState precedes React's render: wait for the bar of the new entry before counting
    await p.waitForSelector('button.retour-surface', { state: 'detached' });
    assert.equal(await retour(p).count(), 0, 'un lien suivi dans E-9 ne crée pas de retour');
    await p.close();
  });

  test('ouverture dans un nouvel onglet / rechargement d’une entrée seule : « Retour » va à l’adresse de la surface', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    const url = p.url();
    const etat = await p.evaluate('JSON.stringify(history.state.usr.retour)');
    // a new tab: same session copies are NOT shared (sessionStorage is per tab), history is empty
    const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await servir(p2);
    await p2.goto(`${base}/vide.html`);
    await p2.goto(url);
    await p2.evaluate(`history.replaceState({ usr: { retour: ${etat} }, key: 'neuf', idx: 0 }, '')`);
    await p2.reload();
    await p2.waitForSelector('#ecran');
    await p2.waitForSelector('button.retour-surface');
    await p2.click('button.retour-surface');
    await p2.waitForFunction("location.pathname === '/univers/u1/surface'");
    await p2.close();
    await p.close();
  });

  test('rechargement tôt après l’ouverture (history.state revenu à {idx: 0}, même sessionStorage) : « Retour à la battle map » reste, et ramène à la surface', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    // the reload comes before the entry's state is written: the browser gives back a bare {idx: 0}
    await p.evaluate("history.replaceState({ key: 'neuf', idx: 0 }, '')");
    await p.reload();
    await p.waitForSelector('#ecran');
    assert.equal(await p.evaluate('history.state.usr?.retour ?? null'), null, 'le retour n’est plus dans history.state');
    await p.waitForSelector('button.retour-surface');
    assert.equal(await retour(p).getAttribute('aria-label'), 'Retour à la battle map');
    await retour(p).click();
    await p.waitForFunction("location.pathname === '/univers/u1/surface'");
    await p.close();
  });

  test('retour attendu pour une autre destination : pas de « Retour à … » fantôme sur un autre chemin rechargé', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    // the last exit was for /fiche/5: another path loaded with no state has no return
    await p.goto(`${base}/univers/u1/doc`);
    await p.waitForSelector('header.haute-doc');
    assert.equal(await retour(p).count(), 0, 'le retour attendu est gardé par chemin de destination');
    await p.close();
  });

  test('rechargement simulé : sessionStorage gardé, history.state vidé → vueInitiale() relit le rectangle', async () => {
    const p = await page('/univers/u1/surface');
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    await p.goBack();
    await p.waitForFunction("location.pathname === '/univers/u1/surface'");
    const cle = await p.evaluate('history.state.key');
    const copie = await p.evaluate(`sessionStorage.getItem('kanevas:vue:' + history.state.key)`);
    assert.ok(copie, 'copie sous kanevas:vue:<clé de l’entrée>');
    const parsed = JSON.parse(copie);
    assert.deepEqual(parsed.vue, { x: 3, y: -4, largeur: 12, hauteur: 7 });
    assert.deepEqual(parsed.etat.selection, ['a', 'b']);
    // history.state emptied but for the key
    await p.evaluate(`history.replaceState({ key: ${JSON.stringify(cle)}, idx: history.state.idx }, '')`);
    const mod = await p.evaluate(`import('/src/cadre/etat-de-vue.ts').then((m) => m.vueInitiale())`);
    assert.deepEqual(mod, { x: 3, y: -4, largeur: 12, hauteur: 7 });
    await p.close();
  });

  test('390 px : « Retour » seul visible, aria-label entier, pas le nom de l’outil ; 1280 px : le libellé entier', async () => {
    const p = await page('/univers/u1/surface', 390);
    await p.click('#va-fiche');
    await p.waitForSelector('button.retour-surface');
    assert.equal(await retour(p).getAttribute('aria-label'), 'Retour à la battle map');
    assert.equal(await retour(p).innerText(), 'Retour');
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE + '-390.png' });
    await p.setViewportSize({ width: 1280, height: 800 });
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE + '-1280.png' });
    assert.equal(await retour(p).innerText(), 'Retour à la battle map');
    await p.close();
  });

  test('fonctions de retour.ts : choix -1 ou adresse, lecture d’un retour, d’un etat, application après lecture', async () => {
    const p = await page('/univers/u1/doc');
    const r = await p.evaluate(`import('/src/cadre/retour.ts').then((m) => {
      const retour = { adresse: '/univers/u1/surface', libelle: 'la battle map', cle: 'K' };
      return {
        arriere: m.choisirRetour(retour, 3, 2),
        nouvelOnglet: m.choisirRetour(retour, 0, undefined),
        seule: m.choisirRetour(retour, 0, 0),
        sansCopie: m.choisirRetour(retour, 5, undefined),
        avance: m.choisirRetour(retour, 5, 2),
        memeIdx: m.choisirRetour(retour, 2, 2),
        retourOk: m.retourDeLocation({ retour }),
        retourSans: m.retourDeLocation({}),
        retourNul: m.retourDeLocation(null),
        retourIncomplet: m.retourDeLocation({ retour: { adresse: '/x', libelle: 'y' } }),
        etat: m.lireEtatVue({ selection: ['a', 3, null], titre: 'Aldric', panneau: { ouvert: 'oui' }, outil: 4 }),
        etatTexte: m.lireEtatVue({ titre: 'Aldric', texte: 'secret' }),
        etatNul: m.lireEtatVue('x'),
        etatComplet: m.lireEtatVue({ selection: ['1'], panneau: { ouvert: true, onglet: 'n' }, outil: 'mesure' }),
        appliquer: m.appliquerApresLecture({ selection: ['1', 'gone', '3'], outil: 'mesure', panneau: { ouvert: true } }, new Set(['1', '3', '9'])),
        appliquerVide: m.appliquerApresLecture({ selection: ['x'] }, new Set()),
        appliquerSansSelection: m.appliquerApresLecture({ outil: 'm' }, new Set()),
      };
    })`);
    const adresse = { type: 'adresse', adresse: '/univers/u1/surface' };
    assert.deepEqual(r.arriere, { type: 'arriere' });
    for (const k of ['nouvelOnglet', 'seule', 'sansCopie', 'avance', 'memeIdx']) assert.deepEqual(r[k], adresse, k);
    assert.deepEqual(r.retourOk, { adresse: '/univers/u1/surface', libelle: 'la battle map', cle: 'K' });
    assert.equal(r.retourSans, null);
    assert.equal(r.retourNul, null);
    assert.equal(r.retourIncomplet, null);
    assert.deepEqual(r.etat, { selection: ['a'] });
    assert.deepEqual(r.etatTexte, {});
    assert.equal(r.etatNul, null);
    assert.deepEqual(r.etatComplet, { selection: ['1'], panneau: { ouvert: true, onglet: 'n' }, outil: 'mesure' });
    assert.deepEqual(r.appliquer, { selection: ['1', '3'], outil: 'mesure', panneau: { ouvert: true } });
    assert.deepEqual(r.appliquerVide, { selection: [] });
    assert.deepEqual(r.appliquerSansSelection, { outil: 'm' });
    await p.close();
  });

  test('`EtatVue.modeJoueur` (AD-cartes-rendu-6) : un booléen est gardé, tout autre type est écarté, et rien que des clés', async () => {
    const p = await page('/univers/u1/doc');
    const r = await p.evaluate(`import('/src/cadre/retour.ts').then((m) => [
      m.lireEtatVue({ selection: ['corps:p0'], modeJoueur: true }),
      m.lireEtatVue({ modeJoueur: false }),
      m.lireEtatVue({ modeJoueur: 'oui', titre: 'Secret', panneau: { ouvert: true, texte: 'Secret' } }),
    ])`);
    assert.deepEqual(r, [{ selection: ['corps:p0'], modeJoueur: true }, { modeJoueur: false }, { panneau: { ouvert: true } }]);
    await p.close();
  });

  test('aucune erreur de page', () => {
    assert.deepEqual(erreurs, []);
  });
});
