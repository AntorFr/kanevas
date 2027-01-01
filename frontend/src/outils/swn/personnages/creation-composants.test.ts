// kanevas-personnages-creer-composants: the markup of the creation's components (docs/charte.md « Components of `kanevas-personnages-creer` »).
// Markup and words are written by hand from the task's exit criterion. The « without the new props » cases are written from the
// components as they were before this task: they pass on that commit too. Gestures and look: `creation-composants-dom.test.ts`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
  // `useConnexionPerdue` has no server snapshot: the server rendering reads a connection that holds.
  plugins: [{ name: 'connexion-tenue', enforce: 'pre', resolveId: (id) => (id === '../api' ? '\0api' : null), load: (id) => (id === '\0api' ? 'export const useConnexionPerdue = () => false;' : null) }],
});
test.after(() => vite.close());
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const charger = async (chemin: string): Promise<any> => vite.ssrLoadModule(chemin);
const { BandeauEtapes } = await charger('./bandeau-etapes.tsx');
const { CarteTalent } = await charger('./carte-talent.tsx');
const { ListeManque } = await charger('./liste-manque.tsx');
const { RangeesBase } = await charger('./rangees-base.tsx');
const { Segments } = await charger('../../../ui/segments.tsx');
const { AideDepliable } = await charger('../../../ui/aide-depliable.tsx');

/** The markup with React's generated ids replaced by `ID`. */
const rendu = (c: unknown, p: Record<string, unknown> = {}) => renderToStaticMarkup(h(c as never, p as never)).replace(/(?:_R_[0-9a-z]*_|:R[0-9a-z]*:|«r[0-9a-z]*»)/g, 'ID');
const texte = (html: string) => html.replace(/<[^>]*>/g, '');

// --- BandeauEtapes: the creation's steps -----------------------------------------------------

const etapes = [{ nom: 'Attributs', fait: true, onAller: () => {} }, { nom: 'Passé', fait: false, courante: true, onAller: () => {} }, { nom: 'Classe', fait: false, onAller: () => {} }];

test('BandeauEtapes de création : chaque étape est un bouton qui dit « fait » ou « à faire », seule la courante porte aria-current="step"', () => {
  const html = rendu(BandeauEtapes, { titre: 'Création', etapes });
  const boutons = [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => [/aria-current="([^"]*)"/.exec(m[1]!)?.[1] ?? null, texte(m[2]!.replace(/<span[^>]*aria-hidden="true">[^<]*<\/span>/g, ''))]);
  assert.deepEqual(boutons, [[null, 'Attributs, fait'], ['step', 'Passé, à faire'], [null, 'Classe, à faire']]);
});

test('BandeauEtapes de création : ni boîtes de points, ni « C’est fini », ni annulation', () => {
  const html = rendu(BandeauEtapes, { titre: 'Création', etapes });
  assert.doesNotMatch(html, /role="status"|C&#x27;est fini|Il reste des étapes|bandeau-etapes-actions/);
});

test('BandeauEtapes sans les nouvelles props : le rendu d’avant', () => {
  const html = rendu(BandeauEtapes, { titre: 'Passage au niveau 2', etapes: [{ nom: 'Talent', fait: true }, { nom: 'PV', fait: false }], onFini: () => {} });
  assert.equal(html, '<section class="bandeau-etapes" aria-label="Passage au niveau 2"><div class="bandeau-etapes-tete"><h2>Passage au niveau 2</h2><ol>'
    + '<li class="faite"><span class="bandeau-etapes-rond" aria-hidden="true">✓</span><span>Talent<span class="pj-cache">, fait</span></span></li>'
    + '<li class="a-faire"><span class="bandeau-etapes-rond" aria-hidden="true">2</span><span>PV<span class="pj-cache">, à faire</span></span></li>'
    + '</ol></div><div class="bandeau-etapes-actions"><button type="button" aria-describedby="ID" class="bouton principal" aria-disabled="true">C&#x27;est fini</button>'
    + '<span id="ID" class="pj-cache">Il reste des étapes</span></div></section>');
});

// --- ListeManque ------------------------------------------------------------------------------

const manque = (n: number) => rendu(ListeManque, { manques: ['un', 'deux', 'trois', 'quatre', 'cinq'].slice(0, n) });
const lignes = (html: string) => [...html.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);

test('ListeManque : rien du tout quand rien ne manque', () => {
  assert.equal(manque(0), '');
});

test('ListeManque : cinq manques donnent trois lignes puis « et 2 de plus »', () => {
  const html = manque(5);
  assert.deepEqual(lignes(html), ['un', 'deux', 'trois']);
  assert.match(html, /<\/ul><p>et 2 de plus<\/p><\/section>$/);
});

test('ListeManque : à un et à trois, aucune ligne « de plus » ; à quatre, « et 1 de plus »', () => {
  for (const n of [1, 3]) {
    assert.equal(lignes(manque(n)).length, n);
    assert.doesNotMatch(manque(n), /de plus/);
  }
  assert.match(manque(4), /et 1 de plus/);
});

test('ListeManque : une section « status » nommée par « Pour finir cette étape »', () => {
  const html = manque(1);
  assert.match(html, /^<section class="liste-manque" role="status" aria-labelledby="ID"><p id="ID" class="liste-manque-titre">Pour finir cette étape<\/p>/);
});

// --- Segments ----------------------------------------------------------------------------------

const OPTIONS = [{ valeur: 'a', libelle: '14' }, { valeur: 'b', libelle: '12' }];

test('Segments sans les nouvelles props : le rendu d’avant', () => {
  assert.equal(rendu(Segments, { legende: 'Force', options: OPTIONS, valeur: 'b', onChange: () => {} }),
    '<fieldset class="segments-groupe"><legend>Force</legend><div class="segments" role="radiogroup" aria-label="Force">'
    + '<button type="button" role="radio" aria-checked="false" tabindex="-1">14</button>'
    + '<button type="button" role="radio" aria-checked="true" tabindex="0">12</button></div></fieldset>');
});

test('Segments : `discret` reste active avec son nom à elle, `refusee` est aria-disabled sans `disabled`', () => {
  const html = rendu(Segments, { legende: 'Force', options: [{ valeur: 'a', libelle: '14', discret: true, nom: '14, donné à Dextérité : échanger' }, { valeur: 'b', libelle: '12', refusee: true }], valeur: null, onChange: () => {} });
  const [un, deux] = [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]);
  assert.match(un!, /aria-label="14, donné à Dextérité : échanger"/);
  assert.match(un!, /class="discret"/);
  assert.doesNotMatch(un!, /disabled/);
  assert.match(deux!, /aria-disabled="true"/);
  assert.doesNotMatch(deux!, / disabled/);
});

test('Segments : `retour` et `libelleMasque` posent leurs classes, la légende et le nom du groupe demeurent', () => {
  const html = rendu(Segments, { legende: 'Force', options: OPTIONS, valeur: 'a', onChange: () => {}, retour: true, libelleMasque: true });
  assert.match(html, /<legend class="lib-masque">Force<\/legend><div class="segments retour" role="radiogroup" aria-label="Force">/);
});

// --- AideDepliable ------------------------------------------------------------------------------

test('AideDepliable sans les nouvelles props : le « ? » d’avant ; sans texte, rien', () => {
  assert.equal(rendu(AideDepliable, { nom: 'Table', texte: 'Un texte' }),
    '<span class="aide-depliable"><button type="button" class="aide-bouton" aria-expanded="false" aria-controls="ID" aria-label="Aide : Table">?</button></span>');
  assert.equal(rendu(AideDepliable, { nom: 'Table', texte: '' }), '');
  assert.equal(rendu(AideDepliable, { nom: 'Table', texte: null }), '');
});

test('AideDepliable : le déclencheur libellé montre ses mots, qui sont son nom, même avec un contenu et sans texte', () => {
  const html = rendu(AideDepliable, { nom: 'Table', libelle: 'Comment choisir la table ?', children: h('i', null, 'x') });
  assert.match(html, /<button type="button" class="aide-lien" aria-expanded="false" aria-controls="ID">Comment choisir la table \?<\/button>/);
});

// --- CarteTalent --------------------------------------------------------------------------------

test('CarteTalent : le mot du bouton et la marque de choix sont ceux donnés', () => {
  const libre = rendu(CarteTalent, { nom: 'Pilote', mot: 'Choisir', prendre: { onPrendre: () => {} } });
  assert.match(libre, />Choisir<\/button>/);
  assert.doesNotMatch(libre, /Prendre/);
  assert.match(rendu(CarteTalent, { nom: 'Pilote', marque: 'choisie' }), />✓ choisie<\/p>/);
});

test('CarteTalent sans `mot` : « Prendre »', () => {
  assert.match(rendu(CarteTalent, { nom: 'Pilote', prendre: { onPrendre: () => {} } }), />Prendre<\/button>/);
});

// --- RangeesBase --------------------------------------------------------------------------------

const OPTIONS_BASE = [{ id: 'pilot', nom: 'Piloter' }];

test('RangeesBase : un fieldset à légende, chaque champ nommé avec sa rangée', () => {
  const html = rendu(RangeesBase, { legende: 'Compétences', nomRangee: 'Compétence', ajouter: 'Ajouter une compétence', options: OPTIONS_BASE, onChange: () => {},
    rangees: [{ cle: 'x', id: 'pilot', niveau: 1 }, { cle: 'y', id: '', niveau: 0 }] });
  assert.match(html, /^<fieldset class="rangees-base"><legend>Compétences<\/legend>/);
  assert.deepEqual([...html.matchAll(/<label[^>]*>([^<]*)<\/label>/g)].map((m) => m[1]), ['Compétence 1', 'Compétence 2']);
  assert.deepEqual([...html.matchAll(/aria-label="(Retirer[^"]*)"/g)].map((m) => m[1]), ['Retirer, compétence 1', 'Retirer, compétence 2']);
  assert.doesNotMatch(html, /aria-describedby|aria-invalid/);
});

test('RangeesBase : l’erreur est la ligne de sa rangée, liée à son seul champ', () => {
  const html = rendu(RangeesBase, { legende: 'Compétences', nomRangee: 'Compétence', ajouter: 'Ajouter', options: OPTIONS_BASE, onChange: () => {},
    rangees: [{ cle: 'x', id: 'pilot', niveau: 1 }, { cle: 'y', id: 'pilot', niveau: 0, erreur: 'compétence inconnue' }] });
  const selects = [...html.matchAll(/<select[^>]*>/g)].map((m) => m[0]);
  assert.doesNotMatch(selects[0]!, /aria-describedby|aria-invalid/);
  assert.match(selects[1]!, /aria-invalid="true"/);
  const vrai = renderToStaticMarkup(h(RangeesBase as never, { legende: 'C', nomRangee: 'Compétence', ajouter: 'A', options: OPTIONS_BASE, onChange: () => {}, rangees: [{ cle: 'y', id: 'pilot', niveau: 0, erreur: 'compétence inconnue' }] } as never));
  const id = /<select[^>]*aria-describedby="([^"]+)"/.exec(vrai)?.[1];
  assert.ok(id, vrai);
  assert.ok(vrai.includes(`id="${id}" class="rangees-base-erreur">Erreur : compétence inconnue</p>`), vrai);
});
