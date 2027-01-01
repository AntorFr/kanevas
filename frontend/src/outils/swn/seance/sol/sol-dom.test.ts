// The fights on the ground in the REAL shell, touched with a finger (Playwright's Chromium, as `coquille/coquille-dom.test.ts`; without
// it the file is skipped). The page plays the example session itself, with the real engine on the store in memory: a key that is
// touched writes, and the screen reads again. No server; the API is intercepted. The players' screen beside it is the real one too.
//
// `SOL_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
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
import { CONTEXTE_REPONSE } from './essai-sol';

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
const CAPTURES = process.env.SOL_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;
const EPISODE = 'embuscade-au-relais.2';
const GARDES = `${EPISODE}.gardes`;

const ENTREE = `
import { createElement as h, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useParams } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource-variable/fraunces/opsz.css';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';
import { MODES_SEANCE } from '/src/outils/table/seance/modes.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { SOCLE_COQUILLE, rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenirSeance } from '/src/outils/table/seance/donnees/contexte.tsx';
import { VueJoueurs } from '/src/outils/table/seance/joueurs/vue-joueurs.tsx';
import { RacineTable } from '/src/outils/table/seance/ui/index.ts';
import { SWN_SEANCE } from '/src/outils/swn/seance/registre.ts';
import { CONTEXTE_REPONSE, avecContexte, hasardSeme, jouerSol } from '/src/outils/swn/seance/sol/essai-sol.ts';

const adresse = (ref) => '/essai-media/' + ref;
const { paquet, bail, univers } = window.__essai;
const { acces, depot } = jouerSol(paquet, bail, { univers, adresseMedia: adresse, hasard: hasardSeme(7), retoucher: avecContexte(CONTEXTE_REPONSE) });
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'relais', mise_en_place: 'tout' } }]);
window.__acces = acces;
const tenue = tenirSeance(() => acces);
// The lines of this part, as the registry of the game system carries them.
const sol = { vueJoueurs: () => import('/src/outils/swn/seance/sol/vue-joueurs.tsx') };
Object.assign(SWN_SEANCE.modules['swn/sol'], sol);
const registre = rassemblerCoquille(SOCLE_COQUILLE, [{ outil: 'swn/seance', coquille: {
  parties: [{ onglet: 'personnages', charger: () => import('/src/outils/swn/seance/entites/personnages.tsx') }, { onglet: 'combat', charger: () => import('/src/outils/swn/seance/sol/combat.tsx') }],
  panneaux: [{ cle: 'combat-sol', charger: () => import('/src/outils/swn/seance/sol/panneaux.tsx'), auMj: true }],
} }]);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
/** The players' screen of the same session, in its own page of the test: what the core built, drawn as they see it. */
function Joueurs() {
  const [vue, setVue] = useState(null);
  useEffect(() => { let la = true; const lire = () => void acces.lireVue().then((v) => { if (la) setVue(v.vue); }); lire(); const fin = acces.suivre(lire); return () => { la = false; fin(); }; }, []);
  return h(RacineTable, null, h('div', { id: 'boite', style: { width: '1280px' } }, vue && h(VueJoueurs, { vue, adresseMedia: adresse, adresseArtefact: () => '', ecrans: (cle) => (cle === 'swn/sol' ? sol : undefined) })));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(location.pathname === '/univers/joueurs' ? h(Joueurs) :
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
    )))))),
);
`;

/** An invented picture for a file the example only names: a plain drawing, never bytes of the repository. */
const dessin = (ref: string): string => {
  const n = parseInt(ref.slice(0, 4), 16) || [...ref].reduce((x, c) => (x * 31 + c.charCodeAt(0)) % 997, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500"><rect width="400" height="500" fill="hsl(${(n * 47) % 360} 32% 26%)"/><circle cx="200" cy="190" r="92" fill="hsl(${(n * 47 + 40) % 360} 45% 48%)"/><path d="M40 500q160-290 320 0z" fill="hsl(${(n * 47 + 200) % 360} 30% 38%)"/></svg>`;
};

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** A page of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function ouvrir(chemin: string, attendre: string, avant: Record<string, unknown>[] = []): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const url = r.request().url();
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(url.includes('/personnages/catalogue') ? CONTEXTE_REPONSE.personnages.catalogue
        : url.includes('nature=profils') ? { elements: [{ cle: 'gardes-du-relais', nom: 'Gardes du relais', resume: 'Miliciens du relais' }, { cle: 'rhea-maddox', nom: 'Rhea Maddox' }], suivant: null }
        : url.includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.route('**/essai-media/*', (r: Any) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(r.request().url().split('/').at(-1)!) }));
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet: SEANCE_EXEMPLE.paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${chemin}`);
  await p.waitForFunction('window.__acces !== undefined');
  for (const c of avant) await commander(p, c);
  await p.waitForSelector(attendre);
  await p.evaluate('document.fonts.ready');
  return p;
}
const commander = (p: Any, ...c: Record<string, unknown>[]): Promise<void> => p.evaluate((x: unknown) => (window as Any).__acces.commander(x).then(() => undefined), c);
const sol = (nom: string, donnees: Record<string, unknown> = {}, plus: Record<string, unknown> = {}) => ({ sorte: `swn/sol:${nom}`, forme: 1, espace: `episode:${EPISODE}`, donnees, ...plus });
const OUVERT = { sorte: 'table/socle:episode_creer', forme: 1, donnees: { cle: EPISODE, module: 'swn/sol', element: 'embuscade-au-relais' } };
const INITIATIVES = [['ilse-varn', 8], ['dorian-hale', 4], ['mina-ostrow', 3], ['teo-brandt', 1]].map(([x, de]) => sol('initiative', { qui: `pj.${x}`, de }));
const EN_COURS = [OUVERT, ...INITIATIVES, sol('debuter')];
const combat = (attendre: string, avant: Record<string, unknown>[] = []): Promise<Any> => ouvrir(`${JEU}?onglet=combat`, attendre, avant);
const fermerPage = (p: Any): Promise<void> => p.context().close();
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const etat = (p: Any, espace = `episode:${EPISODE}`): Promise<Any> => p.evaluate(`window.__acces.lireEtats(['${espace}']).then((e) => e['${espace}']?.etat)`);
/** Waits for what the session files, then says it. */
const jusqua = async (p: Any, espace: string, vrai: string): Promise<Any> => {
  await p.waitForFunction(`window.__acces.lireEtats(['${espace}']).then((e) => { const s = e['${espace}']?.etat; return Boolean(s && (${vrai})); })`);
  return etat(p, espace);
};
const E = `episode:${EPISODE}`;
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.waitForFunction('[...document.images].every((i) => i.complete && i.naturalWidth > 0)');
  await p.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' });
};
/** What a finger may touch in the centre: never under 44 px, a zone wider than its drawing included. */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('.ts-centre :is(button, input, [role=radio])')].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), z = getComputedStyle(e, '::after');
  const zone = z.content !== 'none' && z.position === 'absolute' ? { l: parseFloat(z.width) || 0, h: parseFloat(z.height) || 0 } : { l: 0, h: 0 };
  const c = e.closest('.ts-champ'), b = c ? c.getBoundingClientRect() : r;
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: Math.max(b.width, zone.l), h: Math.max(b.height, zone.h) };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways, no text is under 14 px, and one key at most is filled: in the panel when one is open, else on the screen. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-centre :is(.ts-sol, .ts-sol-defile, .ts-sol-carte-corps, .ts-sol-ligne, .ts-sol-groupe, .ts-sol-tir, .ts-sol-zone > li, .ts-bloc, .ts-bloc-corps, .ts-panneau, .ts-panneau-corps, .ts-touche.ts-libelle)')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows: ' + e.textContent.slice(0, 60)),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
  ...[...(document.querySelector('.ts-panneau') ?? document.querySelector('.ts-sol')).querySelectorAll('.ts-principal')].slice(1).map((e) => 'a second filled key: ' + e.textContent),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

describe('Les combats au sol dans la vraie coquille, joués par la page (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-sol-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-sol',
          resolveId: (id) => (id === '/essai-sol-page.tsx' ? '\0essai-sol-page.tsx' : null),
          load: (id) => (id === '\0essai-sol-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-sol-page.tsx"></script></body></html>'));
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

  test('de la liste au premier round, au doigt : on ouvre la rencontre, on règle qui est en face, les initiatives, et on débute', async () => {
    const p = await combat('.ts-sol-combat');
    await verifier(p);
    await capturer(p, 'liste');
    await touche(p, 'Rejouer : Embuscade au relais').click();
    await p.waitForSelector('text=Préparer le combat');
    await jusqua(p, E, "s.phase === 'preparation'");
    await touche(p, 'Un de moins : Gardes du relais').click();
    await jusqua(p, `entite:${GARDES}`, 'Object.keys(s.membres).length === 3');
    await touche(p, 'Un de plus : Gardes du relais').click();
    await jusqua(p, `entite:${GARDES}`, 'Object.keys(s.membres).length === 4');
    await touche(p, /^4 au dé|^4$/).first().click();
    const s = await jusqua(p, E, "Object.values(s.lignes).filter((x) => x.init !== null).length === 1");
    assert.equal(Object.values(s.lignes as Record<string, { de: number | null }>).find((x) => x.de !== null)!.de, 4);
    await verifier(p);
    await capturer(p, 'preparation');
    for (let n = 2; n <= 4; n += 1) {
      await touche(p, /^Lancer 1d8/).click();
      await jusqua(p, E, `Object.values(s.lignes).filter((x) => x.init !== null).length === ${n}`);
    }
    await touche(p, 'Débuter le combat').click();
    await p.waitForSelector('.ts-ordre');
    assert.equal((await jusqua(p, E, "s.phase === 'cours'")).round, 1);
    await verifier(p);
    await fermerPage(p);
  });

  test('le tour d’un joueur : l’arme ouvre un tir, le montant puis la cible l’appliquent, « Changer » le reprend, et l’annuler le défait', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: 'pj.dorian-hale' })]);
    await p.waitForSelector('text=À son tour');
    await touche(p, /^Lancer : Fusil/).click();
    await p.waitForSelector('.ts-sol-tir');
    await verifier(p);
    await capturer(p, 'joueur-tour');
    await touche(p, 'Appliquer à…').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await touche(p, '7 dégâts').click();
    await capturer(p, 'cibles');
    await p.locator('.ts-cible', { hasText: 'Gardes du relais' }).click();
    let s = await jusqua(p, E, "Object.values(s.tirs).some((t) => t.regle?.res === 'applique')");
    assert.deepEqual([Object.values(s.tirs as Any).at(-1), await p.locator('[role=dialog]').count()].map((x: Any) => x?.regle?.degats ?? x), [7, 0]);
    await touche(p, 'Changer').first().click();
    await p.waitForSelector('text=Changer qui est touché');
    await touche(p, 'Raté : personne n’est touché').click();
    s = await jusqua(p, E, "Object.values(s.tirs).some((t) => t.regle?.res === 'rate')");
    const gardes = await etat(p, `entite:${GARDES}`);
    assert.ok(Object.values(gardes.membres as Record<string, { pv: number }>).every((m) => m.pv === gardes.derive.pv_max), 'the first target got everything back');
    await verifier(p);
    await fermerPage(p);
  });

  test('le tour d’une escouade : une carte, un dé par membre debout, un membre blessé à la main, son moral, et regarder un autre ne passe pas le tour', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: GARDES })]);
    await touche(p, /Gardes du relais n° 1, points de vie/).click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'pv');
    await touche(p, '20 de dégâts').click();
    await jusqua(p, `entite:${GARDES}`, 's.membres.m1.pv === 0');
    await touche(p, /^Moral, 2d6/).waitFor();
    await touche(p, 'Lancer : Fusil du relais').click();
    const s = await jusqua(p, E, 'Object.values(s.tirs).filter((t) => t.regle === null).length === 3');
    assert.deepEqual(Object.values(s.tirs as Record<string, { membre: string; regle: unknown }>).filter((t) => t.regle === null).map((t) => t.membre).sort(), ['m2', 'm3', 'm4']);
    await p.waitForFunction("document.querySelectorAll('.ts-sol-tir').length === 3");
    await verifier(p);
    await capturer(p, 'escouade');
    await touche(p, /^Ilse Varn/).first().click();
    await p.waitForSelector('text=Revenir à Gardes du relais');
    assert.equal((await etat(p)).courant, GARDES);
    await verifier(p);
    await fermerPage(p);
  });

  /** One shot of the squad that the GM gave to someone, for six. */
  const toucher = async (p: Any, qui: string): Promise<string> => {
    await commander(p, sol('attaquer', { de: GARDES, membres: ['m1'], arme: 'fusil' }));
    const s = await jusqua(p, E, 'Object.values(s.tirs).some((t) => t.regle === null)');
    const tir = Object.entries(s.tirs as Record<string, { regle: unknown }>).find(([, t]) => t.regle === null)![0];
    await commander(p, sol('regler', { tir, sur: { qui }, degats: 6 }));
    return tir;
  };

  test('un coup reçu : ce qui peut l’absorber ou l’annuler est proposé, rien ne se joue sans une touche, et tout s’annule', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: GARDES })]);
    await toucher(p, 'pj.mina-ostrow');
    await touche(p, 'Relancer le tir : Écho').waitFor();
    assert.equal(await touche(p, /^Absorber : Nappe de calme/).count(), 1);
    await verifier(p);
    await capturer(p, 'reponse-choix');
    await touche(p, 'Ne pas répondre : Mina Ostrow').click();
    await p.waitForFunction("!document.querySelector('.ts-sol-reponse')");
    const D = 'entite:pj.dorian-hale';
    const avant = (await etat(p, D)).jeu.pv_actuels;
    await toucher(p, 'pj.dorian-hale');
    await touche(p, 'Annuler le coup : Bonne étoile').waitFor();
    assert.deepEqual([(await etat(p, D)).jeu.pv_actuels, (await etat(p, D)).usages], [avant - 6, {}], 'offered, not played');
    await verifier(p);
    await capturer(p, 'reponse-annuler');
    await touche(p, 'Annuler le coup : Bonne étoile').click();
    await jusqua(p, D, "s.usages['rate-touche']");
    await touche(p, 'Appliquer la réponse').waitFor();
    await verifier(p);
    await capturer(p, 'reponse-appliquer');
    await touche(p, 'Appliquer la réponse').click();
    await jusqua(p, D, `s.jeu.pv_actuels === ${avant}`);
    await touche(p, /^Dorian Hale/).first().click();
    await touche(p, /^Toucher quand même, .* utilisée/).waitFor();
    await touche(p, /^Toucher quand même/).scrollIntoViewIfNeeded();
    await verifier(p);
    await capturer(p, 'reponse-carte');
    await fermerPage(p);
  });

  test('le moral : proposé à la première perte puis à la moitié, jamais lancé d’office, et sa touche est toujours là', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: GARDES })]);
    const G = `entite:${GARDES}`;
    const perdre = (membre: string) => commander(p, { sorte: 'swn/pnj:pv', forme: 1, espace: G, donnees: { membre, delta: -20 } });
    const rappel = (dit: string) => p.locator('.ts-encadre', { hasText: dit });
    await p.locator('.ts-sol-tests').getByRole('button', { name: /^Moral/ }).click();
    await p.waitForFunction("document.querySelector('.ts-sol-journal').textContent.includes('Gardes du relais, moral')");
    assert.deepEqual((await etat(p)).moral, {}, 'asked for before any loss, it uses no reminder up');
    await perdre('m1');
    await rappel('première perte').waitFor();
    await verifier(p);
    await capturer(p, 'moral-premiere-perte');
    await rappel('première perte').getByRole('button').click();
    await rappel('première perte').waitFor({ state: 'detached' });
    await perdre('m2');
    await rappel('la moitié est à terre').waitFor();
    assert.ok(Object.values((await etat(p, G)).membres as Record<string, { fuite: boolean }>).every((m) => !m.fuite), 'nobody runs alone');
    await verifier(p);
    await capturer(p, 'moral-moitie');
    await p.locator('.ts-sol-carte').getByRole('button', { name: /^Réglages/ }).click();
    await touche(p, 'Ses chiffres et ses armes').click();
    await p.locator('.ts-sol-fiche').getByRole('button', { name: /^Moral/ }).click();
    await jusqua(p, E, `s.moral['${GARDES}'].teste && s.moral['${GARDES}'].seuil === 2`);
    await verifier(p);
    await capturer(p, 'moral-fiche');
    await fermerPage(p);
  });

  test('une grenade : qui est dedans, les sauvegardes, puis ce que chacun prend, sans rien de choisi d’avance', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: 'pj.dorian-hale' })]);
    await touche(p, 'Lancer : Grenade').click();
    await touche(p, 'Qui est dedans ?').click();
    for (const n of [1, 2]) await p.locator('.ts-cible', { hasText: `Gardes du relais n° ${n}` }).click();
    await verifier(p);
    await capturer(p, 'grenade-cibles');
    await touche(p, 'Les sauvegardes (2)').click();
    await p.waitForSelector('text=Ce que chacun prend');
    assert.equal(await p.locator('.ts-sol-zone [aria-checked=true]').count(), 0);
    assert.equal(await touche(p, /^Appliquer/).isDisabled(), true);
    await p.getByRole('radiogroup', { name: 'Ce que prend Gardes du relais n° 1' }).getByRole('radio', { name: /^Moitié −\d+$/ }).click();
    await p.getByRole('radiogroup', { name: 'Ce que prend Gardes du relais n° 2' }).getByRole('radio', { name: /^Tout −\d+$/ }).click();
    await verifier(p);
    await capturer(p, 'grenade');
    await touche(p, 'Appliquer').click();
    await jusqua(p, E, 'Object.keys(s.attentes).length === 0');
    await fermerPage(p);
  });

  test('les réglages, faire entrer, finir et remettre au départ : chaque fenêtre tient, et chaque geste s’écrit', async () => {
    const p = await combat('.ts-sol-carte', EN_COURS);
    await p.locator('.ts-sol-carte').getByRole('button', { name: /^Réglages/ }).click();
    await p.waitForSelector('text=Les joueurs voient');
    await verifier(p);
    await capturer(p, 'reglages');
    await touche(p, 'Sonné').click();
    await jusqua(p, E, "Object.values(s.etats).some((x) => x.etat === 'sonne')");
    await touche(p, 'Fermer').click();
    await touche(p, 'Ajouter').click();
    await p.getByRole('radio', { name: 'Un profil' }).click();
    await touche(p, 'Ajouter un : Combien').click();
    await verifier(p);
    await capturer(p, 'ajouter');
    await touche(p, 'Faire entrer : Gardes du relais, 2').click();
    await jusqua(p, E, "Object.keys(s.lignes).length === 7");
    await touche(p, 'Tous les combats').click();
    await touche(p, 'Autres gestes : Embuscade au relais').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await touche(p, 'Le remettre au départ…').click();
    await p.waitForSelector('[role=dialog]');
    await verifier(p);
    await capturer(p, 'remettre');
    assert.equal(await p.getByRole('checkbox', { name: 'Ilse Varn' }).getAttribute('aria-checked'), 'false');
    await touche(p, 'Remettre au départ').click();
    await jusqua(p, E, "s.phase === 'preparation'");
    await touche(p, 'Reprendre : Embuscade au relais').click();
    await touche(p, 'Débuter le combat').click();
    await touche(p, 'Finir').click();
    await p.waitForSelector('[role=alertdialog]');
    await verifier(p);
    await p.locator('[role=alertdialog]').getByRole('button', { name: 'Finir' }).click();
    await touche(p, 'Autres gestes : Embuscade au relais').click();
    await touche(p, 'Le rouvrir où il s’est arrêté').click();
    await p.waitForSelector('.ts-ordre');
    await fermerPage(p);
  });

  test('la liste : « … » renomme et retire un combat, « Nouveau combat » le remet', async () => {
    const p = await combat('.ts-sol-carte', EN_COURS);
    await touche(p, 'Tous les combats').click();
    await touche(p, 'Autres gestes : Embuscade au relais').click();
    const nom = p.getByRole('textbox', { name: 'Nom du combat' });
    assert.equal(await touche(p, 'Renommer').isDisabled(), true);
    await nom.fill('La souricière');
    await verifier(p);
    await capturer(p, 'gerer');
    await touche(p, 'Renommer').click();
    await touche(p, 'Autres gestes : La souricière').click();
    await touche(p, 'Retirer de la liste').click();
    await p.waitForFunction(() => !document.querySelector('.ts-sol-combats')?.textContent?.includes('La souricière'));
    await touche(p, 'Nouveau combat').click();
    await verifier(p);
    await capturer(p, 'retires');
    await touche(p, 'Remettre « La souricière »').click();
    await p.waitForFunction(() => document.querySelector('.ts-sol-combats')?.textContent?.includes('La souricière'));
    await fermerPage(p);
  });

  test('les chiffres d’un groupe en jeu : sa CA, une arme écrite à la main, une du catalogue, un objet, puis tout revient', async () => {
    const p = await combat('.ts-sol-carte', [...EN_COURS, sol('donner_la_main', { a: GARDES })]);
    const G = `entite:${GARDES}`;
    await p.locator('.ts-sol-carte').getByRole('button', { name: /^Réglages/ }).click();
    await touche(p, 'Ses chiffres et ses armes').click();
    await p.waitForSelector('.ts-sol-fiche');
    await touche(p, 'Ajouter un : CA de Gardes du relais').click();
    await jusqua(p, G, 's.reglages.ca === 14');
    await p.getByRole('textbox', { name: 'Nom de l’arme' }).fill('Épée de cérémonie');
    await touche(p, 'Ajouter un : Combien de dés').click();
    await p.locator('.ts-sol-des').getByRole('button', { name: 'd8' }).click();
    await touche(p, 'Ajouter un : Bonus aux dégâts de l’arme').click();
    await verifier(p);
    await capturer(p, 'fiche');
    await touche(p, 'Lui donner').click();
    const e = await jusqua(p, G, "s.armes['epee-de-ceremonie']");
    assert.deepEqual([e.armes['epee-de-ceremonie'].degats, e.armes['epee-de-ceremonie'].toucher], ['2d8+1', 1]);
    await p.getByRole('button', { name: /^Lui donner : / }).first().click();
    await jusqua(p, G, 'Object.keys(s.armes).length === 2');
    await p.getByRole('textbox', { name: 'Un objet qu’il porte' }).fill('Une clé de soute');
    await touche(p, 'Ajouter').last().click();
    await jusqua(p, G, "s.objets['une-cle-de-soute']");
    await touche(p, 'Retirer : Matraque').click();
    await jusqua(p, G, 'Object.values(s.armes).includes(null)');
    await touche(p, /^Comme au départ/).click();
    await jusqua(p, G, 'Object.keys(s.armes).length === 0 && s.reglages.ca === undefined');
    await verifier(p);
    await fermerPage(p);
  });

  test('un combat que rien n’a préparé : un nom, et il est ouvert avec les personnages', async () => {
    const p = await combat('.ts-sol-combat');
    await touche(p, 'Nouveau combat').click();
    await p.getByRole('textbox', { name: 'Nom du combat' }).fill('Dans la coursive');
    await verifier(p);
    await touche(p, 'Créer le combat').click();
    await p.getByRole('heading', { name: 'Dans la coursive' }).waitFor();
    assert.equal(await p.locator('.ts-sol-joueurs li').count(), 4);
    await verifier(p);
    await fermerPage(p);
  });

  test('la tablette tournée : rien du MJ n’est dans la page', async () => {
    const p = await combat('.ts-sol-carte', EN_COURS);
    await touche(p, /joueurs/i).first().waitFor();
    await p.evaluate('window.__avant = document.querySelector(".ts-centre").textContent');
    await touche(p, /^Montrer la tablette|tourner|aux joueurs/i).first().click();
    await p.waitForSelector('.ts-sol-tourne');
    const dit: string = await p.evaluate('document.querySelector(".ts-centre").innerHTML');
    assert.doesNotMatch(dit, /Gardes|Rhea|Embuscade|points de vie|CA |Journal/);
    await verifier(p);
    await capturer(p, 'tournee');
    await fermerPage(p);
  });

  test('l’écran des joueurs : qui joue et qui suit, en images ; ni PV, ni CA, ni le nom de qui est en silhouette', async () => {
    const p = await ouvrir('/univers/joueurs', '.tsj-ordre', [...EN_COURS, { sorte: 'table/fil:calque', forme: 1, donnees: { calque: 'ordre', pose: { genre: 'episode', episode: EPISODE } } }]);
    await p.waitForSelector('.tsj-ordre-nom:has-text("Ilse Varn")');
    assert.equal(await p.locator('.tsj-file > li:not(.tsj-reprise)').count(), 5, 'the squad is ONE head');
    const dit: string = await p.evaluate('document.querySelector("#boite").innerText');
    assert.doesNotMatch(dit, /Gardes|PV|CA |points/);
    await capturer(p, 'joueurs');
    await commander(p, sol('donner_la_main', { a: GARDES }));
    await p.waitForFunction("!document.querySelector('.tsj-ordre-nom')?.textContent.includes('Ilse')");
    assert.doesNotMatch(await p.evaluate('document.querySelector("#boite").innerText'), /Gardes/);
    await fermerPage(p);
  });

  test('aucune erreur dans la page', () => { assert.deepEqual(erreurs, []); });
});
