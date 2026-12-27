// E-35 body, from docs/ecrans.md « What kanevas-sons-table builds of E-35 »: groups, entry buttons, missing sound, empty table, volumes. Fake player.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react');
const uses = React.useSyncExternalStore;
React.useSyncExternalStore = (s: never, g: never) => uses(s, g, g);
const { createElement } = React as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { VueTable, transitionFondu } = (await vite.ssrLoadModule('./vue.tsx')) as typeof import('./vue');
const { EntreeSon } = (await vite.ssrLoadModule('../../ui/entree-son.tsx')) as typeof import('../../ui/entree-son');
const { MemoryRouter } = await import('react-router-dom');
test.after(() => vite.close());

const etat = (entrees: unknown[] = []) => ({ entrees, volumes: { general: 1, fond: 1, musique: 1, bruitage: 1 }, bloque: false, annonce: '', avis: [] });
const moteur = (entrees: unknown[] = []) => ({ abonner: () => () => undefined, etat: () => etat(entrees), precharger: async () => undefined, libererPrecharge() {}, regler() {}, jouer: async () => undefined, arreter() {} });
const son = (cle: string, nom: string, type = 'fond') => ({ cle, nom, type, duree: 10, octets: 1000, gainMesure: 0 });
const entree = (position: number, p: Record<string, unknown>) => ({ position, libelle: '', lecture: null, boucle: false, gainDb: 0, consigne: '', ...p });
const rendre = (table: unknown, entrees: unknown[] = []) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(VueTable, { universId: '7', adresseFiche: '/univers/7/fiche/3', table, moteur: moteur(entrees) } as never)));

test('un groupe par section, titré de la section, dans l’ordre ; libellé sinon nom du son ; mode puis « boucle » ; consigne en texte', () => {
  const h = rendre({
    sections: [
      { id: 1, titre: 'Scène 1', entrees: [entree(0, { son: son('a', 'Pluie'), libelle: 'Averse', boucle: true, consigne: 'Dès l’arrivée' }), entree(1, { son: son('b', 'Valse', 'musique') })] },
      { id: 2, titre: 'Scène 2', entrees: [entree(0, { son: son('c', 'Porte', 'bruitage'), lecture: 'musique' })] },
    ],
  });
  assert.ok(h.indexOf('Scène 1') < h.indexOf('Scène 2'));
  assert.match(h, /Averse/);
  assert.match(h, /Valse/);
  assert.match(h, /fond · boucle/);
  assert.match(h, /<small[^>]*>musique<\/small>/);
  assert.match(h, /Dès l’arrivée/);
  assert.equal((h.match(/aria-pressed="false"/g) ?? []).length, 3);
});

test('une entrée qui joue est « on » (aria-pressed) ; deux entrées du même son le sont ensemble', () => {
  const table = { sections: [{ id: 1, titre: 'S', entrees: [entree(0, { son: son('a', 'Pluie'), libelle: 'Averse' }), entree(1, { son: son('a', 'Pluie'), libelle: 'Averse bis' }), entree(2, { son: son('b', 'Vent'), libelle: 'Bise' })] }] };
  const h = rendre(table, [{ id: '7:a', nom: 'Pluie', type: 'fond', mode: 'fond', boucle: false, statut: 'joue', url: '/x' }]);
  assert.equal((h.match(/aria-pressed="true"/g) ?? []).length, 2);
  assert.equal((h.match(/aria-pressed="false"/g) ?? []).length, 1);
});

test('un son manquant : bouton désactivé « Son manquant : <nom> », description, où le trouver, « Placer le son » vers la section', () => {
  const h = rendre({ sections: [{ id: 5, titre: 'S', entrees: [entree(0, { manquant: { nom: 'Cri', description: 'Aigu', ou: 'Dossier Ville' } })] }] });
  assert.match(h, /<button[^>]*disabled[^>]*>Son manquant : Cri<\/button>/);
  assert.match(h, /Aigu/);
  assert.match(h, /Dossier Ville/);
  assert.match(h, /href="\/univers\/7\/fiche\/3#section-5"[^>]*>Placer le son/);
  assert.doesNotMatch(h, /aria-pressed/);
});

test('une table sans son le dit et renvoie à la fiche ; pas de bloc « Volumes »', () => {
  const h = rendre({ sections: [] });
  assert.match(h, /Aucun son sur cette fiche\./);
  assert.match(h, /href="\/univers\/7\/fiche\/3"[^>]*>Ajouter des sons à une section/);
  assert.doesNotMatch(h, /Volumes/);
});

test('« Volumes » : général, fonds, musiques, bruitages à 100 %', () => {
  const h = rendre({ sections: [{ id: 1, titre: 'S', entrees: [entree(0, { son: son('a', 'Pluie') })] }] });
  for (const n of ['Général', 'Fonds', 'Musiques', 'Bruitages']) assert.match(h, new RegExp(n));
  assert.equal((h.match(/100 %/g) ?? []).length, 4);
});

test('EntreeSon : « Démarrage… » avec aria-busy, « Fichier introuvable » sans ■, jamais les deux', () => {
  const r = (p: Record<string, unknown>) => renderToStaticMarkup(createElement(EntreeSon, { libelle: 'X', mode: 'fond', boucle: false, consigne: '', actif: false, onClick() {}, ...p } as never));
  assert.match(r({ occupe: true }), /aria-busy="true"[\s\S]*Démarrage…/);
  assert.doesNotMatch(r({}), /aria-busy|Démarrage|Fichier introuvable/);
  const e = r({ echec: true });
  assert.match(e, /Fichier introuvable/);
  assert.match(e, /aria-pressed="false"/);
  assert.doesNotMatch(r({ occupe: true, echec: true }), /Fichier introuvable/);
});

// Fade-out of a stopped sound (B-137): the pure calculation of what leaves, and where it is applied.
const e = (id: string, statut: string) => ({ id, statut });

test('transitionFondu : un son qui jouait et disparaît part en fondu', () => {
  const t = transitionFondu(new Set(['a', 'b']), [e('b', 'joue')], new Set(['a']));
  assert.deepEqual(t.partent, ['a']);
});

test('transitionFondu : jamais joué (démarrage échoué) puis retiré : rien en fondu', () => {
  const t = transitionFondu(new Set(['a']), [], new Set());
  assert.deepEqual(t, { partent: [], reviennent: [] });
  const u = transitionFondu(new Set(['a']), [e('b', 'demarrage')], new Set());
  assert.deepEqual(u.partent, []);
});

test('transitionFondu : retiré puis rejoué : l’id revient et ne part pas', () => {
  const t = transitionFondu(new Set(), [e('a', 'joue')], new Set(['a']));
  assert.deepEqual(t, { partent: [], reviennent: ['a'] });
  const u = transitionFondu(new Set(['a']), [e('a', 'joue')], new Set(['a']));
  assert.deepEqual(u.partent, []);
});

test('transitionFondu : un id qui ne change pas ne part pas ; deux sons partent ensemble ; n’altère pas ses entrées', () => {
  const prec = new Set(['a', 'b', 'c']);
  const joue = new Set(['a', 'b']);
  const t = transitionFondu(prec, [e('c', 'joue')], joue);
  assert.deepEqual([...t.partent].sort(), ['a', 'b']);
  assert.deepEqual(t.reviennent, ['c']);
  assert.deepEqual([...prec], ['a', 'b', 'c']);
  assert.deepEqual([...joue], ['a', 'b']);
});

test('useAllumes : le calcul des partants est appliqué dans un useLayoutEffect, pas un useEffect', () => {
  const src = readFileSync(new URL('./vue.tsx', import.meta.url), 'utf8');
  const corps = src.slice(src.indexOf('export function useAllumes'));
  const i = corps.indexOf('transitionFondu(');
  assert.ok(i > 0, 'useAllumes appelle transitionFondu');
  const avant = corps.slice(0, i);
  const dernierLayout = avant.lastIndexOf('useLayoutEffect(');
  const dernierEffet = avant.search(/useEffect\((?![\s\S]*useEffect\()/);
  assert.ok(dernierLayout >= 0, 'un useLayoutEffect précède l’appel');
  assert.ok(dernierEffet < dernierLayout, 'aucun useEffect entre le useLayoutEffect et l’appel');
});
