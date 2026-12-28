// kanevas-navigation-univers-surfaces-cadre — critère de sortie : le registre trouve le cadre de chaque nature (AD-surfaces-1), la nature
// fonction reçoit la query, les trois composants de `surface.tsx` rendent sur place hors cadre surface, les sources du cadre
// n'appellent pas document.getElementById et n'ont aucune couleur hexadécimale. Les attendus sont des littéraux de la fiche.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'vite';

const SOURCES = 'frontend/src';
const require = createRequire(import.meta.url);
const { createElement } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: join(import.meta.dirname, '..'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('../registre');
const outils = (await vite.ssrLoadModule('./outils/declaration.ts')) as typeof import('../outils/declaration');
const surface = (await vite.ssrLoadModule('./cadre/surface.tsx')) as typeof import('./surface');
test.after(() => vite.close());

const Rien = () => null;
const decl = (chemin: string, plus: Partial<import('../registre').Ecran> = {}) => ({ chemin, composant: Rien, ...plus });

test('un faux écran de chaque nature (documents, surface, diffuser) trouve son cadre', () => {
  const registre = [decl('/u/:id/d', { nature: 'documents' }), decl('/u/:id/s', { nature: 'surface' }), decl('/u/:id/x', { nature: 'diffuser' }), decl('/u/:id/rien')];
  assert.equal(reg.declarationDe('/u/1/d', registre)!.nature, 'documents');
  assert.equal(reg.declarationDe('/u/1/s', registre)!.nature, 'surface');
  assert.equal(reg.declarationDe('/u/1/x', registre)!.nature, 'diffuser');
  assert.equal(reg.declarationDe('/u/1/rien', registre)!.nature, 'documents');
});

test('nature fonction : la query décide (?fiche=1 → surface, sans → documents), sous les deux formes d’appel', () => {
  const registre = [decl('/u/:id/f', { nature: (_p, q) => (q.has('fiche') ? 'surface' : 'documents') })];
  assert.equal(reg.declarationDe({ pathname: '/u/1/f', search: '?fiche=1' }, registre)!.nature, 'surface');
  assert.equal(reg.declarationDe({ pathname: '/u/1/f', search: '' }, registre)!.nature, 'documents');
  assert.equal(reg.declarationDe({ pathname: '/u/1/f' }, registre)!.nature, 'documents');
  assert.equal(reg.declarationDe('/u/1/f', registre, '?fiche=1')!.nature, 'surface');
  assert.equal(reg.declarationDe('/u/1/f', registre)!.nature, 'documents');
});

test('nature fonction : reçoit aussi les paramètres de la route avec la query', () => {
  let vu: unknown;
  reg.declarationDe({ pathname: '/u/7/f', search: '?a=b' }, [decl('/u/:id/f', { nature: (p, q) => ((vu = [{ ...p }, q.get('a')]), 'documents') })]);
  assert.deepEqual(vu, [{ id: '7' }, 'b']);
});

test('les écrans génériques d’un outil : natureDeOutil lit la nature du client, en valeur ou en fonction, et par défaut documents', () => {
  assert.equal(outils.natureDeOutil({ module: 'inconnu', outil: 'x' }, new URLSearchParams('')), 'documents');
});

test('l’écran de démonstration est enregistré en nature surface, outil cartes', () => {
  const d = reg.declarationDe('/univers/3/demo-surface')!;
  assert.equal(d.nature, 'surface');
  assert.equal(d.outil, 'cartes');
  assert.equal(d.arbre, false);
});

test('seuls la démonstration, E-11 (une carte), la battle map en jeu (E-29) et la séance en jeu déclarent surface par valeur ; E-28 la déclare par son OutilClient', () => {
  const surfaces = reg.ecrans.filter((e) => e.nature === 'surface').map((e) => e.chemin).sort();
  assert.deepEqual(surfaces, [
    '/univers/:id/cartes/:cid', '/univers/:id/demo-surface', '/univers/:id/outils/battlemap/cartes/:cid/jeu', '/univers/:id/outils/table/seance/:cible/jeu',
  ]);
});

test('hors cadre surface, PanneauSurface et BandeauSurface rendent leurs enfants sur place', () => {
  const p = renderToStaticMarkup(createElement(surface.PanneauSurface, { cote: 'droite', etiquette: 'Mon panneau' }, createElement('p', null, 'Contenu P')));
  assert.match(p, /<div class="panneau-surface droite" role="group" aria-label="Mon panneau"><p>Contenu P<\/p><\/div>/);
  assert.equal(renderToStaticMarkup(createElement(surface.BandeauSurface, null, createElement('p', null, 'Contenu B'))), '<p>Contenu B</p>');
});

test('hors cadre surface, CommandesSurface rend ses nœuds libres sur place', () => {
  const html = renderToStaticMarkup(createElement(surface.CommandesSurface, { principales: createElement('i', null, 'libre') }));
  assert.match(html, /<i>libre<\/i>/);
});

test('source : surface.tsx et CadreSurface.tsx n’appellent pas document.getElementById ni querySelector du document', () => {
  for (const f of ['cadre/surface.tsx', 'cadre/CadreSurface.tsx']) {
    const src = readFileSync(join(SOURCES, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    assert.doesNotMatch(src, /document\s*\.\s*getElementById/, f);
    assert.doesNotMatch(src, /document\s*\.\s*querySelector/, f);
  }
});

test('source : aucune couleur hexadécimale dans le CSS du cadre surface ni de la démonstration', () => {
  for (const f of ['cadre/surface.css', 'ecrans/demo-surface.css']) {
    const src = readFileSync(join(SOURCES, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, f);
    assert.doesNotMatch(src, /\brgba?\(|\bhsla?\(/, f);
  }
});

test('source : aucun z-index n’est un token, aucun seuil à 1100 px dans le cadre surface', () => {
  const css = readFileSync(join(import.meta.dirname, 'surface.css'), 'utf8');
  assert.doesNotMatch(css, /z-index:\s*var\(/);
  assert.doesNotMatch(css, /1100px/);
  assert.deepEqual([...new Set([...css.matchAll(/max-width:\s*(\d+)px\)/g)].map((m) => m[1]))], ['759']);
});
