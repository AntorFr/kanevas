// The options the session table asks of four shared components (D2). Each is optional: the first test holds the rendering without them,
// the others what an option adds. How the table dresses them is in outils/table/seance/ui/primitives.test.ts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const charger = (f: string): Promise<Any> => vite.ssrLoadModule(f);
const { Compteur } = await charger('./compteur.tsx');
const { CaseBoite } = await charger('./case-valeur.tsx');
const { JetonsPoints } = await charger('./jetons-points.tsx');
const { EntreeJet } = await charger('./entree-jet.tsx');
const { BlocTitre } = await charger('./bloc-titre.tsx');
test.after(() => vite.close());

const compteur = (p: Any = {}) => h(Compteur, { valeur: 3, minimum: 0, maximum: 5, onChange() {}, etiquette: 'PV', diminuer: 'moins', augmenter: 'plus', ...p });
const jetons = (p: Any = {}) => h(JetonsPoints, { etiquette: 'PC', points: ['plein', 'vide'], nom: (r: number, e: string) => `PC ${r} : ${e}`, ...p });
const jet = (p: Any = {}) => h(EntreeJet, { titre: 'Réparer', des: [{ valeur: 5, faces: 6, garde: true }, { valeur: 1, faces: 6, garde: false }], bonus: [], total: 6, ...p });

test('sans option, le compteur, les jetons et le jet se rendent comme avant : mêmes classes, aucun style en ligne', () => {
  // `Bouton` reads the connection, which a server render does not have: the tree itself is read.
  const c = Compteur(compteur().props).props;
  assert.equal(c.className, 'compteur');
  const [moins, centre, plus] = c.children[0].props.children;
  assert.deepEqual([moins.type.name, moins.props.petit, moins.props['aria-label'], plus.type.name, plus.props['aria-label']], ['Bouton', true, 'moins', 'Bouton', 'plus']);
  assert.equal(rendre(centre), '<output aria-label="PV">3</output>');
  const j = rendre(jetons());
  assert.match(j, /^<div class="jetons-points" role="group" aria-label="PC"><button/);
  assert.doesNotMatch(j, /style=/);
  const e = rendre(jet());
  assert.match(e, /^<li class="entree-jet"><p class="entree-jet-titre">Réparer<\/p>/);
  assert.match(e, /<li class="entree-jet-de garde" data-de="6" aria-label="5, gardé"><span aria-hidden="true">5<\/span><\/li>/);
  assert.doesNotMatch(e, /entree-jet-(dit|dessin)/);
});

test('Compteur : `bouton` reçoit le sens, le nom et la borne déjà appliquée ; `centre` remplace le chiffre, sauf en saisie', () => {
  const recu: Any[] = [];
  const bouton = (p: Any) => { recu.push(p); return h('i', null, p.sens); };
  const notes: number[] = [];
  const html = rendre(compteur({ valeur: 5, bouton, centre: h('b', null, 'cinq'), className: 'a-moi', onChange: (n: number) => notes.push(n) }));
  assert.match(html, /^<span class="compteur a-moi">/);
  assert.match(html, /<i>moins<\/i><b>cinq<\/b><i>plus<\/i>/);
  assert.deepEqual(recu.map((p) => [p.sens, p.nom, p.disabled]), [['moins', 'moins', false], ['plus', 'plus', true]]);
  recu[0].onClick();
  recu[1].onClick();
  assert.deepEqual(notes, [4, 5]);
  assert.match(rendre(compteur({ saisie: true, bouton, centre: h('b', null, 'cinq') })), /<input/);
});

test('CaseBoite : lue, un groupe nommé en entier ; touchée, un bouton qui dit le chiffre et le geste', () => {
  const lue = rendre(h(CaseBoite, { nom: 'PV', valeur: 32, secondaire: 'sur 44' }));
  assert.match(lue, /^<span class="case-boite" role="group" aria-label="PV 32 sur 44">/);
  assert.doesNotMatch(lue, /<button/);
  const touchee = rendre(h(CaseBoite, { nom: 'PV', valeur: 32, seule: true, geste: 'régler', ouverte: false, onToucher() {} }));
  assert.match(touchee, /<button type="button" class="case-boite-chiffre" aria-label="PV 32, régler" aria-expanded="false">32<\/button>/);
  assert.doesNotMatch(touchee, /role="group"|case-boite-mots/);
  assert.match(rendre(h(CaseBoite, { nom: 'Initiative', etat: 'a-saisir' })), /aria-label="Initiative à saisir"/);
  for (const etat of ['zero', 'parti', 'a-saisir']) assert.match(rendre(h(CaseBoite, { nom: 'PV', valeur: 0, etat })), new RegExp(`case-boite-chiffre ${etat}"`));
});

test('JetonsPoints : `colonnes` range en rangées, `lecture` est une image nommée sans bouton', () => {
  assert.match(rendre(jetons({ colonnes: 5 })), /grid-template-columns:repeat\(5, 44px\)/);
  const lu = rendre(jetons({ lecture: 'PC : 1 sur 2' }));
  assert.match(lu, /^<span class="jetons-points lus" role="img" aria-label="PC : 1 sur 2">/);
  assert.doesNotMatch(lu, /<button/);
  assert.equal((lu.match(/data-etat="plein"/g) ?? []).length, 1);
});

test('EntreeJet : `dessinDe` dessine le dé et garde son nom ; `dit`, `outils` et la suite trouvent leur place', () => {
  const html = rendre(jet({ dessinDe: (d: Any) => h('svg', { 'data-v': d.valeur }), dit: 'difficulté 8', outils: h('u'), children: h('em', null, 'suite'), className: 'a-moi' }));
  assert.match(html, /^<li class="entree-jet a-moi">/);
  assert.match(html, /<li class="entree-jet-dessin" aria-label="1, écarté"><svg data-v="1"><\/svg><\/li>/);
  assert.match(html, /<span class="entree-jet-dit">difficulté 8<\/span>/);
  assert.match(html, /<u><\/u><\/p>/);
  assert.match(html, /<em>suite<\/em><\/li>$/);
});

test('BlocTitre : la section est nommée par son titre seul, même avec une marque au bout', () => {
  const nu = rendre(h(BlocTitre, { classe: 'b', titre: 'Armes', aide: 'à portée' }, 'x'));
  assert.match(nu, /^<section class="b" aria-labelledby="([^"]+)"><h2 id="\1">Armes<small>à portée<\/small><\/h2><div class="b-corps">x<\/div><\/section>$/);
  const marque = rendre(h(BlocTitre, { classe: 'b', supplement: 'c', titre: 'Armes', outils: h('i', null, 'MJ'), nu: true }, 'x'));
  assert.match(marque, /^<section class="b c" aria-labelledby="([^"]+)"><h2><span id="\1">Armes<\/span><i>MJ<\/i><\/h2>x<\/section>$/);
});
