// `ErreurChargement` and its `detail` (docs/charte.md, « Components of kanevas-personnages-progression »): without it the
// rendering is the one from before; with it, the cause stands between the title and the actions, in the full-page form only.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement: h } = React;
// `Bouton` reads the connection with no server snapshot: on a server render the client value is the answer (as `ui/jeux-composants.test.ts`).
(React as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, lire: () => unknown) => lire();
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
const { ErreurChargement } = (await vite.ssrLoadModule('./etats.tsx')) as typeof import('./etats');
test.after(() => vite.close());

const rendre = (props: Record<string, unknown>) => renderToStaticMarkup(h(ErreurChargement, { onReessayer: () => {}, ...props }));
/** The full-page form as it was before `detail`, the icons' drawings left out. */
const sansDessins = (html: string) => html.replace(/<svg[^>]*>.*?<\/svg>/g, '<svg/>');
const AVANT = '<div class="page-message erreur" role="alert"><div class="ic-message"><svg/></div><h1>Raté.</h1><div class="actions">';

test('sans `detail`, la page entière est rendue à l’identique : le titre puis les actions, aucun paragraphe', () => {
  const html = sansDessins(rendre({ page: true, texte: 'Raté.' }));
  assert.ok(html.startsWith(AVANT), html);
  assert.doesNotMatch(html, /<p[\s>]/);
});

test('avec `detail`, un paragraphe entre le titre et les actions, dans la même alerte', () => {
  const sans = sansDessins(rendre({ page: true, texte: 'Raté.' }));
  const avec = sansDessins(rendre({ page: true, texte: 'Raté.', detail: 'La cause.' }));
  assert.equal(avec, sans.replace('</h1>', '</h1><p>La cause.</p>'));
});

test('la forme en ligne ne lit pas `detail`', () => {
  assert.equal(rendre({ texte: 'Raté.', detail: 'La cause.' }), rendre({ texte: 'Raté.' }));
});
