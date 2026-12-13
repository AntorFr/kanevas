// kanevas-espace-systeme-univers-ecran (E-41, B-151) : la carte d'univers compacte est un seul lien, son nom accessible porte le rôle.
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
const { CarteUnivers } = (await vite.ssrLoadModule('./carte-univers.tsx')) as typeof import('./carte-univers');
const { MemoryRouter } = await import('react-router-dom');
test.after(() => vite.close());

const rendre = (u: Parameters<typeof CarteUnivers>[0]['u'], compacte = true) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CarteUnivers, { u, compacte })));

test('compacte : un seul lien vers /univers/:id, nom accessible « <nom> — MJ »', () => {
  const h = rendre({ id: 7, nom: 'Brume', role: 'mj' });
  assert.equal((h.match(/<a /g) ?? []).length, 1);
  assert.match(h, /href="\/univers\/7"/);
  assert.match(h, /aria-label="Brume — MJ"/);
  assert.match(h, /title="Brume"/);
});
test('compacte : « Joueur » pour un joueur', () => {
  assert.match(rendre({ id: 8, nom: 'Cendre', role: 'joueur' }), /aria-label="Cendre — Joueur"/);
});
test('compacte : quatre-vingts caractères coupés à vingt-quatre, nom complet en infobulle et en nom accessible', () => {
  const nom = 'N'.repeat(80);
  const h = rendre({ id: 9, nom, role: 'joueur' });
  assert.match(h, new RegExp(`>${'N'.repeat(24)}…<`));
  assert.doesNotMatch(h, new RegExp('N{25}…'));
  assert.match(h, new RegExp(`title="${nom}"`));
  assert.match(h, new RegExp(`aria-label="${nom} — Joueur"`));
});
test('compacte : pas de description, de système ni de nombre de membres', () => {
  const h = rendre({ id: 1, nom: 'X', role: 'mj', description: 'secret', nbMembres: 5 } as never);
  assert.doesNotMatch(h, /secret|membre/);
});
test('pleine (accueil) : un seul lien, membres et système comme avant', () => {
  const h = rendre({ id: 2, nom: 'Brume', role: 'mj', nbMembres: 3, systeme: null } as never, false);
  assert.equal((h.match(/<a /g) ?? []).length, 1);
  assert.match(h, /3 membres/);
  assert.match(h, /Sans système de jeu/);
});
