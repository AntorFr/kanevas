// The players' screen in a REAL DOM (Playwright's Chromium, as `coquille/coquille-dom.test.ts`; without it the file is skipped): its
// measures, its passages, the frame of a display, and the enlarged view of the GM, whose keys play on the real engine of the page.
//
// Playwright is looked for in `HARNAIS_RACINES_PLAYWRIGHT` (colon-separated) when it is set. `JOUEURS_CAPTURES=<folder>` also keeps the
// images there (the pairs an image review asks for); nothing otherwise. The pictures are drawn here, in a few shapes.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { ARTEFACT_EXEMPLE, SCENES } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { avecFil } from './essai-joueurs';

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
const CAPTURES = process.env.JOUEURS_CAPTURES;

const VUES = S.vues as Record<'attente' | 'quai' | 'combat' | 'course' | 'fin' | 'suite', VueTable>;
/** The fight as the core builds it: during the alert, the counters step back (`retraits`). */
const COMBAT: VueTable = { ...VUES.combat, efface: ['mefiance', 'air'] };
const PORTRAITS = [...new Set(Object.values(VUES).flatMap((v) => Object.values(v.annuaire).flatMap((a) => (a.media ? [a.media] : []))))];
const AU_QUAI = avecFil(S.paquet, (fil) => {
  fil.scene = SCENES.quai;
  fil.ecran = {
    vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' }, garde: null, vus: {},
    calques: { mefiance: { genre: 'compteur', sur: 'mefiance' }, ronde: { genre: 'suivi', suivi: 'ronde' } },
  };
});

const DOSSIER = '/src/outils/table/seance';
/** The page: `?quoi=tele` draws one view, that `__montrer` replaces; `?quoi=mj` is the centre and the column of the GM. */
const ENTREE = `
import { createElement as h, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/index.ts';
import '@fontsource-variable/fraunces/opsz.css'; import '@fontsource/inter/400.css'; import '@fontsource/inter/500.css'; import '@fontsource/inter/600.css';
import { RacineTable } from '${DOSSIER}/ui/index.ts';
import { VueJoueurs } from '${DOSSIER}/joueurs/vue-joueurs.tsx';
import { OrdreJoueurs, tetesDe } from '${DOSSIER}/joueurs/ordre.tsx';
import { BlocEcranJoueurs } from '${DOSSIER}/joueurs/bloc-ecran.tsx';
import Panneau from '${DOSSIER}/joueurs/panneau-ecran.tsx';
import { seanceJouable } from '${DOSSIER}/joueurs/essai-joueurs.ts';
import { FournisseurSeance, useOuverture } from '${DOSSIER}/donnees/contexte.tsx';
import { ContexteCoquille } from '${DOSSIER}/coquille/etat.ts';

const adresse = (m) => '/essai-media/' + m + '.svg';
const Ordre = ({ donnees: d, annuaire, calme, adresseMedia }) => h(OrdreJoueurs, { tetes: tetesDe(d.liste, annuaire, adresseMedia), tour: d.tour, round: d.round, calme, forme: d.forme });
const module = { vueJoueurs: async () => ({ default: Ordre }) };
function Tele() {
  const [vue, setVue] = useState(window.__vue);
  window.__montrer = setVue;
  return h('div', { id: 'boite', style: { width: window.__largeur + 'px' } }, h(VueJoueurs, { vue, adresseMedia: adresse, adresseArtefact: (c, f) => '/essai-artefact/' + c + '/' + f, ecrans: (cle) => (cle === 'swn/sol' ? module : undefined) }));
}
const { acces, depot } = window.__paquet ? seanceJouable({ ...window.__paquet, adresseMedia: adresse, adresseArtefact: (sha, f) => '/essai-artefact/' + sha.slice(0, 4) + '/' + f }) : {};
window.__lire = async () => ({ fil: (await acces.lireFil()).etat, vue: depot.montree()?.vue });
window.__faire = (nom, donnees) => acces.commander([{ sorte: 'table/fil:' + nom, forme: 1, donnees }]);
const ouvrir = () => acces;
function Centre() {
  const o = useOuverture();
  const [panneau, setPanneau] = useState(null);
  if (o.etat !== 'ouverte') return null;
  const etat = { onglet: 'notes', onglets: ['notes'], allerA() {}, panneau, ouvrir: setPanneau, fermer: () => setPanneau(null), montrable: false, rendreMontrable() {} };
  return h(ContexteCoquille.Provider, { value: etat }, h(RacineTable, null, h('div', { style: { display: 'flex', width: '1366px', height: '959px' } },
    h('div', { id: 'centre', style: { flex: 1, position: 'relative' } }, panneau === 'ecran-joueurs' && h(Panneau, { onFermer: () => setPanneau(null) })),
    h('aside', { className: 'ts-regie' }, h(BlocEcranJoueurs, {})))));
}
createRoot(document.getElementById('racine')).render(window.__paquet ? h(FournisseurSeance, { ouvrir }, h(Centre)) : h(Tele));
`;
/** The real screen, by its address. */
const ENTREE_ECRAN = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import '/src/ui/index.ts';
import ecran from '/src/ecrans/seance-affichage.tsx';
createRoot(document.getElementById('racine')).render(h(BrowserRouter, null, h(Routes, null, h(Route, { path: ecran.chemin, element: h(ecran.composant) }))));
`;
/** A display that says what it received, and that tries to ask: only the copy of the GM is heard. */
const ARTEFACT = `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;place-content:center;height:100vh;background:#10182e;color:#dfe6ff;font:600 5vh system-ui;text-align:center}</style><p id="dit">…</p><button id="b">Tour suivant</button>
<script>let recu=null;addEventListener('message',e=>{if(e.data?.type!=='kanevas.artefact')return;recu=e.data;document.getElementById('dit').textContent=recu.reglages.titre+' · tour '+recu.etat.tour+(recu.pour==='mj'?' · '+recu.etat.note_mj:'')});
document.getElementById('b').onclick=()=>parent.postMessage({type:'kanevas.artefact.demande',etat:{tour:recu.etat.tour+1}},'*')</script>`;

/** A picture for a token: a face for whoever the directory names, a place otherwise. */
function image(jeton: string): string {
  const n = [...jeton].reduce((x, c) => (x * 31 + c.charCodeAt(0)) % 360, 7);
  return PORTRAITS.includes(jeton)
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400"><rect width="300" height="400" fill="hsl(${n} 35% 32%)"/><path d="M20 400c10-110 70-140 130-140s120 30 130 140z" fill="hsl(${n} 45% 20%)"/><circle cx="150" cy="150" r="78" fill="hsl(28 45% 68%)"/><path d="M72 150c-6-80 50-100 78-100s84 20 78 100c-20-50-130-60-156 0z" fill="hsl(${(n * 7) % 360} 40% 18%)"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="hsl(${n} 45% 22%)"/><stop offset="1" stop-color="hsl(${(n + 40) % 360} 55% 62%)"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><circle cx="1180" cy="300" r="170" fill="hsl(${(n + 60) % 360} 60% 78%)"/><path d="M0 900V560l220-90 160 70 210-210 240 230 200-120 260 170 310-140v430z" fill="hsl(${n} 40% 14%)"/><path d="M0 900V720l420-60 380 90 420-70 380 60v160z" fill="hsl(${n} 45% 8%)"/></svg>`;
}

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

async function ouvrir(dedans: { vue?: VueTable; largeur?: number; paquet?: unknown }, plus: Record<string, unknown> = {}): Promise<Any> {
  const contexte = await browser.newContext({ viewport: dedans.paquet ? { width: 1366, height: 959 } : { width: 1280, height: 720 }, hasTouch: true, ...plus });
  const p = await contexte.newPage();
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  p.on('console', (m: Any) => { if (m.type() === 'error') erreurs.push(m.text()); });
  await p.addInitScript(([vue, largeur, paquet]: [unknown, number, unknown]) => Object.assign(window as Any, { __vue: vue, __largeur: largeur, __paquet: paquet }), [dedans.vue, dedans.largeur ?? 1280, dedans.paquet]);
  await p.goto(`${base}/essai.html`);
  await p.waitForSelector(dedans.paquet ? '.ts-regie-ecran .ts-vue-joueurs' : '.ts-vue-joueurs');
  await p.evaluate('document.fonts.ready');
  return p;
}
const tele = (vue: VueTable, largeur = 1280, plus?: Record<string, unknown>) => ouvrir({ vue, largeur }, plus);
const mj = (paquet: unknown) => ouvrir({ paquet: { univers: S.univers, paquet, bail: S.bail } });
const fermer = (p: Any): Promise<void> => p.context().close();
const capturer = async (cible: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await cible.screenshot({ path: join(CAPTURES, `${nom}.png`), animations: 'disabled' });
};
/** Every piece of the drawing: what it is, its box and its text size, in hundredths of the height of the drawing. */
const releve = (p: Any, dans = '.ts-vue-joueurs'): Promise<{ quoi: string; boite: number[]; corps: number; texte: string }[]> => p.evaluate((s: string) => {
  const racine = document.querySelector(s)!;
  const r = racine.getBoundingClientRect();
  const u = r.height / 100;
  return [...racine.querySelectorAll('*')].filter((e) => !e.closest('svg')).map((e) => {
    const b = e.getBoundingClientRect();
    const texte = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join('');
    return { quoi: `${e.tagName}.${(e as HTMLElement).className}`, boite: [b.left - r.left, b.top - r.top, b.width, b.height].map((x) => x / u), corps: parseFloat(getComputedStyle(e).fontSize) / u, texte };
  });
}, dans);

/** The pairs of texts that lie on one another: the lines themselves, without the empty top and foot a font gives its line. */
const recouvrements = (p: Any): Promise<string[]> => p.evaluate(() => {
  const lignes: { texte: string; r: DOMRect }[] = [];
  const marche = document.createTreeWalker(document.querySelector('.ts-vue-joueurs')!, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    const etendue = document.createRange();
    etendue.selectNodeContents(n);
    for (const r of etendue.getClientRects()) lignes.push({ texte: n.textContent!, r: new DOMRect(r.x, r.y + r.height * 0.16, r.width, r.height * 0.68) });
  }
  return lignes.flatMap((a, i) => lignes.slice(i + 1).filter((b) => a.texte !== b.texte && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1).map((b) => `${a.texte} / ${b.texte}`));
});

describe('L’écran des joueurs dans un vrai DOM', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 600000 }, () => {
  before(async () => {
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-joueurs-'));
    const pages: Record<string, string> = { '\0essai-joueurs.tsx': ENTREE, '\0essai-ecran.tsx': ENTREE_ECRAN };
    vite = await createServer({
      configFile: false, cacheDir: cache, root: `${import.meta.dirname}/../../../../..`,
      plugins: [react(), {
        name: 'essai-joueurs',
        resolveId: (id) => (pages[`\0${id.slice(1)}`] ? `\0${id.slice(1)}` : null),
        load: (id) => pages[id] ?? null,
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            const url = (req.url ?? '').split('?')[0]!;
            const repondre = (type: string, corps: string): void => { res.setHeader('content-type', type); res.end(corps); };
            if (url.startsWith('/essai-media/')) return repondre('image/svg+xml', image(url.slice('/essai-media/'.length, -'.svg'.length)));
            if (url.startsWith('/essai-artefact/')) return repondre('text/html', ARTEFACT);
            const entree = url === '/essai.html' ? 'essai-joueurs' : url.startsWith('/univers/') ? 'essai-ecran' : null;
            if (entree === null) return next();
            repondre('text/html', await s.transformIndexHtml('/essai.html', `<!doctype html><html><head><style>body{margin:0}</style></head><body><div id="racine"></div><script type="module" src="/@id/__x00__${entree}.tsx"></script></body></html>`));
          });
        },
      }],
      server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent',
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

  test('à 1280 × 720 : aucun texte sous 4,5 % de la hauteur, rien hors de la marge de 5 %, aucun texte sur un autre, et le même dessin à la taille de l’aperçu', async () => {
    // As full as the core can make it: the order pushes the counters back, the alert the trackers.
    const { ordre: _, alerte, ...compteurs } = COMBAT.calques;
    const ronde: VueTable['calques'][string] = { genre: 'suivi', nom: 'Au loin', media: 'une-ronde' };
    const PLEINE: VueTable = { ...COMBAT, efface: [], calques: { ...compteurs, ronde: { ...ronde, nom: 'Au loin, derrière la troisième balise du quai' } } };
    const vues: [string, VueTable][] = [
      ['attente', VUES.attente], ['image', VUES.quai], ['combat', COMBAT], ['tout', PLEINE],
      ['ordre-et-compteur', { ...COMBAT, efface: [], calques: { ordre: COMBAT.calques.ordre!, mefiance: { genre: 'compteur', nom: 'La méfiance des gardes du quai', presentation: 'jauge', valeur: 6 } } }],
      ['alerte-et-compteurs', { ...PLEINE, efface: ['ronde'], calques: { ...PLEINE.calques, alerte: alerte! } }],
      ['titre', { ...VUES.attente, vue: { genre: 'titre', texte: 'Trois jours plus tard, au large des balises', sous_titre: 'Le Colibri dérive' } }],
      ['compteur-par-personne', { ...COMBAT, calques: {}, efface: [], vue: COMBAT.calques.air as VueTable['vue'] }],
      ['jauge-seule', { ...VUES.attente, vue: { genre: 'compteur', nom: 'Méfiance du quai', presentation: 'jauge', valeur: 6 } }],
      ['annonce', { ...VUES.quai, calques: { ...VUES.quai.calques, a: { genre: 'annonce', texte: 'La grille se referme derrière vous.' } } }],
      ['annonce-longue', { ...VUES.quai, calques: { ...VUES.quai.calques, a: { genre: 'annonce', texte: 'La grille se referme derrière vous, et les lampes du quai s’éteignent une à une jusqu’au bout de la jetée.' } } }],
      ['portrait', { ...VUES.attente, vue: { genre: 'portrait', media: PORTRAITS[0]! } }],
      ['portrait-et-alerte', { ...VUES.attente, vue: { genre: 'portrait', media: PORTRAITS[0]! }, calques: { alerte: alerte! } }],
      ['attente-nommee', { ...VUES.attente, vue: { genre: 'rien', attente: { titre: 'Kestrel', sous_titre: 'La nuit des balises', media: null } } }],
      ['attente-choisie', { ...VUES.attente, vue: { genre: 'rien', attente: { titre: 'Kestrel', sous_titre: 'La nuit des balises', media: 'une-planete' } } }],
      ['attente-longue', { ...VUES.attente, vue: { genre: 'rien', attente: { titre: 'Les Marches oubliées du Septentrion et des îles', sous_titre: 'Troisième soirée : la nuit où toutes les balises du quai se sont tues', media: null } } }],
      ['attente-et-alerte', { ...VUES.attente, vue: { genre: 'rien', attente: { titre: 'Kestrel', sous_titre: 'La nuit des balises', media: null } }, calques: { alerte: alerte! } }],
    ];
    for (const [nom, vue] of vues) {
      const p = await tele(vue);
      if (vue.calques.ordre) await p.waitForSelector('[data-tsj-cle]');
      await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0) && document.getAnimations().every((a) => a.effect!.getComputedTiming().iterations === Infinity || a.playState === 'finished'));
      const grand = await releve(p);
      assert.deepEqual(await p.evaluate(() => { const r = document.querySelector('.ts-vue-joueurs')!.getBoundingClientRect(); return [r.width, r.height]; }), [1280, 720], nom);
      for (const e of grand.filter((x) => x.texte !== '')) {
        const [x, y, l, h] = e.boite as [number, number, number, number];
        assert.ok(e.corps >= 4.5 - 0.01, `${nom} : « ${e.texte} » fait ${e.corps.toFixed(2)}`);
        const large = 1280 / 7.2;
        if (!/alerte-mot|annonce/.test(e.quoi)) assert.ok(x >= 5 - 0.1 && x + l <= large - 5 + 0.1 && y >= 5 - 0.6 && y + h <= 95 + 0.6, `${nom} : « ${e.texte} » sort de la marge : ${e.boite.map((v) => v.toFixed(1)).join(' ')}`);
      }
      assert.deepEqual(await recouvrements(p), [], nom);
      // A gauge stands above the order, whole: neither its bricks nor its name on the card, the name or the row.
      if (vue.calques.ordre) {
        const pied = grand.filter((e) => /tsj-jauge\b|ts-brique-joueurs/.test(e.quoi)).map((e) => e.boite[1]! + e.boite[3]!);
        const haut = Math.min(...grand.filter((e) => /tsj-tete|tsj-ordre-nom|tsj-file/.test(e.quoi)).map((e) => e.boite[1]!));
        assert.ok(pied.every((y) => y <= haut + 0.1), `${nom} : ${Math.max(...pied)} et ${haut}`);
      }
      await capturer(p.locator('.ts-vue-joueurs'), `kanevas-${nom}`);
      const q = await tele(vue, 320);
      if (vue.calques.ordre) await q.waitForSelector('[data-tsj-cle]');
      await q.waitForFunction(() => [...document.images].every((i) => i.complete));
      const petit = await releve(q);
      assert.deepEqual(petit.map((e) => [e.quoi, e.texte]), grand.map((e) => [e.quoi, e.texte]), nom);
      // One pixel of the preview is 0.56 of its height, and a letter of 8 px is not as wide as a letter of 32: up to 2 % of
      // the width of the screen, sideways only.
      petit.forEach((e, i) => {
        if (/faisceau|floue/.test(e.quoi)) return;
        const la = grand[i]!.boite;
        e.boite.forEach((v, k) => assert.ok(Math.abs(v - la[k]!) < (k % 2 === 0 ? 3.6 : 1.2), `${nom}, ${e.quoi} : ${v} et ${la[k]}`));
      });
      await fermer(p); await fermer(q);
    }
  });

  test('une image se pose sur l’ancienne, puis l’ancienne part ; sans animation, tout change d’un coup', async () => {
    const p = await tele(VUES.quai);
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), VUES.suite);
    assert.equal(await p.locator('.tsj-fond > .tsj-piece').count(), 2);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.tsj-fond > .tsj-part')!).opacity), '1');
    await p.waitForFunction(() => document.querySelectorAll('.tsj-fond > .tsj-piece').length === 1 && document.querySelectorAll('.tsj-part').length === 0);
    assert.equal(await p.locator('.tsj-suivi').count(), 0);
    // A brick more falls alone; the ones that were there do not move.
    const plus = structuredClone(VUES.suite);
    (plus.calques.mefiance as { valeur: number }).valeur = 3;
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), plus);
    assert.deepEqual([await p.locator('.ts-brique-joueurs').count(), await p.locator('.ts-brique-joueurs.tsj-neuve').count()], [3, 2]);
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), { ...VUES.quai, calme: true });
    assert.equal(await p.locator('.tsj-fond > .tsj-piece').count(), 1);
    await fermer(p);

    const immobile = await tele(COMBAT, 1280, { reducedMotion: 'reduce' });
    await immobile.evaluate((v: VueTable) => (window as Any).__montrer(v), VUES.suite);
    assert.deepEqual([await immobile.locator('.tsj-piece.tsj-part').count(), await immobile.evaluate(() => document.getAnimations().length)], [0, 0]);
    await fermer(immobile);
  });

  test('le tour passe : la grande carte va au bout de la file, et chacun garde sa carte', async () => {
    const p = await tele(COMBAT);
    await p.waitForSelector('[data-tsj-cle]');
    const cles = () => p.evaluate(() => [...document.querySelectorAll('[data-tsj-cle]')].map((e) => (e as HTMLElement).dataset.tsjCle));
    const avant = await cles();
    const suivant = structuredClone(COMBAT);
    const d = (suivant.calques.ordre as { donnees: { tour: number; liste: unknown[] } }).donnees;
    d.tour += 1;
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), suivant);
    assert.deepEqual(await cles(), [...avant.slice(1), avant[0]]);
    assert.ok(await p.evaluate(() => document.getAnimations().filter((a) => !('animationName' in a)).length) >= 4);
    // Interrupted: it starts again from where it is, and nothing is left behind.
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), COMBAT);
    assert.deepEqual(await cles(), avant);
    await p.waitForFunction(() => document.getAnimations().every((a) => 'animationName' in a));
    assert.equal(await p.locator('.tsj-ordre').count(), 1);
    await fermer(p);
  });

  test('l’ordre tient dans l’écran, de deux à vingt-quatre têtes, à pied comme en vaisseau', async () => {
    const p = await tele(VUES.attente);
    for (const forme of ['personnes', 'vaisseaux']) for (const n of [2, 6, 7, 9, 12, 24]) {
      const liste = Array.from({ length: n }, (_, i) => ({ qui: `t${i}`, a_nous: i % 2 === 0 }));
      const annuaire = Object.fromEntries(liste.map((t, i) => [t.qui, { nom: t.a_nous ? `Combattant ${i}` : null, media: PORTRAITS[i % PORTRAITS.length]! }]));
      await p.evaluate((v: VueTable) => (window as Any).__montrer(v), { ...VUES.quai, calques: { ordre: { genre: 'episode', module: 'swn/sol', donnees: { round: 2, tour: 1, liste, forme } } }, annuaire, calme: true });
      await p.waitForFunction((k: number) => document.querySelectorAll('[data-tsj-cle]').length === k, n);
      const droite = (await releve(p)).filter((e) => e.quoi.includes('tsj-visage')).map((e) => e.boite[0]! + e.boite[2]!);
      assert.ok(Math.max(...droite) <= 1280 / 7.2 - 5 + 0.2, `${forme} ${n} : ${Math.max(...droite)}`);
      if (n === 6 || n === 12) await capturer(p.locator('.ts-vue-joueurs'), `kanevas-ordre-${forme}-${n}`);
    }
    await fermer(p);
  });

  test('un écran animé reçoit ses réglages et son état à l’ouverture et à chaque changement ; la copie des joueurs n’est jamais écoutée', async () => {
    const p = await tele(VUES.fin);
    const cadre = p.frameLocator('iframe.tsj-artefact');
    await cadre.getByText('Course des épaves · tour 1').waitFor();
    const suite = structuredClone(VUES.fin);
    (suite.vue as { etat: { tour: number } }).etat.tour = 2;
    await p.evaluate((v: VueTable) => { (window as Any).__cadre = document.querySelector('iframe'); (window as Any).__montrer(v); }, suite);
    await cadre.getByText('Course des épaves · tour 2').waitFor();
    assert.equal(await p.evaluate(() => (window as Any).__cadre === document.querySelector('iframe')), true, 'the frame is not opened again');
    assert.equal(await p.evaluate(() => document.querySelector('iframe')!.contentDocument), null, 'another origin');
    await capturer(p.locator('.ts-vue-joueurs'), 'kanevas-artefact');
    await fermer(p);
  });

  test('l’écran agrandi : chaque réglage part au moteur et se défait à la même place, l’alerte dit ce qui s’efface', async () => {
    const p = await mj(AU_QUAI);
    const vue = async (): Promise<VueTable> => (await p.evaluate('__lire()')).vue;
    const attendre = (condition: string) => p.waitForFunction(`__lire().then((x) => { const { fil, vue } = x; return ${condition}; })`);
    await capturer(p, 'kanevas-mj-colonne');
    await p.getByRole('button', { name: 'Agrandir l’écran joueurs et le régler' }).click();
    const panneau = p.getByRole('dialog', { name: 'Écran joueurs' });
    await panneau.getByText('Le quai 9 + Méfiance du quai + Ici').waitFor();
    await capturer(p, 'kanevas-mj-agrandi');

    // The size of what a finger touches and of what is read, everywhere in the panel but in the drawing.
    const petits = await panneau.evaluate((el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('button, input')].filter((e) => { const r = (e.closest('label') ?? e).getBoundingClientRect(); return r.width < 44 || r.height < 43.5; }).map((e) => e.outerHTML.slice(0, 120)));
    assert.deepEqual(petits, []);
    const textes = await panneau.evaluate((el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('*')].filter((e) => !e.closest('.ts-vue-joueurs, svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).filter((e) => parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent));
    assert.deepEqual(textes, []);
    assert.equal(await p.locator('.ts-principal').count(), 0);

    const depart = await vue();
    await panneau.getByRole('button', { name: 'Ajouter un : Méfiance du quai' }).click();
    await attendre('vue.calques.mefiance.valeur === 3');
    await panneau.getByRole('button', { name: 'Retirer un : Méfiance du quai' }).click();
    await panneau.getByRole('button', { name: 'La ronde des gardes : étape d’avant' }).click();
    await attendre("vue.calques.ronde.nom === 'Proche' && vue.calques.mefiance.valeur === 2");
    await panneau.getByRole('button', { name: 'La ronde des gardes : étape suivante' }).click();
    await panneau.getByRole('button', { name: /^La ronde des gardes : montré/ }).click();
    await attendre('vue.calques.ronde === undefined');
    await panneau.getByRole('button', { name: /^La ronde des gardes : caché/ }).click();
    await attendre('vue.calques.ronde !== undefined');
    assert.deepEqual(await vue(), depart);

    await panneau.getByRole('button', { name: 'Alerte', exact: true }).click();
    await panneau.getByText('S’efface pendant l’alerte.').waitFor();
    assert.equal(await panneau.getByRole('button', { name: /^La ronde des gardes : montré/ }).textContent(), 'En retrait');
    await capturer(p, 'kanevas-mj-alerte');
    await panneau.getByRole('button', { name: 'Fin de l’alerte' }).click();
    await attendre('vue.efface.length === 0');
    assert.deepEqual(await vue(), depart);

    await panneau.getByRole('textbox', { name: 'Texte de l’annonce' }).fill('Le quai ferme.');
    await panneau.getByRole('button', { name: 'Montrer l’annonce aux joueurs' }).click();
    await attendre("vue.calques.annonce?.texte === 'Le quai ferme.'");
    await panneau.getByRole('button', { name: 'Annonce : montrée aux joueurs, la retirer' }).click();
    await attendre('vue.calques.annonce === undefined');
    assert.equal(await panneau.getByRole('textbox', { name: 'Texte de l’annonce' }).inputValue(), 'Le quai ferme.');

    // Hide everything from the column, then put it back.
    await p.getByRole('button', { name: 'Tout masquer' }).click();
    await panneau.getByText('Tout est masqué.', { exact: false }).waitFor();
    assert.equal(await panneau.locator('.ts-calque').count(), 0);
    await p.getByRole('button', { name: 'Remettre' }).click();
    await attendre("vue.vue.genre === 'image'");
    assert.deepEqual(await vue(), depart);
    await p.keyboard.press('Escape');
    assert.equal(await panneau.count(), 0);
    await fermer(p);
  });

  test('l’écran agrandi d’un écran animé : ses champs, sa donnée suivie, et la copie du MJ, seule écoutée', async () => {
    const p = await mj(S.paquet);
    const etat = () => p.evaluate(`__lire().then((x) => x.fil.artefacts['${ARTEFACT_EXEMPLE}'].etat)`);
    const attendre = (condition: string) => p.waitForFunction(`__lire().then((x) => { const { fil, vue } = x; return ${condition}; })`);
    await p.getByRole('button', { name: 'Agrandir l’écran joueurs et le régler' }).click();
    const panneau = p.getByRole('dialog', { name: 'Écran joueurs' });
    await panneau.getByText('Suit : La course des épaves (Classement)').waitFor();
    await capturer(p, 'kanevas-mj-artefact');
    // The copy of the players asks: nobody listens. What the next gesture leaves says so.
    await panneau.frameLocator('iframe').locator('#b').evaluate((b: HTMLElement) => b.click());
    await panneau.getByRole('button', { name: 'Ajouter un : Tour' }).click();
    await attendre(`fil.artefacts['${ARTEFACT_EXEMPLE}'].etat.tour === 2`);
    await panneau.getByRole('radio', { name: 'Ma copie' }).click();
    const copie = panneau.frameLocator('iframe');
    await copie.getByText('triche au deuxième tour', { exact: false }).waitFor();
    await capturer(p, 'kanevas-mj-artefact-copie');
    await copie.getByRole('button', { name: 'Tour suivant' }).click();
    await attendre(`fil.artefacts['${ARTEFACT_EXEMPLE}'].etat.tour === 3`);
    assert.match((await etat()).note_mj, /triche/);
    await panneau.getByRole('button', { name: 'Ne plus suivre' }).click();
    await attendre(`Object.keys(fil.artefacts['${ARTEFACT_EXEMPLE}'].branches).length === 0`);
    await p.getByRole('button', { name: 'Remettre' }).click();
    await attendre("vue.vue.genre === 'image'");
    await fermer(p);
  });

  test('l’écran des joueurs à son adresse : la vue des joueurs est la seule chose demandée, l’image remplit la fenêtre, le lien perdu se dit', async () => {
    const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 } });
    const p = await contexte.newPage();
    p.on('pageerror', (e: Error) => erreurs.push(e.message));
    const demandes = new Set<string>();
    let coupe = false;
    await p.route('**/api/**', (r: Any) => {
      const u = new URL(r.request().url());
      demandes.add(u.pathname.replace(/\/medias\/.*/, '/medias/…') + u.search);
      if (u.pathname.endsWith('/flux')) return coupe ? r.abort() : r.fulfill({ status: 200, contentType: 'text/event-stream', body: 'event: maj\ndata: {}\n\n' });
      if (coupe) return r.fulfill({ status: 503, contentType: 'application/json', body: '{"erreur":"x"}' });
      if (u.pathname.includes('/medias/')) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: image(u.pathname.split('/').pop()!) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u.pathname.endsWith('/vue') ? { vue: VUES.quai } : { id: 7, cle: 'les-confins', role: 'joueur' }) });
    });
    await p.goto(`${base}/univers/les-confins/outils/table/seance/${S.paquet.seance.cle}/affichage`);
    await p.getByText('Au loin').waitFor();
    const racine = `/api/univers/7/outils/table/seance/seances/${S.paquet.seance.cle}`;
    assert.deepEqual([...demandes].filter((d) => !d.includes('/medias/')).sort(), [`${racine}/flux?role=affichage`, `${racine}/vue?role=affichage`, '/api/univers/les-confins']);
    // Sixteen by nine in a window that is not: centred on black, never cropped.
    assert.deepEqual(await p.evaluate(() => { const r = document.querySelector('.ts-vue-joueurs')!.getBoundingClientRect(); return [r.left, r.width, Math.round(r.top + r.bottom)]; }), [0, 1366, 1024]);
    coupe = true;
    await p.getByText('Reconnexion…').waitFor({ timeout: 60000 });
    assert.equal(await p.getByText('Au loin').count(), 1);
    await contexte.close();
  });

  test('aucune erreur dans la page pendant tout l’essai', () => assert.deepEqual(erreurs, []));
});
