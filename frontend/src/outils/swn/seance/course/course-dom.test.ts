// The race in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `entites/entites-dom.test.ts`; without it the file is skipped). The page plays the example session itself, with the real engine on
// the store in memory, and a second race that has every kind of stage. No server; the API is intercepted.
//
// `COURSE_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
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
import { CONTEXTE_ESSAI, COURSE_ESSAI } from './essai-course';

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
const CAPTURES = process.env.COURSE_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

// `?essai=joueurs`: the players' screen alone, at the size of a television.
const ENTREE = `
import { createElement as h, useEffect, useState } from 'react';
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
import { MODULES_SEANCE } from '/src/outils/table/seance/modules.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenirSeance } from '/src/outils/table/seance/donnees/contexte.tsx';
import { accesCourse } from '/src/outils/swn/seance/course/essai-course.ts';
import { aUneCourse } from '/src/outils/swn/seance/course/presence.ts';

const { paquet, bail, univers } = window.__essai;
const acces = accesCourse(paquet, bail, { univers, adresseMedia: (ref) => '/essai-media/' + ref });
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'sillage', mise_en_place: 'tout' } }]).catch(() => undefined);
window.__acces = acces;
// The two lines of the registry this folder asks for, as the hand that assembles will write them.
Object.assign(MODULES_SEANCE['swn/course'], { panneau: () => import('/src/outils/swn/seance/course/panneau.tsx'), vueJoueurs: () => import('/src/outils/swn/seance/course/vue-joueurs.tsx') });
const registre = rassemblerCoquille({
  parties: [{ onglet: 'course', charger: () => import('/src/outils/swn/seance/course/course.tsx'), presente: aUneCourse }],
  regie: () => import('/src/outils/table/seance/coquille/regie.tsx'), messages: () => import('/src/outils/table/seance/journal/bandeau.tsx'),
}, []);
const tenue = tenirSeance(() => acces);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
    )))))),
);
`;

/** An invented picture for a file the example only names: a plain drawing, never bytes of the repository. */
const dessin = (ref: string): string => {
  const n = parseInt(ref.slice(0, 4), 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="hsl(${(n * 47) % 360} 32% 18%)"/><path d="M90 210 L320 120 L560 200 L470 250 L300 270 Z" fill="hsl(${(n * 47 + 40) % 360} 30% 62%)"/><circle cx="330" cy="185" r="26" fill="hsl(${(n * 47 + 180) % 360} 60% 60%)"/></svg>`;
};

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The example session, where the players' weapon has the two traits that read the class of a target. */
const CONTRE_CHASSEUR = JSON.parse(JSON.stringify(SEANCE_EXEMPLE.paquet), (cle, x: Any) => (x?.cle === 'canon-jumele' && Array.isArray(x.traits) ? { ...x, traits: ['flak', 'peu_maniable'] } : x)) as typeof SEANCE_EXEMPLE.paquet;

/** The race of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(paquet = SEANCE_EXEMPLE.paquet, catalogue: unknown = CONTEXTE_ESSAI.personnages.catalogue): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const url = r.request().url();
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(url.includes('/personnages/catalogue') ? catalogue
        : url.includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.route('**/essai-media/*', (r: Any) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(r.request().url().split('/').at(-1)!) }));
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}?onglet=course`);
  await p.waitForSelector('.ts-crs');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const etat = (p: Any, cle = COURSE_ESSAI): Promise<Any> => p.evaluate(`window.__acces.lireEtats(['episode:${cle}']).then((e) => e['episode:${cle}'].etat)`);
/** The state once it holds what the test waits for, and the screen has it. */
async function attendre(p: Any, quoi: (e: Any) => boolean): Promise<Any> {
  await p.waitForFunction(`window.__acces.lireEtats(['episode:${COURSE_ESSAI}']).then((l) => { const x = l['episode:${COURSE_ESSAI}']; return x ? (${quoi.toString()})(x.etat) : false; })`);
  await p.waitForFunction("!document.querySelector('.ts-crs-principal') || !document.querySelector('.ts-crs-principal').disabled");
  return etat(p);
}
const jouer = (p: Any, nom: string, donnees: unknown = {}): Promise<void> =>
  p.evaluate(`window.__acces.commander([{ sorte: 'swn/course:${nom}', forme: 1, espace: 'episode:${COURSE_ESSAI}', donnees: ${JSON.stringify(donnees)} }]).then(() => undefined)`);
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.waitForFunction('[...document.images].every((i) => i.complete && i.naturalWidth > 0)');
  await p.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' });
};
/** What a finger may touch: never under 44 px, a zone wider than its drawing included. */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('.ts-centre :is(button, input, [role=radio])')].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), z = getComputedStyle(e, '::after');
  const zone = z.content !== 'none' && z.position === 'absolute' ? { l: parseFloat(z.width) || 0, h: parseFloat(z.height) || 0 } : { l: 0, h: 0 };
  const c = e.closest('.ts-champ'), b = c ? c.getBoundingClientRect() : r;
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: Math.max(b.width, zone.l), h: Math.max(b.height, zone.h) };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways, no text is under 14 px, no word leaves its key, and there is one plain key. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-centre .ts-crs, .ts-centre .ts-crs-moment, .ts-centre .ts-bloc, .ts-centre .ts-bloc-corps, .ts-centre .ts-panneau-corps, .ts-centre .ts-touche, .ts-centre .ts-crs-ligne, .ts-centre [role=radiogroup]')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows: ' + e.textContent.trim().slice(0, 40)),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
  ...(document.querySelectorAll('.ts-centre .ts-principal').length > 1 ? ['more than one plain key'] : []),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };
/** Opens the race of the test from the list. */
async function ouvrir(p: Any): Promise<void> {
  await touche(p, 'Toutes les courses').click();
  await touche(p, 'Ouvrir la course : La course du chenal').click();
  await p.waitForSelector('.ts-crs-preparation');
  await attendre(p, (e) => Object.keys(e.v).length === 5);
}

describe('La course dans la vraie coquille, jouée par la page (DOM réel)', { ...opts, timeout: 180000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-course-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-course',
          resolveId: (id) => (id === '/essai-course-page.tsx' ? '\0essai-course-page.tsx' : null),
          load: (id) => (id === '\0essai-course-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-course-page.tsx"></script></body></html>'));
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

  test('on ouvre une course depuis la liste, on place l’équipage, on part ; partir se défait', async () => {
    const p = await page();
    await touche(p, 'Toutes les courses').click();
    await p.waitForSelector('.ts-crs-liste');
    await verifier(p);
    await capturer(p, 'liste');
    await touche(p, 'Ouvrir la course : La course du chenal').click();
    await p.waitForSelector('.ts-crs-preparation');
    await attendre(p, (e) => Object.keys(e.v).length === 5);
    assert.equal(await p.getByText('introuvable').count(), 0, 'every skill is known: nothing is said');
    await verifier(p);
    await capturer(p, 'preparation');
    await p.getByRole('group', { name: 'Dé d’initiative du Colibri' }).getByRole('button', { name: '6', exact: true }).click();
    await attendre(p, (e) => e.v.colibri.initiative !== null);
    const poste = touche(p, 'Dorian Hale : Comms');
    await poste.click();
    await attendre(p, (e) => e.v.colibri.equipage['pj.dorian-hale'].postes.length === 2);
    await touche(p, 'Dorian Hale : Artillerie').click();
    await attendre(p, (e) => e.v.colibri.equipage['pj.dorian-hale'].postes.join() === 'comms');
    await verifier(p);
    await touche(p, 'Partir : Rade').click();
    await p.waitForSelector('text=Étape 1 sur 4');
    await verifier(p);
    await capturer(p, 'actions-chauffe');
    // The journal is in sight: the way back is its own key, and the column says nothing.
    assert.equal(await p.locator('.ts-geste').count(), 0);
    await touche(p, /^Annuler : /).last().click();
    await p.waitForSelector('.ts-crs-preparation');
    await fermerPage(p);
  });

  test('un tour : on tire, on règle le tir au journal, une crise à la place du coup, on règle un vaisseau', async () => {
    const p = await page(CONTRE_CHASSEUR);
    await ouvrir(p);
    await jouer(p, 'initiative', { concurrent: 'colibri', de: 8 });
    await jouer(p, 'partir');
    await attendre(p, (e) => e.phase === 'actions');
    for (let n = 0; n < 6 && (await etat(p)).actif !== 'colibri'; n += 1) {
      const { pas } = await etat(p);
      await p.locator('.ts-crs-principal').click();
      await p.waitForFunction(`window.__acces.lireEtats(['episode:${COURSE_ESSAI}']).then((l) => l['episode:${COURSE_ESSAI}'].etat.pas > ${pas})`);
      await p.waitForFunction("!document.querySelector('.ts-crs-principal').disabled");
    }
    await p.waitForSelector('.ts-crs-actif[aria-label="Le Colibri"]');
    await verifier(p);
    await capturer(p, 'actions');
    // Who is aboard is a face: the actions under them are those of the one that is touched.
    const aBord = p.getByRole('group', { name: 'Équipage : Le Colibri' }).getByRole('button');
    assert.equal(await aBord.count(), 4);
    for (const nom of ['Ilse Varn', 'Dorian Hale']) {
      await aBord.filter({ hasText: nom }).click();
      assert.equal(await aBord.filter({ hasText: nom }).getAttribute('aria-pressed'), 'true');
      assert.equal(await p.getByRole('heading', { name: 'Artillerie', exact: true }).count(), nom === 'Dorian Hale' ? 1 : 0);
    }
    await p.locator('.ts-acte:not(:disabled)').first().click();
    await p.waitForSelector('section[aria-label="À régler"]');
    await verifier(p);
    await capturer(p, 'tir-a-regler');
    await touche(p, 'L’app lance pour toucher').click();
    await p.waitForSelector('role=group[name="Dégâts"]');
    await p.getByRole('textbox', { name: 'Dégâts : autre nombre' }).fill('30');
    await p.getByRole('textbox', { name: 'Dégâts : autre nombre' }).press('Enter');
    await p.waitForSelector('role=group[name="Qui est touché"]');
    await verifier(p);
    await capturer(p, 'qui-est-touche');
    const visee = (nom: RegExp) => p.getByRole('group', { name: 'Qui est touché' }).getByRole('button', { name: nom }).innerText();
    assert.match(await visee(/Butor/), /Chasseur\s+Flak\s: deux jets, le meilleur compte\s+Peu maniable\s: −4 pour toucher/);
    assert.match(await visee(/Mante/), /Frégate/);
    assert.doesNotMatch(await visee(/Mante/), /Flak|Peu maniable/, 'rien ne change contre une frégate');
    await p.getByRole('group', { name: 'Qui est touché' }).getByRole('button', { name: /Mante/ }).click();
    await attendre(p, (e) => Object.keys(e.coups).length === 1);
    await touche(p, 'Une crise à la place').click();
    await attendre(p, (e) => Object.keys(e.v.mante.crises).length === 1);
    await touche(p, 'Reprendre le coup').click();
    await attendre(p, (e) => Object.keys(e.v.mante.crises).length === 0);
    await touche(p, 'Changer').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'cible-chasseur');
    await p.getByRole('dialog').getByRole('button', { name: /Butor/ }).click();
    await attendre(p, (e) => e.v.mante.pv === e.v.mante.pv_max && e.v.butor.pv < e.v.butor.pv_max);
    await p.locator('.ts-crs-tete-ordre').filter({ hasText: 'Le Héron' }).click();
    await touche(p, 'Régler Le Héron').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'regler');
    await touche(p, 'Brèche de coque').click();
    await attendre(p, (e) => Object.keys(e.v.heron.crises).length === 1);
    await p.getByRole('group', { name: 'Dégâts à Le Héron' }).getByRole('button', { name: /^3/ }).click();
    await attendre(p, (e) => e.v.heron.pv === e.v.heron.pv_max - 3);
    await touche(p, 'Parasites').click();
    await attendre(p, (e) => e.v.heron.carte === 'parasites');
    await touche(p, 'Fermer').click();
    await touche(p, /^Jouer la carte : Parasites/).click();
    await p.getByRole('group', { name: 'Contre qui' }).getByRole('button', { name: /Mante/ }).click();
    // Taken now, or at the next stage from a ship that has played: the dice of the order say which.
    await attendre(p, (e) => e.v.heron.carte === null && (e.v.mante.pc < 3 || e.v.mante.malus === 2));
    await touche(p, /^Le tour de rade : voir les étapes/).click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'etapes');
    await touche(p, /^Reprendre juste avant cette étape/).click();
    await p.waitForSelector('.ts-crs-preparation');
    await attendre(p, (e) => e.phase === 'preparation' && e.v.butor.pv === e.v.butor.pv_max);
    await p.locator('.ts-geste').getByRole('button', { name: 'Annuler', exact: true }).click();
    await attendre(p, (e) => e.phase === 'actions' && Object.keys(e.v.heron.crises).length === 1);
    await fermerPage(p);
  });

  test('une compétence de poste que le catalogue ne connaît pas se dit, avant le départ', async () => {
    const catalogue = structuredClone(CONTEXTE_ESSAI.personnages.catalogue);
    catalogue.natures.competences = (catalogue.natures.competences as { cle: string }[]).filter((x) => x.cle !== 'tir') as never;
    const p = await page(SEANCE_EXEMPLE.paquet, catalogue);
    await ouvrir(p);
    await p.waitForSelector('text=« tir » (Artillerie)');
    assert.equal((await p.locator('.ts-crs-preparation [role=status]').allInnerTexts()).filter((x: string) => /pilotage|reparation|programmation|commandement/.test(x)).length, 0, 'only the one it does not know');
    await verifier(p);
    await capturer(p, 'competence-inconnue');
    await fermerPage(p);
  });

  test('les jets, le classement, les caisses, la patrouille, le podium ; les joueurs voient la course', async () => {
    const p = await page();
    await ouvrir(p);
    await jouer(p, 'initiative', { concurrent: 'colibri', de: 8 });
    await touche(p, 'Montrer la course aux joueurs').click();
    await p.waitForSelector('.ts-vue-joueurs .tsj-crs');
    await jouer(p, 'partir');
    await jouer(p, 'jets_lancer');
    await p.waitForSelector('role=group[name="Total du Colibri"]');
    await verifier(p);
    await p.getByRole('group', { name: 'Total du Colibri' }).getByRole('button').first().click();
    await p.waitForSelector('text=Arrivée de l’étape');
    await touche(p, 'Valider les points').click();
    await attendre(p, (e) => e.valide);
    await verifier(p);
    await touche(p, 'Partir : étape 2, Portes').click();
    await attendre(p, (e) => e.etape === 2);
    await jouer(p, 'route', { concurrent: 'colibri', route: 'entre' });
    await p.locator('.ts-crs-tete-ordre').filter({ hasText: 'Chasseur 1' }).click();
    await p.waitForSelector('role=radiogroup[name="État de Chasseur 1"]');
    await verifier(p);
    await capturer(p, 'chasseur');
    await jouer(p, 'jets_lancer');
    await p.waitForSelector('role=group[name="Total du Colibri"]');
    await verifier(p);
    await capturer(p, 'jets');
    await p.getByRole('group', { name: 'Total du Colibri' }).getByRole('button', { name: /choc/ }).first().click();
    await p.waitForSelector('text=Arrivée de l’étape');
    await verifier(p);
    await capturer(p, 'classement');
    await touche(p, 'Valider les points').click();
    await attendre(p, (e) => e.valide);
    await touche(p, 'Partir : étape 3, Balises').click();
    await attendre(p, (e) => e.phase === 'caisses');
    for (let n = 0; n < 6; n += 1) {
      const e = await etat(p);
      if (e.v.colibri.manche.d6 !== null || e.caisses === 0) break;
      const principale = p.locator('.ts-crs-principal');
      if (await principale.count() && /caisses/.test(await principale.innerText())) { await principale.click(); await attendre(p, (x) => x.v.colibri !== undefined); }
      await p.waitForFunction("document.querySelector('.ts-crs-attendue .ts-nombre:not(:disabled)') || !document.querySelector('.ts-crs-attendue')");
      await verifier(p);
      await capturer(p, 'caisses');
      if (await p.locator('.ts-crs-attendue .ts-nombre').count()) await touche(p, 'L’app lance le dé du Colibri').click();
      await attendre(p, (x) => x.v.colibri.manche.d6 !== null || x.caisses === 0);
    }
    await verifier(p);
    await jouer(p, 'jets_lancer');
    await jouer(p, 'jeter', { concurrent: 'colibri', total: 15 });
    await jouer(p, 'valider');
    await touche(p, 'Partir : Le phare').click();
    await p.waitForSelector('role=alertdialog[name="Cette étape montre une image surprise"]');
    await capturer(p, 'surprise');
    assert.equal((await etat(p)).etape, 3);
    await touche(p, 'Partir sans l’écran').click();
    await p.waitForSelector('.ts-crs-podium');
    await p.waitForSelector('.ts-vue-joueurs .tsj-crs-podium');
    await verifier(p);
    await capturer(p, 'podium');
    await touche(p, 'Finir la course').click();
    await p.waitForSelector('text=Course finie');
    await fermerPage(p);
  });

  test('l’écran des joueurs, en grand : aucun PV, aucun jet, aucune touche ; la tablette montrable non plus', async () => {
    const p = await page();
    await ouvrir(p);
    await jouer(p, 'initiative', { concurrent: 'colibri', de: 8 });
    await touche(p, 'Montrer la course aux joueurs').click();
    await jouer(p, 'partir');
    const grand = async (nom: string): Promise<void> => {
      await p.addStyleTag({ content: '.essai-grand .ts-vue-joueurs { position: fixed !important; inset: 0; z-index: 9999; width: 1366px !important; height: 768px; } body:has(.essai-grand) * { visibility: hidden; } .essai-grand .ts-vue-joueurs, .essai-grand .ts-vue-joueurs * { visibility: visible !important; }' });
      await p.evaluate("document.querySelector('.ts-vue-joueurs').parentElement.classList.add('essai-grand')");
      const vue = p.locator('.ts-vue-joueurs').first();
      await vue.locator('.tsj-crs').first().waitFor();
      assert.doesNotMatch(await vue.innerText(), /PV|CA |PC|2d6|choc/i);
      assert.equal(await vue.locator('button').count(), 0);
      assert.deepEqual(await p.evaluate("(() => { const v = document.querySelector('.essai-grand .ts-vue-joueurs'); const h = v.getBoundingClientRect().height; return [...v.querySelectorAll('.tsj-crs *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < h * .0449).map((e) => e.textContent); })()"), [], 'aucun texte sous 4,5 % de la hauteur');
      if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await vue.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' }); }
      await p.evaluate("document.querySelector('.essai-grand').classList.remove('essai-grand')");
    };
    await p.waitForFunction("document.querySelector('.ts-vue-joueurs').innerText.includes('Étape 1')");
    await grand('joueurs-etape');
    await jouer(p, 'jets_lancer');
    await jouer(p, 'jeter', { concurrent: 'colibri', total: 11 });
    await p.waitForFunction("document.querySelector('.ts-vue-joueurs').innerText.includes('Arrivée')");
    await grand('joueurs-arrivee');
    await jouer(p, 'valider');
    await jouer(p, 'partir');
    await jouer(p, 'jets_lancer');
    await jouer(p, 'jeter', { concurrent: 'colibri', total: 14 });
    await jouer(p, 'valider');
    await p.waitForFunction("document.querySelectorAll('.ts-vue-joueurs .tsj-crs-gain').length === 5");
    await grand('joueurs-valide');
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await p.waitForSelector('.ts-crs-montrable');
    assert.equal(await p.locator('.ts-centre :is(button, input)').count(), 0);
    assert.doesNotMatch(await p.locator('.ts-centre').innerText(), /PV|CA |PC|2d6|choc/i);
    await capturer(p, 'montrable');
    await fermerPage(p);
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
