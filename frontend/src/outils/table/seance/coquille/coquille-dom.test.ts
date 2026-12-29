// The shell of the game screen in the REAL surface frame, in a real DOM (Playwright's Chromium, as `cadre/modes-controle.test.ts`;
// without it the file is skipped). The example session is held by a fixed store; the API of the frame is intercepted, no server.
// What is tried: the measures of the reference tablet (1366 × 1024), the centre variant of the frame, the tab in the address,
// the panel over the centre only, the ONE series of commands, and that nothing of the variant stays once the screen left.
//
// Playwright is looked for in `HARNAIS_RACINES_PLAYWRIGHT` (colon-separated) when it is set, else where `modes-controle.test.ts` looks.
// `COQUILLE_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { CLE_SEANCE_EXEMPLE, UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';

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
const CAPTURES = process.env.COQUILLE_CAPTURES;

const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { Dices, Volume2 } from 'lucide-react';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';
import { MODES_SEANCE } from '/src/outils/table/seance/modes.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { useCoquille } from '/src/outils/table/seance/coquille/etat.ts';
import { rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { seanceDuPaquet } from '/src/outils/table/seance/coquille/acces-essai.ts';
import { FournisseurSeanceTenue, tenueFixe } from '/src/outils/table/seance/donnees/contexte.tsx';
import { PanneauTable, ToucheTable } from '/src/outils/table/seance/ui/index.ts';

const q = new URLSearchParams(window.__cfg || '');
const zone = (id) => async () => ({ default: () => h('div', { id }, id) });
function Des({ onFermer }) { return h(PanneauTable, { titre: 'Dés et journal', onFermer }, h('p', null, 'les dés')); }
function Sons({ onFermer }) { return h(PanneauTable, { titre: 'Sons', largeur: 420, place: 'droite', onFermer }, h('p', null, 'les sons')); }
function Scene() { const c = useCoquille(); return h(ToucheTable, { id: 'scene', variante: 'fantome', onClick: () => c.ouvrir('sons') }, 'où nous en sommes'); }
function Regie() { const c = useCoquille(); window.__coquille = c; return h('div', { id: 'regie', 'data-onglet': c.onglet, 'data-montrable': String(c.montrable) }, 'la colonne'); }
const plein = rassemblerCoquille({
  parties: [
    { onglet: 'notes', charger: zone('partie-notes') }, { onglet: 'combat', charger: zone('partie-combat') },
    { onglet: 'course', charger: zone('partie-course'), presente: (s) => s.preparation.elements.some((e) => e.genre === 'swn/course') },
  ],
  panneaux: [
    { cle: 'des-et-journal', charger: async () => ({ default: Des }), touche: { nom: 'Dés et journal', icone: Dices }, auMj: true },
    { cle: 'sons', charger: async () => ({ default: Sons }), touche: { nom: 'Sons', icone: Volume2 } },
  ],
  scene: async () => ({ default: Scene }), regie: async () => ({ default: Regie }),
}, []);
const registre = q.get('plein') ? plein : rassemblerCoquille({}, []);
const tenue = tenueFixe(q.get('echec') ? { etat: 'echec', code: q.get('echec') } : { etat: 'ouverte', ...seanceDuPaquet(window.__paquet) });

function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
      h(Route, { path: '/univers/:id/outils/table/seance/:cible', element: h('p', { id: 'preparer' }, 'préparer') }),
      h(Route, { path: '/univers/:id/outils/table/seance', element: h('p', { id: 'liste' }, 'les séances') }),
    )))))),
);
`;

let vite: ViteDevServer;
// Its own cache of dependencies: two servers that optimise into the same folder at the same time break each other's page.
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The game screen of the example session, on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(requete = '', config = 'plein=1', largeur = 1366, hauteur = 1024): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const u = r.request().url();
    const corps = u.includes('/api/moi')
      ? { username: 'antor', groups: [], limites: { contenuSection: 1 } }
      : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corps) });
  });
  await p.addInitScript(([c, paquet]: [string, unknown]) => {
    (window as Any).__cfg = c;
    (window as Any).__paquet = paquet;
  }, [config, SEANCE_EXEMPLE.paquet]);
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}/vide.html`);
  await p.goto(`${base}${JEU}${requete}`);
  await p.waitForSelector('.cadre-surface.avec-centre .centre-surface .ts-barre');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
/** The box of the first element a selector finds, in whole pixels where the layout gives whole pixels. */
const boite = (p: Any, selecteur: string): Promise<{ x: number; y: number; largeur: number; hauteur: number; droite: number; bas: number }> =>
  p.evaluate((s: string) => {
    const r = document.querySelector(s)!.getBoundingClientRect();
    return { x: r.left, y: r.top, largeur: r.width, hauteur: r.height, droite: r.right, bas: r.bottom };
  }, selecteur);
const onglet = (p: Any, nom: string) => p.getByRole('tab', { name: nom, exact: true });
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.screenshot({ path: join(CAPTURES, `${nom}.png`), animations: 'disabled' });
};

describe('La coquille de l’écran de jeu dans le vrai cadre surface (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-coquille-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-coquille',
          resolveId: (id) => (id === '/essai-coquille.tsx' ? '\0essai-coquille.tsx' : null),
          load: (id) => (id === '\0essai-coquille.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              const url = (req.url ?? '').split('?')[0]!;
              if (url === '/vide.html') return void (res.setHeader('content-type', 'text/html'), res.end('<!doctype html><title>vide</title>'));
              if (!url.startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-coquille.tsx"></script></body></html>'));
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

  test('les mesures de la tablette de référence : barre de 65 px, colonne de 344 px, centre de 1022 × 959', async () => {
    const p = await page('', '');
    assert.equal(await p.evaluate("matchMedia('(pointer: coarse)').matches"), true, 'the page is touched with a finger');
    assert.deepEqual(await boite(p, '.ts-coquille'), { x: 0, y: 0, largeur: 1366, hauteur: 1024, droite: 1366, bas: 1024 });
    const tete = await boite(p, '.ts-coquille-tete');
    assert.deepEqual([tete.y, tete.hauteur, tete.largeur], [0, 65, 1366]);
    // The hairline is the last pixel of the bar, across the whole width.
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.ts-coquille-tete')).borderBottomWidth"), '1px');
    const centre = await boite(p, '.ts-centre');
    assert.deepEqual([centre.x, centre.y, centre.largeur, centre.hauteur], [0, 65, 1022, 959]);
    const colonne = await boite(p, '.ts-colonne');
    assert.deepEqual([colonne.x, colonne.y, colonne.largeur, colonne.hauteur], [1022, 65, 344, 959]);
    // The row of the frame is the bar: same top, same height; the pill and the commands are centred in it.
    const rangee = await boite(p, '.centre-surface');
    assert.deepEqual([rangee.y, rangee.hauteur], [0, 65]);
    for (const piece of ['.pastille-cadre', '.commandes']) {
      const b = await boite(p, piece);
      assert.equal(b.hauteur, 54, piece);
      assert.equal(b.y + b.hauteur / 2, 32.5, piece);
    }
    // Empty of content: nothing in the centre, nothing in the column, which keeps the ground of a column.
    assert.equal(await p.evaluate("document.querySelector('.ts-partie').childElementCount + document.querySelector('.ts-colonne').childElementCount"), 0);
    assert.notEqual(await p.evaluate("getComputedStyle(document.querySelector('.ts-colonne')).backgroundImage"), 'none');
    await capturer(p, 'kanevas-coquille-vide');
    await fermerPage(p);
  });

  test('la variante de centre du cadre : la place existe entre la pastille et les commandes, la racine porte la palette de la table', async () => {
    const p = await page();
    assert.deepEqual(
      await p.evaluate("[...document.querySelector('.cadre-surface').children].map((e) => e.id || e.className.split(' ')[0])"),
      ['pastille-cadre', 'centre-surface', 'commandes', 'panneaux-surface', 'bandeaux-surface', 'surface', 'pied-cadre'],
    );
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface avec-centre ts-racine ts-coquille-cadre');
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.cadre-surface')).position"), 'fixed');
    // Dark whatever the reader's theme: the pill is drawn with the palette of the table, not with the light theme of the page.
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.cadre-surface')).colorScheme"), 'dark');
    assert.equal(
      await p.evaluate("getComputedStyle(document.querySelector('.pastille-cadre')).backgroundColor === getComputedStyle(document.querySelector('.ts-coquille')).getPropertyValue('--surface') || getComputedStyle(document.querySelector('.cadre-surface')).getPropertyValue('--surface') === getComputedStyle(document.querySelector('.ts-coquille')).getPropertyValue('--surface')"),
      true,
    );
    // Nothing overlaps in the row, six tabs included, and nothing of the bar is cut.
    const [pastille, rangee, commandes, barre, liste, gauche, droite] = await Promise.all(
      ['.pastille-cadre', '.centre-surface', '.commandes', '.ts-barre', '.ts-barre-onglets', '.ts-barre-gauche', '.ts-barre-droite'].map((s) => boite(p, s)),
    );
    assert.ok(pastille.droite <= rangee.x && rangee.droite <= commandes.x, 'pill, centre, commands side by side');
    assert.ok(commandes.droite <= 1366 && pastille.x >= 0);
    assert.deepEqual([barre.x, barre.largeur], [rangee.x, rangee.largeur]);
    assert.ok(gauche.droite <= liste.x && liste.droite <= droite.x, 'scene, tabs, keys side by side');
    assert.equal(await p.evaluate("document.querySelector('.ts-barre').scrollWidth <= document.querySelector('.ts-barre').clientWidth"), true);
    assert.deepEqual(await p.getByRole('tab').allTextContents(), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Course', 'Carte']);
    // Every target of the row is a target of a finger.
    const cibles: { nom: string; l: number; h: number }[] = await p.evaluate(
      "[...document.querySelectorAll('.pastille-cadre :is(button, a), .centre-surface :is(button, a), .commandes :is(button, a)')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { nom: e.getAttribute('aria-label') || e.textContent, l: r.width, h: r.height }; })",
    );
    assert.ok(cibles.length >= 12, `${cibles.length} targets`);
    for (const c of cibles) assert.ok(c.l >= 44 && c.h >= 44, `${c.nom}: ${c.l} × ${c.h}`);
    // A tab is as high as the bar; the one shown has its line of light at the foot, over the hairline.
    const notes = await boite(p, '[role=tab][aria-selected=true]');
    assert.deepEqual([notes.y, notes.hauteur], [0, 65]);
    assert.equal(await p.evaluate("getComputedStyle(document.querySelector('[role=tab][aria-selected=true]'), '::after').height"), '3px');
    assert.ok((await p.evaluate("parseFloat(getComputedStyle(document.querySelector('[role=tab][aria-selected=false]'), '::after').width)")) < 0.5, 'no line under a tab that is not shown');
    await capturer(p, 'kanevas-coquille-remplie');
    await fermerPage(p);
  });

  test('l’onglet suit ?onglet= : toucher un onglet remplace l’adresse, monte sa partie et démonte l’autre', async () => {
    const p = await page();
    await p.waitForSelector('#partie-notes');
    const longueur = await p.evaluate('history.length');
    await onglet(p, 'Combat').click();
    await p.waitForSelector('#seance-panneau-combat #partie-combat');
    assert.equal(await p.evaluate('location.search'), '?onglet=combat');
    assert.equal(await p.evaluate('history.length'), longueur, 'replace, never push');
    assert.equal(await p.locator('#partie-notes').count(), 0);
    assert.equal(await onglet(p, 'Combat').getAttribute('aria-selected'), 'true');
    assert.equal(await p.locator('[role=tabpanel]').getAttribute('aria-labelledby'), await onglet(p, 'Combat').getAttribute('id'));
    assert.equal(await p.locator('#regie').getAttribute('data-onglet'), 'combat');
    // The arrows move and select, as everywhere tabs are.
    await p.keyboard.press('ArrowRight');
    await p.waitForSelector('#seance-panneau-vaisseaux');
    assert.equal(await p.evaluate('location.search'), '?onglet=vaisseaux');
    assert.equal(await p.evaluate("document.activeElement.textContent"), 'Vaisseaux');
    // A tab no part fills is an empty place, not a failure.
    assert.equal(await p.evaluate("document.querySelector('.ts-partie').childElementCount"), 0);
    // Back to the first: it is not written in the address.
    await onglet(p, 'Notes').click();
    await p.waitForSelector('#partie-notes');
    assert.equal(await p.evaluate('location.search'), '');
    await fermerPage(p);

    // The address names the tab at the opening; the other parameters stay.
    const q = await page('?mode=essai&onglet=course');
    await q.waitForSelector('#partie-course');
    assert.equal(await onglet(q, 'Course').getAttribute('aria-selected'), 'true');
    await onglet(q, 'Carte').click();
    await q.waitForSelector('#seance-panneau-carte');
    assert.equal(await q.evaluate('location.search'), '?mode=essai&onglet=carte');
    await fermerPage(q);
  });

  test('un panneau s’ouvre par sa touche, au-dessus du centre seulement, un seul à la fois ; la même touche, la croix et Échap le ferment', async () => {
    const p = await page();
    const des = p.getByRole('button', { name: 'Dés et journal', exact: true });
    const sons = p.getByRole('button', { name: 'Sons', exact: true });
    assert.equal(await des.getAttribute('aria-expanded'), 'false');
    await des.click();
    await p.waitForSelector('.ts-voile');
    assert.equal(await des.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await boite(p, '.ts-voile'), await boite(p, '.ts-centre'));
    assert.equal(await p.getByRole('dialog', { name: 'Dés et journal' }).count(), 1);
    await capturer(p, 'kanevas-coquille-panneau');
    // The other key replaces it.
    await sons.click();
    await p.waitForSelector('[role=dialog]:has-text("les sons")');
    assert.equal(await p.locator('.ts-voile').count(), 1);
    assert.deepEqual([await des.getAttribute('aria-expanded'), await sons.getAttribute('aria-expanded')], ['false', 'true']);
    await sons.click();
    await p.waitForSelector('.ts-voile', { state: 'detached' });
    // Whatever the shell mounted may open one: here the scene of the bar.
    await p.locator('#scene').click();
    await p.waitForSelector('.ts-voile');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ts-voile', { state: 'detached' });
    await des.click();
    await p.getByRole('button', { name: 'Fermer' }).click();
    await p.waitForSelector('.ts-voile', { state: 'detached' });
    assert.equal(await des.getAttribute('aria-expanded'), 'false');
    await fermerPage(p);
  });

  test('rendre la tablette montrable : le panneau ouvert se ferme, la barre ne garde que la touche du retour, les parties le savent', async () => {
    const p = await page();
    const cacher = p.getByRole('button', { name: 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs' });
    const revenir = p.getByRole('button', { name: 'Tablette montrable aux joueurs : revenir à mon écran' });
    await p.getByRole('button', { name: 'Dés et journal', exact: true }).click();
    await p.waitForSelector('.ts-voile');
    assert.equal(await cacher.getAttribute('aria-pressed'), 'false');
    await cacher.click();
    await p.waitForSelector('.ts-voile', { state: 'detached' });
    assert.deepEqual([await cacher.count(), await revenir.getAttribute('aria-pressed'), await revenir.textContent()], [0, 'true', 'Montrable']);
    assert.deepEqual(await p.locator('.ts-barre-droite .ts-touche').count(), 1, 'no key of a panel in the bar');
    assert.equal(await p.locator('#regie').getAttribute('data-montrable'), 'true');
    assert.equal(await p.locator('.ts-coquille').getAttribute('data-montrable'), '');
    // A panel that is the GM's does not open, whoever asks; another one does.
    await p.evaluate("window.__coquille.ouvrir('des-et-journal')");
    await p.evaluate("window.__coquille.ouvrir('sons')");
    await p.waitForSelector('[role=dialog]:has-text("les sons")');
    assert.equal(await p.locator('.ts-voile').count(), 1);
    await capturer(p, 'kanevas-coquille-montrable');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.ts-voile', { state: 'detached' });
    await revenir.click();
    assert.equal(await p.getByRole('button', { name: 'Dés et journal', exact: true }).count(), 1);
    assert.equal(await p.locator('.ts-coquille').getAttribute('data-montrable'), null);
    assert.equal(await p.locator('#regie').getAttribute('data-montrable'), 'false');
    await fermerPage(p);
  });

  test('une seule série de commandes : « Commandes » porte « Préparer | Jouer » puis « Clore la séance » et « Changer de séance », l’assistant garde sa place', async () => {
    const p = await page();
    assert.equal(await p.locator('.commandes').count(), 1);
    assert.equal(await p.locator('.commandes-surface-sur-place').count(), 0, 'in the frame, never in place');
    assert.equal(await p.getByRole('button', { name: 'Commandes' }).count(), 1);
    // In the centre variant the mode control is not in the row.
    assert.equal(await p.locator('.commandes [role=radiogroup]').count(), 0);
    assert.deepEqual(await p.evaluate("[...document.querySelector('.commandes').children].filter((e) => e.getBoundingClientRect().width > 0 || e.id).map((e) => e.id || e.className.split(' ')[0])"), ['menu-racine', 'assistant-bouton']);
    await p.getByRole('button', { name: 'Commandes' }).click();
    const modes = p.locator('[role=radiogroup][aria-label="Mode de l’outil"]');
    assert.deepEqual(await modes.locator('[role=radio]').allTextContents(), ['Préparer', 'Jouer']);
    assert.equal(await modes.locator('[aria-checked=true]').textContent(), 'Jouer');
    assert.deepEqual(await p.getByRole('menuitem').allTextContents(), ['Clore la séance', 'Changer de séance']);
    await capturer(p, 'kanevas-coquille-commandes');

    // Leaving for the list: the frame is the frame of every surface again, and the assistant's slot was never remounted.
    await p.evaluate("document.getElementById('assistant-bouton').dataset.temoin = '1'");
    await p.getByRole('menuitem', { name: 'Changer de séance' }).click();
    await p.waitForSelector('#liste');
    assert.equal(await p.evaluate('location.pathname'), `/univers/${UNIVERS_EXEMPLE}/outils/table/seance`);
    assert.equal(await p.evaluate("document.querySelector('.cadre-surface').className"), 'cadre-surface');
    assert.deepEqual(
      await p.evaluate("[...document.querySelector('.cadre-surface').children].map((e) => e.id || e.className.split(' ')[0])"),
      ['pastille-cadre', 'commandes', 'panneaux-surface', 'bandeaux-surface', 'surface', 'pied-cadre'],
    );
    assert.equal(await p.evaluate("document.getElementById('assistant-bouton').dataset.temoin"), '1');
    assert.equal(await p.locator('.commandes [role=radiogroup]').count(), 1, 'the mode control is back in the row');
    // « Retour » gives the screen back as it was left.
    await p.goBack();
    await p.waitForSelector('.cadre-surface.avec-centre .ts-barre');
    await fermerPage(p);
  });

  test('la séance qui ne s’ouvre pas : la coquille garde ses mesures, le centre offre « Réessayer »', async () => {
    const p = await page('', 'echec=indisponible');
    const centre = await boite(p, '.ts-centre');
    assert.deepEqual([centre.x, centre.y, centre.largeur, centre.hauteur], [0, 65, 1022, 959]);
    assert.equal(await p.getByRole('alert').locator('p').textContent(), 'Impossible d’ouvrir la séance.');
    assert.equal(await p.getByRole('button', { name: 'Réessayer' }).count(), 1);
    assert.equal(await p.getByRole('tab').count(), 5);
    await capturer(p, 'kanevas-coquille-echec');
    await fermerPage(p);
  });

  test('plus étroit que la tablette (1024 px) : le centre cède, la colonne garde ses 344 px, rien ne se recouvre dans la rangée', async () => {
    const p = await page('', 'plein=1', 1024, 768);
    const colonne = await boite(p, '.ts-colonne');
    assert.deepEqual([colonne.largeur, colonne.droite], [344, 1024]);
    assert.equal((await boite(p, '.ts-centre')).largeur, 680);
    const [pastille, rangee, commandes] = await Promise.all(['.pastille-cadre', '.centre-surface', '.commandes'].map((s) => boite(p, s)));
    assert.ok(pastille.droite <= rangee.x && rangee.droite <= commandes.x);
    await capturer(p, 'kanevas-coquille-1024');
    await fermerPage(p);
  });

  test('aucune erreur de page pendant ces essais', () => {
    assert.deepEqual(erreurs, []);
  });
});
