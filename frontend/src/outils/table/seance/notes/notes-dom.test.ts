// The notes in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `coquille/coquille-dom.test.ts`; without it the file is skipped). The page plays the example session itself, with the real
// engine on the store in memory: a key that is touched writes, and the screen reads again. No server; the API is intercepted.
//
// `NOTES_CAPTURES=<folder>` also keeps the images of the screen there (the pair an image review asks for); nothing otherwise.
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
const CAPTURES = process.env.NOTES_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

/** The example with a first scene nothing was cut out of: a text, its headings, its quoted blocks, as the server renders them. */
const PAQUET_TEXTE = (() => {
  const { paquet } = SEANCE_EXEMPLE;
  const quai = paquet.scenes.find((s) => s.cle === 'quai')!;
  const autre = paquet.scenes.find((s) => s.section !== null && s !== quai)!.section;
  const html = [
    '<h3>L’arrivée</h3>', '<blockquote>\n<p>Le quai sent le métal froid. Au bout du ponton, une balise clignote sans jamais répondre.</p>\n<p>« Personne ne passe sans badge. »</p>\n</blockquote>',
    '<p>Mina Ostrow connaît le chef de quai : il lui doit un service.</p>', '<div class="bloc-mj" role="note" aria-label="Bloc MJ seul">\n<blockquote>\n<p>Il ment.</p>\n</blockquote>\n</div>',
    '<h3>La grille</h3>', '<p>Elle est fermée : <button type="button" data-jet="reparation" data-seuil="8">Réparation 8</button> pour l’ouvrir.</p>', '<p><button type="button" data-action="declencher-l-alarme">Déclencher l’alarme</button></p>',
    '<h3>Le départ</h3>', '<blockquote>\n<p>Les amarres tombent une à une.</p>\n</blockquote>',
  ].join('\n');
  return {
    ...paquet, scenes: paquet.scenes.map((s) => (s === quai ? { ...s, html } : s)),
    elements: paquet.elements.map((e) => (e.section === quai.section && ['moment', 'obstacle', 'hote', 'issue'].includes(e.genre) ? { ...e, section: autre } : e)),
  };
})();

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
import { COQUILLE_NOTES } from '/src/outils/table/seance/notes/registre.ts';
import { accesJoue, poserOutilEssai, reprendre } from '/src/outils/table/seance/notes/essai-notes.ts';
import { OUTILS_SEANCE } from '/src/outils/table/seance/modules.ts';
import { SWN_SEANCE } from '/src/outils/swn/seance/registre.ts';

const { paquet, bail, univers } = window.__essai;
// The band of the game system, and the rolls of an invented one.
if (!OUTILS_SEANCE.some((o) => o.bandeNotes)) poserOutilEssai(OUTILS_SEANCE, { bandeNotes: () => import('/src/outils/swn/seance/notes/bande.tsx') }); else poserOutilEssai(OUTILS_SEANCE);
const acces = accesJoue(paquet, bail, { univers, outils: [SWN_SEANCE], adresseMedia: (ref) => '/essai-media/' + ref });
await reprendre(acces);
await acces.commander([{ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'quai', mise_en_place: 'tout' } }]);
window.__acces = acces;
const tenue = tenirSeance(() => acces);
// With the banner of the journal, as the registry of the page lays it: it says what a gesture did and carries its one « Annuler ».
const registre = rassemblerCoquille({ ...COQUILLE_NOTES, messages: () => import('/src/outils/table/seance/journal/bandeau.tsx') }, []);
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="hsl(${(n * 47) % 360} 32% 26%)"/><circle cx="${140 + ((n * 83) % 360)}" cy="150" r="70" fill="hsl(${(n * 47 + 40) % 360} 45% 48%)"/><path d="M0 300 L180 210 L330 280 L470 190 L640 290 V360 H0Z" fill="hsl(${(n * 47) % 360} 30% 14%)"/></svg>`;
};

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The notes of the example session on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(paquet: unknown = SEANCE_EXEMPLE.paquet): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify(r.request().url().includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
  }));
  await p.route('**/essai-media/*', (r: Any) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: dessin(r.request().url().split('/').at(-1)!) }));
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet, bail: SEANCE_EXEMPLE.bail, univers: UNIVERS_EXEMPLE });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}`);
  await p.waitForSelector('.ts-notes .ts-moities');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const filDe = (p: Any): Promise<Any> => p.evaluate('window.__acces.lireFil().then((f) => f.etat)');
const touche = (p: Any, nom: string | RegExp) => p.getByRole('button', { name: nom, ...(typeof nom === 'string' ? { exact: true } : {}) });
const lanceur = (p: Any, nom: string) => p.locator(`.ts-note-personne:has-text("${nom}")`);
const lieu = (p: Any, nom: string) => p.getByRole('radio', { name: nom, exact: true });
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
  ...[...document.querySelectorAll('.ts-centre .ts-moitie-corps, .ts-centre .ts-panneau-corps, .ts-notes')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows'),
  ...[...document.querySelectorAll('.ts-centre *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

describe('Les notes d’une scène dans la vraie coquille, jouées par la page (DOM réel)', { ...opts, timeout: 120000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-notes-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-notes',
          resolveId: (id) => (id === '/essai-notes-page.tsx' ? '\0essai-notes-page.tsx' : null),
          load: (id) => (id === '\0essai-notes-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-notes-page.tsx"></script></body></html>'));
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

  test('d’un lieu à l’autre : les deux moitiés tiennent dans le centre, chaque cible fait 44 px, la piste mène à la personne et le retour rend la place', async () => {
    const p = await page();
    assert.equal(await p.locator('.ts-selecteur-titre').textContent(), 'Le quai 9');
    await p.waitForSelector('text=Osric Tallow');
    await verifier(p);
    await capturer(p, 'hote');
    await lieu(p, 'Les entrepôts').click();
    await p.waitForSelector('text=Crocheter le verrou');
    // The halves fill what is left and scroll alone: the part itself never does.
    assert.equal(await p.evaluate("(() => { const n = document.querySelector('.ts-notes'), c = document.querySelector('.ts-centre'); return n.getBoundingClientRect().height === c.getBoundingClientRect().height && n.scrollHeight <= n.clientHeight; })()"), true);
    await touche(p, 'Comment l’avoir ?').click();
    await p.waitForSelector('text=Payer la taxe de quai');
    await verifier(p);
    await capturer(p, 'obstacle');
    await p.locator('.ts-note-pistes .ts-mot').first().click();
    await p.waitForSelector('text=Osric Tallow');
    await touche(p, 'Revenir où j’en étais').click();
    await p.waitForSelector('text=Payer la taxe de quai');
    await fermerPage(p);
  });

  test('le texte entier : toucher l’action l’envoie, toucher le jet demande qui lance, puis l’inscrit ; tout se défait', async () => {
    const p = await page();
    await touche(p, 'Le texte entier').click();
    await p.waitForSelector('[role=dialog] .ts-note-texte');
    await verifier(p);
    await capturer(p, 'texte');
    await p.getByRole('dialog').getByRole('button', { name: 'Déclencher l’alarme', exact: true }).click();
    await p.waitForSelector('.ts-colonne .ts-geste');
    assert.equal((await filDe(p)).compteurs.mefiance.valeur, 2);
    // What was done is said once, by the message of the journal, in the column: no second message, one key « Annuler ».
    assert.deepEqual([await p.locator('.ts-note-avis').count(), await p.getByRole('button', { name: 'Annuler', exact: true }).count()], [0, 1]);
    await touche(p, 'Annuler').click();
    await p.waitForSelector('.ts-colonne .ts-geste:has-text("Annulé")');
    assert.equal((await filDe(p)).compteurs.mefiance.valeur, 0);

    await touche(p, 'Réparation 8').click();
    await p.waitForSelector('[role=dialog]:has-text("Qui lance ?")');
    await verifier(p);
    await capturer(p, 'qui-lance');
    // The attribute is chosen before the dice: touching someone unfolds theirs and rolls nothing.
    const lances = () => p.evaluate("window.__acces.lireJournal({ sorte: 'table/fil:jet_cite' }).then((j) => j.lignes.length)");
    const avant = await lances();
    await p.locator('.ts-note-personne:has-text("Dorian Hale")').click();
    await touche(p, 'VIF +2, lancer').waitFor();
    assert.equal(await lances(), avant);
    await verifier(p);
    await capturer(p, 'qui-lance-attributs');
    await touche(p, 'VIF +2, lancer').click();
    await p.waitForSelector('[role=dialog] .entree-jet');
    // One entry, whose total is right at once: the level, the attribute, the dice.
    assert.equal(await lances(), avant + 1);
    const jet = await p.evaluate("window.__acces.lireJournal({ sorte: 'table/fil:jet_cite' }).then((j) => j.lignes.at(-1).entree.jets[0])");
    assert.deepEqual([jet.bonus, jet.total], [3, jet.des.reduce((s: number, d: Any) => s + d.valeur, 3)]);
    assert.equal(await p.getByText('Avec quel attribut ?').count(), 0);
    assert.match(await p.getByRole('dialog').textContent(), /seuil 8/);
    assert.doesNotMatch(await p.getByRole('dialog').textContent(), /réussi|échec/i);
    await verifier(p);
    await capturer(p, 'jet-lance');
    // On the table: the total is typed.
    await touche(p, 'Un autre lance').click();
    await p.getByRole('radio', { name: 'À la table', exact: true }).click();
    await lanceur(p, 'Mina Ostrow').click();
    await verifier(p);
    await touche(p, 'Total 10').click();
    await p.waitForSelector('[role=dialog] .entree-jet:has-text("Mina Ostrow")');
    const lignes = await p.evaluate("window.__acces.lireJournal({ sorte: 'table/fil:jet_cite' }).then((j) => j.lignes.slice(-2).map((l) => l.phrase))");
    assert.match(lignes[0], /^Dorian Hale, Réparation : \d+ \(seuil 8\)\.$/);
    assert.equal(lignes[1], 'Mina Ostrow, Réparation : 10 à la table (seuil 8).');
    await fermerPage(p);
  });

  test('un texte sans découpe : ses titres sont les moments, ses citations se lisent aux joueurs, une action ne sort qu’une fois', async () => {
    const p = await page(PAQUET_TEXTE);
    assert.deepEqual(await p.locator('.ts-note-moments [role=radio]').allTextContents().then((l: string[]) => l.slice(0, 3)), ['L’arrivée', 'La grille', 'Le départ']);
    assert.match(await p.locator('.ts-moitie-joueurs').textContent(), /Le quai sent le métal froid/);
    assert.doesNotMatch(await p.locator('.ts-moitie-mj').textContent(), /Le quai sent le métal froid/);
    assert.equal(await p.getByRole('button', { name: /^À l’écran : / }).count(), 1);
    await verifier(p);
    await capturer(p, 'texte-arrivee');
    await lieu(p, 'La grille').click();
    assert.equal(await touche(p, 'Déclencher l’alarme').count(), 1);
    await touche(p, 'Réparation 8').click();
    await p.waitForSelector('[role=dialog]:has-text("Qui lance ?")');
    await touche(p, 'Fermer').last().click();
    await capturer(p, 'texte-grille');
    await lieu(p, 'Le départ').click();
    assert.equal(await touche(p, 'Déclencher l’alarme').count(), 1, 'ailleurs, l’action reste sous « Déclencher »');
    // Shown to the players: what is read aloud, and nothing that is touched.
    await lieu(p, 'L’arrivée').click();
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await p.waitForSelector('.ts-moities-seule');
    assert.equal(await p.locator('.ts-centre button').count(), 0);
    const montre = await p.locator('.ts-centre').textContent();
    assert.match(montre, /Le quai sent le métal froid/);
    assert.doesNotMatch(montre, /Mina Ostrow|La grille|Le Colibri/);
    await fermerPage(p);
  });

  test('la bande : qui la note nomme, les vaisseaux des joueurs ; un nom ouvre la fiche, la coque se règle et se défait', async () => {
    const p = await page(PAQUET_TEXTE);
    const bande = p.locator('.ts-moitie-mj .ts-bande');
    await bande.waitFor();
    assert.match(await bande.textContent(), /Mina Ostrow.*Le Colibri/);
    const chiffre = bande.getByRole('button', { name: /^Coque de Le Colibri \d+, régler$/ });
    const avant = Number(await chiffre.textContent());
    await chiffre.click();
    await bande.getByRole('button', { name: /^Retirer un/ }).click();
    await bande.getByRole('button', { name: `Coque de Le Colibri ${avant - 1}, régler` }).waitFor();
    await verifier(p);
    await capturer(p, 'bande-coque');
    await touche(p, 'Annuler').click();
    await bande.getByRole('button', { name: `Coque de Le Colibri ${avant}, régler` }).waitFor();
    await fermerPage(p);
  });

  test('les scènes : lire sans rien changer, chercher, lancer avec sa mise en place, et revenir d’un geste', async () => {
    const p = await page();
    const avant = await filDe(p);
    await p.locator('.ts-selecteur').click();
    await p.waitForSelector('[role=dialog] .ts-note-scenes');
    await touche(p, 'Ce que lancer « Le relais Kestrel » met en place').click();
    await p.waitForSelector('text=Sans rien mettre en place');
    await verifier(p);
    await capturer(p, 'scenes');
    await p.getByRole('textbox', { name: 'Chercher dans les notes' }).fill('grille');
    await p.waitForSelector('.ts-note-passage');
    await verifier(p);
    await capturer(p, 'recherche');
    await touche(p, 'Effacer la recherche').click();
    await p.locator('.ts-note-scene-lire').nth(2).click();
    await p.waitForSelector('.ts-note-tete:has-text("Le sillage")');
    assert.equal(await p.locator('.ts-voile').count(), 0);
    assert.deepEqual(await filDe(p), avant);
    await verifier(p);
    await capturer(p, 'scene-lue');
    await touche(p, 'Lancer cette scène').click();
    await p.waitForSelector('.ts-selecteur:has-text("Scène 3 en cours")');
    assert.equal((await filDe(p)).ecran.vue.image, 'champ-d-epaves');
    await touche(p, 'Annuler').click();
    await p.waitForSelector('.ts-selecteur:has-text("Scène 1 en cours")');
    assert.deepEqual(await filDe(p), avant);
    await fermerPage(p);
  });

  test('une épreuve : on touche son jet, on dit le total, et la suite s’affiche, sans touche « Passé » ni « Raté »', async () => {
    const p = await page();
    await lieu(p, 'Les entrepôts').click();
    const epreuve = p.locator('.ts-facon:has-text("Crocheter le verrou")');
    await epreuve.waitFor();
    assert.equal(await touche(p, /^(Passé|Raté)$/).count(), 0);
    await verifier(p);
    await capturer(p, 'epreuve-avant');

    await epreuve.getByRole('button', { name: 'Réparation 8', exact: true }).click();
    await p.waitForSelector('[role=dialog]:has-text("Qui lance ?")');
    await p.getByRole('radio', { name: 'À la table', exact: true }).click();
    await lanceur(p, 'Dorian Hale').click();
    await touche(p, 'Total 4').click();
    await p.waitForSelector('[role=dialog]:has-text("Raté, inscrit au journal")');
    await p.waitForSelector('text=Une diode rouge s’allume.');
    await verifier(p);
    await capturer(p, 'epreuve-jet-rate');
    await touche(p, 'Fermer').last().click();
    await p.waitForSelector('[role=dialog]', { state: 'detached' });
    await epreuve.getByRole('button', { name: 'Méfiance du quai +1', exact: true }).waitFor();
    await verifier(p);
    await capturer(p, 'epreuve-apres-rate');

    await epreuve.getByRole('button', { name: 'Réparation 8', exact: true }).click();
    await p.waitForSelector('[role=dialog]:has-text("Qui lance ?")');
    await lanceur(p, 'Dorian Hale').click();
    await touche(p, 'Total 9').click();
    await p.waitForSelector('[role=dialog]:has-text("Réussi, inscrit au journal")');
    await p.waitForSelector('text=Le verrou cède sans bruit.');
    await verifier(p);
    await capturer(p, 'epreuve-jet-reussi');
    assert.equal((await filDe(p)).marques['grille-des-entrepots'].crocheter, 'reussi');
    await touche(p, 'Fermer').last().click();
    await p.waitForSelector('[role=dialog]', { state: 'detached' });
    await capturer(p, 'epreuve-apres-reussi');

    // The total was misread: said anew from the way itself, then from the panel, and the result follows each time.
    await epreuve.getByRole('button', { name: 'Changer le total', exact: true }).click();
    await p.waitForSelector('[role=dialog]:has-text("Dorian Hale : quel est le bon total ?")');
    await verifier(p);
    await capturer(p, 'epreuve-changer-total');
    await touche(p, 'Total 5').click();
    await p.waitForSelector('[role=dialog]:has-text("Raté, inscrit au journal")');
    await p.waitForSelector('text=Une diode rouge s’allume.');
    await verifier(p);
    await capturer(p, 'epreuve-total-change');
    await p.locator('[role=dialog]').getByRole('button', { name: 'Changer le total', exact: true }).click();
    await touche(p, 'Garder ce total').click();
    await p.locator('[role=dialog]').getByRole('button', { name: 'Changer le total', exact: true }).click();
    await touche(p, 'Total 8').click();
    await p.waitForSelector('[role=dialog]:has-text("Réussi, inscrit au journal")');
    assert.equal((await filDe(p)).marques['grille-des-entrepots'].crocheter, 'reussi');
    await touche(p, 'Fermer').last().click();
    await p.waitForSelector('[role=dialog]', { state: 'detached' });

    // « Le total plus tard » shows no result: the panel closes, the notes keep the roll in sight.
    await epreuve.getByRole('button', { name: 'Réparation 8', exact: true }).click();
    await lanceur(p, 'Dorian Hale').click();
    await touche(p, 'Le total plus tard').click();
    await p.waitForSelector('[role=dialog]', { state: 'detached' });
    await touche(p, 'Dire le total').click();
    await touche(p, 'Total 3').click();
    await p.waitForSelector('[role=dialog]:has-text("Raté, inscrit au journal")');
    await fermerPage(p);
  });

  test('un geste se voit et se défait sur place ; rendre la tablette montrable retire la moitié du MJ du document', async () => {
    const p = await page();
    await lieu(p, 'Les entrepôts').click();
    const badge = p.locator('.ts-note-trouvailles button').first();
    await badge.click();
    await p.waitForSelector('.ts-note-trouvailles button[aria-pressed=true]');
    // The message of the journal is in the column: it covers no key, and none moved.
    await p.waitForSelector('.ts-colonne .ts-geste');
    await p.waitForSelector('.ts-facon-ouverte:has-text("Passer le badge")');
    await p.locator('.ts-facon:has-text("Fouiller les caisses")').getByRole('button', { name: 'Fait', exact: true }).click();
    await p.waitForSelector('.ts-facon:has-text("Fouiller les caisses") >> text=Ils ont : Journal du relais');
    await verifier(p);
    await capturer(p, 'marque');
    await badge.click();
    await p.waitForSelector('.ts-note-trouvailles button[aria-pressed=false] >> nth=1');
    assert.deepEqual((await filDe(p)).trouvailles, {});
    await touche(p, 'Cacher ce qui est au MJ, pour montrer la tablette aux joueurs').click();
    await p.waitForSelector('.ts-moities-seule');
    assert.equal(await p.locator('.ts-centre button').count(), 0);
    assert.doesNotMatch(await p.locator('.cadre-surface').textContent(), /Pour toi|Crocheter|Badge|Le quai 9/);
    await capturer(p, 'montrable');
    await fermerPage(p);
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
