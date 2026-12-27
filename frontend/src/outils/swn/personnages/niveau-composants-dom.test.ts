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
];

// The style of the outer block stands for the frame's two bars (36 + 52 px) above the page, as in the application: at rest the banner is not pushed down.
const ENTREE = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/outils/swn/personnages/personnages.css';
import { BandeauEtapes } from '/src/outils/swn/personnages/bandeau-etapes.tsx';
import { CarteTalent, GrilleChoix } from '/src/outils/swn/personnages/carte-talent.tsx';
import { BarreXp } from '/src/outils/swn/personnages/barre-xp.tsx';
import { BlocFamille } from '/src/outils/swn/personnages/bloc-famille.tsx';
import { PastillesNiveau } from '/src/outils/swn/personnages/pastilles-niveau.tsx';
import { LigneValeur, ListeValeurs } from '/src/ui/ligne-valeur.tsx';
import { CaseValeur } from '/src/ui/case-valeur.tsx';
import { Bouton, Champ } from '/src/ui/composants.tsx';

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
createRoot(document.getElementById('racine')).render(h(Essai));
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
            if (req.url !== '/essai.html') return next();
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

async function ouvrir({ largeur = 1200, theme = 'dark', doigt = false } = {}): Promise<Any> {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 800 }, hasTouch: doigt, isMobile: doigt });
  const p = await contexte.newPage();
  await p.goto(url, { timeout: 60000 });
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
});
