// kanevas-personnages-allure-ecran: the new components of E-45, markup written by hand from docs/charte.md (« Family block », « Level dots », « Character card »).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { createElement } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { PastillesNiveau } = (await vite.ssrLoadModule('./pastilles-niveau.tsx')) as typeof import('./pastilles-niveau');
const { BlocFamille } = (await vite.ssrLoadModule('./bloc-famille.tsx')) as typeof import('./bloc-famille');
const { CartePersonnage } = (await vite.ssrLoadModule('./carte-personnage.tsx')) as typeof import('./carte-personnage');
const { MemoryRouter } = await import('react-router-dom');
const { CaseValeur } = (await vite.ssrLoadModule('../../../ui/case-valeur.tsx')) as typeof import('../../../ui/case-valeur');
test.after(() => vite.close());

const pastilles = (niveau: number) => renderToStaticMarkup(createElement(PastillesNiveau, { niveau }));
const pleines = (h: string) => (h.match(/<i class="plein"/g) ?? []).length;
const total = (h: string) => (h.match(/<i[ >]/g) ?? []).length;

test('PastillesNiveau : non appris (−1) = aucune pastille pleine, « non appris », cinq pastilles', () => {
  const h = pastilles(-1);
  assert.equal(pleines(h), 0);
  assert.equal(total(h), 5);
  assert.match(h, /role="img"/);
  assert.match(h, /aria-label="non appris"/);
});

test('PastillesNiveau : le niveau N remplit N + 1 pastilles (0→1, 1→2, 4→5)', () => {
  for (const [n, p] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] as const) {
    const h = pastilles(n);
    assert.equal(pleines(h), p, `niveau ${n}`);
    assert.equal(total(h), 5);
    assert.match(h, new RegExp(`aria-label="niveau ${n}"`));
  }
});

test('PastillesNiveau : au-delà de 4 il n’y a jamais plus de cinq pastilles pleines', () => {
  assert.equal(pleines(pastilles(9)), 5);
  assert.equal(total(pastilles(9)), 5);
});

const bloc = (famille: 'attr' | 'sante' | 'comp' | 'combat' | 'psy' | 'objet' | 'ident') =>
  renderToStaticMarkup(createElement(BlocFamille, { famille, titre: 'Compétences' }, createElement('p', null, 'corps')));

test('BlocFamille : une section nommée par son h2, la famille posée par jetons seulement', () => {
  const h = bloc('comp');
  assert.match(h, /^<section class="bloc-famille"/);
  assert.match(h, /aria-labelledby="([^"]+)"/);
  const id = /aria-labelledby="([^"]+)"/.exec(h)![1];
  assert.match(h, new RegExp(`<h2 id="${id!.replace(/[:]/g, '\\$&')}">Compétences</h2>`));
  assert.ok(h.includes('--c:var(--pj-comp)'));
  assert.ok(h.includes('--cv-texte:var(--pj-comp-texte)'));
  assert.ok(h.includes('--cv-rond:var(--pj-comp)'));
  assert.doesNotMatch(h, /#[0-9a-f]{3,8}|rgb|hsl/i);
  assert.match(h, /<p>corps<\/p>/);
});

test('BlocFamille : chacune des sept familles lit ses propres jetons', () => {
  for (const f of ['attr', 'sante', 'comp', 'combat', 'psy', 'objet', 'ident'] as const) {
    const h = bloc(f);
    assert.ok(h.includes(`--c:var(--pj-${f})`), f);
    assert.ok(h.includes(`--ct:var(--pj-${f}-texte)`), f);
    assert.ok(h.includes(`--cf:var(--pj-${f}-fond)`), f);
  }
});

test('CaseValeur attribut : sans abréviation, le nom seul ; avec, l’abréviation en gras puis le nom', () => {
  const sans = renderToStaticMarkup(createElement(CaseValeur, { variante: 'attribut', nom: 'Force', valeur: 14, secondaire: '+0' }));
  assert.ok(sans.includes('<span class="case-valeur-nom" aria-hidden="true">Force</span>'));
  assert.doesNotMatch(sans, /<b>/);
  const avec = renderToStaticMarkup(createElement(CaseValeur, { variante: 'attribut', abreviation: 'FOR', nom: 'Force', valeur: 14, secondaire: '+0' }));
  assert.ok(avec.includes('<span class="case-valeur-nom" aria-hidden="true"><b>FOR</b><span>Force</span></span>'));
  assert.match(avec, /case-valeur-sec/);
});

const carte = (joueur: boolean, p: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CartePersonnage, { personnage: { id: 7, nom: 'Marta Venn', classe: 'Expert', niveau: 2, joueur: null, ...p } as never, adresse: '/u/1/p/7', joueur })));

test('CartePersonnage : un seul lien, nom, classe et niveau ; pas de badge pour le joueur', () => {
  const h = carte(false, { joueur: { id: 1, nom: 'Léa' } });
  assert.equal((h.match(/<a /g) ?? []).length, 1);
  assert.match(h, /href="\/u\/1\/p\/7"/);
  assert.match(h, /Marta Venn/);
  assert.match(h, /Expert · niveau 2/);
  assert.doesNotMatch(h, /Léa|Sans joueur/);
});

test('CartePersonnage : le MJ voit le nom du joueur, ou « Sans joueur »', () => {
  assert.match(carte(true, { joueur: { id: 1, nom: 'Léa' } }), /Léa/);
  const sans = carte(true, { joueur: null });
  assert.match(sans, /Sans joueur/);
  assert.doesNotMatch(sans, /Léa/);
});

test('CartePersonnage : sans classe ni niveau, aucune ligne « null » ni séparateur orphelin', () => {
  const h = carte(false, { classe: null, niveau: null });
  assert.doesNotMatch(h, /null|·/);
});
