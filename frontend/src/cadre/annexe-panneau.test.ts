// Review tests of kanevas-navigation-univers-annexe-panneau (E-43): the real CadreSurface frame with its AnnexeFournisseur, the
// real PanneauAnnexe and the real `lire` (fetch), in Chromium of Playwright (skipped without it). The API is intercepted, no server.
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
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Outlet, useLocation } from 'react-router-dom';
import { FournisseurCadre, useVue } from '/src/cadre-contexte.tsx';
import { FournisseurTypes } from '/src/types-contexte.tsx';
import { FournisseurSysteme } from '/src/systeme-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import { useAnnexe } from '/src/cadre/annexe.tsx';
import { PanneauSurface } from '/src/cadre/surface.tsx';
import { BarreElement } from '/src/ui/barre-element.tsx';
import { Bouton } from '/src/ui/composants.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';

const role = new URLSearchParams(location.search).get('role') ?? 'mj';
function Surface() {
  const annexe = useAnnexe();
  const vue = useVue();
  window.annexe = annexe;
  window.setMode = vue.setMode;
  const { pathname } = useLocation();
  return h('div', { id: 'ecran' }, 'surface ' + pathname,
    new URLSearchParams(location.search).get('barre') ? h(PanneauSurface, { cote: 'bas', etiquette: 'Élément' },
      h(BarreElement, { nom: 'Garde du port', type: 'PNJ', onFiche: () => {}, action: new URLSearchParams(location.search).get('barre') === 'action' ? h(Bouton, { petit: true, variante: 'danger' }, 'Retirer de la carte') : undefined })) : null,
    h('button', { id: 'ouvre', onClick: (e) => annexe.ouvrir(5, e.currentTarget) }, 'ouvrir'));
}
function Cadre() { return h(CadreSurface, { outil: 'cartes', modes: undefined, role }, h(Outlet)); }
function Ailleurs() { return h('div', { id: 'ailleurs' }, 'ailleurs'); }
const routeur = createBrowserRouter([
  { element: h(FournisseurCadre, null, h(FournisseurTypes, null, h(FournisseurSysteme, null, h(FournisseurToasts, null, h(Outlet))))),
    children: [
      { element: h(Cadre), children: [{ path: '/univers/u1/surface', element: h(Surface) }] },
      { path: '/univers/u1/*', element: h(Ailleurs) },
    ] },
]);
createRoot(document.getElementById('racine')).render(h(RouterProvider, { router: routeur }));
`;

let vite: ViteDevServer;
// Own dependency cache: the default node_modules/.vite is rewritten by every other Vite server of the suite.
let cacheDir = '';
let base = '';
let browser: Any;

interface Reponse { status: number; corps?: unknown; abort?: boolean; delai?: number }
const section = (id: number, titre: string, html: string, audience?: Record<string, unknown>) => ({ id, titre, ordre: id, html, version: 1, modifieLe: '2026-01-01', peutEcrire: false, ...(audience ? { audience } : {}) });
const AUD_MJ = { joueursLisent: false, joueursEcrivent: false, auteurId: null, auteurLit: false, auteurEcrit: false };
const AUD_LUE = { ...AUD_MJ, joueursLisent: true };
const fiche = (id: number, titre: string, sections: unknown[]) => ({ id, titre, type: 'pnj', sousType: null, sections, ancetres: [] });

async function page(role: string, reponses: Record<string, Reponse | Reponse[]>, largeur = 1280): Promise<{ p: Any; lus: string[] }> {
  const p = await browser.newPage({ viewport: { width: largeur, height: 800 } });
  const lus: string[] = [];
  const file = new Map<string, number>();
  await p.route('**/api/**', (r: Any) => {
    const u = new URL(r.request().url());
    const cle = u.pathname + u.search;
    if (/\/fiches\/\d+/.test(u.pathname)) {
      lus.push(cle);
      const rep = reponses[cle];
      if (!rep) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"erreur":"Introuvable."}' });
      const i = file.get(cle) ?? 0;
      file.set(cle, i + 1);
      const un = Array.isArray(rep) ? rep[Math.min(i, rep.length - 1)]! : rep;
      if (un.abort) return r.abort('failed');
      const envoyer = () => r.fulfill({ status: un.status, contentType: 'application/json', body: JSON.stringify(un.corps ?? {}) });
      return un.delai ? setTimeout(envoyer, un.delai) : envoyer();
    }
    const univers = { id: 1, cle: 'u1', nom: 'Univers 1', description: '', role };
    const corps = u.pathname.endsWith('/api/moi') ? { username: 'a', groups: [], limites: { contenuSection: 1 } } : u.pathname === '/api/univers' ? [univers] : u.pathname === '/api/univers/u1' ? univers : [];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corps) });
  });
  await p.goto(`${base}/vide.html`);
  await p.goto(`${base}/univers/u1/surface?role=${role}`);
  await p.waitForSelector('#ecran');
  return { p, lus };
}
// State wait, no fixed delay: frames pass until the condition holds (the test timeout bounds it), then the panel is no longer loading.
const jusqua = async (p: Any, cond: () => boolean) => {
  while (!cond()) await p.evaluate('new Promise((r) => requestAnimationFrame(() => r(0)))');
};
const stable = async (p: Any) => {
  await p.waitForFunction(() => !document.querySelector('aside.panneau-annexe[aria-busy]'));
  await p.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))');
};
const panneau = (p: Any) => p.locator('aside.panneau-annexe');
const ouvrir = async (p: Any) => {
  await p.click('#ouvre');
  await panneau(p).waitFor();
};
const URL_E9 = '/api/univers/u1/fiches/5';

describe('E-43 PanneauAnnexe dans le cadre surface (composant, DOM réel)', { ...opts, timeout: 240000 }, () => {
  before(async () => {
    if (!pw) return;
    cacheDir = mkdtempSync(join(tmpdir(), 'kanevas-vite-annexe-panneau-'));
    vite = await createServer({
      cacheDir,
      configFile: false,
      root: `${import.meta.dirname}/../..`,
      plugins: [
        react(),
        {
          name: 'essai-annexe',
          resolveId: (id) => (id === '/essai-annexe.tsx' ? '\0essai-annexe.tsx' : null),
          load: (id) => (id === '\0essai-annexe.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              const url = (req.url ?? '').split('?')[0]!;
              if (url === '/vide.html') return void (res.setHeader('content-type', 'text/html'), res.end('<!doctype html><title>vide</title>'));
              if (!url.startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-annexe.tsx"></script></body></html>'));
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

  test('URL lue : celle d’E-9 pour le MJ, ?mode=joueur pour le MJ en Mode Joueur, rien pour la joueuse', async () => {
    const f = fiche(5, 'Maître Aldric', [section(1, 'Apparence', '<p>Grand</p>', AUD_LUE)]);
    const mj = await page('mj', { [URL_E9]: { status: 200, corps: f }, [URL_E9 + '?mode=joueur']: { status: 200, corps: f } });
    await ouvrir(mj.p);
    await panneau(mj.p).getByText('Grand').waitFor();
    assert.deepEqual(mj.lus, [URL_E9]);
    // the GM switches to Player mode: the sheet is read again, with the parameter
    await mj.p.evaluate("window.setMode('joueur')");
    await jusqua(mj.p, () => mj.lus.length >= 2);
    assert.deepEqual(mj.lus, [URL_E9, URL_E9 + '?mode=joueur']);
    await mj.p.close();

    const joueuse = await page('joueur', { [URL_E9]: { status: 200, corps: f }, [URL_E9 + '?mode=joueur']: { status: 500 } });
    await ouvrir(joueuse.p);
    await panneau(joueuse.p).getByText('Grand').waitFor();
    assert.deepEqual(joueuse.lus, [URL_E9]);
    await joueuse.p.close();
  });

  test('aucun bloc MJ rendu quand le serveur n’en donne pas ; « MJ seul » seulement pour le MJ sur une section fermée', async () => {
    const f = fiche(5, 'Aldric', [section(1, 'Ouverte', '<p>public</p>', AUD_LUE), section(2, 'Secrète', '<p>cachée</p>', AUD_MJ)]);
    const mj = await page('mj', { [URL_E9]: { status: 200, corps: f } });
    await ouvrir(mj.p);
    await panneau(mj.p).getByText('cachée').waitFor();
    assert.equal(await panneau(mj.p).getByText('MJ seul').count(), 1);
    await mj.p.close();
    // a player's body: sections without audience, the server gave no GM block
    const g = fiche(5, 'Aldric', [section(1, 'Ouverte', '<p>public</p>')]);
    const j = await page('joueur', { [URL_E9]: { status: 200, corps: g } });
    await ouvrir(j.p);
    await panneau(j.p).getByText('public').waitFor();
    assert.equal(await panneau(j.p).getByText('MJ seul').count(), 0);
    assert.equal(await panneau(j.p).getByRole('button', { name: /modifier|enregistrer|ajouter|supprimer/i }).count(), 0);
    await j.p.close();
  });

  test('chargement : squelette puis fiche ; région complementary « Fiche : <titre> », focus sur le titre', async () => {
    const f = fiche(5, 'Aldric', [section(1, 'S', '<p>corps</p>', AUD_LUE)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: f, delai: 600 } });
    await p.click('#ouvre');
    await panneau(p).waitFor();
    assert.ok((await panneau(p).locator('.squelette').count()) >= 4, 'un titre et trois lignes');
    assert.equal(await panneau(p).getAttribute('aria-label'), 'Fiche : Fiche');
    await panneau(p).getByText('corps').waitFor();
    assert.equal(await panneau(p).getAttribute('aria-label'), 'Fiche : Aldric');
    assert.equal(await p.evaluate("document.activeElement?.tagName + ':' + document.activeElement?.textContent"), 'H2:Aldric');
    assert.equal(await p.locator('aside.panneau-annexe[aria-modal]').count(), 0, 'pas modale');
    await p.close();
  });

  test('erreur : « Impossible de charger la fiche. » et « Réessayer » relit', async () => {
    const f = fiche(5, 'Aldric', [section(1, 'S', '<p>revenu</p>', AUD_LUE)]);
    const { p, lus } = await page('mj', { [URL_E9]: [{ status: 500 }, { status: 200, corps: f }] });
    await ouvrir(p);
    await panneau(p).getByText('Impossible de charger la fiche.').waitFor();
    await panneau(p).getByRole('button', { name: 'Réessayer' }).click();
    await panneau(p).getByText('revenu').waitFor();
    assert.equal(lus.length, 2);
    await p.close();
  });

  test('404 et 403 : « Introuvable. » seul, titre « Fiche », pas de section', async () => {
    for (const statut of [404, 403]) {
      const { p } = await page('mj', { [URL_E9]: { status: statut } });
      await ouvrir(p);
      await panneau(p).getByText('Introuvable.').waitFor();
      assert.equal(await panneau(p).locator('.annexe-titre').textContent(), 'Fiche');
      assert.equal(await panneau(p).locator('.annexe-section').count(), 0);
      await p.close();
    }
  });

  test('Mode Joueur : 404 puis relecture MJ → « Aucune section n’est visible des joueurs. », sans section', async () => {
    const f = fiche(5, 'Aldric', [section(1, 'Secrète', '<p>SECRET</p>', AUD_MJ)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: f }, [URL_E9 + '?mode=joueur']: { status: 404 } });
    await ouvrir(p);
    await panneau(p).getByText('SECRET').waitFor();
    await p.evaluate("window.setMode('joueur')");
    await panneau(p).getByText('Aucune section n’est visible des joueurs.').waitFor();
    assert.equal(await panneau(p).getByText('SECRET').count(), 0);
    assert.equal(await panneau(p).getByText('MJ seul').count(), 0);
    await p.close();
  });

  test('perte de connexion (statut 0) pendant une relecture : la fiche affichée reste', async () => {
    const f = fiche(5, 'Aldric', [section(1, 'S', '<p>reste</p>', AUD_LUE)]);
    const { p, lus } = await page('mj', { [URL_E9]: { status: 200, corps: f }, [URL_E9 + '?mode=joueur']: { status: 0, abort: true } });
    await ouvrir(p);
    await panneau(p).getByText('reste').waitFor();
    await p.evaluate("window.setMode('joueur')");
    await jusqua(p, () => lus.length >= 2);
    await stable(p);
    await panneau(p).getByText('reste').waitFor();
    assert.equal(await panneau(p).getByText('Impossible de charger la fiche.').count(), 0);
    await p.close();
  });

  test('connexion perdue au Mode Joueur : le contenu MJ ne reste pas affiché sous le Mode Joueur', async () => {
    // Exclusion : en Mode Joueur le panneau ne montre aucune section réservée au MJ, même si la relecture échoue.
    const f = fiche(5, 'Aldric', [section(1, 'Secrète', '<p>SECRET-MJ</p>', AUD_MJ)]);
    const { p, lus } = await page('mj', { [URL_E9]: { status: 200, corps: f }, [URL_E9 + '?mode=joueur']: { status: 0, abort: true } });
    await ouvrir(p);
    await panneau(p).getByText('SECRET-MJ').waitFor();
    await p.evaluate("window.setMode('joueur')");
    await jusqua(p, () => lus.length >= 2);
    await stable(p);
    assert.equal(await panneau(p).getByText('SECRET-MJ').count(), 0);
    await p.close();
  });

  test('un lien de fiche empile, la flèche dépile ; un lien d’outil sort ; externe en onglet ; modificateur jamais pris', async () => {
    const a = fiche(5, 'Aldric', [section(1, 'S', '<p><a href="/univers/u1/fiche/6">Vers B</a> <a href="/univers/u1/ailleurs">Outil</a> <a href="https://exemple.org/x">Dehors</a></p>', AUD_LUE)]);
    const b = fiche(6, 'Brenn', [section(1, 'S', '<p>chez Brenn</p>', AUD_LUE)]);
    const { p, lus } = await page('mj', { [URL_E9]: { status: 200, corps: a }, '/api/univers/u1/fiches/6': { status: 200, corps: b } });
    await ouvrir(p);
    await panneau(p).getByText('Vers B').waitFor();
    assert.equal(await panneau(p).getByRole('button', { name: 'Retour à la fiche précédente' }).count(), 0, 'pile d’une fiche : pas de flèche');
    const externe = panneau(p).getByText('Dehors');
    assert.equal(await externe.getAttribute('target'), '_blank');
    assert.equal(await externe.getAttribute('rel'), 'noopener');
    // modifier click: not taken by the panel
    await panneau(p).getByText('Vers B').click({ modifiers: ['Shift'], noWaitAfter: true }).catch(() => undefined);
    await stable(p);
    assert.deepEqual(lus, [URL_E9], 'un clic avec modificateur n’empile pas');
    await p.goto(`${base}/univers/u1/surface?role=mj`);
    await p.waitForSelector('#ecran');
    await ouvrir(p);
    await panneau(p).getByText('Vers B').click();
    await panneau(p).getByText('chez Brenn').waitFor();
    assert.equal(await panneau(p).locator('.annexe-titre').textContent(), 'Brenn');
    assert.equal(new URL(p.url()).pathname, '/univers/u1/surface', 'la surface ne bouge pas');
    await panneau(p).getByRole('button', { name: 'Retour à la fiche précédente' }).click();
    await panneau(p).getByText('Vers B').waitFor();
    assert.equal(await panneau(p).locator('.annexe-titre').textContent(), 'Aldric');
    assert.equal(await panneau(p).getByRole('button', { name: 'Retour à la fiche précédente' }).count(), 0);
    await panneau(p).getByText('Outil').click();
    await p.waitForSelector('#ailleurs');
    assert.equal(new URL(p.url()).pathname, '/univers/u1/ailleurs');
    await p.close();
  });

  test('un lien qui nomme l’univers par son id (adresse par clé) empile ; l’id d’un autre univers sort', async () => {
    const a = fiche(5, 'Aldric', [section(1, 'S', '<p><a href="/univers/1/fiche/6">Par id</a> <a href="/univers/2/fiche/6">Autre</a></p>', AUD_LUE)]);
    const b = fiche(6, 'Brenn', [section(1, 'S', '<p>chez Brenn</p>', AUD_LUE)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: a }, '/api/univers/u1/fiches/6': { status: 200, corps: b } });
    await ouvrir(p);
    await panneau(p).getByText('Par id').click();
    await panneau(p).getByText('chez Brenn').waitFor();
    assert.equal(await panneau(p).locator('.annexe-titre').textContent(), 'Brenn');
    assert.equal(new URL(p.url()).pathname, '/univers/u1/surface', 'la surface ne bouge pas');
    await panneau(p).getByRole('button', { name: 'Retour à la fiche précédente' }).click();
    await panneau(p).getByText('Autre').click();
    await p.waitForURL('**/univers/2/fiche/6');
    await p.close();
  });

  test('sous 760 px la barre d’élément fait la largeur de l’écran moins 2×12 px, avec ou sans action', async () => {
    for (const barre of ['seule', 'action']) {
      const { p } = await page('mj', {}, 390);
      await p.goto(`${base}/univers/u1/surface?role=mj&barre=${barre}`);
      await p.locator('.barre-element').waitFor();
      const boite = await p.locator('.barre-element').boundingBox();
      assert.equal(Math.round(boite.x), 12, barre);
      assert.equal(Math.round(boite.width), 366, barre);
      await p.close();
    }
  });

  test('la flèche dépile encore sur « Introuvable. » ; Escape ferme et rend le focus au bouton d’origine', async () => {
    const a = fiche(5, 'Aldric', [section(1, 'S', '<p><a href="/univers/u1/fiche/9">Mort</a></p>', AUD_LUE)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: a } });
    await ouvrir(p);
    await panneau(p).getByText('Mort').click();
    await panneau(p).getByText('Introuvable.').waitFor();
    await panneau(p).getByRole('button', { name: 'Retour à la fiche précédente' }).click();
    await panneau(p).getByText('Mort').waitFor();
    await p.keyboard.press('Escape');
    await panneau(p).waitFor({ state: 'detached' });
    assert.equal(await p.evaluate('document.activeElement?.id'), 'ouvre');
    await p.close();
  });

  test('« Ouvrir la fiche » mène à E-9 de la fiche lue ; à 390 px le panneau monte du bas', async () => {
    const a = fiche(5, 'Aldric', [section(1, 'S', '<p>x</p>', AUD_LUE)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: a } }, 390);
    await ouvrir(p);
    const r = await panneau(p).boundingBox();
    assert.ok(r.x <= 1 && r.width >= 388 && r.y + r.height >= 799 - 1, JSON.stringify(r));
    await panneau(p).getByRole('button', { name: 'Ouvrir la fiche' }).click();
    await p.waitForSelector('#ailleurs');
    assert.equal(new URL(p.url()).pathname, '/univers/u1/fiche/5');
    await p.close();
  });

  test('contenu long : le corps défile, la tête et le pied restent', async () => {
    const long = '<p>ligne</p>'.repeat(200);
    const a = fiche(5, 'Aldric', [section(1, 'S', long, AUD_LUE)]);
    const { p } = await page('mj', { [URL_E9]: { status: 200, corps: a } });
    await ouvrir(p);
    await panneau(p).getByText('ligne').first().waitFor();
    const avant = await panneau(p).getByRole('button', { name: 'Ouvrir la fiche' }).boundingBox();
    await p.evaluate("document.querySelector('.annexe-corps').scrollTop = 99999");
    const apres = await panneau(p).getByRole('button', { name: 'Ouvrir la fiche' }).boundingBox();
    assert.equal(avant.y, apres.y);
    assert.ok((await p.evaluate("document.querySelector('.annexe-corps').scrollTop")) > 0);
    assert.equal(await panneau(p).getByRole('button', { name: 'Fermer' }).isVisible(), true);
    await p.close();
  });
});
