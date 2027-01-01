// kanevas-personnages-creer-composants: the creation's components in a real DOM, with the real style sheets (docs/charte.md).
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
  'frontend/src/ui/jeux.css',
  'frontend/src/outils/swn/personnages/personnages.css',
  'frontend/src/outils/swn/personnages/bandeau-etapes.tsx',
  'frontend/src/outils/swn/personnages/carte-talent.tsx',
  'frontend/src/outils/swn/personnages/liste-manque.tsx',
  'frontend/src/outils/swn/personnages/rangees-base.tsx',
  'frontend/src/outils/swn/personnages/Journal.tsx',
  'frontend/src/ui/segments.tsx',
  'frontend/src/ui/aide-depliable.tsx',
];

const ENTREE = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jeux.css';
import '/src/outils/swn/personnages/personnages.css';
import { BandeauEtapes } from '/src/outils/swn/personnages/bandeau-etapes.tsx';
import { CarteTalent } from '/src/outils/swn/personnages/carte-talent.tsx';
import { ListeManque } from '/src/outils/swn/personnages/liste-manque.tsx';
import { RangeesBase } from '/src/outils/swn/personnages/rangees-base.tsx';
import { Journal } from '/src/outils/swn/personnages/Journal.tsx';
import { Segments } from '/src/ui/segments.tsx';
import { AideDepliable } from '/src/ui/aide-depliable.tsx';

window.appels = [];
const noter = (x) => window.appels.push(x);
const NOMS = ['Attributs', 'Passé', 'Classe', 'Talents', 'Finitions'];
const SCORES = [
  { valeur: '14', libelle: '14', discret: true, nom: '14, donné à Dextérité : échanger' },
  { valeur: '12', libelle: '12' },
  { valeur: '11', libelle: '11', refusee: true },
  { valeur: '10', libelle: '10' },
];
function Essai() {
  const [courante, setCourante] = useState(0);
  const [score, setScore] = useState('12');
  const [vide, setVide] = useState(null);
  const [auto, setAuto] = useState('10');
  const [rangees, setRangees] = useState([
    { cle: 'a', id: 'pilot', niveau: 1 }, { cle: 'b', id: 'shoot', niveau: 0, erreur: 'compétence inconnue' }, { cle: 'c', id: 'pilot', niveau: 4 }]);
  window.rangees = rangees;
  const [manques, setManques] = useState(['un nom', 'des points de vie', 'un passe-temps', 'un paquetage', 'une classe']);
  window.manquer = setManques;
  return h('div', { style: { background: 'var(--pj-papier)', color: 'var(--pj-encre)', padding: 8 } },
    h(BandeauEtapes, { titre: 'Création', etapes: NOMS.map((nom, i) => ({ nom, fait: i === 0, courante: i === courante, onAller: () => { noter('aller ' + nom); setCourante(i); } })) }),
    h('button', { type: 'button' }, 'avant'),
    h(Segments, { legende: 'Force', options: SCORES, valeur: score, activation: 'manuelle', retour: true, onChange: (v) => { noter('choisir ' + v); setScore(v); } }),
    h('button', { type: 'button' }, 'après'),
    h(Segments, { legende: 'Passe-temps', libelleMasque: true, options: SCORES, valeur: vide, activation: 'manuelle', onChange: setVide }),
    h(Segments, { legende: 'Automatique', options: SCORES, valeur: auto, onChange: (v) => { noter('auto ' + v); setAuto(v); } }),
    h(ListeManque, { manques }),
    h(AideDepliable, { nom: 'Table', libelle: 'Comment choisir la table ?' }, h('button', { type: 'button' }, 'Voir la table'), h('ul', null, h('li', null, 'Combat'))),
    h(CarteTalent, { nom: 'Pilote', mot: 'Choisir', prendre: { onPrendre: () => noter('pris') } }),
    h(RangeesBase, { legende: 'Compétences', nomRangee: 'Compétence', ajouter: 'Ajouter une compétence', options: [{ id: 'pilot', nom: 'Piloter' }, { id: 'shoot', nom: 'Tirer' }], rangees, onChange: setRangees }));
}
function EssaiJournal() {
  const [adresse, setAdresse] = useState('/api/brouillon/journal');
  window.changer = setAdresse;
  return h(Journal, { adresse, suffixe: '?mode=joueur' });
}
createRoot(document.getElementById('racine')).render(h(location.search === '?journal' ? EssaiJournal : Essai));
`;

let vite: ViteDevServer;
let cache = '';
let url = '';
let navigateur: Any;

before(async () => {
  // A cache of its own: a Vite server of another test file, running beside this one, must not rewrite the pre-bundled dependencies.
  cache = await mkdtemp(join(tmpdir(), 'creation-composants-'));
  vite = await createServer({
    configFile: false,
    cacheDir: cache,
    root: resolve(import.meta.dirname, '..', '..', '..', '..'),
    plugins: [
      react(),
      {
        name: 'essai-creation',
        resolveId: (id) => (id === '/essai-creation.tsx' ? '\0essai-creation.tsx' : null),
        load: (id) => (id === '\0essai-creation.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (req.url?.split('?')[0] !== '/essai.html') return next();
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="racine"></div><script type="module" src="/@id/__x00__essai-creation.tsx"></script></body></html>'));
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
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 900 }, hasTouch: doigt, isMobile: doigt });
  const p = await contexte.newPage();
  await p.goto(url, { timeout: 60000 });
  await p.getByRole('heading', { name: 'Création' }).waitFor({ timeout: 60000 });
  await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  if (theme === 'light') await p.evaluate("document.documentElement.setAttribute('data-theme','light')");
  return p;
}
const appels = (p: Any): Promise<string[]> => p.evaluate('window.appels');
const capture = async (p: Any, nom: string) => {
  if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png`, fullPage: true });
};
/** The accessible name of the focused element, as the tests read it. */
const vise = (p: Any): Promise<string> =>
  p.evaluate(`(() => { const e = document.activeElement; return e.getAttribute('aria-label') ?? (e.labels?.[0]?.textContent) ?? e.textContent; })()`);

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
const mesure = (cible: Any): Promise<{ ratio: number; opacite: number }> =>
  cible.evaluate((el: unknown, f: string) => (0, eval)(f)(el, 'color'), MESURE);

describe('Composants de la création, DOM réel', { timeout: 120000 }, () => {
  test('chaque fichier que la page d’essai importe est nommé dans MONTES, et réciproquement', () => {
    const importes = [...ENTREE.matchAll(/^import (?:.* from )?'(\/[^']+)';$/gm)].map((m) => m[1]);
    assert.deepEqual(importes.sort(), MONTES.map((f) => f.replace(/^[a-z]+/, '')).sort());
  });

  test('BandeauEtapes : une étape se touche et devient la courante, une étape faite dit « fait »', async () => {
    const p = await ouvrir();
    await p.getByRole('button', { name: /^Attributs ?, fait$/ }).waitFor();
    await p.getByRole('button', { name: /^Classe ?, à faire$/ }).click();
    await p.locator('[aria-current="step"]').filter({ hasText: 'Classe' }).waitFor();
    assert.equal(await p.locator('[aria-current="step"]').count(), 1);
    assert.deepEqual(await appels(p), ['aller Classe']);
    const courante = p.locator('[aria-current="step"]');
    await p.getByRole('button', { name: 'avant' }).focus();
    assert.equal(await courante.evaluate((e: Element) => `${getComputedStyle(e).outlineStyle} ${getComputedStyle(e).outlineWidth}`), 'solid 2px');
  });

  test('Segments manuel : les flèches déplacent le focus sans choisir, y compris sur discret et refusée, et bouclent', async () => {
    const p = await ouvrir();
    await p.getByRole('button', { name: 'avant' }).focus();
    await p.keyboard.press('Tab');
    assert.equal(await vise(p), '12');
    const parcours: string[] = [];
    for (const t of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp']) {
      await p.keyboard.press(t);
      parcours.push(await vise(p));
    }
    assert.deepEqual(parcours, ['11', '10', '14, donné à Dextérité : échanger', '12', '14, donné à Dextérité : échanger', '10']);
    assert.deepEqual(await appels(p), []);
    assert.equal(await p.getByRole('radiogroup', { name: 'Force' }).getByRole('radio', { name: '12' }).getAttribute('aria-checked'), 'true');
  });

  test('Segments manuel : Espace et Entrée choisissent ; `discret` se choisit, `refusee` ni au clavier ni au toucher', async () => {
    const p = await ouvrir();
    const groupe = p.getByRole('radiogroup', { name: 'Force' });
    await groupe.getByRole('radio', { name: '12' }).focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Space');
    await p.keyboard.press('Enter');
    await groupe.getByRole('radio', { name: '11' }).click({ force: true });
    assert.deepEqual(await appels(p), []);
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Space');
    assert.deepEqual(await appels(p), ['choisir 10']);
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Enter');
    assert.deepEqual(await appels(p), ['choisir 10', 'choisir 14']);
    assert.equal(await groupe.getByRole('radio', { name: /^14/ }).getAttribute('aria-checked'), 'true');
  });

  test('Segments manuel : un seul arrêt de tabulation, qui revient au choix quand le focus quitte le groupe', async () => {
    const p = await ouvrir();
    await p.getByRole('radiogroup', { name: 'Force' }).getByRole('radio', { name: '12' }).focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Tab');
    assert.equal(await vise(p), 'après');
    await p.keyboard.press('Shift+Tab');
    assert.equal(await vise(p), '12');
    // Without any choice the first segment holds the tab stop.
    await p.getByRole('button', { name: 'après' }).focus();
    await p.keyboard.press('Tab');
    assert.equal(await vise(p), '14, donné à Dextérité : échanger');
  });

  test('Segments automatique : les flèches choisissent, comme avant, et sautent une option refusée', async () => {
    const p = await ouvrir();
    await p.getByRole('radiogroup', { name: 'Automatique' }).getByRole('radio', { name: '10' }).focus();
    for (const t of ['ArrowLeft', 'ArrowRight', 'ArrowRight']) await p.keyboard.press(t);
    assert.deepEqual(await appels(p), ['auto 12', 'auto 10', 'auto 14']);
  });

  test('Segments : la légende masquée nomme le groupe sans se voir', async () => {
    const p = await ouvrir();
    await p.getByRole('radiogroup', { name: 'Passe-temps' }).waitFor();
    const boite = await p.locator('legend.lib-masque').boundingBox();
    assert.ok(boite!.width <= 1 && boite!.height <= 1, JSON.stringify(boite));
  });

  test('ListeManque : trois lignes puis « et 2 de plus », et plus rien quand rien ne manque', async () => {
    const p = await ouvrir();
    const liste = p.getByRole('status').filter({ hasText: 'Pour finir cette étape' });
    assert.deepEqual(await liste.getByRole('listitem').allTextContents(), ['un nom', 'des points de vie', 'un passe-temps']);
    await liste.getByText('et 2 de plus').waitFor();
    await p.evaluate('window.manquer([])');
    await p.getByText('Pour finir cette étape').waitFor({ state: 'detached' });
    assert.equal(await p.locator('.liste-manque').count(), 0);
  });

  test('AideDepliable libellé : se déplie en un contenu structuré et se replie', async () => {
    const p = await ouvrir();
    const b = p.getByRole('button', { name: 'Comment choisir la table ?' });
    assert.equal(await b.getAttribute('aria-expanded'), 'false');
    await b.click();
    const region = p.getByRole('region', { name: 'Aide' });
    await region.getByRole('button', { name: 'Voir la table' }).waitFor();
    assert.deepEqual(await region.getByRole('listitem').allTextContents(), ['Combat']);
    assert.equal(await b.getAttribute('aria-expanded'), 'true');
    await b.click();
    await region.waitFor({ state: 'detached' });
  });

  test('RangeesBase : « Ajouter » donne le focus à la rangée neuve, « Retirer » à celle d’avant ; la première retirée, à la suivante, la dernière, au bouton d’ajout', async () => {
    const p = await ouvrir();
    await p.getByRole('button', { name: 'Ajouter une compétence' }).click();
    await p.getByRole('combobox', { name: 'Compétence 4' }).waitFor();
    assert.equal(await vise(p), 'Compétence 4');
    assert.equal(await p.getByRole('combobox', { name: 'Compétence 4' }).inputValue(), '');
    await p.getByRole('button', { name: 'Retirer, compétence 3' }).click();
    await p.getByRole('combobox', { name: 'Compétence 4' }).waitFor({ state: 'detached' });
    assert.equal(await vise(p), 'Compétence 2');
    assert.equal(await p.getByRole('combobox', { name: 'Compétence 2' }).inputValue(), 'shoot');
    await p.getByRole('button', { name: 'Retirer, compétence 1' }).click();
    await p.getByRole('combobox', { name: 'Compétence 3' }).waitFor({ state: 'detached' });
    assert.equal(await vise(p), 'Compétence 1');
    assert.equal(await p.getByRole('combobox', { name: 'Compétence 1' }).inputValue(), 'shoot');
    await p.getByRole('button', { name: 'Retirer, compétence 2' }).click();
    await p.getByRole('button', { name: 'Retirer, compétence 1' }).click();
    await p.getByRole('combobox', { name: 'Compétence 1' }).waitFor({ state: 'detached' });
    assert.equal(await vise(p), 'Ajouter une compétence');
    await p.keyboard.press('Enter');
    await p.getByRole('combobox', { name: 'Compétence 1' }).waitFor();
    assert.equal(await vise(p), 'Compétence 1');
  });

  test('RangeesBase : l’erreur décrit son champ, suit sa rangée après un retrait, et s’efface quand la rangée change', async () => {
    const p = await ouvrir();
    const decrit = (nom: string) => p.getByRole('combobox', { name: nom }).evaluate((e: Element) => document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent ?? null);
    assert.equal(await decrit('Compétence 2'), 'Erreur : compétence inconnue');
    assert.equal(await decrit('Compétence 1'), null);
    await p.getByRole('button', { name: 'Retirer, compétence 1' }).click();
    await p.getByRole('combobox', { name: 'Compétence 3' }).waitFor({ state: 'detached' });
    assert.equal(await decrit('Compétence 1'), 'Erreur : compétence inconnue');
    await p.getByRole('button', { name: 'Monter le niveau, compétence 1' }).click();
    await p.getByText('Erreur : compétence inconnue').waitFor({ state: 'detached' });
    assert.equal(await decrit('Compétence 1'), null);
    assert.deepEqual(await p.evaluate('window.rangees.map((r) => [r.id, r.niveau])'), [['shoot', 1], ['pilot', 4]]);
    assert.equal(await p.getByRole('button', { name: 'Monter le niveau, compétence 2' }).getAttribute('aria-disabled'), 'true');
  });

  for (const theme of ['dark', 'light']) {
    test(`contraste (${theme}) : discret et refusée sans opacité à 4,5:1, liste des manques, étapes, erreur et déclencheur d’aide lisibles`, async () => {
      const p = await ouvrir({ theme });
      const groupe = p.getByRole('radiogroup', { name: 'Force' });
      const cibles = {
        discret: groupe.getByRole('radio', { name: /^14/ }),
        refusee: groupe.getByRole('radio', { name: '11' }),
        etape: p.getByRole('button', { name: /^Passé ?, à faire$/ }),
        manque: p.getByText('un nom'),
        plus: p.getByText('et 2 de plus'),
        erreur: p.getByText('Erreur : compétence inconnue'),
        aide: p.getByRole('button', { name: 'Comment choisir la table ?' }),
      };
      for (const [nom, c] of Object.entries(cibles)) {
        const m = await mesure(c);
        assert.equal(m.opacite, 1, nom);
        assert.ok(m.ratio >= 4.5, `${nom} ${m.ratio.toFixed(2)}`);
      }
      const couleur = (c: Any) => c.evaluate((e: Element) => getComputedStyle(e).color);
      const ordinaire = await couleur(groupe.getByRole('radio', { name: '10' }));
      assert.notEqual(await couleur(cibles.discret), ordinaire);
      assert.equal(await couleur(cibles.refusee), await couleur(cibles.discret));
      await capture(p, `creation-1200-${theme}`);
    });
  }

  for (const largeur of [360, 834]) {
    test(`au doigt à ${largeur} px : toutes les commandes font 44 px et rien ne déborde`, async () => {
      const p = await ouvrir({ largeur, doigt: true });
      await p.getByRole('button', { name: 'Comment choisir la table ?' }).click();
      const petites = await p.evaluate(`[...document.querySelectorAll('.bandeau-etapes button, .segments button, .aide-lien, .carte-talent .bouton, .rangees-base button, .rangees-base select')]
        .filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => (e.getAttribute('aria-label') ?? e.textContent) + ' ' + e.getBoundingClientRect().height)`);
      await capture(p, `creation-${largeur}-doigt`);
      assert.deepEqual(petites, []);
      assert.equal(await p.evaluate('document.documentElement.scrollWidth'), largeur);
    });
  }

  test('Journal : il lit l’adresse qu’il reçoit, avec le suffixe, et la suite depuis la dernière ligne ; une autre adresse est relue', async () => {
    const contexte = await navigateur.newContext();
    const p = await contexte.newPage();
    const demandes: string[] = [];
    const ligne = (id: number) => ({ id, date: '2027-01-01T08:00:00Z', auteur: { nom: 'Léa' }, geste: 'creation' });
    await p.route('**/api/**', (r: Any) => {
      const u = new URL(r.request().url());
      if (!u.pathname.endsWith('/journal')) return r.continue();
      demandes.push(u.pathname + u.search);
      const suite = u.searchParams.has('avant');
      const n = u.pathname === '/api/brouillon/journal' ? (suite ? 1 : 100) : 0;
      return r.fulfill({ json: { lignes: Array.from({ length: n }, (_, i) => ligne((suite ? 1 : 200) - i)) } });
    });
    await p.goto(`${url}?journal`, { timeout: 60000 });
    await p.getByRole('button', { name: 'Charger la suite' }).click({ timeout: 60000 });
    await p.getByRole('button', { name: 'Charger la suite' }).waitFor({ state: 'detached' });
    await p.evaluate("window.changer('/api/personnage/journal')");
    await p.getByText('Aucune ligne.').waitFor();
    assert.deepEqual(demandes, ['/api/brouillon/journal?mode=joueur', '/api/brouillon/journal?mode=joueur&avant=101', '/api/personnage/journal?mode=joueur']);
  });
});
