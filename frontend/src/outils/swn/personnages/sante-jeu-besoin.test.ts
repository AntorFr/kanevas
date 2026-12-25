// kanevas-personnages-jouer-ecran, E-45 in play « Health »: written from the reopening of verify (health read as the attributes do),
// not from the code. Hit points and strain are two boxed figures of the family (class jeu-valeur), the name and « sur N » with them,
// two buttons each, the red line only at 0 hit points. Failure it catches: the two going back to a bare label-left row, strain shown
// with no maximum, or the 0 HP line shown above 0.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement } = React;
// `Bouton` reads the connection with `useSyncExternalStore` (no server snapshot): on a server render the client value is the answer.
(React as any).useSyncExternalStore = (_s: unknown, lire: () => unknown) => lire();
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { SanteJeu } = (await vite.ssrLoadModule('./controles.tsx')) as typeof import('./controles');
const { FournisseurJeu } = (await vite.ssrLoadModule('./jeu.tsx')) as typeof import('./jeu');
test.after(() => vite.close());

const rendre = (pvActuels: number | undefined, tension: { max: number } | null) => {
  const jeu = { pv_actuels: pvActuels };
  const fiche: any = { pv: { max: 7 }, tension };
  const valeur: any = { vue: { id: 1, fiche, etat_jeu: jeu }, jeu, jouable: true, alea: null, geste() {}, recharger() {}, reessayer() {} };
  return renderToStaticMarkup(createElement(FournisseurJeu, { valeur }, createElement(SanteJeu, { f: fiche })));
};
const blocs = (h: string) => h.split('<div class="jeu-valeur">').slice(1);

test('PV et tension : deux blocs, chacun une case saisie, le nom, « sur N » et deux boutons − / +', () => {
  const b = blocs(rendre(5, { max: 11 }));
  assert.equal(b.length, 2);
  assert.match(b[0], /aria-label="Points de vie"/);
  assert.match(b[0], /value="5"/);
  assert.match(b[0], /jeu-valeur-nom[^>]*>Points de vie</);
  assert.match(b[0], /sur 7</);
  assert.match(b[1], /value="0"/);
  assert.match(b[1], /jeu-valeur-nom[^>]*>Tension système</);
  assert.match(b[1], /sur 11</);
  for (const x of b) assert.equal((x.match(/<button/g) ?? []).length, 2, 'deux boutons');
  assert.match(b[0], /aria-label="Retirer un point de vie"/);
  assert.match(b[0], /aria-label="Ajouter un point de vie"/);
});

test('sans tension dans le système : un seul bloc, celui des points de vie', () => {
  assert.equal(blocs(rendre(5, null)).length, 1);
  assert.equal(blocs(rendre(5, { max: 0 })).length, 1);
});

test('la ligne rouge « 0 PV : hors de combat » n’existe qu’à 0 point de vie, avec son « ? »', () => {
  assert.doesNotMatch(rendre(1, null), /hors de combat/);
  const h = rendre(0, null);
  assert.match(h, /0 PV : hors de combat/);
  assert.match(h, /role="status"/);
});
