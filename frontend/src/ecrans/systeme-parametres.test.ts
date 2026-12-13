// kanevas-espace-systeme-barre-ecrans-reglages: the « Types de fiche » block of the Paramètres page of a system, in a real DOM.
// A change of the activated types must call `recharger` of the shared system provider (so the bar follows), once the server
// has accepted it and only then. The repo has no DOM environment: the real block is mounted by Vite in Chromium (Playwright
// of the image), `fetch` is faked. Without Playwright or its Chromium the file is skipped; the full suite plays it.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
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
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { BlocsParametres } from '/src/ecrans/systeme-parametres.tsx';
import { EnteteSysteme } from '/src/ecrans/systeme/entete.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
window.recharges = 0;
window.puts = [];
window.reponsePut = 204;
window.fetch = async (url, init) => {
  const methode = (init && init.method) || 'GET';
  if (methode === 'PUT') {
    window.puts.push(url);
    return new Response(window.reponsePut === 204 ? null : '{}', { status: window.reponsePut, headers: { 'content-type': 'application/json' } });
  }
  return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
};
const mots = (type, singulier) => ({ type, singulier, pluriel: singulier + 's', icone: 'file' });
const systeme = (peutEcrire) => ({
  id: 7, nom: 'Zeta', nbUnivers: 2, peutEcrire, mesUnivers: [], fiches: [],
  types: [{ type: 'personnage', active: true }, { type: 'lieu', active: false }],
  mots: [mots('personnage', 'Personnage'), mots('lieu', 'Lieu')],
});
for (const [id, ecrit] of [['racine', true], ['lecture', false]]) {
  createRoot(document.getElementById(id)).render(
    h(MemoryRouter, null, h(FournisseurToasts, null, h(BlocsParametres, { systeme: systeme(ecrit), mode: null, recharger: () => { window.recharges += 1; } }))),
  );
}
const sys = systeme(false);
createRoot(document.getElementById('entete-avec')).render(h(MemoryRouter, null, h(EnteteSysteme, { systeme: sys })));
createRoot(document.getElementById('entete-sans')).render(h(MemoryRouter, null, h(EnteteSysteme, { systeme: sys, sansLectureSeule: true })));
window.pret = true;
`;

let vite: ViteDevServer;
let url = '';
let browser: Any;

const DELAI_PAGE = 30000;

async function page(): Promise<Any> {
  const p = await browser.newPage();
  await p.goto(url, { timeout: DELAI_PAGE });
  await p.waitForFunction('window.pret === true', null, { timeout: DELAI_PAGE });
  await p.locator('#racine').getByRole('switch').first().waitFor({ state: 'visible', timeout: DELAI_PAGE });
  return p;
}

describe('Paramètres d’un système : bloc « Types de fiche » (composant, DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    vite = await createServer({
      configFile: false,
      root: `${import.meta.dirname}/../..`,
      plugins: [
        react(),
        {
          name: 'essai-parametres',
          resolveId: (id) => (id === '/essai-parametres.tsx' ? '\0essai-parametres.tsx' : null),
          load: (id) => (id === '\0essai-parametres.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (req.url !== '/essai.html') return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><div id="lecture"></div><div id="entete-avec"></div><div id="entete-sans"></div><script type="module" src="/@id/__x00__essai-parametres.tsx"></script></body></html>'));
            });
          },
        },
      ],
      server: { port: 0, host: '127.0.0.1' },
      logLevel: 'silent',
    });
    await vite.listen();
    url = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}/essai.html`;
    browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
    // Warm-up: let Vite optimise its dependencies and transform the modules before the first test.
    const chauffe = await browser.newPage();
    try {
      await chauffe.goto(url, { timeout: 60000 });
      await chauffe.waitForFunction('window.pret === true', null, { timeout: 60000 });
      await chauffe.locator('#racine').getByRole('switch').first().waitFor({ state: 'visible', timeout: 60000 });
    } finally {
      await chauffe.close();
    }
  }, { timeout: 240000 });
  after(async () => {
    await browser?.close();
    await vite?.close();
  });

  test('activer un type enregistre, puis appelle recharger du fournisseur (une fois)', { timeout: 45000 }, async () => {
    const p = await page();
    const lieu = p.locator('#racine').getByRole('switch', { name: /Lieu/ });
    assert.equal(await lieu.getAttribute('aria-checked'), 'false');
    await lieu.click();
    await p.waitForFunction('window.puts.length === 1');
    await p.waitForFunction('window.recharges === 1', null, { timeout: 30000 });
    assert.deepEqual(await p.evaluate('window.puts'), ['/api/systemes/7/types/lieu']);
    await p.close();
  });

  test('désactiver un type appelle aussi recharger', { timeout: 45000 }, async () => {
    const p = await page();
    await p.locator('#racine').getByRole('switch', { name: /Personnage/ }).click();
    await p.waitForFunction('window.recharges === 1', null, { timeout: 5000 });
    await p.close();
  });

  test('un refus du serveur n’appelle pas recharger : l’interrupteur revient', { timeout: 45000 }, async () => {
    const p = await page();
    await p.evaluate('window.reponsePut = 500');
    const lieu = p.locator('#racine').getByRole('switch', { name: /Lieu/ });
    await lieu.click();
    await p.waitForFunction('window.puts.length === 1');
    await p.getByText('L’action n’a pas abouti. Réessayez.').first().waitFor();
    assert.equal(await p.evaluate('window.recharges'), 0);
    assert.equal(await lieu.getAttribute('aria-checked'), 'false');
    await p.close();
  });

  test('Paramètres : le bloc des types est titré « Types de fiche » ; sans univers rattaché, ni « Outils » ni « Responsable »', { timeout: 45000 }, async () => {
    const p = await page();
    const r = p.locator('#racine');
    await r.getByRole('heading', { name: 'Types de fiche', level: 2 }).waitFor();
    assert.equal(await r.getByRole('heading', { name: 'Outils' }).count(), 0);
    assert.equal(await r.getByText('Transférer la responsabilité').count(), 0);
    await p.close();
  });

  test('l’en-tête : « Lecture seule » pour un lecteur, absente quand la page la déclare contradictoire (Membres)', { timeout: 45000 }, async () => {
    const p = await page();
    assert.equal(await p.locator('#entete-avec').getByText('Lecture seule').count(), 1);
    assert.equal(await p.locator('#entete-sans').getByText('Lecture seule').count(), 0);
    await p.locator('#entete-sans').getByText('Référentiel commun · utilisé par 2 univers').waitFor();
    await p.close();
  });

  test('un lecteur : interrupteurs désactivés, aucun envoi, recharger jamais appelé', { timeout: 45000 }, async () => {
    const p = await page();
    const sw = p.locator('#lecture').getByRole('switch');
    assert.equal(await sw.count(), 2);
    for (const s of (await sw.all()) as Any[]) assert.ok((await s.isDisabled()) || (await s.getAttribute('aria-disabled')) === 'true');
    await sw.first().click({ force: true }).catch(() => {});
    assert.equal(await p.evaluate('window.puts.length'), 0);
    assert.equal(await p.evaluate('window.recharges'), 0);
    await p.close();
  });
});
