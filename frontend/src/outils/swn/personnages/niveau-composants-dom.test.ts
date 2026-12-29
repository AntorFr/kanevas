// kanevas-personnages-monter-composants: the level components in a real DOM, with the real style sheets (docs/charte.md).
// No screen uses them yet: they are mounted alone by Vite in Chromium. `CAPTURES=<dir>` also writes one image per state.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
function chargerPlaywright(): Any {
  for (const r of [process.cwd() + '/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try {
      return createRequire(r)('playwright');
    } catch {
      /* next */
    }
  }
  throw new Error('Playwright cannot be loaded: the browser tests are never skipped.');
}

// What the entry below mounts, named file by file: this is how a change of one of them chooses this test (AD-sous-systeme-6).
const MONTES = [
  'frontend/src/ui/tokens.css',
  'frontend/src/ui/ui.css',
  'frontend/src/outils/swn/personnages/personnages.css',
  'frontend/src/outils/swn/personnages/bandeau-etapes.tsx',
  'frontend/src/outils/swn/personnages/carte-talent.tsx',
  'frontend/src/outils/swn/personnages/barre-xp.tsx',
  'frontend/src/outils/swn/personnages/bloc-famille.tsx',
  'frontend/src/outils/swn/personnages/pastilles-niveau.tsx',
  'frontend/src/ui/ligne-valeur.tsx',
  'frontend/src/ui/case-valeur.tsx',
  'frontend/src/ui/composants.tsx',
  'frontend/src/ui/etats.tsx',
  'frontend/src/cadre.css',
];

// `DansLeCadre` is the documents frame around the banner (Cadre.tsx, CadreDocuments), shown under `?cadre`: the stub banner's height, a
// sticky header holding the top bar and then the banners, and `--h-entete` written by the parent's observer, after the banner's own effect.
// The style of the outer block stands for the frame's two bars (36 + 52 px) above the page, as in the application: at rest the banner is not pushed down.
const ENTREE = `
import { createElement as h, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/cadre.css';
import '/src/outils/swn/personnages/personnages.css';
import { BandeauEtapes } from '/src/outils/swn/personnages/bandeau-etapes.tsx';
import { CarteTalent, GrilleChoix } from '/src/outils/swn/personnages/carte-talent.tsx';
import { BarreXp } from '/src/outils/swn/personnages/barre-xp.tsx';
import { BlocFamille } from '/src/outils/swn/personnages/bloc-famille.tsx';
import { PastillesNiveau } from '/src/outils/swn/personnages/pastilles-niveau.tsx';
import { LigneValeur, ListeValeurs } from '/src/ui/ligne-valeur.tsx';
import { CaseValeur } from '/src/ui/case-valeur.tsx';
import { Bandeau, Bouton, Champ } from '/src/ui/composants.tsx';
import { Alerte } from '/src/ui/etats.tsx';

window.appels = [];
const noter = (x) => window.appels.push(x);
function Essai() {
  const [reste, setReste] = useState(true);
  const [competences, setCompetences] = useState([{ id: 'pilot', nom: 'Piloter' }, { id: 'shoot', nom: 'Tirer' }]);
  const [monte, setMonte] = useState(true);
  window.finir = () => setReste(false);
  window.retirerTirer = () => setCompetences([{ id: 'pilot', nom: 'Piloter' }]);
  window.demonter = () => setMonte(false);
  return h('div', { style: { '--h-bouchon': '36px', '--h-ariane': '52px', background: 'var(--pj-papier)', color: 'var(--pj-encre)', padding: 8, paddingTop: 88 } },
    monte && h(BandeauEtapes, {
      titre: 'Passage au niveau 2',
      etapes: [{ nom: 'Points', fait: true }, { nom: 'Talent', fait: !reste, onChoisir: () => noter('choisir') }, { nom: 'Points de vie', fait: !reste }],
      points: [{ genre: 'libres', nombre: 3, usage: 'toute compétence' }, { genre: 'Expert', nombre: 0, usage: 'hors combat et psy' }],
      onFini: () => noter('fini'),
      annuler: { libelle: 'Annuler le niveau', onAnnuler: () => noter('annuler') },
    }),
    h(BarreXp, { valeur: 3, total: 12 }),
    h(GrilleChoix, null,
      h(CarteTalent, { nom: 'Spécialiste', resume: 'Relance les dés d’une compétence', aide: 'Texte entier.', prendre: { competences, onPrendre: (c) => noter('prendre ' + c) } }),
      h(CarteTalent, { nom: 'Maître psychique', resume: 'Une technique de plus', raison: 'Réservé aux psychiques' }),
      h(CarteTalent, { nom: 'Alerte', resume: 'Jamais surpris', marque: 'pris au niveau 2' })),
    h(BlocFamille, { famille: 'comp', titre: 'Compétences' },
      h(ListeValeurs, { etiquette: 'Compétences' },
        h(LigneValeur, { nom: 'Piloter', nouveau: true, valeur: h(PastillesNiveau, { niveau: 1, neuf: true }), action: h(Bouton, { variante: 'achat', petit: true }, 'Acheter (2)') }),
        h(LigneValeur, { nom: 'Tirer', valeur: h(PastillesNiveau, { niveau: 0 }), action: h('i', null, 'Pas assez de points') })),
      h(CaseValeur, { variante: 'attribut', abreviation: 'FOR', nom: 'Force', valeur: 14, secondaire: '+1', nouveau: true }),
      h(CaseValeur, { variante: 'attribut', abreviation: 'DEX', nom: 'Dextérité', valeur: 10, secondaire: '+0' }),
      h(Champ, { etiquette: 'Dé 1', libelleMasque: true, inputMode: 'numeric' })));
}
function DansLeCadre() {
  const [perdue, setPerdue] = useState(false);
  const racine = useRef(null);
  const entete = useRef(null);
  useEffect(() => {
    const mesurer = () => racine.current.style.setProperty('--h-entete', entete.current.offsetHeight + 'px');
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(entete.current);
    return () => o.disconnect();
  }, []);
  window.perdre = setPerdue;
  return h('div', { className: 'cadre avec-bouchon' },
    h('div', { className: 'cadre-documents', ref: racine },
      h('div', { className: 'entete-documents', ref: entete },
        h('header', { className: 'haute haute-doc' }, 'Kanevas'),
        perdue && h('div', { className: 'bandeaux' },
          h(Bandeau, { sorte: 'perdue' }, 'Connexion perdue. Ce que vous voyez peut être dépassé ; rien n’est enregistré tant qu’elle ne revient pas.'),
          h(Bandeau, { sorte: 'joueur' }, 'Mode Joueur : vous voyez ce que voit un joueur.'))),
      h('div', { style: { padding: 16 } },
        h('div', { style: { maxWidth: 1240, margin: '0 auto' } },
          h(BandeauEtapes, {
            titre: 'Passage au niveau 2',
            etapes: [{ nom: 'Points de vie', fait: false }, { nom: 'Un talent', fait: false, onChoisir: () => {} }, { nom: 'Les points de compétence', fait: false }, { nom: 'Une technique gratuite', fait: false, onChoisir: () => {} }],
            points: [{ genre: 'libres', nombre: 3, usage: 'toute compétence' }, { genre: 'psy', nombre: 1, usage: 'pouvoirs psy' }],
            onFini: () => {},
            annuler: { libelle: 'Annuler le passage au niveau 2', onAnnuler: () => {} },
            alerte: perdue ? h(Alerte, null, 'Connexion perdue — rien n’a été enregistré.') : undefined,
          }),
          h('div', { style: { height: 2000 } })))));
}
createRoot(document.getElementById('racine')).render(h(location.search === '?cadre' ? DansLeCadre : Essai));
`;

let vite: ViteDevServer;
let cache = '';
let url = '';
let navigateur: Any;

before(async () => {
  // A cache of its own: a Vite server of another test file, running beside this one, must not rewrite the pre-bundled dependencies.
  cache = await mkdtemp(join(tmpdir(), 'niveau-composants-'));
  vite = await createServer({
    configFile: false,
    cacheDir: cache,
    root: resolve(import.meta.dirname, '..', '..', '..', '..'),
    plugins: [
      react(),
      {
        name: 'essai-niveau',
        resolveId: (id) => (id === '/essai-niveau.tsx' ? '\0essai-niveau.tsx' : null),
        load: (id) => (id === '\0essai-niveau.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (req.url?.split('?')[0] !== '/essai.html') return next();
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="racine"></div><script type="module" src="/@id/__x00__essai-niveau.tsx"></script></body></html>'));
          });
        },
      },
    ],
    server: { port: 0, host: '127.0.0.1' },
    logLevel: 'silent',
  });
  await vite.listen();
  url = `${vite.resolvedUrls!.local[0]}essai.html`;
  navigateur = await chargerPlaywright().chromium.launch({ args: ['--no-sandbox'] });
}, { timeout: 120000 });
after(async () => {
  await navigateur?.close();
  await vite?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

async function ouvrir({ largeur = 1200, theme = 'dark', doigt = false, cadre = false } = {}): Promise<Any> {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 800 }, hasTouch: doigt, isMobile: doigt });
  const p = await contexte.newPage();
  await p.goto(cadre ? `${url}?cadre` : url, { timeout: 60000 });
  await p.getByRole('heading', { name: 'Passage au niveau 2' }).waitFor({ timeout: 60000 });
  // No transition nor animation: a measure or an image taken at once would read a colour half way.
  await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  if (theme === 'light') await p.evaluate("document.documentElement.setAttribute('data-theme','light')");
  return p;
}
const appels = (p: Any): Promise<string[]> => p.evaluate('window.appels');
const capture = async (p: Any, nom: string) => {
  if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png`, fullPage: true });
};

/** Contrast of the computed `propriete` of an element over the opaque stack of backgrounds behind it, and the product of the opacities. */
const MESURE = `(el, propriete) => {
  const lire = (v) => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 1; c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sur = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const fonds = []; let opacite = 1;
  for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); opacite *= Number(s.opacity); fonds.unshift(lire(s.backgroundColor)); }
  const fond = fonds.reduce((b, a) => sur(a, b), [255, 255, 255, 1]);
  const lum = (c) => { const l = [0, 1, 2].map((i) => { const s = c[i] / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
  const x = lum(sur(lire(getComputedStyle(el)[propriete]), fond)), y = lum(fond);
  return { ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), opacite };
}`;
const mesure = (cible: Any, propriete: string): Promise<{ ratio: number; opacite: number }> =>
  cible.evaluate((el: unknown, a: { f: string; p: string }) => (0, eval)(a.f)(el, a.p), { f: MESURE, p: propriete });
const jeton = (p: Any, nom: string): Promise<string> =>
  p.evaluate(`(() => { const e = document.createElement('i'); e.style.color = 'var(${nom})'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; })()`);
const style = (cible: Any, propriete: string): Promise<string> => cible.evaluate((el: Element, p: string) => getComputedStyle(el).getPropertyValue(p), propriete);

describe('Composants du niveau, DOM réel', { timeout: 90000 }, () => {
  test('chaque fichier que la page d’essai importe est nommé dans MONTES, et réciproquement', () => {
    const importes = [...ENTREE.matchAll(/^import (?:.* from )?'(\/[^']+)';$/gm)].map((m) => m[1]);
    assert.deepEqual(importes.sort(), MONTES.map((f) => f.replace(/^[a-z]+/, '')).sort());
  });

  test('CarteTalent : « Prendre » reste inerte sans compétence, puis prend celle choisie ; un choix retiré de la liste ne compte plus', async () => {
    const p = await ouvrir();
    const c = p.getByRole('article', { name: 'Spécialiste' });
    const prendre = c.getByRole('button', { name: 'Prendre' });
    await prendre.click({ force: true });
    assert.deepEqual(await appels(p), []);
    await c.getByLabel('Compétence').selectOption('shoot');
    assert.equal(await prendre.getAttribute('aria-disabled'), null);
    await prendre.click();
    assert.deepEqual(await appels(p), ['prendre shoot']);
    await p.evaluate('window.retirerTirer()');
    await p.waitForFunction("document.querySelector('.carte-talent .bouton').getAttribute('aria-disabled') === 'true'");
    await prendre.click({ force: true });
    assert.deepEqual(await appels(p), ['prendre shoot']);
  });

  test('CarteTalent : le « ? » déplie le texte entier', async () => {
    const p = await ouvrir();
    await p.getByRole('button', { name: 'Aide : Spécialiste' }).click();
    const texte = p.getByRole('region', { name: 'Aide' }).getByText('Texte entier.');
    await texte.waitFor();
    const m = await mesure(texte, 'color');
    assert.ok(m.ratio >= 4.5 && m.opacite === 1, `aide ${m.ratio.toFixed(2)} ${m.opacite}`);
    await capture(p, 'carte-aide-ouverte');
  });

  test('BandeauEtapes : « C’est fini » n’appelle rien tant qu’une étape reste, puis appelle ; « choisir » et l’annulation aussi', async () => {
    const p = await ouvrir();
    const fini = p.getByRole('button', { name: "C'est fini" });
    await fini.click({ force: true });
    assert.deepEqual(await appels(p), []);
    await p.getByRole('button', { name: 'choisir : Talent' }).click();
    await p.getByRole('button', { name: 'Annuler le niveau' }).click();
    await p.evaluate('window.finir()');
    await p.getByRole('button', { name: 'choisir : Talent' }).waitFor({ state: 'detached' });
    await fini.click();
    assert.deepEqual(await appels(p), ['choisir', 'annuler', 'fini']);
    await capture(p, 'bandeau-tout-fait');
  });

  test('BandeauEtapes : le `scroll-padding-top` de la page couvre le bandeau sous les barres, et revient quand il part', async () => {
    for (const largeur of [1200, 700]) {
      const p = await ouvrir({ largeur });
      const hauteur = await p.locator('.bandeau-etapes').evaluate((e: HTMLElement) => e.offsetHeight);
      await p.waitForFunction(`document.documentElement.style.scrollPaddingTop === '${hauteur + 88}px'`, undefined, { timeout: 5000 });
      await p.evaluate('window.demonter()');
      await p.waitForFunction("document.documentElement.style.scrollPaddingTop === ''", undefined, { timeout: 5000 });
    }
  });

  test('BarreXp : 3 sur 12 remplit un quart de la piste', async () => {
    const p = await ouvrir();
    const [piste, plein] = await p.locator('.barre-xp').evaluate((e: HTMLElement) => [e.clientWidth, (e.firstElementChild as HTMLElement).offsetWidth]);
    assert.ok(Math.abs(plein / piste - 0.25) < 0.01, `${plein}/${piste}`);
  });

  test('`libelleMasque` : le champ garde son nom accessible et son libellé ne se voit pas', async () => {
    const p = await ouvrir();
    await p.getByRole('textbox', { name: 'Dé 1' }).waitFor();
    const boite = await p.locator('label.lib-masque').boundingBox();
    assert.ok(boite!.width <= 1 && boite!.height <= 1, JSON.stringify(boite));
  });

  for (const theme of ['dark', 'light']) {
    test(`« nouveau » (${theme}) : la ligne et la boîte du score prennent le fond --pj-nouveau, le point acheté --pj-montee ; les voisins non`, async () => {
      const p = await ouvrir({ theme });
      const nouveau = await jeton(p, '--pj-nouveau');
      const lignes = p.locator('.ligne-valeur');
      assert.equal(await style(lignes.nth(0), 'background-color'), nouveau);
      assert.notEqual(await style(lignes.nth(1), 'background-color'), nouveau);
      assert.equal(await style(p.getByRole('group', { name: 'Force 14 +1' }).locator('.case-valeur-valeur'), 'background-color'), nouveau);
      assert.notEqual(await style(p.getByRole('group', { name: 'Dextérité 10 +0' }).locator('.case-valeur-valeur'), 'background-color'), nouveau);
      const montee = await jeton(p, '--pj-montee');
      assert.equal(await style(p.locator('.pastilles-niveau i.neuf'), 'background-color'), montee);
      assert.notEqual(await style(p.locator('.pastilles-niveau i.plein:not(.neuf)').first(), 'background-color'), montee);
    });

    test(`contraste (${theme}) : contour d’« achat » ≥ 3:1, raison d’une carte ≥ 4,5:1 et sans opacité`, async () => {
      const p = await ouvrir({ theme });
      const achat = p.getByRole('button', { name: 'Acheter (2)' });
      assert.equal(await style(achat, 'border-top-style'), 'solid');
      const contour = await mesure(achat, 'borderTopColor');
      assert.ok(contour.ratio >= 3, `contour ${contour.ratio.toFixed(2)}`);
      const prendre = p.getByRole('article', { name: 'Spécialiste' });
      await prendre.getByLabel('Compétence').selectOption('pilot');
      const contourCarte = await mesure(prendre.getByRole('button', { name: 'Prendre' }), 'borderTopColor');
      assert.ok(contourCarte.ratio >= 3, `contour carte ${contourCarte.ratio.toFixed(2)}`);
      const carte = p.getByRole('article', { name: 'Maître psychique' });
      for (const cible of [carte.getByText('Réservé aux psychiques'), carte.getByRole('heading'), carte.getByText('Une technique de plus')]) {
        const m = await mesure(cible, 'color');
        assert.equal(m.opacite, 1);
        assert.ok(m.ratio >= 4.5, `texte refusé ${m.ratio.toFixed(2)}`);
      }
      const marque = await mesure(p.getByText('✓ pris au niveau 2'), 'color');
      assert.ok(marque.ratio >= 4.5, `marque ${marque.ratio.toFixed(2)}`);
      await capture(p, `niveau-1200-${theme}`);
    });
  }

  test('au doigt, à 700 px : « C’est fini », « choisir », annuler, « ? », la liste et « Prendre » font 44 px ; rien ne déborde', async () => {
    const p = await ouvrir({ largeur: 700, doigt: true });
    const commandes = [
      p.getByRole('button', { name: "C'est fini" }),
      p.getByRole('button', { name: 'Annuler le niveau' }),
      p.getByRole('button', { name: 'choisir : Talent' }),
      p.getByRole('button', { name: 'Aide : Spécialiste' }),
      p.getByLabel('Compétence', { exact: true }),
      p.getByRole('button', { name: 'Prendre' }),
      p.getByRole('button', { name: 'Acheter (2)' }),
    ];
    const petites: string[] = [];
    for (const c of commandes) {
      const b = await c.boundingBox();
      if (b!.height < 43.5) petites.push(`${await c.evaluate((e: Element) => e.getAttribute('aria-label') ?? e.textContent)} : ${b!.height}`);
    }
    await capture(p, 'niveau-700-doigt');
    assert.deepEqual(petites, []);
    assert.equal(await p.evaluate('document.documentElement.scrollWidth'), 700);
  });

  test('à 360 px : rien ne déborde en largeur', async () => {
    const p = await ouvrir({ largeur: 360 });
    await capture(p, 'niveau-360');
    assert.equal(await p.evaluate('document.documentElement.scrollWidth'), 360);
  });

  for (const largeur of [1180, 1280, 1440]) {
    test(`BandeauEtapes à ${largeur} px : les quatre étapes sur une ligne, les cases de points à côté sans être comprimées, puis les gestes`, async () => {
      const p = await ouvrir({ largeur, cadre: true });
      const r = await p.locator('.bandeau-etapes').evaluate((b: HTMLElement) => {
        return {
          etapes: [...b.querySelectorAll('li')].map((e) => Math.round(e.getBoundingClientRect().top)),
          tete: b.querySelector('.bandeau-etapes-tete')!.getBoundingClientRect(),
          points: b.querySelector('.bandeau-etapes-points')!.getBoundingClientRect(),
          actions: b.querySelector('.bandeau-etapes-actions')!.getBoundingClientRect(),
          comprimees: [...b.querySelectorAll<HTMLElement>('.bandeau-etapes-boite')].filter((e) => {
            const avant = e.offsetWidth;
            e.style.width = 'max-content';
            const libre = e.offsetWidth;
            e.style.width = '';
            return avant < libre;
          }).length,
          deborde: b.scrollWidth - b.clientWidth,
        };
      });
      await capture(p, `bandeau-cadre-${largeur}`);
      assert.equal(r.etapes.length, 4);
      assert.equal(new Set(r.etapes).size, 1, `étapes à ${r.etapes.join(', ')}`);
      assert.ok(r.points.left >= r.tete.right && r.actions.left >= r.points.right, 'étapes, cases, gestes de gauche à droite');
      assert.ok(r.points.top < r.tete.bottom && r.points.bottom > r.tete.top, 'les cases à côté des étapes');
      assert.equal(r.comprimees, 0);
      assert.equal(r.deborde, 0);
    });
  }

  for (const largeur of [360, 834, 900, 1024]) {
    test(`BandeauEtapes à ${largeur} px, quatre étapes dans le cadre : rien ne déborde en largeur`, async () => {
      const p = await ouvrir({ largeur, cadre: true });
      assert.equal(await p.evaluate('document.documentElement.scrollWidth'), largeur);
      assert.equal(await p.locator('.bandeau-etapes').evaluate((b: HTMLElement) => b.scrollWidth - b.clientWidth), 0);
    });
  }

  for (const largeur of [360, 834, 1440]) {
    test(`BandeauEtapes à ${largeur} px, connexion perdue et mode Joueur, page défilée : le bandeau reste sous l’en-tête du cadre, son message entier visible ; la marge de défilement suit`, async () => {
      const p = await ouvrir({ largeur, cadre: true });
      const lire = (): Promise<{ entete: number; haut: number }> =>
        p.evaluate(`({ entete: document.querySelector('.entete-documents').getBoundingClientRect().bottom, haut: document.querySelector('.bandeau-etapes').getBoundingClientRect().top })`);
      // 36 px of stub banner, the whole header, the step banner.
      const suit = () => p.waitForFunction(
        `Math.abs(parseFloat(document.documentElement.style.scrollPaddingTop) - (36 + document.querySelector('.entete-documents').offsetHeight + document.querySelector('.bandeau-etapes').offsetHeight)) < 1`,
        undefined, { timeout: 5000 });
      await suit();
      const sans = await lire();
      await p.evaluate('window.perdre(true)');
      await p.getByText('Connexion perdue — rien n’a été enregistré.').waitFor();
      await suit();
      await p.evaluate('window.scrollTo(0, 600)');
      await p.waitForFunction('window.scrollY === 600');
      const avec = await lire();
      await capture(p, `bandeau-cadre-perdue-${largeur}`);
      assert.ok(avec.entete > sans.entete, 'les bandeaux agrandissent l’en-tête');
      assert.ok(Math.abs(avec.haut - avec.entete) <= 1, `bandeau à ${avec.haut}, en-tête jusqu’à ${avec.entete}`);
      // What is painted at the top, the middle and the bottom of the message is the message itself.
      const couverts = await p.locator('.bandeau-etapes-alerte > *').first().evaluate((a: Element) => {
        const r = a.getBoundingClientRect();
        return [r.top + 2, r.top + r.height / 2, r.bottom - 2].filter((y) => !a.contains(document.elementFromPoint(r.left + r.width / 2, y))).length;
      });
      assert.equal(couverts, 0);
      await p.evaluate('window.perdre(false)');
      await suit();
      await p.waitForFunction(`Math.abs(document.querySelector('.bandeau-etapes').getBoundingClientRect().top - document.querySelector('.entete-documents').getBoundingClientRect().bottom) <= 1`, undefined, { timeout: 5000 });
    });
  }
});
