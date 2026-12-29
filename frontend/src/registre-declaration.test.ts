import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
const outils = (await vite.ssrLoadModule('./outils/registre.ts')) as typeof import('./outils/registre');
const entrees = (await vite.ssrLoadModule('./outils/entrees.ts')) as typeof import('./outils/entrees');
test.after(() => vite.close());

const Rien = () => null;
const decl = (chemin: string, plus: Partial<import('./registre').Ecran> = {}) => ({ chemin, composant: Rien, ...plus });

test('registre factice : valeur et fonction trouvent leur déclaration, défauts documents / sans arbre / sans ligne', () => {
  const registre = [
    decl('/u/:id/a', { nature: 'diffuser', arbre: true, outil: 'base' }),
    decl('/u/:id/o/:m/:o', { nature: (p) => (p.m === 'x' ? 'documents' : 'documents'), outil: (p) => (p.m === 'x' ? `${p.m}/${p.o}` : undefined) }),
    decl('/u/:id/rien'),
  ];
  const a = reg.declarationDe('/u/3/a', registre)!;
  assert.deepEqual([a.nature, a.arbre, a.outil], ['diffuser', true, 'base']);
  const f = reg.declarationDe('/u/3/o/x/y', registre)!;
  assert.deepEqual([f.nature, f.arbre, f.outil], ['documents', false, 'x/y']);
  assert.equal(reg.declarationDe('/u/3/o/z/y', registre)!.outil, undefined);
  const d = reg.declarationDe('/u/3/rien', registre)!;
  assert.deepEqual([d.nature, d.arbre, d.outil], ['documents', false, undefined]);
  assert.equal(reg.declarationDe('/ailleurs', registre), undefined);
});

test('registre factice : la fonction de nature reçoit les paramètres de la route', () => {
  let vus: unknown;
  reg.declarationDe('/u/9/o/m/n', [decl('/u/:id/o/:m/:o', { nature: (p) => ((vus = { ...p }), 'documents') })]);
  assert.deepEqual(vus, { id: '9', m: 'm', o: 'n' });
});

test('plus spécifique gagne, comme le routeur : /outils/m/o n’est pas /:a/:b', () => {
  const registre = [decl('/univers/:id/:a/:b', { outil: 'base' }), decl('/univers/:id/outils/:module/:outil', { outil: 'outil' })];
  assert.equal(reg.declarationDe('/univers/1/outils/swn/galaxie', registre)!.outil, 'outil');
  assert.equal(reg.declarationDe('/univers/1/lieux/ma-fiche', registre)!.outil, 'base');
});

test('registre réel : E-30, l’écran des joueurs d’une séance et l’accueil de l’app sont diffuser, aucun écran ne déclare sansCadre, nature n’est jamais autre chose', () => {
  const e30 = reg.declarationDe('/univers/1/outils/battlemap/cartes/5/affichage')!;
  assert.equal(e30.nature, 'diffuser');
  assert.equal(e30.ecran.nature, 'diffuser');
  assert.equal(e30.outil, undefined);
  assert.ok(reg.ecrans.every((e) => !('sansCadre' in e)));
  const joueurs = reg.declarationDe('/univers/1/outils/table/seance/une-seance/affichage')!;
  assert.deepEqual([joueurs.nature, joueurs.ecran.nature, joueurs.outil], ['diffuser', 'diffuser', undefined]);
  assert.deepEqual(reg.ecrans.filter((e) => e.nature === 'diffuser').map((e) => e.chemin), [
    '/univers/:id/outils/battlemap/cartes/:cid/affichage', '/table', '/univers/:id/outils/table/seance/:cible/affichage',
  ]);
});

test('registre réel : table de déclarations de docs/ecrans.md', () => {
  const t = (a: string) => {
    const d = reg.declarationDe(a)!;
    return [d.nature, d.arbre, d.outil];
  };
  assert.deepEqual(t('/univers/1'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/fiches/lieux'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/fiche/4'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/lieux/ma-fiche'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/comptes-rendus'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/recherche'), ['documents', true, 'base']);
  assert.deepEqual(t('/univers/1/cartes'), ['documents', false, 'cartes']);
  assert.deepEqual(t('/univers/1/cartes/2'), ['surface', false, 'cartes']); // E-11 fills the surface (its refusals fall back to documents)
  assert.deepEqual(t('/univers/1/outils/battlemap/cartes/2/jeu'), ['surface', false, 'cartes']);
  assert.deepEqual(t('/univers/1/outils/battlemap/assets'), ['documents', false, 'battlemap/assets']);
  // The session of play: the list and the page of a session are documents, the game screen is a surface; all three are on the line of the tool.
  assert.deepEqual(t('/univers/1/outils/table/seance'), ['documents', false, 'table/seance']);
  assert.deepEqual(t('/univers/1/outils/table/seance/une-seance'), ['documents', false, 'table/seance']);
  assert.deepEqual(t('/univers/1/outils/table/seance/une-seance/jeu'), ['surface', false, 'table/seance']);
  for (const l of ['mediatheque', 'membres', 'parametres', 'acces-api', 'historique']) assert.deepEqual(t(`/univers/1/${l}`), ['documents', false, l]);
});

test('écrans génériques d’outil : la ligne vient du client, jamais de l’adresse', () => {
  const ligne = (a: string) => reg.declarationDe(a)!.outil;
  assert.equal(ligne('/univers/1/outils/swn/galaxie'), 'cartes');
  assert.equal(ligne('/univers/1/outils/swn/galaxie/g1'), 'cartes');
  assert.equal(ligne('/univers/1/outils/swn/galaxie/g1/reglages'), 'cartes');
  assert.equal(ligne('/univers/1/outils/swn/galaxie/g1/interieur/1/2'), 'cartes');
  assert.equal(ligne('/univers/1/outils/battlemap/cartes'), 'cartes');
  assert.equal(ligne('/univers/1/outils/battlemap/cartes/7'), 'cartes');
  assert.equal(ligne('/univers/1/outils/essai/b'), 'essai/b');
  assert.equal(ligne('/univers/1/outils/inconnu/outil'), undefined);
  assert.equal(reg.declarationDe('/univers/1/outils/inconnu/outil')!.nature, 'documents');
});

test('un outil de client ligne: cartes déclare outil: cartes ; horsBarre a disparu', () => {
  for (const [cle, c] of Object.entries(outils.OUTILS_CLIENT)) {
    assert.ok(!('horsBarre' in c), cle);
    if (c.ligne === 'cartes') {
      const [m, o] = cle.split('/');
      assert.equal(reg.declarationDe(`/univers/1/outils/${m}/${o}`)!.outil, 'cartes', cle);
    }
  }
  assert.equal(outils.OUTILS_CLIENT['swn/galaxie'].ligne, 'cartes');
  assert.equal(outils.OUTILS_CLIENT['battlemap/cartes'].ligne, 'cartes');
});

test('entreesConnues : un outil à ligne n’a pas de ligne de menu propre', () => {
  const e = (cle: string) => ({ cle }) as never;
  const gardes = entrees.entreesConnues([e('swn/galaxie'), e('battlemap/cartes'), e('essai/b'), e('x/y')]);
  assert.deepEqual(gardes.map((x: { cle: string }) => x.cle), ['essai/b']);
});
