// The right-hand column in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `notes/notes-dom.test.ts`; without it the file is skipped). The page plays the example session itself, with the real engine
// on the store in memory and the real lines of the core's registry: a key that is touched writes, the screen reads again,
// and the sound comes out of the browser's own player (the sounds are an invented second of silence). No server.
//
// `REGIE_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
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
const CAPTURES = process.env.REGIE_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

/**
 * `window.__essai.mode`: `jeu` (the session open, its first scene launched), `preparee` (the same session as the server
 * shows one that was never opened: no thread until its GM opens it), `app` (the tag of the app in the page).
 */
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
import accueil from '/src/ecrans/seance-accueil.tsx';
import { MODES_SEANCE } from '/src/outils/table/seance/modes.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenirSeance } from '/src/outils/table/seance/donnees/contexte.tsx';
import { BALISE_APP } from '/src/outils/table/seance/donnees/contrat.ts';
import { accesAvecEcho } from '/src/outils/table/seance/donnees/echo.ts';
import { ErreurAcces } from '/src/outils/table/seance/donnees/port.ts';
import { sortieDeLAcces } from '/src/outils/table/seance/donnees/sortie-son.ts';
import { COQUILLE_NOTES } from '/src/outils/table/seance/notes/registre.ts';
import { accesJoue, reprendre } from '/src/outils/table/seance/notes/essai-notes.ts';
import { COQUILLE_REGIE } from '/src/outils/table/seance/regie/registre.ts';
import { Dices } from 'lucide-react';

const { paquet, bail, univers, mode } = window.__essai;
if (mode === 'app') { const m = document.createElement('meta'); m.name = BALISE_APP; m.content = 'mj'; document.head.append(m); }
const joue = accesAvecEcho(accesJoue(paquet, bail, { univers, adresseMedia: (ref) => '/essai-media/' + ref }));
await reprendre(joue);
const commander = (sorte, donnees) => joue.commander([{ sorte, forme: 1, donnees }]);
await commander('table/fil:sons_couper', {});
await commander('table/fil:lancer', { scene: 'quai', mise_en_place: 'tout' });
let acces = joue;
if (mode === 'preparee') {
  // What the server answers for a session that is prepared and was never opened: a header, a preparation, no thread.
  let ouverte = false;
  const suiveurs = new Set();
  acces = { ...joue,
    lireSeance: async () => { const s = await joue.lireSeance(); return ouverte ? s : { ...s, entete: { ...s.entete, statut: 'preparee' } }; },
    lirePreparation: async () => ({ ...(await joue.lirePreparation()), manques: ouverte ? [] : [{ quoi: 'son', cle: 'sirene-du-port', ou: 'Le quai 9' }] }),
    lireFil: async () => { if (!ouverte) throw new ErreurAcces('introuvable'); return joue.lireFil(); },
    commander: async (c, o) => {
      if (ouverte) return joue.commander(c, o);
      window.__commandes = [...(window.__commandes || []), c.map((x) => x.sorte).join(' ')];
      if (window.__panne) { window.__panne = false; throw new ErreurAcces('indisponible'); }
      ouverte = true;
      for (const f of [...suiveurs]) f({ versions: {}, seance: true, preparation: false });
      return { entrees: [], versions: {} };
    },
    suivre: (f) => { suiveurs.add(f); const arreter = joue.suivre(f); return () => { suiveurs.delete(f); arreter(); }; },
  };
}
window.__acces = acces;
// What the browser's player holds, and every sound it ever held: a one-shot sound is gone before a test can look.
const { sortie } = sortieDeLAcces(acces);
window.__entendus = [];
sortie.abonner(() => { for (const s of sortie.etat().sons) if (!window.__entendus.includes(s.id)) window.__entendus.push(s.id); });
window.__sortie = () => sortie.etat();
const tenue = tenirSeance(() => acces);
// The lines of the core as its registry writes them, without the tools of a game system.
const registre = rassemblerCoquille({
  parties: [...COQUILLE_NOTES.parties],
  panneaux: [
    ...COQUILLE_NOTES.panneaux,
    { cle: 'journal', charger: () => import('/src/outils/table/seance/journal/panneau.tsx'), touche: { nom: 'Dés et journal', icone: Dices }, auMj: true },
    { cle: 'ecran-joueurs', charger: () => import('/src/outils/table/seance/joueurs/panneau-ecran.tsx'), auMj: true },
    ...COQUILLE_REGIE.panneaux,
  ],
  scene: COQUILLE_NOTES.scene,
  regie: COQUILLE_REGIE.regie,
  messages: () => import('/src/outils/table/seance/journal/bandeau.tsx'),
}, []);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null,
      h(Route, { element: h(Cadre) }, h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) })),
      h(Route, { path: accueil.chemin, element: h(accueil.composant) }),
    ))))),
);
`;

/** An invented picture for a file the example only names: a plain drawing, never bytes of the repository. */
const dessin = (ref: string): string => {
  const n = parseInt(ref.slice(0, 4), 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="hsl(${(n * 47) % 360} 32% 26%)"/><circle cx="${140 + ((n * 83) % 360)}" cy="150" r="70" fill="hsl(${(n * 47 + 40) % 360} 45% 48%)"/><path d="M0 300 L180 210 L330 280 L470 190 L640 290 V360 H0Z" fill="hsl(${(n * 47) % 360} 30% 14%)"/></svg>`;
};
/** An invented sound: one second of silence, 8 kHz, 8 bits, mono. */
function silence(): Buffer {
  const n = 8000;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
const SONS = new Set(SEANCE_EXEMPLE.paquet.scenes.flatMap((s) => s.sons.map((x) => x.media)));
/** The example with one more surprise: the picture the second scene shows when it is launched, which nobody has seen. */
const PAQUET_SURPRISE = (() => {
  const modele = SEANCE_EXEMPLE.paquet.elements.find((e) => e.genre === 'image' && e.cle === 'salle-des-machines')!;
  const surprise = { ...modele, cle: 'relais-kestrel', section: 'le-relais-kestrel', donnees: { fichier: 'relais-kestrel', titre: 'Le relais Kestrel', surprise: true } };
  return { ...SEANCE_EXEMPLE.paquet, elements: [...SEANCE_EXEMPLE.paquet.elements, surprise] };
})();

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The game screen of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(o: { mode?: 'jeu' | 'preparee' | 'app'; hauteur?: number; paquet?: unknown; attendre?: string; sonRetenu?: boolean; bandeau?: boolean } = {}): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: o.hauteur ?? 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify(r.request().url().includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
  }));
  await p.route('**/essai-media/*', (r: Any) => {
    const ref = r.request().url().split('/').at(-1)!;
    return SONS.has(ref) ? r.fulfill({ status: 200, contentType: 'audio/wav', body: silence() }) : r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(ref) });
  });
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet: o.paquet ?? SEANCE_EXEMPLE.paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE, mode: o.mode ?? 'jeu' });
  if (o.sonRetenu) await p.addInitScript(() => {
    const Vrai = window.AudioContext;
    (window as Any).AudioContext = class extends Vrai {
      retenu = true;
      get state() { return this.retenu ? 'suspended' : super.state; }
      async resume() { this.retenu = false; await super.resume(); this.onstatechange?.(new Event('statechange')); }
    };
  });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}`);
  // The banner the frame keeps at its top on a stub server: the centre is that much lower than the window.
  if (o.bandeau) await p.addStyleTag({ content: '.cadre-surface { --h-bouchon: 36px; }' });
  await p.waitForSelector(o.attendre ?? '.ts-colonne .ts-regie-sons');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const filDe = (p: Any): Promise<Any> => p.evaluate('window.__acces.lireFil().then((f) => f.etat)');
const sortieDe = (p: Any): Promise<Any> => p.evaluate('window.__sortie()');
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const colonne = (p: Any) => p.locator('.ts-colonne');
const panneau = (p: Any, nom: string) => p.getByRole('dialog', { name: nom, exact: true });
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.waitForFunction('[...document.images].every((i) => i.complete && i.naturalWidth > 0)');
  await p.screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' });
};
/** What a finger may touch in the column and in what is laid over the centre: never under 44 px, a zone wider than its drawing included. */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('.ts-colonne :is(button, input), .ts-centre .ts-voile :is(button, input), .ts-centre .ts-ouvrir button')].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), z = getComputedStyle(e, '::after');
  const zone = z.content !== 'none' && z.position === 'absolute' ? { l: parseFloat(z.width) || 0, h: parseFloat(z.height) || 0 } : { l: 0, h: 0 };
  const c = e.closest('.ts-champ'), b = c ? c.getBoundingClientRect() : r;
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: Math.max(b.width, zone.l), h: Math.max(b.height, zone.h) };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways, the column does not scroll, and no text is under 14 px. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-colonne, .ts-colonne .ts-regie, .ts-centre .ts-panneau-corps')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows sideways'),
  ...[...document.querySelectorAll('.ts-colonne .ts-regie')].filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => e.className + ' is higher than its place'),
  ...[...document.querySelectorAll('.ts-colonne *, .ts-centre .ts-voile *, .ts-centre .ts-ouvrir *')].filter((e) => !e.closest('.ts-apercu') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };
/** Lifts the block of a browser that waits for a touch, then waits until the two sounds the first scene asks for are heard. */
async function entendre(p: Any): Promise<void> {
  if ((await sortieDe(p)).bloque) await colonne(p).getByRole('button', { name: /^Activer le son/ }).click();
  await p.waitForFunction("(() => { const e = window.__sortie(); return !e.bloque && e.sons.filter((s) => s.statut === 'joue').length === 2; })()");
}
/** The keys « Annuler » on the whole screen: one way back per gesture. */
const annulers = (p: Any): Promise<number> => p.getByRole('button', { name: 'Annuler', exact: true }).count();
/** The full keys (`principal`) on the whole screen: one per screen. */
const pleines = (p: Any): Promise<string[]> => p.evaluate("[...document.querySelectorAll('.ts-coquille .ts-touche.ts-principal')].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim())");

describe('La colonne de droite dans la vraie coquille, jouée par la page (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-regie-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-regie',
          resolveId: (id) => (id === '/essai-regie-page.tsx' ? '\0essai-regie-page.tsx' : null),
          load: (id) => (id === '\0essai-regie-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!/^\/(univers\/|table(\?|$))/.test(req.url ?? '')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-regie-page.tsx"></script></body></html>'));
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

  test('la colonne : 344 px, ses quatre blocs de haut en bas, une seule touche pleine, et pas de derniers jets', async () => {
    const p = await page();
    const boite = await colonne(p).boundingBox();
    assert.deepEqual([boite.width, boite.x + boite.width, boite.y, boite.height], [344, 1366, 65, 959]);
    assert.deepEqual(await colonne(p).locator('.ts-regie-section').evaluateAll((l: Any[]) => l.map((e) => e.getAttribute('aria-label'))), ['Écran joueurs', 'En ce moment', 'Ensuite · Scène 2', 'Sons']);
    assert.equal(await colonne(p).locator('.ts-regie-journal, .ts-jets').count(), 0);
    // The first block: the preview, what they see in words, the pictures, hide everything.
    assert.match(await colonne(p).locator('.ts-regie-vu').textContent(), /^Le quai 9/);
    for (const nom of ['Images', 'Tout masquer', 'Méfiance du quai : un de moins', 'Méfiance du quai : un de plus, 0 maintenant', 'Alerte', 'Enchaîner', 'Tout couper', 'Alarme', 'Tous les sons']) assert.equal(await colonne(p).getByRole('button', { name: nom, exact: true }).count(), 1, nom);
    assert.match(await colonne(p).locator('.ts-suite-quoi').textContent(), /Ensuite · Scène 2.*Le relais Kestrel.*Image : Le relais Kestrel.*Sons : Tension, Machines du relais/s);
    assert.match(await colonne(p).locator('.ts-sons-joue').textContent(), /Theme des confins · Ambiance du quai/);
    assert.deepEqual(await pleines(p), ['Enchaîner']);
    await verifier(p);
    await capturer(p, 'colonne');
    await fermerPage(p);
  });

  test('« Enchaîner » lance la scène d’après ; le bloc la reprend, seul sur l’écran à offrir « Annuler »', async () => {
    const p = await page();
    await touche(p, 'Enchaîner').click();
    await colonne(p).getByText('C’est parti · Scène 2').waitFor();
    assert.equal((await filDe(p)).scene, 'relais');
    assert.equal(await annulers(p), 1, 'the block has the way back, the banner of the journal stays silent');
    assert.equal(await p.locator('.ts-geste').count(), 0);
    await verifier(p);
    await capturer(p, 'enchaine');
    await colonne(p).getByRole('button', { name: 'Annuler', exact: true }).click();
    await colonne(p).getByText('Ensuite · Scène 2').first().waitFor();
    const fil = await filDe(p);
    assert.deepEqual([fil.scene, fil.son.musique?.son, fil.ecran.vue.image], ['quai', 'theme-des-confins', 'plan-du-quai']);
    // After the last scene there is nothing to go to.
    await p.evaluate("window.__acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'sillage', mise_en_place: 'rien' } }])");
    await colonne(p).locator('.ts-suite-quoi').waitFor({ state: 'detached' });
    assert.equal(await touche(p, 'Enchaîner').count(), 0);
    await fermerPage(p);
  });

  test('une scène qui montrerait une surprise demande avant : « Lancer sans l’écran » laisse l’écran des joueurs tel quel', async () => {
    const p = await page({ paquet: PAQUET_SURPRISE });
    assert.match(await colonne(p).locator('.ts-suite-quoi').textContent(), /Image : surprise, à confirmer/);
    await touche(p, 'Enchaîner').click();
    const question = p.getByRole('alertdialog', { name: 'Cette scène montre une image surprise' });
    await question.waitFor();
    assert.equal((await filDe(p)).scene, 'quai', 'nothing is launched before the answer');
    await verifier(p);
    await capturer(p, 'surprise');
    // Giving up launches nothing.
    await p.keyboard.press('Escape');
    await question.waitFor({ state: 'detached' });
    assert.equal((await filDe(p)).scene, 'quai');
    await touche(p, 'Enchaîner').click();
    await question.getByRole('button', { name: 'Lancer sans l’écran', exact: true }).click();
    await colonne(p).getByText('C’est parti · Scène 2').waitFor();
    const fil = await filDe(p);
    assert.deepEqual([fil.scene, fil.ecran.vue.image, fil.son.musique?.son], ['relais', 'plan-du-quai', 'tension']);
    await fermerPage(p);
  });

  test('« Images » : le panneau reste sur le centre, un toucher montre, le bandeau du journal porte le seul « Annuler », un toucher retire', async () => {
    const p = await page();
    await touche(p, 'Images').click();
    const images = panneau(p, 'Images');
    await images.waitFor();
    const [boite, droite] = [await images.boundingBox(), (await colonne(p).boundingBox()).x];
    assert.ok(boite.x + boite.width <= droite, 'the panel never covers the column');
    assert.equal(await images.locator('.ts-panneau-sous').textContent(), 'Scène 1 · Le quai 9');
    assert.deepEqual(await images.locator('.ts-regie-titre').allTextContents(), ['Écrans animés', 'Images de la scène', 'Autres images']);
    assert.equal(await images.getByRole('button', { name: /Plan du quai 9/ }).getAttribute('aria-pressed'), 'true');
    await verifier(p);
    await capturer(p, 'images');
    await images.getByRole('button', { name: /La ronde, au loin/ }).click();
    await p.locator('.ts-geste').waitFor();
    assert.equal((await filDe(p)).ecran.vue.image, 'ronde-au-loin');
    assert.equal(await annulers(p), 1);
    await verifier(p);
    // The same picture again takes it off; an animated display is shown and put back by its key.
    await images.getByRole('button', { name: /La ronde, au loin/ }).click();
    await p.waitForFunction("window.__acces.lireFil().then((f) => f.etat.ecran.garde !== null)");
    await images.getByRole('button', { name: 'Montrer aux joueurs : Tableau de course', exact: true }).click();
    await images.getByRole('button', { name: /Tableau de course : à l’écran/ }).waitFor();
    assert.equal((await filDe(p)).ecran.vue.artefact, 'tableau-de-course');
    assert.equal(await annulers(p), 1);
    // « Images » again closes the panel.
    await colonne(p).getByRole('button', { name: 'Images', exact: true }).click();
    await images.waitFor({ state: 'detached' });
    await fermerPage(p);
  });

  test('le son sort : ce que la séance demande joue dès que le navigateur le permet, un bruitage sort une fois, « Tout couper » arrête tout et se reprend', async () => {
    const p = await page();
    await entendre(p);
    assert.deepEqual((await sortieDe(p)).sons.map((s: Any) => [s.id, s.lecture, s.gainDb]), [['theme-des-confins', 'musique', -6], ['ambiance-du-quai', 'fond', -10]]);
    // The favourite of the scene: a one-shot sound, played once by this device, and no state of the session.
    await colonne(p).getByRole('button', { name: 'Alarme', exact: true }).click();
    await p.waitForFunction("window.__entendus.includes('alarme')");
    assert.deepEqual(Object.keys((await filDe(p)).son.fonds), ['ambiance-du-quai']);
    // « Tout couper » is the gesture of the session: the output follows, and the banner takes it back.
    await p.locator('.ts-geste').waitFor();
    await colonne(p).getByRole('button', { name: 'Tout couper', exact: true }).click();
    await colonne(p).getByText('Rien ne joue').waitFor();
    await p.waitForFunction("window.__sortie().sons.filter((s) => s.lecture !== 'bruitage').length === 0");
    assert.deepEqual((await filDe(p)).son, { musique: null, fonds: {} });
    assert.equal(await colonne(p).getByRole('button', { name: 'Tout couper', exact: true }).count(), 0);
    assert.equal(await annulers(p), 1);
    await touche(p, 'Annuler').click();
    await p.waitForFunction("window.__sortie().sons.filter((s) => s.statut === 'joue' && s.lecture !== 'bruitage').length === 2");
    assert.equal((await filDe(p)).son.musique.son, 'theme-des-confins');
    await fermerPage(p);
  });

  test('un navigateur qui attend un toucher avant tout son : la colonne le dit, et sa touche lance ce que la séance demande', async () => {
    // Playwright's Chromium never holds the sound back: the page is given an audio context that stays suspended until it is
    // resumed, as a browser does before the first touch.
    const p = await page({ sonRetenu: true });
    const activer = colonne(p).getByRole('button', { name: /^Activer le son/ });
    await activer.waitFor();
    assert.equal((await sortieDe(p)).bloque, true);
    assert.deepEqual(await colonne(p).locator('.ts-regie-section').evaluateAll((l: Any[]) => l.map((e) => e.getAttribute('aria-label'))), ['Écran joueurs', 'En ce moment', 'Ensuite · Scène 2', 'Son en attente', 'Sons']);
    await verifier(p);
    await capturer(p, 'son-en-attente');
    await activer.click();
    await p.waitForFunction("(() => { const e = window.__sortie(); return !e.bloque && e.sons.filter((s) => s.statut === 'joue').length === 2; })()");
    await activer.waitFor({ state: 'detached' });
    await fermerPage(p);
  });

  test('« Tous les sons » et le volume : chaque son par façon de jouer, ce qui vient d’une autre scène s’arrête d’un toucher, le volume est celui de l’appareil', async () => {
    const p = await page();
    await p.evaluate("window.__acces.commander([{ sorte: 'table/fil:son', forme: 1, donnees: { lecture: 'fond', son: 'machines-du-relais', gain_db: -12 } }])");
    await colonne(p).getByRole('button', { name: 'Tous les sons', exact: true }).click();
    const sons = panneau(p, 'Sons');
    await sons.waitFor();
    assert.deepEqual(await sons.locator('.ts-regie-titre').allTextContents(), ['D’une autre scène· un toucher les arrête', 'Fonds· ils s’ajoutent', 'Musiques· une à la fois', 'Bruitages', 'Scène 2 · Le relais Kestrel', 'Scène 3 · Le sillage']);
    // Four keys a row on the tablet, as wide as the centre allows.
    assert.equal(await sons.locator('.ts-regie-touches').first().evaluate((e: Any) => getComputedStyle(e).gridTemplateColumns.split(' ').length), 4);
    await verifier(p);
    await capturer(p, 'sons');
    await sons.getByRole('button', { name: /Machines du relais/ }).first().click();
    await p.waitForFunction("window.__acces.lireFil().then((f) => !('machines-du-relais' in f.etat.son.fonds))");
    await sons.getByText('D’une autre scène').waitFor({ state: 'detached' });
    // A music that plays stops at a touch, and starts again at the next.
    await sons.getByRole('button', { name: /Theme des confins/ }).click();
    await p.waitForFunction("window.__acces.lireFil().then((f) => f.etat.son.musique === null)");
    await sons.getByRole('button', { name: /Theme des confins/ }).click();
    await p.waitForFunction("window.__acces.lireFil().then((f) => f.etat.son.musique?.son === 'theme-des-confins')");
    // The volume: of this device, never of the session.
    await sons.getByRole('button', { name: 'Volume', exact: true }).click();
    const volume = panneau(p, 'Volume');
    await volume.waitFor();
    await verifier(p);
    await capturer(p, 'volume');
    const avant = (await p.evaluate('window.__acces.lireJournal().then((j) => j.lignes.length)')) as number;
    await volume.getByRole('slider', { name: 'Volume : Musique', exact: true }).fill('0.6');
    await p.waitForFunction('window.__sortie().volumes.musique === 0.6');
    // A finger on the track sets it too: the whole height of 44 px answers.
    const piste = await volume.getByRole('slider', { name: 'Volume : Fonds', exact: true }).boundingBox();
    await p.touchscreen.tap(piste.x + piste.width / 2, piste.y + 3);
    await p.waitForFunction('window.__sortie().volumes.fond === 0.5');
    // The icon cuts a line, and gives back the level it had.
    await volume.getByRole('button', { name: 'Couper : Musique', exact: true }).click();
    await p.waitForFunction('window.__sortie().volumes.musique === 0');
    assert.match(await volume.locator('li').nth(1).textContent(), /coupé/);
    await volume.getByRole('button', { name: 'Remettre : Musique', exact: true }).click();
    await p.waitForFunction('window.__sortie().volumes.musique === 0.6');
    await volume.getByRole('button', { name: 'Couper : Général', exact: true }).click();
    await p.waitForFunction('window.__sortie().volumes.general === 0');
    await colonne(p).getByRole('button', { name: 'Régler le volume, à zéro', exact: true }).waitFor();
    assert.equal(await p.evaluate('window.__acces.lireJournal().then((j) => j.lignes.length)'), avant, 'a volume writes nothing in the session');
    await fermerPage(p);
  });

  test('le bloc du moment : l’étape suivante, le compteur, l’alerte ; le message se pose dans la colonne sans recouvrir ni déplacer une touche', async () => {
    const p = await page();
    await p.evaluate("window.__acces.commander([{ sorte: 'table/fil:jalon', forme: 1, donnees: { suivi: 'ronde', jalon: 'ronde-loin' } }])");
    await colonne(p).getByText('1 sur').waitFor();
    const places = (): Promise<unknown> => p.evaluate("[...document.querySelectorAll('.ts-coquille button')].filter((e) => !e.closest('.ts-geste')).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); })");
    await p.locator('.ts-geste').waitFor({ state: 'detached', timeout: 9000 });
    const avant = await places();
    await colonne(p).getByRole('button', { name: /^Méfiance du quai : un de plus/ }).click();
    await p.locator('.ts-geste').waitFor();
    await colonne(p).getByRole('button', { name: 'Méfiance du quai : un de plus, 1 maintenant', exact: true }).waitFor();
    assert.equal((await filDe(p)).compteurs.mefiance.valeur, 1);
    assert.deepEqual(await places(), avant, 'no key moved');
    // Nothing of the message lies on a key.
    assert.deepEqual(await p.evaluate("(() => { const g = document.querySelector('.ts-geste').getBoundingClientRect(); return [...document.querySelectorAll('.ts-coquille button')].filter((e) => !e.closest('.ts-geste') && e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(); return r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top; }).map((e) => e.textContent); })()"), []);
    await verifier(p);
    await capturer(p, 'moment');
    await p.locator('.ts-geste').getByRole('button', { name: 'Annuler', exact: true }).click();
    await colonne(p).getByRole('button', { name: 'Méfiance du quai : un de plus, 0 maintenant', exact: true }).waitFor();
    // A roll: who, what for, the total.
    await p.evaluate("window.__acces.commander([{ sorte: 'table/fil:jet_libre', forme: 1, donnees: { formule: '2d6' } }])");
    await p.locator('.ts-geste').getByText('Dernier jet').waitFor();
    await verifier(p);
    await capturer(p, 'dernier-jet');
    await fermerPage(p);
  });

  test('une séance seulement préparée propose à son MJ de l’ouvrir, dit ce qui manque, et un échec laisse recommencer', async () => {
    const p = await page({ mode: 'preparee', attendre: '.ts-ouvrir' });
    assert.equal(await p.getByText('Page introuvable.').count(), 0);
    const ouvrir = touche(p, 'Ouvrir la séance');
    assert.match(await p.locator('.ts-ouvrir').textContent(), /La balise muette.*préparée, pas encore ouverte.*Une chose manque.*Son « sirene-du-port » \(Le quai 9\)/s);
    assert.deepEqual(await pleines(p), ['Ouvrir la séance']);
    assert.equal(await colonne(p).locator('.ts-regie-section').count(), 0, 'nothing of the session is played before it is opened');
    await verifier(p);
    await capturer(p, 'preparee');
    // Nothing answers: the screen says so, and the key is there again.
    await p.evaluate('window.__panne = true');
    await ouvrir.click();
    await p.locator('.ts-ouvrir [role=alert]').waitFor();
    assert.match(await p.locator('.ts-ouvrir [role=alert]').textContent(), /Rien n’a été écrit/);
    await ouvrir.click();
    await p.waitForSelector('.ts-colonne .ts-regie-sons');
    await p.waitForSelector('.ts-notes .ts-moities');
    assert.deepEqual(await p.evaluate('window.__commandes'), ['table/socle:ouvrir', 'table/socle:ouvrir']);
    assert.equal(await p.locator('.ts-ouvrir').count(), 0);
    await fermerPage(p);
  });

  test('clore la séance depuis le menu, puis la rouvrir depuis la colonne : close, rien ne s’y écrit et l’écran le dit', async () => {
    const p = await page();
    await touche(p, 'Commandes').click();
    await p.getByRole('menuitem', { name: 'Clore la séance', exact: true }).click();
    // It asks first, and says what is still open; giving up changes nothing.
    const question = p.getByRole('alertdialog', { name: 'Clore la séance ?' });
    await question.waitFor();
    assert.match(await question.textContent(), /Reste ouvert.*« La course des épaves » n’est pas terminé\..*Les joueurs voient encore : Le quai 9.*2 sons jouent et s’arrêteront : Theme des confins, Ambiance du quai\./s);
    assert.deepEqual(await pleines(p), ['Clore']);
    await verifier(p);
    await capturer(p, 'clore');
    await question.getByRole('button', { name: 'Continuer à jouer', exact: true }).click();
    await question.waitFor({ state: 'detached' });
    assert.equal((await p.evaluate('window.__acces.lireSeance().then((s) => s.entete.statut)')), 'ouverte');
    await touche(p, 'Commandes').click();
    await p.getByRole('menuitem', { name: 'Clore la séance', exact: true }).click();
    await question.getByRole('button', { name: 'Clore', exact: true }).click();
    const close = colonne(p).getByRole('region', { name: 'Séance close', exact: true });
    await close.waitFor();
    assert.equal((await p.evaluate('window.__acces.lireSeance().then((s) => s.entete.statut)')), 'close');
    assert.equal(await touche(p, /^Enchaîner/).isDisabled(), true);
    assert.match(await colonne(p).locator('.ts-regie-section[aria-label^="Ensuite"]').textContent(), /La séance est close/);
    assert.deepEqual((await filDe(p)).son, { musique: null, fonds: {} }, 'the sounds stop with it');
    await p.waitForFunction('window.__sortie().sons.length === 0');
    assert.equal(await annulers(p), 0, 'closing is not undone: it is opened again');
    await verifier(p);
    await capturer(p, 'close');
    // The menu offers the way back too, and no longer the closing.
    await touche(p, 'Commandes').click();
    assert.deepEqual([await p.getByRole('menuitem', { name: 'Clore la séance', exact: true }).count(), await p.getByRole('menuitem', { name: 'Rouvrir la séance', exact: true }).count()], [0, 1]);
    await p.keyboard.press('Escape');
    await close.getByRole('button', { name: 'Rouvrir la séance', exact: true }).click();
    await close.waitFor({ state: 'detached' });
    assert.equal(await touche(p, 'Enchaîner').isDisabled(), false);
    await fermerPage(p);
  });

  test('la tablette montrée aux joueurs ne garde que l’aperçu, et le son continue', async () => {
    const p = await page();
    await entendre(p);
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await touche(p, 'Revenir à mon écran').waitFor();
    assert.deepEqual(await colonne(p).getByRole('button').evaluateAll((l: Any[]) => l.map((e) => e.textContent.trim())), ['Revenir à mon écran']);
    assert.equal((await sortieDe(p)).sons.length, 2);
    await verifier(p);
    await touche(p, 'Revenir à mon écran').click();
    await colonne(p).getByRole('button', { name: 'Tous les sons', exact: true }).waitFor();
    assert.equal((await sortieDe(p)).sons.length, 2);
    await fermerPage(p);
  });

  test('« Dés et journal » : le bas du panneau n’est plus coupé, à la hauteur de la tablette, sous un bandeau du cadre, dans une fenêtre basse', async () => {
    for (const [hauteur, bandeau] of [[1024, false], [1024, true], [760, true]] as const) {
      const p = await page({ hauteur, bandeau });
      const centre = (await p.locator('.ts-centre').boundingBox()).height;
      assert.equal(centre, hauteur - 65 - (bandeau ? 36 : 0));
      await touche(p, 'Dés et journal').click();
      const journal = panneau(p, 'Dés et journal');
      await journal.waitFor();
      await journal.locator('.ts-suivi > .ts-touche').waitFor();
      const mesures = await p.evaluate(`(() => {
        const corps = document.querySelector('.ts-centre .ts-panneau-corps'), centre = document.querySelector('.ts-centre').getBoundingClientRect();
        // The foot of each column: the key that takes the last gesture back, under the journal, and the last rolls, under the dice.
        const bas = Math.max(...[...corps.querySelectorAll('.ts-suivi > .ts-touche, .ts-suivi-deux > *')].map((b) => b.getBoundingClientRect().bottom));
        const c = corps.getBoundingClientRect(), p = document.querySelector('.ts-centre .ts-panneau').getBoundingClientRect();
        return { defile: corps.scrollHeight - corps.clientHeight, depasse: Math.round(bas - c.bottom), horsDuCentre: Math.round(p.bottom - centre.bottom) };
      })()`);
      assert.ok(mesures.defile <= 1 && mesures.depasse <= 0 && mesures.horsDuCentre <= 0, `${hauteur} px${bandeau ? ', banner' : ''}: ${JSON.stringify(mesures)}`);
      if (hauteur === 1024) await verifier(p);
      else {
        // A window lower than the blocks of the column: it scrolls, and its foot stays within reach.
        const tous = colonne(p).getByRole('button', { name: 'Tous les sons', exact: true });
        await tous.scrollIntoViewIfNeeded();
        const [t, c] = [await tous.boundingBox(), await colonne(p).boundingBox()];
        assert.ok(t.y >= c.y && t.y + t.height <= c.y + c.height, JSON.stringify([t, c]));
      }
      if (bandeau && hauteur === 1024) await capturer(p, 'journal');
      await fermerPage(p);
    }
  });

  test('dans l’app, « Changer de séance » mène à l’adresse de l’accueil ; hors de l’app cette adresse ne lit rien', async () => {
    const p = await page({ mode: 'app' });
    await touche(p, 'Commandes').click();
    await p.getByRole('menuitem', { name: 'Changer de séance', exact: true }).click();
    await p.waitForFunction("location.pathname === '/table'");
    // The page of this test has the tag of the app and no bridge: the home has nothing to read, and says the page is not there.
    await p.locator('[data-ecran="seance-accueil"]').getByText('Page introuvable.').waitFor();
    await fermerPage(p);
  });

  test('aucune erreur de page pendant ces essais', () => {
    assert.deepEqual(erreurs, []);
  });
});
