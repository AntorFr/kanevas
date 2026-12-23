// kanevas-personnages-jouer-composants: Compteur, EntreeJet, JetonsPoints, PanneauJets and the variants of Segments,
// Alerte, BoiteDialogue, Bouton (docs/ecrans.md « E-45 in play »). Server render, expected markup written by hand.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from 'vite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement: h } = React;
// `Bouton` reads the connection with `useSyncExternalStore` (no server snapshot): on a server render the client value is the answer.
(React as Any).useSyncExternalStore = (_s: unknown, lire: () => unknown) => lire();
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { Compteur } = (await vite.ssrLoadModule('./compteur.tsx')) as Any;
const { EntreeJet } = (await vite.ssrLoadModule('./entree-jet.tsx')) as Any;
const { JetonsPoints } = (await vite.ssrLoadModule('./jetons-points.tsx')) as Any;
const { PanneauJets } = (await vite.ssrLoadModule('./panneau-jets.tsx')) as Any;
const { Segments } = (await vite.ssrLoadModule('./segments.tsx')) as Any;
const { Alerte } = (await vite.ssrLoadModule('./etats.tsx')) as Any;
const { Bouton } = (await vite.ssrLoadModule('./composants.tsx')) as Any;
test.after(() => vite.close());

const css = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');

/** The two buttons of a Compteur: called as a function (no hook), the element tree is read, nothing is rendered. */
function boutons(props: Record<string, unknown>) {
  const groupe = Compteur({ etiquette: 'PV', diminuer: 'Moins', augmenter: 'Plus', onChange: () => {}, ...props }).props.children[0];
  const [moins, , plus] = groupe.props.children;
  return { moins: moins.props, plus: plus.props };
}

test('Compteur : au minimum « − » est grisé, au maximum « + » ; entre les deux ni l’un ni l’autre', () => {
  assert.equal(boutons({ valeur: 0, minimum: 0, maximum: 24 }).moins.disabled, true);
  assert.equal(boutons({ valeur: 0, minimum: 0, maximum: 24 }).plus.disabled, false);
  assert.equal(boutons({ valeur: 24, minimum: 0, maximum: 24 }).plus.disabled, true);
  assert.equal(boutons({ valeur: 24, minimum: 0, maximum: 24 }).moins.disabled, false);
  assert.equal(boutons({ valeur: 5, minimum: 0, maximum: 24 }).moins.disabled, false);
  assert.equal(boutons({ valeur: 5, minimum: 0, maximum: 24 }).plus.disabled, false);
});

test('Compteur : onChange reçoit la valeur suivante, bornée', () => {
  const vus: number[] = [];
  const b = boutons({ valeur: 5, minimum: 0, maximum: 24, onChange: (n: number) => vus.push(n) });
  b.moins.onClick(); b.plus.onClick();
  const bas = boutons({ valeur: 0, minimum: 0, maximum: 24, onChange: (n: number) => vus.push(n) });
  bas.moins.onClick();
  const haut = boutons({ valeur: 24, minimum: 0, maximum: 24, onChange: (n: number) => vus.push(n) });
  haut.plus.onClick();
  assert.deepEqual(vus, [4, 6, 0, 24]);
});

test('Compteur : désactivé grise les deux boutons ; minimum = maximum les grise aussi', () => {
  const d = boutons({ valeur: 5, minimum: 0, maximum: 24, desactive: true });
  assert.equal(d.moins.disabled, true);
  assert.equal(d.plus.disabled, true);
  const f = boutons({ valeur: 3, minimum: 3, maximum: 3 });
  assert.equal(f.moins.disabled, true);
  assert.equal(f.plus.disabled, true);
});

test('Compteur : noms accessibles, « sur N » et ligne de refus en role alert, sinon rien', () => {
  const html = rendre(h(Compteur, { valeur: 3, minimum: 0, maximum: 24, onChange: () => {}, etiquette: 'Points de vie', diminuer: 'Retirer un PV', augmenter: 'Ajouter un PV', sur: 24, refus: 'Déjà au maximum.' }));
  assert.match(html, /role="group" aria-label="Points de vie"/);
  assert.match(html, /aria-label="Retirer un PV"/);
  assert.match(html, /aria-label="Ajouter un PV"/);
  assert.match(html, /<output aria-label="Points de vie">3<\/output>/);
  assert.match(html, /sur 24/);
  assert.match(html, /<span class="compteur-refus" role="alert">Déjà au maximum\.<\/span>/);
  const sans = rendre(h(Compteur, { valeur: 3, minimum: 0, maximum: 24, onChange: () => {}, etiquette: 'PV', diminuer: 'a', augmenter: 'b' }));
  assert.doesNotMatch(sans, /compteur-refus|role="alert"|sur /);
});

test('l’atelier de vaisseaux passe par Compteur avec ses noms et ses bornes 1 à 99 d’avant', () => {
  const src = readFileSync(new URL('../outils/swn/vaisseaux/Atelier.tsx', import.meta.url), 'utf8');
  assert.match(src, /<Compteur[\s\S]*?minimum=\{1\} maximum=\{99\}/);
  assert.match(src, /Diminuer la quantité : \$\{l\.nom\}/);
  assert.doesNotMatch(src, /className="vx-stepper"/);
  assert.equal((css('compteur.css').match(/^\.vx-stepper \{/gm) ?? []).length, 1);
  assert.doesNotMatch(css('../outils/swn/vaisseaux/vaisseaux.css'), /^\.vx-stepper \{/m);
});

test('EntreeJet : chaque dé est nommé « gardé » ou « écarté », la valeur seule masquée', () => {
  const html = rendre(h('ul', null, h(EntreeJet, { titre: 'Hacker', des: [{ valeur: 5, garde: true }, { valeur: 2, garde: false }, { valeur: 6, garde: true }], total: 11 })));
  assert.match(html, /aria-label="5, gardé"/);
  assert.match(html, /aria-label="2, écarté"/);
  assert.match(html, /aria-label="6, gardé"/);
  assert.equal((html.match(/<li class="entree-jet-de/g) ?? []).length, 3);
  assert.match(html, /class="entree-jet-de ecarte"/);
  assert.match(html, /aria-label="Total : 11"/);
});

test('EntreeJet : résultat par un mot, relance seulement si offerte et pas déjà relancé, annonce polie du dernier', () => {
  const un = (extra: Record<string, unknown>) => rendre(h('ul', null, h(EntreeJet, { titre: 'T', des: [], total: 0, ...extra })));
  assert.match(un({ resultat: 'reussi' }), />Réussi</);
  assert.match(un({ resultat: 'rate' }), />Raté</);
  assert.doesNotMatch(un({}), /Réussi|Raté/);
  assert.match(un({ naturel: true }), />naturel</);
  assert.match(un({ relance: 'Relancer', onRelancer: () => {} }), />Relancer<\/button>/);
  assert.doesNotMatch(un({ relance: 'Relancer' }), /Relancer/); // no handler: none offered
  assert.doesNotMatch(un({ relance: 'Relancer', onRelancer: () => {}, relance_deja: true }), />Relancer<\/button>/);
  assert.match(un({ relance_deja: true }), />relancé</);
  assert.match(un({ recent: true }), /aria-live="polite"/);
  assert.doesNotMatch(un({}), /aria-live/);
  assert.match(un({ bonus: ['Hacker +2', 'Matériel +1'], rappels: ['Effort engagé'] }), /Hacker \+2 · Matériel \+1[\s\S]*<li>Effort engagé<\/li>/);
});

test('JetonsPoints : chaque point est un bouton nommé avec son état, un data-etat par forme', () => {
  const nom = (r: number, e: string) => `Point ${r} : ${e}`;
  const html = rendre(h(JetonsPoints, { etiquette: 'Effort', points: ['plein', 'demi', 'vide'], nom }));
  assert.match(html, /role="group" aria-label="Effort"/);
  assert.match(html, /data-etat="plein"[^>]*aria-label="Point 1 : plein"/);
  assert.match(html, /data-etat="demi"[^>]*aria-label="Point 2 : demi"/);
  assert.match(html, /data-etat="vide"[^>]*aria-label="Point 3 : vide"/);
  assert.equal((html.match(/<button/g) ?? []).length, 3);
  assert.equal(rendre(h(JetonsPoints, { etiquette: 'E', points: [], nom })).includes('<button'), false);
  assert.match(rendre(h(JetonsPoints, { etiquette: 'E', points: ['vide'], nom, desactive: true })), /disabled/);
});

test('JetonsPoints : trois formes distinctes en CSS (plein, demi, vide), boutons de 44 px, disque de 20 px', () => {
  const c = css('jeux.css');
  assert.match(c, /\.jeton-point \{ width: 44px; height: 44px;/);
  assert.match(c, /\.jeton-point-disque \{ width: 20px; height: 20px;[^}]*background: transparent/);
  assert.match(c, /\[data-etat="plein"\][^{]*\{ background: var\(--texte\)/);
  assert.match(c, /\[data-etat="demi"\][^{]*\{[^}]*linear-gradient\(to right, var\(--jeton-couleur, var\(--texte\)\) 50%, transparent 50%\)/);
});

test('PanneauJets : replié = un bouton « Derniers jets (n) », aria-expanded false, rien d’autre', () => {
  const html = rendre(h(PanneauJets, { nombre: 3 }, h('li', null, 'x')));
  assert.match(html, /<button[^>]*aria-expanded="false"[^>]*>Derniers jets \(3\)<\/button>/);
  assert.doesNotMatch(html, /<li|Replier/);
  assert.match(rendre(h(PanneauJets, { nombre: 0 })), />Derniers jets \(0\)</);
});

test('PanneauJets : ouvert = « Replier » aria-expanded true, la liste ; vide : la phrase, sans liste', () => {
  const html = rendre(h(PanneauJets, { nombre: 1, ouvertParDefaut: true }, h('li', null, 'x')));
  assert.match(html, /<button[^>]*aria-expanded="true"[^>]*>Replier<\/button>/);
  assert.match(html, /<ul class="panneau-jets-liste"><li>x<\/li><\/ul>/);
  assert.doesNotMatch(html, /Derniers jets \(/);
  const vide = rendre(h(PanneauJets, { nombre: 0, ouvertParDefaut: true }));
  assert.match(vide, /Aucun jet pour l’instant\./);
  assert.doesNotMatch(vide, /panneau-jets-liste/);
  assert.match(css('jeux.css'), /\.panneau-jets-liste \{[^}]*overflow-y: auto/);
});

const OPT = [{ valeur: 'for', libelle: 'FOR' }, { valeur: 'dex', libelle: 'DEX' }, { valeur: 'int', libelle: 'INT' }];
test('Segments sans choix (valeur null) : le premier segment est le seul atteignable au clavier, aucun coché', () => {
  const html = rendre(h(Segments, { legende: 'Attribut', options: OPT, valeur: null, onChange: () => {} }));
  assert.deepEqual([...html.matchAll(/tabindex="(-?\d)"/g)].map((m) => m[1]), ['0', '-1', '-1']);
  assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 0);
});

test('Segments avec choix : inchangé (le segment coché tient le tabulateur) ; deuxRangees ajoute sa classe', () => {
  const html = rendre(h(Segments, { legende: 'A', options: OPT, valeur: 'dex', onChange: () => {} }));
  assert.deepEqual([...html.matchAll(/tabindex="(-?\d)"/g)].map((m) => m[1]), ['-1', '0', '-1']);
  assert.doesNotMatch(html, /deux-rangees/);
  assert.match(rendre(h(Segments, { legende: 'A', options: OPT, valeur: null, onChange: () => {}, deuxRangees: true })), /class="segments deux-rangees"/);
});

test('Alerte : danger = role alert, statut = role status, avertissement = role status', () => {
  assert.match(rendre(h(Alerte, null, 'a')), /<p role="alert">a<\/p>/);
  assert.match(rendre(h(Alerte, { statut: true }, '0 PV')), /<p role="status">0 PV<\/p>/);
  assert.match(rendre(h(Alerte, { sens: 'avertissement' }, 'a')), /<p role="status">a<\/p>/);
});

test('Bouton nom : sans icône, classe « nom » ; sans « nom » : icône et classes d’avant', () => {
  const Icone = (p: Record<string, unknown>) => h('svg', { 'data-icone': true, ...p });
  const nom = rendre(h(Bouton, { nom: true, icone: Icone }, 'Hacker'));
  assert.match(nom, /class="bouton neutre nom"/);
  assert.doesNotMatch(nom, /<svg/);
  const normal = rendre(h(Bouton, { icone: Icone }, 'Hacker'));
  assert.match(normal, /class="bouton neutre"/);
  assert.match(normal, /<svg/);
  assert.match(css('jeux.css'), /@media \(pointer: coarse\) \{[^}]*\.bouton\.nom[^}]*min-height: 44px/);
});

test('aucune couleur en dur dans les styles et composants du jeu', () => {
  for (const f of ['jeux.css', 'compteur.css', 'compteur.tsx', 'entree-jet.tsx', 'jetons-points.tsx', 'panneau-jets.tsx']) {
    const src = css(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/, f);
  }
});

test('EntreeJet : la forme du dé dit son type (d6 carré, d8 losange, d20 hexagone), l’en-tête du panneau est ardoise', () => {
  const html = rendre(h('ul', null, h(EntreeJet, { titre: 'T', des: [{ valeur: 3, garde: true }, { valeur: 4, garde: true, faces: 8 }, { valeur: 19, garde: false, faces: 20 }], total: 7 })));
  assert.match(html, /data-de="6"/);
  assert.match(html, /data-de="8"/);
  assert.match(html, /data-de="20"/);
  const c = css('jeux.css');
  assert.match(c, /\[data-de="20"\][^{]*\{[^}]*clip-path: polygon\(25% 0, 75% 0, 100% 50%/);
  assert.match(c, /\[data-de="8"\][^{]*\{[^}]*clip-path: polygon\(50% 0, 100% 50%, 50% 100%, 0 50%\)/);
  assert.match(c, /\.panneau-jets-tete \{[^}]*background: var\(--pj-ident\)/);
});

test('JetonsPoints : la famille du bloc donne la couleur des points, sans elle le texte', () => {
  const nom = (r: number) => `P${r}`;
  assert.match(rendre(h(JetonsPoints, { etiquette: 'Charges', points: ['plein'], nom, famille: 'objet' })), /--jeton-couleur:var\(--pj-objet\)/);
  assert.doesNotMatch(rendre(h(JetonsPoints, { etiquette: 'E', points: ['plein'], nom })), /--jeton-couleur/);
});
