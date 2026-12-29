// The map in the REAL shell, touched with a finger (Playwright's Chromium, as `entites/entites-dom.test.ts`; without it the file is
// skipped), on the invented galaxy of `src/outils/swn/carte/exemples/`. The page reads the map once; after that EVERY request to the
// API fails: what is touched here is what the tablet does without a network.
//
// `CARTE_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { CARTE_EXEMPLE, MOTS_CACHES } from '../../../../../../src/outils/swn/carte/exemples/carte-exemple';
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
const CAPTURES = process.env.CARTE_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useParams } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/newsreader';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';
import { MODES_SEANCE } from '/src/outils/table/seance/modes.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { COQUILLE, rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenirSeance } from '/src/outils/table/seance/donnees/contexte.tsx';
import { paquetEssai } from '/src/outils/swn/seance/entites/essai-entites.ts';
import { depotMemoire } from '/src/outils/table/seance/donnees/depot-memoire.ts';
import { accesVueRecue } from '/src/outils/table/seance/donnees/depot.ts';
import { monterJeu } from '/src/outils/table/seance/donnees/jeu.ts';
import { accesMoteur } from '/src/outils/table/seance/donnees/moteur.ts';
import { EcranDesJoueurs } from '/src/outils/table/seance/joueurs/affichage.tsx';
import { MODULES_SEANCE } from '/src/outils/table/seance/modules.ts';
import { reglesSwn } from '/src/outils/swn/seance/regles.ts';
import { preparerVueCarte, vueCartePage } from '/src/outils/swn/seance/carte/vue-outil.ts';

// The lines of the registries, whether the tool has them yet or not: the drawing of the map, and its view among the rules.
MODULES_SEANCE['swn/carte'] = { vueJoueurs: () => import('/src/outils/swn/seance/carte/vue-joueurs.tsx') };
// The two pages of the app: that of the GM pushes TEXT, that of the players has nothing else.
const canal = new BroadcastChannel('ecran-des-joueurs');
const racine = createRoot(document.getElementById('racine'));
if (location.pathname === '/tele') {
  const { acces, recevoir } = accesVueRecue({ media: (j) => '/essai-media/' + j, artefact: () => '' });
  canal.onmessage = (e) => recevoir(JSON.parse(e.data));
  racine.render(h(EcranDesJoueurs, { acces }));
  canal.postMessage('la');
} else await jouer();

async function jouer() {
const { paquet: exemple, bail, univers, carte } = window.__essai;
const paquet = paquetEssai(exemple);
paquet.contributions['swn/seance'] = { ...paquet.contributions['swn/seance'], carte };
await preparerVueCarte();
const outil = { outil: 'swn/seance', modules: {}, regles: async () => ({ ...reglesSwn, vues: [vueCartePage] }) };
const memoire = depotMemoire({ univers, paquet, bail, adresseMedia: (ref) => '/essai-media/' + ref });
window.__envois = [];
const depot = { ...memoire, montrer: async (v) => { await memoire.montrer(v); const texte = JSON.stringify(v.vue); window.__envois.push(texte); canal.postMessage(texte); } };
canal.onmessage = () => { const v = memoire.montree(); if (v) canal.postMessage(JSON.stringify(v.vue)); };
const acces = accesMoteur({ depot, monter: (p) => monterJeu(p, [outil]) });
window.__acces = acces;
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'relais', mise_en_place: 'tout' } }]);
const tenue = tenirSeance(() => acces);
const registre = rassemblerCoquille({ parties: [
  { onglet: 'carte', charger: () => import('/src/outils/swn/seance/carte/carte.tsx') },
  { onglet: 'personnages', charger: async () => ({ default: () => h('p', { id: 'ailleurs' }, 'Ailleurs') }) },
], regie: COQUILLE.regie }, []);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
racine.render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
    )))))),
);
}
`;

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The part on the reference tablet: 1366 × 1024, a finger for a pointer. `apres`: the requests made once the map was read. */
async function page(options: { carte?: unknown; statuts?: number[]; attendre?: string } = {}): Promise<{ p: Any; apres: string[] }> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  const apres: string[] = [];
  const statuts = [...(options.statuts ?? [])];
  let lue = false;
  await p.route('**/api/**', (r: Any) => {
    const url = r.request().url() as string;
    if (url.endsWith(`/api/univers/${UNIVERS_EXEMPLE}/outils/swn/seance/carte`)) {
      const status = statuts.shift() ?? 200;
      lue = status === 200;
      return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? options.carte ?? CARTE_EXEMPLE : { code: 'indisponible', message: '' }) });
    }
    if (url.includes('/outils/swn/') || lue) apres.push(url);
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(url.includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet: SEANCE_EXEMPLE.paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE, carte: options.carte ?? CARTE_EXEMPLE });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}?onglet=carte`);
  await p.waitForSelector(options.attendre ?? '.gx-systeme[data-systeme="kestrel"]');
  await p.evaluate('document.fonts.ready');
  return { p, apres };
}
/** The players' screen beside it, as a television shows it: a page of its own, which receives the view and nothing else. */
async function tele(p: Any): Promise<Any> {
  const t = await p.context().newPage();
  await t.setViewportSize({ width: 1920, height: 1080 });
  t.on('pageerror', (e: Error) => erreurs.push(`television: ${e.message}`));
  t.on('request', (r: Any) => { if ((r.url() as string).includes('/api/')) erreurs.push(`television asks ${r.url()}`); });
  await t.goto(`${base}/tele`);
  await t.waitForSelector('.ts-vue-joueurs');
  return t;
}
/** All that was sent to the players' screen so far. */
const envois = (p: Any): Promise<string[]> => p.evaluate('window.__envois');
const derniere = async (p: Any): Promise<Any> => JSON.parse((await envois(p)).at(-1)!).vue;
const fermerPage = (p: Any): Promise<void> => p.context().close();
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const fiche = (nom: string) => `article[aria-label="Fiche : ${nom}"]`;
/** The view stands still: the same place twice in a row, on two frames. */
const posee = (p: Any, selecteur: string): Promise<unknown> => p.waitForFunction(`(() => {
  const e = document.querySelector(${JSON.stringify(selecteur)});
  if (!e) return false;
  const r = e.getBoundingClientRect(), ici = r.x + ',' + r.y, avant = window.__pose;
  window.__pose = ici;
  return avant === ici;
})()`, undefined, { polling: 'raf' });
const centre = (p: Any, selecteur: string): Promise<{ x: number; y: number }> => p.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selecteur)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
const etoile = (cle: string) => `.gx-systeme[data-systeme="${cle}"] .gx-point`;
/** A finger on the place, `dx` px beside it. */
const poser = async (p: Any, selecteur: string, dx = 0): Promise<void> => { await posee(p, selecteur); const c = await centre(p, selecteur); await p.touchscreen.tap(c.x + dx, c.y); };
const entrer = async (p: Any, nom = 'Kestrel', cle = 'kestrel'): Promise<void> => {
  await poser(p, etoile(cle));
  await p.waitForSelector(fiche(nom));
  await touche(p, 'Entrer dans le système').click();
  await p.waitForSelector('.cs-corps');
};
const capturer = async (p: Any, nom: string, animations = 'disabled'): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations });
};
/** What is laid on the map: never under 44 px for a finger. What is drawn IN the map is reached 30 px around (`viser`). */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('.ts-centre :is(button, input)')].filter((e) => e.getClientRects().length && !e.closest('.cs-ciel')).map((e) => {
  const c = e.closest('.ts-champ'), b = (c || e).getBoundingClientRect();
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: b.width, h: b.height };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways nor out of the map, and no text laid on it is under 14 px, the names of the galaxy included. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-carte-fiche, .ts-carte-defile, .ts-carte .ts-bloc, .ts-carte-haut')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows'),
  ...[...document.querySelectorAll('.ts-carte-fiche, .ts-carte-panneau, .ts-carte-lequel')].filter((e) => { const r = e.getBoundingClientRect(), c = document.querySelector('.ts-carte').getBoundingClientRect(); return r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom; }).map((e) => e.className + ' leaves the map'),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => !e.closest('.cs-ciel') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
  ...(document.querySelectorAll('.ts-centre .ts-principal').length > 1 ? ['more than one plain key'] : []),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

describe('La carte dans la vraie coquille, sans réseau une fois lue (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-carte-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-carte',
          resolveId: (id) => (id === '/essai-carte-page.tsx' ? '\0essai-carte-page.tsx' : null),
          load: (id) => (id === '\0essai-carte-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!/^\/(univers\/|tele$)/u.test(req.url ?? '')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-carte-page.tsx"></script></body></html>'));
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

  test('la galaxie, la fiche d’un système, ses routes ; rien n’est demandé au réseau', async () => {
    const { p, apres } = await page();
    await posee(p, etoile('kestrel'));
    await verifier(p);
    await capturer(p, 'galaxie');
    // Beside the star, as a finger does.
    await poser(p, etoile('corvanne'), 14);
    await p.waitForSelector(fiche('Corvanne'));
    await poser(p, etoile('kestrel'));
    await p.waitForSelector(fiche('Kestrel'));
    assert.equal(await p.locator('.ts-carte-fiche').count(), 1);
    assert.match(await p.locator('.ts-encadre').innerText(), /MJ seul[\s\S]*Une étoile tranquille/u);
    await verifier(p);
    await capturer(p, 'fiche-systeme');
    await touche(p, /^Routes et durées/).click();
    await p.waitForSelector('text=6 j · 3,5 j · 2,7 j · publique');
    await verifier(p);
    await capturer(p, 'routes');
    await touche(p, 'Fermer la fiche').click();
    await p.waitForSelector('.ts-carte-fiche', { state: 'detached' });
    assert.deepEqual([apres, erreurs], [[], []]);
    await fermerPage(p);
  });

  test('un système : ses astres au doigt, un point de saut, le retour là où l’on était', async () => {
    const { p, apres } = await page();
    await posee(p, etoile('kestrel'));
    const avant = await centre(p, etoile('kestrel'));
    await entrer(p);
    await posee(p, '.cs-corps[data-cle="ombrelle"]');
    await verifier(p);
    await capturer(p, 'systeme');
    await poser(p, '.cs-corps[data-cle="baudry"]', -20);
    await p.waitForSelector(fiche('Baudry'));
    await verifier(p);
    await capturer(p, 'fiche-astre');
    await p.locator('.ts-carte-rang', { hasText: 'Givrette' }).click();
    await p.waitForSelector(fiche('Givrette'));
    await poser(p, '.cs-element[data-cle="cache-mante"]');
    await p.waitForSelector(`${fiche('Cache de La Mante')} .ts-pastille`);
    await capturer(p, 'fiche-mj');
    // A jump point says where it leads; the way in is on the card, and no card of the tool opens.
    await p.locator('.cs-sortie').first().click();
    await p.waitForSelector('.ts-carte-fiche:has-text("Entrer dans le système")');
    assert.equal(await p.locator('.cs-saut').count(), 0);
    await touche(p, 'Galaxie').click();
    await posee(p, etoile('kestrel'));
    const apresRetour = await centre(p, etoile('kestrel'));
    assert.ok(Math.hypot(apresRetour.x - avant.x, apresRetour.y - avant.y) < 1, 'the galaxy is where it was left');
    // The tab left and found again: same system.
    await entrer(p);
    await p.getByRole('tab', { name: 'Personnages' }).click();
    await p.waitForSelector('#ailleurs');
    await p.getByRole('tab', { name: 'Carte' }).click();
    await p.waitForSelector('.cs-corps');
    assert.deepEqual([apres, erreurs], [[], []]);
    await fermerPage(p);
  });

  test('un doigt qui glisse déplace la carte et n’ouvre rien ; deux touchers entrent dans le système', async () => {
    const { p } = await page();
    await posee(p, etoile('kestrel'));
    const avant = await centre(p, etoile('kestrel'));
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [avant] });
    for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: avant.x - 20 * i, y: avant.y + 10 * i }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForFunction(`document.querySelector(${JSON.stringify(etoile('kestrel'))}).getBoundingClientRect().x < ${avant.x - 100}`);
    assert.equal(await p.locator('.ts-carte-fiche').count(), 0);
    await posee(p, etoile('kestrel'));
    const ici = await centre(p, etoile('kestrel'));
    // Each event carries its own time: the finger lifts 140 ms apart, whatever the page takes to treat them.
    const t0 = Date.now() / 1000;
    const poser = async (debut: number) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ici], timestamp: t0 + debut / 1000 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + (debut + 40) / 1000 });
    };
    await poser(0);
    // The page is kept busy past the 350 ms of a double tap, as a slow tablet would be: the second tap is treated late.
    await p.evaluate('new Promise((r) => { const fin = performance.now() + 400; while (performance.now() < fin); r(null); })');
    await poser(140);
    await p.waitForSelector('.cs-corps');
    assert.equal(await p.locator('.ts-carte-haut h1').innerText(), 'Kestrel');
    await fermerPage(p);
  });

  test('après un toucher, un double clic daté dans ses 600 ms n’entre pas, même traité en retard', async () => {
    const { p } = await page();
    await posee(p, etoile('kestrel'));
    const cdp = await p.context().newCDPSession(p);
    const t0 = Date.now() / 1000;
    const ici = await centre(p, etoile('kestrel'));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ici], timestamp: t0 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + 0.04 });
    await p.waitForSelector(fiche('Kestrel'));
    await posee(p, etoile('kestrel'));
    const la = await centre(p, etoile('kestrel'));
    const doubleClic = async (debut: number) => {
      for (const [clickCount, ms] of [[1, debut], [2, debut + 80]]) {
        for (const [i, type] of ['mousePressed', 'mouseReleased'].entries()) {
          await cdp.send('Input.dispatchMouseEvent', { type, ...la, button: 'left', clickCount, timestamp: t0 + (ms + 20 * i) / 1000 });
        }
      }
    };
    // The page is busy past the 600 ms guard: the clicks, dated 100 ms after the tap, are treated after it.
    await p.evaluate('new Promise((r) => { const fin = performance.now() + 700; while (performance.now() < fin); r(null); })');
    const avant = p.url();
    await doubleClic(100);
    await p.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    assert.equal(p.url(), avant);
    assert.equal(await p.locator('.cs-corps').count(), 0);
    // The same double click, dated past the guard, enters: the place and the gesture were right.
    await doubleClic(2000);
    await p.waitForSelector('.cs-corps');
    await fermerPage(p);
  });

  test('deux lieux sous le doigt : « Lequel ? »', async () => {
    const { p } = await page();
    await entrer(p);
    await posee(p, '.cs-corps[data-cle="ombrelle"]');
    // Between the planet and its station, as near to the one as to the other.
    const [a, b] = [await centre(p, '.cs-corps[data-cle="ombrelle"]'), await centre(p, '.cs-element[data-cle="relais-kestrel"]')];
    await p.touchscreen.tap((a.x + b.x) / 2, (a.y + b.y) / 2);
    await p.waitForSelector('.ts-carte-lequel');
    assert.equal(await p.locator('.ts-carte-fiche').count(), 0);
    await verifier(p);
    await capturer(p, 'lequel');
    await p.locator('.ts-carte-lequel button', { hasText: 'Ombrelle' }).first().click();
    await p.waitForSelector('.ts-carte-fiche');
    assert.equal(await p.locator('.ts-carte-lequel').count(), 0);
    await fermerPage(p);
  });

  test('chercher un lieu y mène, dans son système ; un nom mal écrit propose le bon', async () => {
    const { p, apres } = await page();
    const champ = p.getByRole('textbox', { name: 'Chercher un lieu' });
    await champ.fill('relais');
    await p.waitForSelector('.ts-carte-trouves button');
    await verifier(p);
    await capturer(p, 'recherche');
    await p.locator('.ts-carte-trouves button').first().click();
    await p.waitForSelector(fiche('Relais Kestrel'));
    await p.waitForSelector('.cs-corps');
    assert.equal(await p.locator('.ts-carte-haut h1').innerText(), 'Kestrel');
    await champ.fill('almadyne');
    await p.waitForSelector('text=Aucun lieu de ce nom');
    await verifier(p);
    await capturer(p, 'introuvable');
    await p.locator('.ts-carte-trouves button', { hasText: 'Almadine' }).click();
    await p.waitForSelector(fiche('Almadine'));
    await posee(p, etoile('almadine'));
    // Its place is in sight, not under its card.
    const [c, f] = [await centre(p, etoile('almadine')), await p.locator('.ts-carte-fiche').boundingBox()];
    assert.ok(c.x < f.x || c.x > f.x + f.width);
    assert.deepEqual([apres, erreurs], [[], []]);
    await fermerPage(p);
  });

  test('les calques se posent et s’enlèvent', async () => {
    const { p } = await page();
    await touche(p, 'Calques').click();
    await p.waitForSelector('.ts-carte-calques');
    await p.getByRole('checkbox', { name: 'Marches de Rhune' }).click();
    await p.waitForSelector('[data-zone="marches-de-rhune"]');
    await verifier(p);
    await capturer(p, 'calques');
    await p.getByRole('checkbox', { name: 'Marches de Rhune' }).click();
    await p.waitForSelector('[data-zone="marches-de-rhune"]', { state: 'detached' });
    await p.getByRole('checkbox', { name: 'Étoiles sans nom' }).click();
    await p.waitForSelector('.gx-genere', { state: 'detached' });
    await fermerPage(p);
  });

  test('l’écran montrable : la carte des joueurs, sans un mot du MJ ; depuis un système secret, la galaxie', async () => {
    const { p } = await page();
    await entrer(p, 'La Nasse', 'la-nasse');
    await p.waitForSelector('.ts-carte-haut .ts-pastille');
    await p.getByRole('button', { name: /montrable|joueurs/i }).first().click();
    await p.waitForSelector('.gx-systeme[data-systeme="kestrel"]');
    await posee(p, etoile('kestrel'));
    assert.equal(await p.locator('.gx-systeme[data-systeme="la-nasse"], [data-zone="marche-noire"]').count(), 0);
    assert.equal(await p.getByRole('textbox', { name: 'Chercher un lieu' }).count(), 0);
    await poser(p, etoile('kestrel'));
    await p.waitForSelector(fiche('Kestrel'));
    await verifier(p);
    await capturer(p, 'montrable');
    await touche(p, 'Entrer dans le système').click();
    await p.waitForSelector('.cs-corps');
    const dom = await p.evaluate("document.querySelector('.ts-centre').outerHTML") as string;
    for (const mot of [...MOTS_CACHES, 'MJ seul', 'Une étoile tranquille']) assert.ok(!dom.includes(mot), mot);
    await fermerPage(p);
  });

  test('montrer : les joueurs suivent le cadre, le système ouvert, le lieu touché ; « Remettre » rend l’écran d’avant', async () => {
    const { p, apres } = await page();
    await posee(p, etoile('kestrel'));
    const t = await tele(p);
    const gestesDEcran = async () => (await p.evaluate('window.__acces.lireJournal()')).lignes.filter((l: Any) => l.entree.sorte === 'table/fil:montrer').length;
    const avant = JSON.parse((await envois(p)).at(-1)!), deja = await gestesDEcran();
    assert.notEqual(avant.vue.genre, 'outil');
    await touche(p, 'Montrer aux joueurs').click();
    await t.waitForSelector(etoile('kestrel'));
    await touche(p, /^Carte montrée aux joueurs/).waitFor();
    await verifier(p);
    // The whole of what the GM frames is on their screen, at the same place of the frame.
    const cote = async (e: Any) => { await posee(e, etoile('kestrel')); await posee(e, etoile('corvanne')); const [a, b] = [await centre(e, etoile('kestrel')), await centre(e, etoile('corvanne'))]; return { a, l: b.x - a.x, h: b.y - a.y }; };
    const suivi = async () => {
      const mj = await cote(p), carte = await p.locator('.ts-carte-vue').boundingBox();
      const k = Math.min(1920 / carte.width, 1080 / carte.height);
      await t.waitForFunction(`(() => { const r = document.querySelector(${JSON.stringify(etoile('kestrel'))}).getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - ${960 + (mj.a.x - carte.x - carte.width / 2) * k}) < 3 && Math.abs(r.y + r.height / 2 - ${540 + (mj.a.y - carte.y - carte.height / 2) * k}) < 3; })()`);
      const eux = await cote(t);
      assert.ok(Math.abs(eux.l - mj.l * k) < 4 && Math.abs(eux.h - mj.h * k) < 4, JSON.stringify([mj, eux, k]));
    };
    await suivi();
    const cdp = await p.context().newCDPSession(p);
    const glisser = async (de: { x: number; y: number }, dx: number, dy: number) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [de] });
      for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: de.x + (dx * i) / 8, y: de.y + (dy * i) / 8 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await glisser({ x: 200, y: 700 }, 90, -60);
    await suivi();
    await capturer(p, 'montree-galaxie');
    await capturer(t, 'joueurs-galaxie');
    await poser(p, etoile('kestrel'));
    await t.waitForSelector('.gx-systeme.choisi[data-systeme="kestrel"]');
    await touche(p, 'Entrer dans le système').click();
    await t.waitForSelector('.cs-corps[data-cle="ombrelle"]');
    await poser(p, '.cs-corps[data-cle="ombrelle"]');
    await p.waitForSelector(fiche('Ombrelle'));
    await t.waitForFunction(`JSON.stringify([...document.querySelectorAll('.cs-corps')].map((e) => e.getAttribute('aria-pressed') ?? e.className)).match(/true|choisi/)`);
    // A jump to a system the players do not read is marked on the GM's map, and is not on theirs.
    assert.deepEqual(await p.locator('.cs-saut-dessin[data-secret] .cs-saut-titre').allTextContents(), ['La Nasse · MJ seul']);
    assert.ok(await t.locator('.cs-saut-titre').count() > 0 && !(await t.locator('.cs-saut-titre').allTextContents()).join().includes('La Nasse'));
    await capturer(p, 'montree-systeme');
    await capturer(t, 'joueurs-systeme');
    // Nothing of the map was a gesture of the session but the showing.
    assert.equal(await gestesDEcran(), deja + 1);
    await touche(p, /^Carte montrée aux joueurs/).click();
    await touche(p, 'Montrer aux joueurs').waitFor();
    await t.waitForSelector('.ts-carte-joueurs', { state: 'detached' });
    assert.deepEqual(JSON.parse((await envois(p)).at(-1)!), avant);
    assert.deepEqual([apres, erreurs], [[], []]);
    await fermerPage(p);
  });

  test('un système secret ne se montre pas : la touche dit pourquoi, et rien n’en part pendant que le MJ y est', async () => {
    const { p } = await page();
    await posee(p, etoile('kestrel'));
    const t = await tele(p);
    await touche(p, 'Montrer aux joueurs').click();
    await t.waitForSelector(etoile('kestrel'));
    assert.equal(await t.locator('.gx-systeme[data-systeme="la-nasse"]').count(), 0);
    assert.match(await p.locator('.gx-systeme[data-systeme="la-nasse"]').innerHTML(), /MJ seul/u);
    await poser(p, etoile('la-nasse'));
    await p.waitForSelector(fiche('La Nasse'));
    await touche(p, 'Entrer dans le système').click();
    await p.waitForSelector('.cs-corps');
    await p.waitForSelector('text=Système secret : les joueurs gardent la dernière vue.');
    await verifier(p);
    await capturer(p, 'secret');
    assert.equal(await t.locator(etoile('kestrel')).count(), 1);
    // Put away, it cannot be shown from here.
    await touche(p, /^Carte montrée aux joueurs/).click();
    const montrer = p.getByRole('button', { name: /^Montrer aux joueurs/ });
    await montrer.waitFor();
    assert.equal(await montrer.isDisabled(), true);
    assert.match(await montrer.innerText(), /Système secret/u);
    await verifier(p);
    for (const texte of await envois(p)) for (const mot of MOTS_CACHES) assert.ok(!texte.includes(mot), mot);
    const dom = await t.locator('#racine').evaluate((e: Any) => e.outerHTML) as string;
    for (const mot of MOTS_CACHES) assert.ok(!dom.includes(mot), mot);
    assert.deepEqual(erreurs, []);
    await fermerPage(p);
  });

  test('pointer : un toucher pose un repère qui s’efface seul, un tracé une région qui reste jusqu’à « Effacer »', async () => {
    const { p } = await page();
    await posee(p, etoile('kestrel'));
    const t = await tele(p);
    assert.equal(await touche(p, 'Pointer').count(), 0);
    await touche(p, 'Montrer aux joueurs').click();
    await touche(p, 'Pointer').click();
    await t.waitForSelector(etoile('kestrel'));
    const avant = await centre(p, etoile('kestrel'));
    await p.touchscreen.tap(avant.x, avant.y);
    await Promise.all([p.waitForSelector('.ts-carte-vue .ts-doigt-repere'), t.waitForSelector('.ts-doigt-repere')]);
    // On their screen the mark is on the same star, and no card opened here.
    const [m, e] = [await centre(t, '.ts-doigt-coeur'), await centre(t, etoile('kestrel'))];
    assert.ok(Math.hypot(m.x - e.x, m.y - e.y) < 5, JSON.stringify([m, e]));
    assert.equal(await p.locator('.ts-carte-fiche').count(), 0);
    await capturer(p, 'pointer-repere', 'allow');
    await capturer(t, 'joueurs-repere', 'allow');
    await Promise.all([p, t].map((x) => x.waitForSelector('.ts-doigt-repere', { state: 'detached' })));
    const cdp = await p.context().newCDPSession(p);
    const toucher = (type: string, touchPoints: { x: number; y: number; id?: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await toucher('touchStart', [{ x: avant.x + 90, y: avant.y }]);
    for (let i = 1; i <= 30; i++) await toucher('touchMove', [{ x: avant.x + 90 * Math.cos(i / 5), y: avant.y + 70 * Math.sin(i / 5) }]);
    await toucher('touchEnd', []);
    await Promise.all([p.waitForSelector('.ts-doigt-region'), t.waitForSelector('.ts-doigt-region')]);
    const apres = await centre(p, etoile('kestrel'));
    assert.ok(Math.hypot(apres.x - avant.x, apres.y - avant.y) < 1, 'the map did not move');
    await verifier(p);
    await capturer(p, 'pointer-region');
    await capturer(t, 'joueurs-region');
    // Two fingers still zoom, « Pointer » on; and the region goes with the map.
    const large = async (x: Any) => (await x.locator('.ts-doigt-region').first().boundingBox()).width;
    const etroite = await large(t);
    await toucher('touchStart', [{ x: 300, y: 600, id: 0 }]);
    await toucher('touchStart', [{ x: 300, y: 600, id: 0 }, { x: 400, y: 600, id: 1 }]);
    for (let i = 1; i <= 6; i++) await toucher('touchMove', [{ x: 300 - 12 * i, y: 600, id: 0 }, { x: 400 + 12 * i, y: 600, id: 1 }]);
    await toucher('touchEnd', []);
    await t.waitForFunction(`document.querySelector('.ts-doigt-region').getBoundingClientRect().width > ${etroite * 1.3}`);
    assert.equal(await p.locator('.ts-doigt-region').count(), 2, 'on his map and in the preview, still one region');
    // The region stays on its own place, and « Effacer » takes it away everywhere.
    await touche(p, 'Pointer').click();
    await touche(p, 'Effacer la région entourée').click();
    await Promise.all([p, t].map((x) => x.waitForSelector('.ts-doigt-region', { state: 'detached' })));
    assert.equal((await derniere(p)).donnees.pointage, null);
    // The finger moves the map again.
    await poser(p, etoile('kestrel'));
    await p.waitForSelector(fiche('Kestrel'));
    assert.deepEqual(erreurs, []);
    await fermerPage(p);
  });

  test('la carte n’a pas pu être lue : on le dit, et « Réessayer » la lit ; une séance sans carte le dit aussi', async () => {
    const un = await page({ statuts: [503], attendre: 'text=La carte n’a pas pu être lue.' });
    await verifier(un.p);
    await touche(un.p, 'Réessayer').click();
    await un.p.waitForSelector('.gx-systeme[data-systeme="kestrel"]');
    await fermerPage(un.p);
    for (const [carte, dit] of [[{ format: 99 }, 'Cette séance a été préparée sans la carte.'], [{ format: 1, galaxies: [] }, 'Cet univers n’a pas de carte.']] as const) {
      const { p } = await page({ carte, attendre: `text=${dit}` });
      await fermerPage(p);
    }
    assert.deepEqual(erreurs, []);
  });
});
