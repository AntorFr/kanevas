// kanevas-espace-systeme-barre-roles (E-15, B-153) : le groupe des types d'une barre de système s'intitule « Éléments », celui d'un univers « Lore ».
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react');
const uses = React.useSyncExternalStore;
React.useSyncExternalStore = (s: never, g: never) => uses(s, g, g);
const { createElement } = React as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { Barre } = (await vite.ssrLoadModule('./Barre.tsx')) as typeof import('./Barre');
const { Arbre } = (await vite.ssrLoadModule('./cadre/Arbre.tsx')) as typeof import('./cadre/Arbre');
const { FournisseurCadre } = (await vite.ssrLoadModule('./cadre-contexte.tsx')) as typeof import('./cadre-contexte');
const { MemoryRouter } = await import('react-router-dom');
test.after(() => vite.close());

const rendre = (adresse: string) =>
  renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [adresse] }, createElement(FournisseurCadre, null, createElement(Barre, { tiroir: false, fermer: () => {} }))));

test('barre d’un système : le groupe des types s’intitule « Éléments », pas « Lore »', () => {
  const h = rendre('/systemes/7');
  assert.match(h, /groupe-titre">Éléments</);
  assert.doesNotMatch(h, />Lore</);
});
test('arbre d’un univers : « Lore » toujours, jamais « Éléments »', () => {
  const h = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/univers/1'] }, createElement(FournisseurCadre, null, createElement(Arbre, { refUnivers: 1, role: 'mj', onChoix: () => {} }))));
  assert.match(h, /groupe-titre">Lore</);
  assert.doesNotMatch(h, />Éléments</);
});
