// The player bar (E-34): not in the DOM while nothing plays; a bar entry carries the state words and the stop gesture.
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

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { BarreLecteur, EntreeLecteur, barreVisible, nomCourt } = (await vite.ssrLoadModule('./barre-lecteur.tsx')) as typeof import('./barre-lecteur');
test.after(() => vite.close());

test('rien ne joue : la barre n’est pas dans le DOM', () => {
  assert.equal(renderToStaticMarkup(createElement(BarreLecteur)), '');
  assert.equal(barreVisible({ entrees: [], bloque: false }), false);
});

const entree = (p: Record<string, unknown>) => ({ id: '1', nom: 'Pluie', type: 'fond', boucle: false, statut: 'joue', url: '/x', ...p });
const rendre = (e: Record<string, unknown>) => renderToStaticMarkup(createElement(EntreeLecteur, { entree: e, onArreter() {}, onReessayer() {} } as never));

test('une entrée : nom, bouton « Arrêter <nom> », icône de boucle pour un fond', () => {
  const h = rendre(entree({}));
  assert.match(h, /Arrêter Pluie/);
  assert.match(h, /En boucle/);
  assert.doesNotMatch(rendre(entree({ type: 'bruitage' })), /En boucle/);
});

test('« Lecture interrompue » avec « Réessayer » ; « Chargement… » avant le premier octet', () => {
  const h = rendre(entree({ statut: 'interrompue' }));
  assert.match(h, /Lecture interrompue/);
  assert.match(h, /Réessayer/);
  assert.match(rendre(entree({ statut: 'chargement' })), /Chargement/);
  assert.doesNotMatch(rendre(entree({})), /Réessayer|interrompue/);
});

test('un nom de plus de 24 caractères est coupé, le nom entier reste en infobulle', () => {
  const long = 'x'.repeat(40);
  assert.equal(nomCourt(long).length, 24);
  assert.match(rendre(entree({ nom: long })), new RegExp(`title="${long}"`));
  assert.equal(nomCourt('court'), 'court');
});
