// The space fight in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `coquille/coquille-dom.test.ts`; without it the file is skipped). The page plays the example session itself, with the real engine
// on the store in memory: a fight is opened, prepared, played, taken back, FROM THE SCREEN. No server; the API is intercepted.
//
// `ESPACE_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { CLE_SEANCE_EXEMPLE, UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { CONTEXTE_ESSAI } from './essai-espace';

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
const CAPTURES = process.env.ESPACE_CAPTURES;
const EP = 'accrochage.2';
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useParams } from 'react-router-dom';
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
import { rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenirSeance } from '/src/outils/table/seance/donnees/contexte.tsx';
import { VueJoueurs } from '/src/outils/table/seance/joueurs/vue-joueurs.tsx';
import { tableEssai } from '/src/outils/swn/seance/espace/essai-espace.ts';

const { paquet, bail, univers } = window.__essai;
const { acces, montree } = tableEssai(paquet, bail, { univers, adresseMedia: (ref) => '/essai-media/' + ref });
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'sillage', mise_en_place: 'tout' } }]);
window.__acces = acces;
window.__montree = () => montree()?.vue;
const tenue = tenirSeance(() => acces);
const registre = rassemblerCoquille({
  parties: [
    { onglet: 'personnages', charger: () => import('/src/outils/swn/seance/entites/personnages.tsx') },
    { onglet: 'combat', charger: () => import('/src/outils/swn/seance/sol/combat.tsx') },
    { onglet: 'vaisseaux', charger: () => import('/src/outils/swn/seance/espace/vaisseaux.tsx') },
  ],
  panneaux: [{ cle: 'combat-sol', charger: () => import('/src/outils/swn/seance/sol/panneaux.tsx'), auMj: true }],
}, []);
const ESPACE = { vueJoueurs: () => import('/src/outils/swn/seance/espace/vue-joueurs.tsx') };
/** The players' screen, given what a table that is under way shows of it. */
const Tele = () => h('div', { style: { width: '1280px' } }, h(VueJoueurs, { vue: window.__vue, adresseMedia: (ref) => '/essai-media/' + ref, adresseArtefact: () => '', ecrans: (cle) => (cle === 'swn/espace' ? ESPACE : undefined) }));
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(window.__vue ? h(Tele) :
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
    )))))),
);
`;

/** An invented picture for a file the example only names: a plain drawing, never bytes of the repository. */
const dessin = (ref: string): string => {
  const n = parseInt(ref.slice(0, 4), 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="hsl(${(n * 47) % 360} 32% 26%)"/><circle cx="${140 + ((n * 83) % 360)}" cy="150" r="70" fill="hsl(${(n * 47 + 40) % 360} 45% 48%)"/><path d="M0 300 L180 210 L330 280 L470 190 L640 290 V360 H0Z" fill="hsl(${(n * 47) % 360} 30% 14%)"/></svg>`;
};

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The tab of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. Or the players' screen, given its view. */
async function page(options: { attendre?: string; vue?: VueTable; onglet?: 'combat' | 'vaisseaux' } = {}): Promise<Any> {
  const contexte = await browser.newContext({ viewport: options.vue ? { width: 1280, height: 720 } : { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  contexte.setDefaultTimeout(8000);
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const url = r.request().url();
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(url.includes('/personnages/catalogue') ? CONTEXTE_ESSAI.personnages.catalogue
        : url.includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.route('**/essai-media/*', (r: Any) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(r.request().url().split('/').at(-1)!) }));
  await p.addInitScript(([essai, vue]: [unknown, unknown]) => { Object.assign(window as Any, { __essai: essai, __vue: vue }); }, [{ paquet: SEANCE_EXEMPLE.paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE }, options.vue]);
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  // Loading is slow on a busy machine; what the screen owes the finger stays under 8 s.
  await p.goto(`${base}${JEU}?onglet=${options.onglet ?? 'combat'}`, { timeout: 30_000 });
  await p.waitForSelector(options.attendre ?? '.ts-sol-combat');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const onglet = (p: Any, nom: string): Promise<void> => p.getByRole('tab', { name: nom, exact: true }).click();
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.waitForFunction('[...document.images].every((i) => i.complete && i.naturalWidth > 0)');
  await p.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' });
};
/** What a finger may touch in the notes and in what is laid over them: never under 44 px, a zone wider than its drawing included. */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('.ts-centre :is(button, input, [role=radio])')].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), z = getComputedStyle(e, '::after');
  const zone = z.content !== 'none' && z.position === 'absolute' ? { l: parseFloat(z.width) || 0, h: parseFloat(z.height) || 0 } : { l: 0, h: 0 };
  const c = e.closest('.ts-champ'), b = c ? c.getBoundingClientRect() : r;
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: Math.max(b.width, zone.l), h: Math.max(b.height, zone.h) };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways, and no text is under 14 px. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-centre .ts-ent-defile, .ts-centre .ts-ent-fiche, .ts-centre .ts-bloc, .ts-centre .ts-bloc-corps, .ts-centre .ts-panneau-corps, .ts-ent, .ts-esp-combat, .ts-esp-preparer, .ts-esp-carte, .ts-esp-colonne, .ts-esp-deux, .ts-esp-suivi, .ts-sol-defile, .ts-sol-combat, .ts-nav, .ts-nav > div, .ts-nav-membre, .ts-nav-lignes > li, .ts-esp-tuile, .ts-esp-navire > div, .ts-acte')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows'),
  ...[...(document.querySelector('.ts-panneau') ?? document.querySelector('.ts-centre')).querySelectorAll('.ts-principal')].slice(1).map((e) => 'a second filled key: ' + e.textContent),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

/** A roll of the fight in the engine, where the screen has just written: a die is never what an assertion rests on. */
const etatCombat = (p: Any, ep = EP): Promise<Any> => p.evaluate(`window.__acces.lireEtats(['episode:${ep}']).then((e) => e['episode:${ep}'].etat)`);
const commander = (p: Any, nom: string, donnees: Record<string, unknown>): Promise<void> => p.evaluate(([n, d, ep]: [string, unknown, string]) => (window as Any).__acces.commander([{ sorte: `swn/espace:${n}`, forme: 1, espace: `episode:${ep}`, donnees: d }]).then(() => undefined), [nom, donnees, EP]);
const carte = (p: Any, nom: string): Promise<void> => p.waitForSelector(`article[aria-label="Carte de combat ${deNom(nom)}"]`);
/** The prepared fight, played again from the list, the players first, and begun from its screen. */
async function combat(): Promise<Any> {
  const p = await page();
  await touche(p, 'Rejouer : Accrochage dans le sillage').click();
  await p.waitForSelector('.ts-esp-preparer');
  await commander(p, 'regler_tour', { vaisseau: 'vaisseau.le-colibri', champ: 'initiative', valeur: 9 });
  await commander(p, 'regler_tour', { vaisseau: 'vaisseau.la-mante', champ: 'initiative', valeur: 3 });
  await touche(p, 'Débuter le combat').click();
  await carte(p, 'Le Colibri');
  return p;
}
const etatNavire = (p: Any, v: string): Promise<Any> => p.evaluate(`window.__acces.lireEtats(['entite:${v}']).then((e) => e['entite:${v}'].etat)`);
const dialogue = async (p: Any, image: string): Promise<void> => { await p.waitForSelector('[role=dialog]'); await capturer(p, image); await verifier(p); };
const regler = async (p: Any, nom: string, n: number): Promise<void> => { const x = p.getByRole('textbox', { name: nom }); await x.fill(String(n)); await x.press('Enter'); };
const membre = (p: Any, nom: string): Promise<void> => p.locator('.ts-bord-membre', { hasText: nom }).click();

describe('Le combat spatial dans la vraie coquille, joué par la page (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-espace-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-espace',
          resolveId: (id) => (id === '/essai-espace-page.tsx' ? '\0essai-espace-page.tsx' : null),
          load: (id) => (id === '\0essai-espace-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-espace-page.tsx"></script></body></html>'));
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

  test('la liste mène au combat : le fini se rouvre ; on le rejoue, on le prépare, on le débute, et « Tous les combats » ramène', async () => {
    let p = await page();
    await capturer(p, 'combats');
    await verifier(p);
    await touche(p, 'Autres gestes : Accrochage dans le sillage').click();
    await dialogue(p, 'combat-autres-gestes');
    await touche(p, 'Le rouvrir où il s’est arrêté').click();
    await p.waitForSelector('.ts-esp-combat');
    await touche(p, 'Tous les combats').click();
    await touche(p, 'Reprendre : Accrochage dans le sillage').waitFor();
    await capturer(p, 'combats-en-cours');
    await verifier(p);
    // Leaving the tab and coming back leads to the fight, not to the list.
    await onglet(p, 'Vaisseaux');
    await p.waitForSelector('.ts-esp-navire');
    await onglet(p, 'Combat');
    await p.waitForSelector('.ts-esp-combat');
    await touche(p, 'Tous les combats').click();
    await touche(p, 'Autres gestes : Accrochage dans le sillage').click();
    await touche(p, 'Le remettre au départ…').click();
    await dialogue(p, 'combat-remettre');
    await touche(p, 'Remettre au départ').click();
    await touche(p, 'Reprendre : Accrochage dans le sillage').click();
    await p.waitForSelector('.ts-esp-preparer');
    await fermerPage(p);
    p = await page();
    await touche(p, 'Rejouer : Accrochage dans le sillage').click();
    await p.waitForSelector('.ts-esp-preparer');
    await touche(p, 'Dé 5').click();
    await p.waitForSelector('input[aria-label="Initiative du Colibri"]');
    await capturer(p, 'preparer');
    await verifier(p);
    assert.ok(await p.evaluate("[...document.querySelectorAll('.ts-esp-mots')].every((e) => e.getBoundingClientRect().width > 150)"), 'aucun nom écrasé par ses touches');
    await touche(p, 'Mina Ostrow, Comms').click();
    await p.waitForSelector('button[aria-label="Mina Ostrow, Comms"]:not([aria-pressed="true"])');
    await touche(p, 'Mina Ostrow, Comms').click();
    await p.waitForSelector('button[aria-label="Mina Ostrow, Comms"][aria-pressed="true"]');
    await touche(p, 'Débuter le combat').click();
    await p.waitForSelector('.ts-esp-combat');
    assert.equal((await etatCombat(p)).phase, 'cours');
    await fermerPage(p);
  });

  test('un combat en vaisseau que rien n’a préparé : on choisit son genre, un nom, et il s’ouvre vide', async () => {
    const p = await page();
    await touche(p, 'Nouveau combat').click();
    await touche(p, /^En vaisseau/).click();
    await p.getByRole('textbox', { name: 'Nom du combat' }).fill('Au large');
    await dialogue(p, 'combat-nouveau');
    await touche(p, 'Créer le combat').click();
    await p.waitForSelector('.ts-esp-preparer');
    await p.getByRole('heading', { name: 'Au large' }).waitFor();
    await verifier(p);
    await fermerPage(p);
  });

  test('les dés tiennent sur une rangée et laissent au journal plus de la moitié de sa colonne', async () => {
    const p = await combat();
    const m = await p.evaluate(`(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return {
      rangees: new Set([...document.querySelectorAll('.ts-des-libres button')].map((b) => Math.round(b.getBoundingClientRect().top))).size,
      dedans: [...document.querySelectorAll('.ts-des-libres button')].every((b) => b.getBoundingClientRect().right <= r('.ts-journal').right),
      journal: r('.ts-journal-file').height, colonne: r('.ts-esp-suivi').height }; })()`);
    assert.deepEqual([m.rangees, m.dedans], [1, true]);
    assert.ok(m.journal > m.colonne * 0.6, `${m.journal} px sur ${m.colonne}`);
    await fermerPage(p);
  });

  test('un vaisseau dont l’image est carrée garde sa place dans l’ordre : son nom et sa classe se lisent', async () => {
    const p = await combat();
    // The box of the picture keeps its shape whatever the file is: a square one used to push the name out of the head.
    const m = await p.evaluate(`(async () => {
      const images = [...document.querySelectorAll('.ts-ordre-vaisseaux .ts-ordre-image img')];
      const carre = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256"/></svg>');
      await Promise.all(images.map((i) => { i.src = carre; return i.decode(); }));
      return images.map((i) => { const b = i.closest('.ts-ordre-image').getBoundingClientRect(); return Math.round((b.width / b.height) * 10) / 10; });
    })()`);
    assert.ok(m.length >= 2);
    assert.deepEqual([...new Set(m)], [1.6]);
    await fermerPage(p);
  });

  test('un tour des joueurs : on agit à son poste, on dit le total, on tire, on applique, on change, on annule', async () => {
    const p = await combat();
    await capturer(p, 'combat');
    await verifier(p);
    await membre(p, 'Dorian Hale');
    await p.waitForSelector('.ts-esp-armes');
    await capturer(p, 'combat-artillerie');
    await verifier(p);
    await touche(p, /^Tir unique/).click();
    await touche(p, /^Dégâts /).click();
    await dialogue(p, 'cible');
    await touche(p, '9 dégâts').click();
    await verifier(p);
    await p.getByRole('dialog').getByRole('button', { name: /La Mante/ }).click();
    await p.waitForFunction("!document.querySelector('[role=dialog]')");
    const { tirs } = await etatCombat(p);
    const [tir] = Object.values(tirs as Record<string, Any>);
    assert.equal(tir.regle.sur, 'vaisseau.la-mante');
    const perdu = tir.regle.perdu;
    await p.waitForSelector(`button[aria-label^="PV de La Mante"]:has-text("${21 - perdu}")`);
    await capturer(p, 'combat-tir-regle');
    await verifier(p);
    // The outcome changes: nothing is applied twice, and the ship has its points back.
    await touche(p, 'Changer').click();
    await dialogue(p, 'cible-changer');
    await touche(p, 'Raté : personne n’est touché').click();
    await p.waitForSelector('button[aria-label^="PV de La Mante"]:has-text("21")');
    await touche(p, /^Annuler/).last().click();
    await p.waitForSelector(`button[aria-label^="PV de La Mante"]:has-text("${21 - perdu}")`);
    await fermerPage(p);
  });

  test('un jet attend son total ; le tour passe à l’adversaire, qui tire sur nous : la crise prend la place du coup', async () => {
    const p = await combat();
    await membre(p, 'Teo Brandt');
    await touche(p, /^Booster les moteurs/).click();
    await p.waitForSelector('.ts-esp-total');
    await capturer(p, 'combat-total');
    await verifier(p);
    await p.locator('.ts-esp-total button').nth(8).click();
    await p.waitForFunction("!document.querySelector('.ts-esp-total')");
    await touche(p, /^Changer : raté/).waitFor();
    await touche(p, /^Tour suivant/).click();
    await carte(p, 'La Mante');
    await capturer(p, 'combat-adversaire');
    await verifier(p);
    await commander(p, 'tirer', { vaisseau: 'vaisseau.la-mante', armes: [Object.values((await etatNavire(p, 'vaisseau.la-mante')).combat.armes as Any[])[0].id] });
    await touche(p, 'Appliquer à…').click();
    await dialogue(p, 'cible-pnj');
    await touche(p, '9 dégâts').click();
    await p.getByRole('dialog').getByRole('button', { name: /Le Colibri/ }).click();
    await touche(p, '« Tenez bon ! »').click();
    await dialogue(p, 'crise');
    await p.getByRole('dialog').getByRole('button', { name: /^6\. / }).click();
    await touche(p, 'Sans crise').waitFor();
    // Someone else than who plays is looked at: what weighs on a ship is on its card, each label with its own way out.
    await p.locator('.ts-ordre-qui', { hasText: 'Le Colibri' }).click();
    await carte(p, 'Le Colibri');
    await capturer(p, 'combat-crise');
    await verifier(p);
    await touche(p, 'Sans crise').click();
    await touche(p, 'Revenir à la crise').click();
    await touche(p, 'Une autre crise').waitFor();
    await fermerPage(p);
  });

  test('un vaisseau arrive : du catalogue en deux exemplaires, ou improvisé, et l’improvisé se garde au catalogue', async () => {
    const p = await combat();
    await touche(p, 'Ajouter').click();
    await dialogue(p, 'ajouter');
    await touche(p, 'Ajouter un : Combien du Butor').click();
    await touche(p, 'Ajouter 2 fois Le Butor').click();
    await p.waitForFunction("document.querySelectorAll('button[aria-label^=\"PV d\"]').length === 4");
    await touche(p, 'Ajouter').click();
    await touche(p, 'Improviser un vaisseau').click();
    await p.getByRole('textbox', { name: 'Nom du vaisseau' }).fill('Le Tadorne');
    await p.getByRole('textbox', { name: 'Coque', exact: true }).fill('17');
    await p.getByRole('textbox', { name: 'Coque', exact: true }).press('Enter');
    await dialogue(p, 'improviser');
    await touche(p, 'Le faire entrer').click();
    await p.waitForSelector('button[aria-label^="PV du Tadorne"]:has-text("17")');
    await capturer(p, 'combat-cinq');
    await verifier(p);
    await p.locator('.ts-ordre-qui', { hasText: 'Le Tadorne' }).click();
    await carte(p, 'Le Tadorne');
    await touche(p, 'Garder au catalogue').click();
    await touche(p, 'Ne plus la garder').waitFor();
    await touche(p, 'Régler Le Tadorne dans ce combat').click();
    await dialogue(p, 'reglages');
    await touche(p, 'Changer les chiffres du Tadorne').click();
    await dialogue(p, 'chiffres');
    await regler(p, 'PC par tour du Tadorne', 6);
    await touche(p, 'Valider').click();
    await p.waitForSelector('.ts-panneau-corps [role="group"][aria-label="PC 6 par tour"]');
    await touche(p, 'Ajouter une arme').click();
    await p.getByRole('textbox', { name: 'Nom de l’arme' }).fill('Éperon');
    await dialogue(p, 'arme');
    await touche(p, 'La lui donner').click();
    await touche(p, 'Mettre de côté Éperon').click();
    await touche(p, 'Remettre Éperon').click();
    await touche(p, 'Changer Éperon').waitFor();
    await p.evaluate("document.querySelector('.ts-panneau-corps').scrollTo(0, 420)");
    await dialogue(p, 'reglages-armes');
    await fermerPage(p);
  });

  test('les chiffres et une arme se changent sur la fiche, d’un geste ; un chasseur visé dit ce qu’il change au tir', async () => {
    const p = await combat();
    await touche(p, 'Fiche').click();
    await p.waitForSelector('article[aria-label="Fiche du Colibri"]');
    await touche(p, 'Changer les chiffres du Colibri').click();
    assert.equal(await touche(p, 'Valider').isDisabled(), true, 'rien n’a changé');
    await regler(p, 'CA du Colibri', 18);
    await regler(p, 'Coque au plus du Colibri', 24);
    await dialogue(p, 'fiche-chiffres');
    await touche(p, 'Valider').click();
    await p.waitForFunction("!document.querySelector('[role=dialog]')");
    assert.deepEqual((await etatNavire(p, 'vaisseau.le-colibri')).reglages, { ca: 18, bonus: {} });
    await touche(p, 'Changer les armes du Colibri').click();
    await dialogue(p, 'fiche-armes');
    await touche(p, 'Changer Canon jumelé').click();
    await p.getByRole('checkbox', { name: /^Flak/ }).click();
    await p.getByRole('checkbox', { name: /^Peu maniable/ }).click();
    assert.equal(await p.getByText('À esquiver').count(), 0, 'une arme à esquiver n’est jamais celle d’un vaisseau');
    await dialogue(p, 'fiche-arme');
    await touche(p, 'Changer').click();
    await p.waitForSelector('[role=dialog] :text("changée à la table")');
    await touche(p, 'Fermer').click();
    await capturer(p, 'fiche-changee');
    await verifier(p);
    await touche(p, 'Revenir au combat').click();
    await commander(p, 'composer', { ajouter: { source: { combat: 'le-butor' }, camp: 'ennemi' } });
    await p.waitForSelector('.ts-ordre-tete:has-text("Le Butor"):has-text("Chasseur")');
    await capturer(p, 'combat-classes');
    await verifier(p);
    await membre(p, 'Dorian Hale');
    await touche(p, /^Tir unique/).click();
    await touche(p, /^Dégâts /).click();
    await dialogue(p, 'cible-chasseur');
    const butor = p.getByRole('dialog').getByRole('button', { name: /Le Butor/ });
    for (const mot of ['Chasseur', 'Flak\u00a0: deux jets, le meilleur compte', 'Peu maniable\u00a0: −4 pour toucher']) assert.match(await butor.innerText(), new RegExp(mot, 'i'));
    assert.doesNotMatch(await p.getByRole('dialog').getByRole('button', { name: /La Mante/ }).innerText(), /Flak|maniable/);
    await fermerPage(p);
  });

  test('la fiche d’un vaisseau s’ouvre du combat et de la liste ; la tablette montrable ne garde aucun chiffre', async () => {
    const p = await combat();
    await touche(p, 'Fiche').click();
    await p.waitForSelector('article[aria-label="Fiche du Colibri"]');
    await capturer(p, 'fiche');
    await verifier(p);
    await touche(p, 'Revenir au combat').click();
    await carte(p, 'Le Colibri');
    await onglet(p, 'Vaisseaux');
    await p.waitForSelector('.ts-esp-navire');
    await capturer(p, 'galerie');
    await verifier(p);
    await touche(p, 'Ouvrir la fiche de La Mante').click();
    await p.waitForSelector('article[aria-label="Fiche de La Mante"]');
    await capturer(p, 'fiche-mj');
    await verifier(p);
    await touche(p, 'Dégâts…').click();
    await dialogue(p, 'fiche-degats');
    await touche(p, '4 de dégâts').click();
    await p.waitForFunction("document.querySelector('input[aria-label=\"Coque de La Mante\"]').value === '17'");
    await p.getByRole('radio', { name: 'Désactivé' }).first().click();
    await p.waitForSelector('text=Tout réparer');
    // The fight says the same hull: there is only one.
    await p.locator('.ts-esp-seance button').first().click();
    await p.waitForSelector('button[aria-label^="PV de La Mante"]:has-text("17")');
    await onglet(p, 'Vaisseaux');
    await touche(p, 'Tous les vaisseaux').click();
    await p.waitForSelector('.ts-esp-tuile strong:text("17")');
    await touche(p, 'Ouvrir la fiche du Butor').click();
    await p.waitForSelector('article[aria-label="Fiche du Butor"]');
    await capturer(p, 'fiche-catalogue');
    await verifier(p);
    // Someone aboard opens their own sheet.
    await p.locator('.ts-ruban-visage', { hasText: 'Le Colibri' }).click();
    await touche(p, 'Changer les postes du Colibri').click();
    await dialogue(p, 'fiche-postes');
    await touche(p, 'Fermer').click();
    await touche(p, 'Ouvrir la fiche de Teo Brandt').click();
    await p.waitForSelector('article[aria-label*="Teo Brandt"]');
    await onglet(p, 'Vaisseaux');
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await p.waitForFunction("!document.querySelector('.ts-ruban')");
    assert.equal(await p.locator('.ts-centre :is(button, input)').count(), 0);
    assert.doesNotMatch(await p.locator('.ts-centre').innerText(), /\d|PV|Mante|Butor/);
    await capturer(p, 'montrable');
    await onglet(p, 'Combat');
    await p.waitForSelector('.ts-sol-tourne h1');
    assert.equal(await p.locator('.ts-centre :is(button, input)').count(), 0);
    assert.doesNotMatch((await p.locator('.ts-centre').innerText()).replace(/Round 1/i, ''), /\d|PV|Mante/);
    await capturer(p, 'montrable-combat');
    await fermerPage(p);
  });

  test('l’écran des joueurs : l’ordre montré, le nom de qui joue, le round, aucun autre chiffre', async () => {
    const p = await combat();
    // The order is shown by the key of the column at the right (`regie/`): here, by what that key sends.
    await p.evaluate(`window.__acces.commander([{ sorte: 'table/fil:calque', forme: 1, donnees: { calque: 'initiative', pose: { genre: 'episode', episode: '${EP}' } } }]).then(() => undefined)`);
    const vue = await p.evaluate('window.__montree()') as VueTable;
    await fermerPage(p);
    // The core gives a picture to whoever the package has a portrait for; the example names none yet.
    for (const [i, x] of Object.values(vue.annuaire).entries()) x.media = `00${i + 1}a`;
    const q = await page({ vue, attendre: '.tsj-ordre-large' });
    const dit = await q.locator('.ts-vue-joueurs').innerText();
    assert.match(dit, /Colibri/);
    assert.doesNotMatch(dit.replace(/Round 1/, ''), /\d|PV|\bCA\b/);
    // 4.5 % of the height, the least a text of the players' screen may have.
    assert.deepEqual(await q.evaluate("(() => { const r = document.querySelector('.ts-vue-joueurs').getBoundingClientRect(); return [...document.querySelectorAll('.tsj-ordre-large *, .tsj-ordre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).filter((e) => parseFloat(getComputedStyle(e).fontSize) < r.height * 0.0445).map((e) => e.textContent); })()"), []);
    await capturer(q, 'joueurs');
    await fermerPage(q);
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
