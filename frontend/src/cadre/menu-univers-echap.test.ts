// Escape of the universe menu, proved without a browser: the pure choice of `MenuUnivers.tsx`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { choixEchap } = (await vite.ssrLoadModule('./MenuUnivers.tsx')) as typeof import('./MenuUnivers');
test.after(() => vite.close());

test('disclosure « Changer d’univers » dépliée : Échap la replie (menu ouvert, focus sur la bascule)', () => {
  assert.equal(choixEchap(true), 'replier');
});

test('disclosure repliée : Échap ferme le menu (focus au bouton de l’univers)', () => {
  assert.equal(choixEchap(false), 'fermer');
});
