// The three forms of the preparation without a browser: what a new element starts from, what is wrong in one, the key a line is
// given, and the example elements drawn as they open. The gestures are tried in `bout-en-bout.test.ts`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE, SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { FormulaireGenre } from '../../../table/seance/modules';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement: h } = React;
// `Bouton` reads the connection with no server snapshot: on a server render the client value is the answer.
(React as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, lire: () => unknown) => lire();
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const { GENRES_ELEMENT } = (await vite.ssrLoadModule('./genres.ts')) as typeof import('./genres');
const { CataloguesDonnes, cleDeLigne } = (await vite.ssrLoadModule('./donnees.tsx')) as typeof import('./donnees');
const { poserPoste } = (await vite.ssrLoadModule('./commun.tsx')) as typeof import('./commun');
const { lectureDe } = (await vite.ssrLoadModule('../catalogues/modele.ts')) as typeof import('../catalogues/modele');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const { paquet } = SEANCE_EXEMPLE;
const preparation = paquet as Any;
const FORMES = new Map<string, FormulaireGenre>();
for (const g of GENRES_ELEMENT) FORMES.set(g.genre, await g.charger());
const element = (genre: string): Any => structuredClone(paquet.elements.find((e) => e.genre === genre)!.donnees);

const enElements = (l: Record<string, { nom: string; resume?: string; donnees: unknown }>): Any[] =>
  Object.entries(l).map(([cle, x]) => ({ cle, nom: x.nom, resume: x.resume ?? '', origine: 'univers', masque: false, version: 1, enveloppe: {}, donnees: x.donnees }));
const profils = enElements(PROFILS_EXEMPLE);
const lus: Any = { profils, vaisseaux: enElements(FICHES_COMBAT_EXEMPLE), lecture: lectureDe(profils, []), armesDe: async () => [] };
const dessiner = (genre: string, donnees: Any, fautes: ReadonlyMap<string, string> = new Map(), catalogues: Any = lus): string =>
  renderToStaticMarkup(h(CataloguesDonnes, { lus: catalogues, children: h(FORMES.get(genre)!.Formulaire, { univers: 1, donnees, fautes, preparation, voisins: paquet.elements, onChange: () => {} }) }));

test('les éléments de la séance d’exemple s’ouvrent sans faute, avec leurs noms et jamais une clé', () => {
  const attendus: Record<string, string[]> = {
    'swn/rencontre': ['Embuscade au relais', 'Gardes du relais', 'Rhea Maddox', 'PNJ nommé'],
    'swn/engagement': ['Accrochage dans le sillage', 'Le Colibri', 'La Mante'],
    'swn/course': ['La course des épaves', 'Le Colibri', 'La Mante', 'Le Butor', 'La carcasse du cargo', 'La nuée', 'Poussée'],
  };
  assert.deepEqual([...FORMES.keys()], Object.keys(attendus));
  for (const [genre, noms] of Object.entries(attendus)) {
    const donnees = element(genre);
    assert.deepEqual([...FORMES.get(genre)!.fautes(donnees, preparation)], [], genre);
    const html = dessiner(genre, donnees);
    for (const nom of noms) assert.ok(html.includes(nom), `${genre} : ${nom}`);
    assert.doesNotMatch(html, />Clé<|JSON|<code>|introuvable/, genre);
  }
});

test('un élément neuf dit ce qui lui manque ; sans les catalogues, ce qui est écrit se lit encore', () => {
  for (const [genre, f] of FORMES) assert.ok(f.fautes(f.depart(), preparation).size > 0, genre);
  assert.match(dessiner('swn/rencontre', element('swn/rencontre'), new Map(), 'lecture'), /Lecture des catalogues….*Gardes du relais/);
  // Nothing is said to be missing before the catalogues are read.
  assert.doesNotMatch(dessiner('swn/engagement', element('swn/engagement'), new Map(), 'lecture'), /introuvable/);
});

test('une faute se dit à sa ligne, qui s’ouvre d’elle-même', () => {
  const rencontre = element('swn/rencontre');
  rencontre.lignes.push({ ...rencontre.lignes[1], cle: 'encore' });
  const fautes = FORMES.get('swn/rencontre')!.fautes(rencontre, preparation);
  assert.deepEqual([...fautes], [['lignes.2.pnj', 'ce PNJ nommé est déjà dans ce combat']]);
  const html = dessiner('swn/rencontre', rencontre, fautes);
  assert.match(html, /ce PNJ nommé est déjà dans ce combat/);
  assert.equal([...html.matchAll(/class="spf-ligne-nom" aria-expanded="true"/g)].length, 1);

  const course = element('swn/course');
  course.etapes[0].routes = [];
  course.etapes[1].drapeaux.patrouille = 'premier';
  assert.deepEqual([...FORMES.get('swn/course')!.fautes(course, preparation).keys()], ['etapes.0.routes', 'etapes.1.drapeaux.patrouille']);

  const combat = element('swn/engagement');
  combat.installations = [{ cle: 'canon', nom: '', camp: 'ennemi', armes: [{ cle: 'arme-1', nom: 'Canon', degats: 'beaucoup' }] }];
  assert.deepEqual([...FORMES.get('swn/engagement')!.fautes(combat, preparation).keys()], ['installations.0.nom', 'installations.0.armes.0.degats']);
});

test('une ligne reçoit sa clé de son nom : libre, courte, jamais un mot réservé', () => {
  assert.equal(cleDeLigne('Gardes du relais', [], 'groupe'), 'gardes-du-relais');
  assert.equal(cleDeLigne('Gardes du relais', [{ cle: 'gardes-du-relais' }], 'groupe') === 'gardes-du-relais', false);
  assert.ok(cleDeLigne('Un nom beaucoup trop long pour une clé de ligne', [], 'groupe').length <= 20);
  assert.equal(cleDeLigne('', [{ cle: 'a' }], 'arme'), 'arme-2');
  assert.equal(cleDeLigne('Rocher', [], 'concurrent', /^rocher$/), 'concurrent-1');
});

test('un poste passe d’une personne à l’autre ; le talent de capitaine ne suit pas', () => {
  const avant = [{ participant: 'pj.a', postes: ['passerelle', 'capitaine'], capitaine_stellaire: true }] as Any;
  assert.deepEqual(poserPoste(avant, 'capitaine', 'pj.b'), [{ participant: 'pj.a', postes: ['passerelle'] }, { participant: 'pj.b', postes: ['capitaine'] }]);
  assert.deepEqual(poserPoste(poserPoste(avant, 'capitaine', undefined), 'passerelle', undefined), []);
});
