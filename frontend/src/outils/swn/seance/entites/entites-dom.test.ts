// The characters in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `coquille/coquille-dom.test.ts`; without it the file is skipped). The page plays the example session itself, with the real
// engine on the store in memory: a key that is touched writes, and the screen reads again. No server; the API is intercepted.
//
// `ENTITES_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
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
import { CONTEXTE_ESSAI } from './essai-entites';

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
const CAPTURES = process.env.ENTITES_CAPTURES;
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
import { accesEssai } from '/src/outils/swn/seance/entites/essai-entites.ts';
import { useEtats } from '/src/outils/table/seance/donnees/contexte.tsx';
import { journalDe } from '/src/outils/table/seance/journal/tenue.ts';
import PanneauVaisseau from '/src/outils/swn/seance/entites/fiche-vaisseau.tsx';

const { paquet, bail, univers } = window.__essai;
const local = accesEssai(paquet, bail, { univers, adresseMedia: (ref) => '/essai-media/' + ref });
// With ?acces=serveur: the same play, said to be online.
const enLigne = { mode: 'serveur', connexion: 'direct' };
const acces = new URLSearchParams(location.search).get('acces') === 'serveur' ? { ...local, etat: () => enLigne } : local;
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'relais', mise_en_place: 'tout' } }]);
window.__acces = acces;
window.__journalLu = () => journalDe(acces).lire().pret;
const tenue = tenirSeance(() => acces);
// The panel of a ship, where the part « Vaisseaux » would put it: the core gives it its document.
function Vaisseau() {
  const espace = 'entite:' + (new URLSearchParams(location.search).get('essai') || 'vaisseau.le-colibri');
  const document = useEtats().etats[espace];
  return document ? h(PanneauVaisseau, { espace, document }) : null;
}
// With the banner of the journal, as the registry of the page lays it: it carries the one « Annuler » of a gesture.
const registre = rassemblerCoquille({ parties: [
  { onglet: 'personnages', charger: () => import('/src/outils/swn/seance/entites/personnages.tsx') },
  { onglet: 'vaisseaux', charger: async () => ({ default: Vaisseau }) },
], messages: () => import('/src/outils/table/seance/journal/bandeau.tsx') }, []);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
      h(Route, { path: '/univers/:id/outils/swn/personnages/:cible', element: h('p', { id: 'fiche-de-l-outil' }) }),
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

/** A part of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(options: { onglet?: string; attendre?: string; catalogue?: boolean; enLigne?: boolean } = {}): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const url = r.request().url();
    if (url.includes('/personnages/catalogue') && options.catalogue === false) return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'introuvable', message: '' }) });
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(url.includes('/personnages/catalogue') ? CONTEXTE_ESSAI.personnages.catalogue
        : url.includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.route('**/essai-media/*', (r: Any) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(r.request().url().split('/').at(-1)!) }));
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet: SEANCE_EXEMPLE.paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}?onglet=${options.onglet ?? 'personnages'}${options.enLigne ? '&acces=serveur' : ''}`);
  await p.waitForSelector(options.attendre ?? '.ts-ent-carte .ts-ent-ca');
  // The banner offers the way back of what is done after its first reading: a finger is never that quick, a test is.
  await p.waitForFunction('window.__journalLu()');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const etatDe = (p: Any, qui: string): Promise<Any> => p.evaluate(`window.__acces.lireEtats(['entite:${qui}']).then((e) => e['entite:${qui}'].etat)`);
const ouvrir = async (p: Any, nom: string): Promise<void> => { await touche(p, `Ouvrir la fiche ${deNom(nom)}`).click(); await p.waitForSelector(`article[aria-label="Fiche ${deNom(nom)}"]`); };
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
  ...[...document.querySelectorAll('.ts-centre .ts-ent-defile, .ts-centre .ts-ent-fiche, .ts-centre .ts-bloc, .ts-centre .ts-bloc-corps, .ts-centre .ts-panneau-corps, .ts-ent')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows'),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

describe('Les personnages dans la vraie coquille, joués par la page (DOM réel)', { ...opts, timeout: 120000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-entites-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-entites',
          resolveId: (id) => (id === '/essai-entites-page.tsx' ? '\0essai-entites-page.tsx' : null),
          load: (id) => (id === '\0essai-entites-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-entites-page.tsx"></script></body></html>'));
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

  test('la galerie : tout le monde, les PV réglés sur place et défaits, un nom cherché', async () => {
    const p = await page();
    await verifier(p);
    await capturer(p, 'galerie');
    const pv = p.getByRole('textbox', { name: 'PV de Dorian Hale' });
    await touche(p, 'Retirer un : PV de Dorian Hale').click();
    await touche(p, 'Retirer un : PV de Dorian Hale').click();
    await p.waitForSelector('.ts-colonne .ts-geste:has-text("Dorian Hale")');
    assert.deepEqual([await p.locator('.ts-ent-avis').count(), await p.getByRole('button', { name: 'Annuler', exact: true }).count()], [0, 1]);
    await p.waitForFunction("document.querySelector('input[aria-label=\"PV de Dorian Hale\"]').value === '20'");
    assert.equal((await etatDe(p, 'pj.dorian-hale')).jeu.pv_actuels, 20);
    await verifier(p);
    await touche(p, 'Annuler').click();
    await p.waitForFunction("document.querySelector('input[aria-label=\"PV de Dorian Hale\"]').value === '21'");
    assert.equal(await pv.inputValue(), '21');
    await p.getByRole('textbox', { name: 'Chercher un nom' }).fill('rhea');
    await p.waitForFunction("document.querySelectorAll('.ts-ent-carte').length === 0");
    assert.equal(await p.locator('.ts-ent-tuile').count(), 1);
    await verifier(p);
    await capturer(p, 'recherche');
    await fermerPage(p);
  });

  test('la fiche d’un joueur : on lance, on ajoute l’attribut, on annule ; l’inventaire se range', async () => {
    const p = await page();
    await ouvrir(p, 'Ilse Varn');
    await verifier(p);
    await capturer(p, 'pj');
    await p.evaluate("document.querySelector('.ts-ent-defile').scrollTo(0, 9999)");
    await capturer(p, 'pj-bas');
    await touche(p, /^Lancer : Conduite/).click();
    await p.waitForSelector('text=Avec quel attribut ?');
    const avant = Number(await p.locator('.ts-jet-total, .ts-jet strong').first().textContent());
    await p.getByRole('radio', { name: 'DEX +1', exact: true }).click();
    await p.waitForFunction((n: number) => Number(document.querySelector('.ts-jet-total, .ts-jet strong')!.textContent) === n + 1, avant);
    await verifier(p);
    await capturer(p, 'pj-jet');
    await touche(p, 'Annuler ce jet').click();
    await p.waitForFunction("!document.querySelector('.ts-ent-attributs')");

    await touche(p, 'Pistolet court, sur soi : changer de place').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'inventaire-ranger');
    await touche(p, 'Laisser à bord').click();
    await p.waitForSelector('button[aria-label="Pistolet court, à bord : changer de place"]');
    await touche(p, 'Ajouter un objet').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'inventaire-ajout');
    await p.getByRole('dialog').getByRole('textbox').first().fill('Une clé rouillée');
    await touche(p, 'Ajouter « Une clé rouillée », hors catalogue').click();
    await p.waitForSelector('button[aria-label="Une clé rouillée, dans le sac : changer de place"]');
    await fermerPage(p);
  });

  test('un doigt qui balaie passe à la fiche suivante, et fait le tour ; le ruban y mène aussi', async () => {
    const p = await page();
    await ouvrir(p, 'Ilse Varn');
    const cdp = await p.context().newCDPSession(p);
    const balayer = async (de: number, a: number, y = 990): Promise<void> => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: de, y }] });
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: de + ((a - de) * i) / 6, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    // On the gap beside the blocks: nothing there is a key.
    const y = await p.evaluate("(() => { const r = document.querySelector('.ts-ent-tete').getBoundingClientRect(); return r.top + 20; })()") as number;
    const x = await p.evaluate("(() => { const r = document.querySelector('.ts-ent-qui h1').getBoundingClientRect(); return r.left + 10; })()") as number;
    await balayer(x + 140, x - 20, y);
    await p.waitForSelector('article[aria-label="Fiche de Dorian Hale"]');
    await balayer(x - 20, x + 140, y);
    await p.waitForSelector('article[aria-label="Fiche d’Ilse Varn"]');
    await balayer(x - 20, x + 140, y);
    await p.waitForFunction("!document.querySelector('article[aria-label=\"Fiche d’Ilse Varn\"]')");
    // A short one does nothing; the strip goes straight to someone.
    await p.locator('.ts-ent-ruban button[aria-label^="Rhea Maddox"], .ts-ent-ruban button:has-text("Rhea Maddox")').first().click();
    await p.waitForSelector('article[aria-label="Fiche de Rhea Maddox"]');
    await fermerPage(p);
  });

  test('les autres fiches tiennent : pouvoirs, escouade, PNJ sans image ni chiffres, personnage à zéro', async () => {
    const p = await page();
    await ouvrir(p, 'Mina Ostrow');
    await touche(p, 'Voir ses 4 pouvoirs').click();
    await p.waitForSelector('text=Contre-chant');
    await verifier(p);
    await capturer(p, 'pj-pouvoirs');
    const dans = async (nom: string, image?: string): Promise<void> => {
      await touche(p, 'Tous les personnages').click();
      await p.locator(`.ts-ent-tuile:has-text("${nom}")`).click();
      await p.waitForSelector(`article[aria-label="Fiche ${deNom(nom)}"]`);
      await verifier(p);
      if (image) await capturer(p, image);
    };
    await dans('Rhea Maddox', 'pnj');
    await p.evaluate("document.querySelector('.ts-ent-defile').scrollTo(0, 9999)");
    await capturer(p, 'pnj-bas');
    await p.evaluate("document.querySelector('.ts-ent-defile').scrollTo(0, 0)");
    await touche(p, 'Montrer le portrait').click();
    await p.waitForSelector('text=Remettre l’écran d’avant');
    await verifier(p);
    await capturer(p, 'pnj-portrait-montre');
    await dans('Gardes du relais', 'escouade');
    await dans('Osric Tallow', 'pnj-sans-stats');
    await dans('Garrick Pell', 'pnj-sans-portrait');
    await touche(p, 'Tous les personnages').click();
    const pv = p.getByRole('textbox', { name: 'PV d’Ilse Varn' });
    await pv.fill('0');
    await pv.press('Enter');
    await p.waitForSelector('.ts-ent-carte:has-text("Hors de combat")');
    await ouvrir(p, 'Ilse Varn');
    await verifier(p);
    await capturer(p, 'pj-zero');
    await fermerPage(p);
  });

  test('la fiche d’un vaisseau tient, et quelqu’un change de poste', async () => {
    const p = await page({ onglet: 'vaisseaux', attendre: 'article[aria-label="Fiche du Colibri"]' });
    await verifier(p);
    await capturer(p, 'vaisseau');
    // The space fight of the example names its captain: the post changes hands, and comes back.
    await touche(p, 'Changer les postes du Colibri').click();
    await p.waitForSelector('button[aria-label="Ilse Varn, Capitaine"][aria-pressed="true"]');
    await verifier(p);
    await touche(p, 'Dorian Hale, Capitaine').click();
    await p.waitForSelector('button[aria-label="Dorian Hale, Capitaine"][aria-pressed="true"]');
    await p.getByRole('dialog').getByRole('button', { name: 'Fermer', exact: true }).click();
    await p.waitForSelector('.ts-nav-membre:has-text("Dorian Hale"):has-text("Capitaine")');
    await touche(p, 'Annuler').click();
    await p.waitForSelector('.ts-nav-membre:has-text("Ilse Varn"):has-text("Capitaine")');
    await fermerPage(p);
  });

  test('sans catalogue, la fiche le dit et les PV se règlent encore', async () => {
    const p = await page({ catalogue: false, attendre: '.ts-ent-carte' });
    await ouvrir(p, 'Mina Ostrow');
    await p.waitForSelector('text=ne se calcule pas ici');
    await verifier(p);
    await capturer(p, 'pj-sans-catalogue');
    await touche(p, 'Retirer un : PV de Mina Ostrow').click();
    await p.waitForFunction("document.querySelector('input[aria-label=\"PV de Mina Ostrow\"]').value === '10'");
    await fermerPage(p);
  });

  test('la tablette tournée vers les joueurs : chacun lit sa CA et règle ses PV du doigt ; rien des PNJ, et le MJ retrouve son écran', async () => {
    const p = await page();
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await p.waitForFunction("!document.querySelector('.ts-centre .ts-ent-outils')");
    assert.equal(await p.locator('.ts-centre button').count(), 8);
    assert.equal(await p.locator('.ts-centre input').count(), 0);
    assert.equal(await p.locator('.ts-centre .ts-ent-ca').count(), 4);
    assert.doesNotMatch(await p.locator('.ts-centre').innerText(), /Rhea|Gardes|Osric|Pell|MJ/);
    await verifier(p);
    const dorian = p.getByRole('group', { name: /^PV de Dorian Hale/ }).first();
    await touche(p, 'Retirer un : PV de Dorian Hale').tap();
    await touche(p, 'Retirer un : PV de Dorian Hale').tap();
    await p.waitForFunction("[...document.querySelectorAll('.ts-ent-carte')].some((e) => /Dorian Hale[^]*\\b20\\b/.test(e.innerText))");
    assert.equal((await etatDe(p, 'pj.dorian-hale')).jeu.pv_actuels, 20);
    await touche(p, 'Ajouter un : PV de Dorian Hale').tap();
    await p.waitForFunction("[...document.querySelectorAll('.ts-ent-carte')].some((e) => /Dorian Hale[^]*\\b21\\b/.test(e.innerText))");
    assert.equal(await dorian.isVisible(), true);
    // A touch on the face opens nothing.
    await p.locator('.ts-ent-carte .ts-ent-visage').first().tap();
    assert.equal(await p.locator('.ts-centre article').count(), 0);
    await verifier(p);
    await capturer(p, 'montrable');
    await touche(p, 'Tablette montrable aux joueurs : revenir à mon écran').click();
    await p.waitForSelector('.ts-centre .ts-ent-outils');
    assert.equal(await p.getByRole('textbox', { name: 'PV de Dorian Hale' }).inputValue(), '21');
    await fermerPage(p);
  });

  test('« Fiche complète » : en ligne elle mène à la fiche de l’outil Personnages, d’où l’on revient à la séance ; dans l’app elle dit pourquoi non', async () => {
    const p = await page({ enLigne: true });
    await ouvrir(p, 'Ilse Varn');
    await verifier(p);
    await capturer(p, 'pj-en-ligne');
    await p.getByRole('link', { name: 'Fiche complète' }).click();
    await p.waitForSelector('#fiche-de-l-outil', { state: 'attached' });
    assert.equal(new URL(p.url()).pathname, `/univers/${UNIVERS_EXEMPLE}/outils/swn/personnages/41`);
    const retour = await p.evaluate('history.state.usr.retour');
    assert.equal(retour.libelle, 'la séance');
    assert.match(retour.adresse, /\/jeu\?onglet=personnages/);
    // Back on the sheet that was left, not on the gallery. The page is loaded anew first: on the site the way back makes another
    // access of the session, and what the screen remembered went with the first one.
    await p.reload();
    await p.waitForSelector('#fiche-de-l-outil', { state: 'attached' });
    await p.goBack();
    await p.getByRole('link', { name: 'Fiche complète' }).waitFor();
    assert.match(await p.locator('.ts-ent-defile').innerText(), /Ilse Varn/);
    assert.equal(await p.locator('.ts-ent-carte').count(), 0);
    // Taken once: the gallery stays open when one goes there.
    await touche(p, 'Tous les personnages').click();
    await p.waitForSelector('.ts-ent-carte');
    await fermerPage(p);
    const app = await page();
    await ouvrir(app, 'Ilse Varn');
    const eteint = app.getByRole('link', { name: /Fiche complète/ });
    assert.deepEqual([await eteint.isDisabled(), await eteint.innerText()], [true, 'Fiche complète\nSur le site, en ligne']);
    await fermerPage(app);
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
