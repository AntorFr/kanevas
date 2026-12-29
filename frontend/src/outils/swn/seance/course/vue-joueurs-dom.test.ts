// The race on the players' screen in a REAL DOM (Playwright's Chromium, as `course-dom.test.ts`; without it the file is skipped): six
// ships and names of any length, the arrival, the podium, what the GM lays over it. The views are written here, in the shape the module
// makes; the drawing is the one the registry of the page loads.
//
// `COURSE_CAPTURES=<folder>` keeps the images there. The pictures are drawn here, in a few shapes. Everything is INVENTED.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { schemaVueCourse, type VueCourse } from '../../../../../../src/outils/swn/seance/course';
import { schemaVueTable, type VueTable } from '../../../../../../src/outils/table/seance/types-fil';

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
const CAPTURES = process.env.COURSE_CAPTURES;

const COURTS = ['Le Colibri', 'La Mante', 'Le Butor', 'Le Héron', 'La Luciole', 'Le Goéland', 'La Guêpe', 'Le Martinet', 'La Sterne', 'Le Pluvier'];
const LONGS = ['L’Intrépide de Port-Lanterne', 'La Grande Mante des Récifs', 'Le Butor', 'Le Héron cendré de la jetée', 'La Luciole numéro quatre', 'Le Vieux Goéland boiteux', 'La Guêpe d’avant-garde', 'Le Martinet des brumes', 'La Sterne du dernier quai', 'Le Pluvier voyageur'];

const course = (noms: readonly string[], plus: Partial<VueCourse> = {}): VueCourse => schemaVueCourse.parse({
  etape: 3, sur: 8, titre: 'Le long couloir des balises éteintes', court: 'Couloir', chauffe: false, phase: 'actions', valide: false, tour: null, arrivee: null,
  classement: noms.map((nom, i) => ({ cle: `v${i}`, nom, a_nous: i === 1 || i === 3, points: Math.max(0, 24 - i * 3), couleur: i })),
  ...plus,
});
const arrivee = (n: number): VueCourse['arrivee'] => Array.from({ length: n }, (_, i) => ({ cle: `v${(i + 1) % n}`, gain: Math.max(0, 6 - i) }));
/** A token: 22 characters of its alphabet, as the core makes them. */
const jeton = (nom: string): string => nom.padEnd(22, 'x').slice(0, 22);
const IMAGES = { fond: jeton('decor'), ...Object.fromEntries(COURTS.map((_, i) => [`v.v${i}`, jeton(`vaisseau${i}`)])) };
const vueDe = (donnees: VueCourse, plus: { images?: Record<string, string> | null; calques?: VueTable['calques'] } = {}): VueTable => {
  const images = plus.images === undefined ? IMAGES : plus.images;
  return schemaVueTable.parse({ v: 1, vue: { genre: 'episode', module: 'swn/course', donnees, ...(images ? { images } : {}) }, calques: plus.calques ?? {}, annuaire: {}, efface: [], calme: true });
};

const ENTREE = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/index.ts';
import '@fontsource-variable/fraunces/opsz.css'; import '@fontsource/inter/400.css'; import '@fontsource/inter/500.css'; import '@fontsource/inter/600.css';
import { RacineTable } from '/src/outils/table/seance/ui/index.ts';
import { VueJoueurs } from '/src/outils/table/seance/joueurs/vue-joueurs.tsx';
function Tele() {
  const [vue, setVue] = useState(window.__vue);
  window.__montrer = setVue;
  return h(VueJoueurs, { vue, adresseMedia: (m) => '/essai-media/' + m + '.svg', adresseArtefact: () => '' });
}
createRoot(document.getElementById('racine')).render(h(RacineTable, null, h('div', { style: { width: '1280px' } }, h(Tele))));
`;

/** A ship seen from above, or a night over hills. */
function image(nom: string): string {
  const n = /^vaisseau(\d)/.exec(nom);
  if (!n) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#1b1440"/><stop offset=".7" stop-color="#8b3f7d"/><stop offset="1" stop-color="#d98a6a"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><circle cx="700" cy="420" r="120" fill="#ffd9a0"/><path d="M0 900V640l260-60 210 70 260-120 300 90 240-70 330 110v240z" fill="#1c1838"/></svg>';
  const t = Number(n[1]) * 36;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="hsl(${t} 40% 16%)"/><path d="M200 30l34 110 126 80-120-10-40 60-40-60-120 10 126-80z" fill="hsl(${t} 30% 74%)"/><path d="M200 70l14 70h-28z" fill="hsl(${t} 80% 45%)"/></svg>`;
}

describe('La course sur l’écran des joueurs, dans un vrai DOM', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 180000 }, () => {
  let vite: ViteDevServer;
  let cache = '';
  let base = '';
  let browser: Any;
  let p: Any;
  const erreurs: string[] = [];

  before(async () => {
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-course-joueurs-'));
    vite = await createServer({
      configFile: false, cacheDir: cache, root: `${import.meta.dirname}/../../../../..`,
      plugins: [react(), {
        name: 'essai-course-joueurs',
        resolveId: (id) => (id === '/@essai-course-joueurs.tsx' ? '\0essai-course-joueurs.tsx' : null),
        load: (id) => (id === '\0essai-course-joueurs.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            const url = (req.url ?? '').split('?')[0]!;
            if (url.startsWith('/essai-media/')) { res.setHeader('content-type', 'image/svg+xml'); res.end(image(url.slice('/essai-media/'.length))); return; }
            if (url !== '/essai.html') return next();
            res.setHeader('content-type', 'text/html');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head><style>body{margin:0}</style></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-course-joueurs.tsx"></script></body></html>'));
          });
        },
      }],
      server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent',
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
    p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    p.on('pageerror', (e: Error) => erreurs.push(e.message));
    p.on('console', (m: Any) => { if (m.type() === 'error') erreurs.push(m.text()); });
    await p.addInitScript((v: VueTable) => Object.assign(window as Any, { __vue: v }), vueDe(course(COURTS.slice(0, 6))));
    await p.goto(`${base}/essai.html`);
    await p.waitForSelector('.tsj-crs');
    await p.evaluate('document.fonts.ready');
  });
  after(async () => {
    await browser?.close();
    await vite?.close();
    if (cache) rmSync(cache, { recursive: true, force: true });
  });

  const montrer = async (vue: VueTable): Promise<void> => {
    await p.evaluate((v: VueTable) => (window as Any).__montrer(v), vue);
    await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
    await p.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
  };
  const capturer = async (nom: string): Promise<void> => {
    if (!CAPTURES) return;
    mkdirSync(CAPTURES, { recursive: true });
    await p.locator('.ts-vue-joueurs').screenshot({ path: join(CAPTURES, `kanevas-${nom}.png`), animations: 'disabled' });
  };
  /** Every line of text of the drawing, in hundredths of its height: its box (without the empty top and foot of its line), its size. */
  const lignes = (): Promise<{ texte: string; x: number; y: number; l: number; h: number; corps: number; coupe: boolean }[]> => p.evaluate(() => {
    const racine = document.querySelector('.ts-vue-joueurs')!;
    const r0 = racine.getBoundingClientRect();
    const u = r0.height / 100;
    const out: { texte: string; x: number; y: number; l: number; h: number; corps: number; coupe: boolean }[] = [];
    const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const parent = n.parentElement!;
      if (!parent.checkVisibility({ opacityProperty: true })) continue;
      const b = parent.getBoundingClientRect();
      const etendue = document.createRange();
      etendue.selectNodeContents(n);
      for (const r of etendue.getClientRects()) {
        if (r.top >= b.bottom - 1) continue;
        out.push({ texte: n.textContent!, x: (r.left - r0.left) / u, y: (r.top + r.height * 0.16 - r0.top) / u, l: r.width / u, h: (r.height * 0.68) / u, corps: parent.closest('svg') ? 100 : parseFloat(getComputedStyle(parent).fontSize) / u, coupe: getComputedStyle(parent).overflow === 'hidden' && (parent.scrollHeight > parent.clientHeight + 4 || parent.scrollWidth > parent.clientWidth + 1) });
      }
    }
    return out;
  });
  /** Readable from a chair, in the margin, nothing on anything. */
  const verifier = async (nom: string, { coupes = false } = {}): Promise<void> => {
    const l = await lignes();
    assert.ok(l.length > 0, nom);
    for (const e of l) {
      assert.ok(e.corps >= 4.5 - 0.01, `${nom} : « ${e.texte} » fait ${e.corps.toFixed(2)}`);
      assert.ok(e.x >= 4.5 && e.x + e.l <= 1280 / 7.2 - 4.5 && e.y >= 4.4 && e.y + e.h <= 95.6, `${nom} : « ${e.texte} » sort de la marge : ${[e.x, e.y, e.l, e.h].map((v) => v.toFixed(1)).join(' ')}`);
      if (!coupes) assert.ok(!e.coupe, `${nom} : « ${e.texte} » est coupé`);
    }
    const mord = l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.texte !== b.texte && Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x) > 0.15 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.15).map((b) => `${a.texte} / ${b.texte}`));
    assert.deepEqual(mord, [], nom);
  };

  test('six vaisseaux : l’image de l’étape plein cadre, une vignette ronde cerclée à la couleur de chacun, le tracé et l’étape en cours', async () => {
    await montrer(vueDe(course(COURTS.slice(0, 6), { tour: 'v1' })));
    await verifier('six');
    await capturer('course-etape');
    const fond = await p.locator('.tsj-crs-fond').boundingBox();
    assert.deepEqual([fond.width, fond.height], [1280, 720]);
    const ronds: { l: number; h: number; rayon: string; cercle: string }[] = await p.evaluate(() => [...document.querySelectorAll('.tsj-crs-image .tsj-visage')].map((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { l: r.width, h: r.height, rayon: s.borderTopLeftRadius, cercle: /rgba?\([^)]*\)/.exec(s.boxShadow)![0] }; }));
    assert.equal(ronds.length, 6);
    for (const r of ronds) assert.ok(Math.abs(r.l - r.h) < 0.5 && r.rayon === '50%' && r.l > 70, JSON.stringify(r));
    assert.equal(new Set(ronds.map((r) => r.cercle)).size, 6);
    assert.equal(await p.locator('.tsj-crs-trace text').textContent(), '3');
    assert.equal(await p.locator('.tsj-crs-trace .tsj-crs-devant').count(), 5);
  });

  test('la couleur suit le vaisseau quand le classement change', async () => {
    const couleurs = (): Promise<Record<string, string>> => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.tsj-crs-rangs li')].map((e) => [e.querySelector('.tsj-crs-nom')!.textContent, getComputedStyle(e).getPropertyValue('--j-coque').trim()])));
    const v = course(COURTS.slice(0, 6));
    await montrer(vueDe(v));
    const avant = await couleurs();
    await montrer(vueDe({ ...v, classement: [...v.classement].reverse() }));
    assert.deepEqual(await couleurs(), avant);
  });

  test('des noms longs, et jusqu’à dix vaisseaux : tout se lit, rien ne se recouvre', async () => {
    await montrer(vueDe(course(LONGS.slice(0, 6))));
    await verifier('noms longs');
    await capturer('course-noms-longs');
    await montrer(vueDe(course(COURTS)));
    await verifier('dix');
    await capturer('course-dix');
    // Ten long names: one line each, the end may be cut.
    await montrer(vueDe(course(LONGS, { titre: 'Le tour de la grande digue par le nord, sous le vent, puis le retour au port par les hauts-fonds' })));
    await verifier('dix noms longs', { coupes: true });
    await capturer('course-dix-longs');
    await montrer(vueDe(course(COURTS.slice(0, 2), { etape: 1, sur: 1 })));
    await verifier('deux');
  });

  test('l’étape courue : qui la gagne en grand, ce que chacun gagne, avant et après la validation', async () => {
    for (const [nom, noms] of [['arrivee', COURTS], ['arrivee-longs', LONGS]] as const) for (const valide of [false, true]) {
      await montrer(vueDe(course(noms.slice(0, 6), { phase: 'classement', valide, arrivee: arrivee(6) })));
      await verifier(`${nom} ${valide}`);
      if (valide) await capturer(`course-${nom}`);
      assert.match(await p.locator('.ts-vue-joueurs').innerText(), /Arrivée de l’étape 3[\s\S]*gagne l’étape 3/);
      assert.equal(await p.locator('.tsj-crs-vainqueur b').textContent(), noms[1]);
      assert.equal(await p.locator('.tsj-crs-gain').count(), valide ? 6 : 0);
    }
    await montrer(vueDe(course(COURTS.slice(0, 6), { etape: 1, chauffe: true, phase: 'classement', arrivee: arrivee(6) })));
    await verifier('chauffe');
    assert.match(await p.locator('.ts-vue-joueurs').innerText(), /Arrivée du tour de chauffe[\s\S]*gagne le tour de chauffe/);
  });

  test('le podium : l’image, trois médaillons numérotés, les suivants dessous ; à deux aussi', async () => {
    for (const [nom, noms] of [['podium', COURTS.slice(0, 6)], ['podium-longs', LONGS.slice(0, 6)], ['podium-deux', COURTS.slice(0, 2)]] as const) {
      await montrer(vueDe(course(noms, { etape: 8, phase: 'fin', titre: 'Le phare' })));
      await verifier(nom);
      await capturer(`joueurs-${nom}`);
      assert.equal(await p.locator('.tsj-crs-fond').count(), 1);
      assert.deepEqual(await p.locator('.tsj-crs-marches em').allTextContents(), noms.length > 2 ? ['2', '1', '3'] : ['2', '1']);
    }
    const fin = course(COURTS.slice(0, 6), { etape: 8, phase: 'fin', titre: 'Le phare' });
    for (const calques of [
      { j: { genre: 'compteur', nom: 'Vent de travers', presentation: 'jauge', valeur: 4 } }, { n: { genre: 'annonce', texte: 'Le phare se rallume, et tout le port applaudit.' } },
      { a: { genre: 'alerte', teinte: 'rouge', clignote: false } },
    ] satisfies VueTable['calques'][]) {
      await montrer(vueDe(fin, { calques }));
      await verifier(`podium, ${Object.keys(calques)[0]}`);
      await capturer(`joueurs-podium-${Object.keys(calques)[0]}`);
    }
    await montrer(vueDe(course(COURTS.slice(0, 2), { etape: 8, phase: 'fin', titre: 'Le phare' })));
    const largeurs = await p.evaluate(() => [...document.querySelectorAll('.tsj-crs-marches .tsj-visage')].map((e) => e.getBoundingClientRect().width));
    assert.ok(largeurs[1] > largeurs[0]);
  });

  test('la course finie, le MJ montre le classement : plus de podium, ni le titre ni le tracé de la dernière étape', async () => {
    await montrer(vueDe({ ...course(COURTS.slice(0, 6), { etape: 8, phase: 'fin', titre: 'Le phare' }), montre: 'resultats' }));
    await verifier('classement final');
    await capturer('joueurs-classement-final');
    assert.deepEqual([await p.locator('.tsj-crs-marches').count(), await p.locator('.tsj-crs-trace').count(), await p.locator('.tsj-crs-rangs > li').count()], [0, 0, 6]);
    assert.equal(await p.locator('.tsj-crs-etape').innerText(), 'La course est finie');
  });

  test('sans aucune image : le ciel, et la silhouette d’un vaisseau dans chaque cercle', async () => {
    await montrer(vueDe(course(COURTS.slice(0, 6)), { images: null }));
    await verifier('sans image');
    await capturer('course-sans-image');
    assert.deepEqual([await p.locator('.tsj-crs-fond').count(), await p.locator('.tsj-ciel').count(), await p.locator('.tsj-crs-image svg').count()], [0, 1, 6]);
  });

  test('ce que le MJ pose sur la course laisse le classement lisible : l’alerte, un suivi, un relevé, une jauge ; l’annonce cache le tracé', async () => {
    const calques: VueTable['calques'] = {
      s: { genre: 'suivi', nom: 'La marée monte', media: null }, j: { genre: 'compteur', nom: 'Vent de travers', presentation: 'jauge', valeur: 3 },
    };
    await montrer(vueDe(course(COURTS.slice(0, 6)), { calques }));
    await verifier('suivi et jauge');
    await capturer('course-calques');
    await montrer(vueDe(course(COURTS.slice(0, 6)), { calques: { r: { genre: 'compteur', nom: 'Tours restants', presentation: 'compteur', valeur: 4 } } }));
    await verifier('relevé');
    await montrer(vueDe(course(COURTS.slice(0, 6)), { calques: { a: { genre: 'alerte', teinte: 'rouge', clignote: false } } }));
    await verifier('alerte');
    await capturer('course-alerte');
    for (const texte of ['La brume se lève sur le chenal.', 'La brume se lève sur le chenal, et le feu du phare ne porte plus jusqu’à la deuxième balise : naviguez à l’oreille.']) {
      await montrer(vueDe(course(COURTS.slice(0, 6)), { calques: { n: { genre: 'annonce', texte } } }));
      await p.waitForFunction(() => getComputedStyle(document.querySelector('.tsj-crs-trace')!).opacity === '0');
      await verifier(`annonce de ${texte.length}`);
    }
    await capturer('course-annonce');
    // The same over an arrival: who won gives way, and stays named.
    const gagnee = course(COURTS.slice(0, 6), { phase: 'classement', valide: true, arrivee: arrivee(6) });
    const poses: [string, VueTable['calques']][] = [
      ['jauge', { j: calques.j! }], ['suivi', { s: calques.s! }], ['alerte', { a: { genre: 'alerte', teinte: 'rouge', clignote: false } }],
      ['releve', { r: { genre: 'compteur', nom: 'Tours restants', presentation: 'compteur', valeur: 4 } }], ['annonce', { n: { genre: 'annonce', texte: 'La brume se lève sur le chenal.' } }],
    ];
    for (const [nom, c] of poses) {
      await montrer(vueDe(gagnee, { calques: c }));
      await verifier(`arrivée, ${nom}`);
      await capturer(`course-arrivee-${nom}`);
      assert.equal(await p.locator('.tsj-crs-vainqueur b').isVisible(), true, nom);
    }
  });

  test('en calque sur une image, le classement seul, à droite', async () => {
    const donnees = course(COURTS.slice(0, 6));
    await montrer(schemaVueTable.parse({ v: 1, vue: { genre: 'image', media: jeton('decor'), titre: null }, calques: { ordre: { genre: 'episode', module: 'swn/course', donnees, images: IMAGES } }, annuaire: {}, efface: [], calme: true }));
    await p.waitForSelector('.tsj-plan-episodes .tsj-crs');
    await verifier('calque');
    await capturer('course-calque');
    assert.equal(await p.locator('.tsj-crs-trace').count(), 0);
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
