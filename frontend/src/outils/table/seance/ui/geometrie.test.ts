// The base components of the session table (D1): the markup of each state on a server render, and the measures of the design
// (docs of the table, « Les mesures »): 44 px for a finger, 14 px for a text, a panel over the centre only.
// The sizes are read from ui.css: which rules reach an element is decided by its classes and attributes, the last one wins.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { RacineTable, ToucheTable, PanneauTable, QuestionTable, FAMILLES_TABLE } = (await vite.ssrLoadModule('./index.ts')) as Any;
const { Planche, PARTIES } = (await vite.ssrLoadModule('./planche.tsx')) as Any;
test.after(() => vite.close());

const sansCommentaires = (texte: string) => texte.replace(/\/\*[\s\S]*?\*\//g, '');
const css = sansCommentaires(readFileSync(new URL('./ui.css', import.meta.url), 'utf8'));
const palette = sansCommentaires(readFileSync(new URL('./palette.css', import.meta.url), 'utf8'));
const tokens = sansCommentaires(readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8'));
const jetons: Record<string, string> = {};
for (const texte of [tokens.split(':root[data-theme')[0]!, palette.split('.ts-fam-attr {')[0]!])
  for (const m of texte.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) jetons[m[1]!] = m[2]!.trim();
const px = (v: string): number => {
  const m = v.trim().match(/^var\(--([a-z0-9-]+)\)$/);
  if (m) return px(jetons[m[1]!] ?? assert.fail(`--${m[1]} inconnu`));
  assert.match(v.trim(), /^[\d.]+px$/, v);
  return parseFloat(v);
};
const regles = [...css.replace(/@media[\s\S]*$/, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, s, c]) => ({ selecteur: s!.trim(), corps: c! }));
/** What the rules `.ts-touche` and `.ts-touche:where(.ts-…)` give to a key wearing `classes`. */
function style(classes: string[], propriete: string): string | undefined {
  let v: string | undefined;
  for (const { selecteur, corps } of regles) {
    const m = selecteur.match(/^\.ts-touche(?::where\(\.([a-z-]+)\))?$/);
    if (!m || (m[1] && !classes.includes(m[1]))) continue;
    for (const d of corps.matchAll(/(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/g)) if (d[1] === propriete) v = d[2]!.trim();
  }
  return v;
}

const Icone = () => null;
const classes = (html: string) => html.match(/^<button[^>]*class="([^"]*)"/)![1]!.split(' ');
const touche = (p: Any, ...e: Any[]) => rendre(h(ToucheTable, p, ...e));

test('ToucheTable : 44 px de haut et de large au moins, dans chaque taille, forme, marge et variante', () => {
  const vues: string[] = [];
  for (const variante of ['neutre', 'principal', 'danger', 'table', 'repere', 'fantome']) {
    const formes: Any[] = [{ forme: 'icone', icone: Icone, nom: 'x' }, { forme: 'ronde', icone: Icone, nom: 'x' }, { forme: 'libre', children: 'x' }];
    for (const taille of ['normale', 'grande']) for (const marge of ['normale', 'serree', 'etroite']) for (const large of [false, true]) formes.push({ taille, marge, large, children: 'x' });
    for (const f of formes) {
      const c = classes(touche({ variante, ...f }));
      for (const p of ['min-height', 'min-width']) assert.ok(px(style(c, p)!) >= 44, `${c.join(' ')} : ${p} ${style(c, p)}`);
      for (const p of ['height', 'width']) { const v = style(c, p); if (v && v !== '100%') assert.ok(px(v) >= 44, `${c.join(' ')} : ${p} ${v}`); }
      vues.push(c.join(' '));
    }
  }
  assert.equal(vues.length, 90);
  assert.equal(px(style(classes(touche({ taille: 'grande' }, 'x')), 'min-height')!), 52);
});

test('ToucheTable : aucun état ne change la taille (un état ne pose que des variables, sauf la graisse et le curseur)', () => {
  const etats = regles.filter((r) => /^\.ts-touche:where\(/.test(r.selecteur) && /aria-|:active|:disabled/.test(r.selecteur) && !/\) :where\(/.test(r.selecteur));
  assert.ok(etats.length >= 8);
  for (const { selecteur, corps } of etats)
    for (const d of corps.split(';').map((x) => x.trim()).filter(Boolean)) assert.match(d, /^(--k-[a-z0-9-]+|font-weight|cursor)\s*:/, `${selecteur} : ${d}`);
});

test('ToucheTable : éteinte sans transparence ni disparition du fond ; aucune opacité dans la feuille', () => {
  assert.doesNotMatch(css.replace(/@keyframes[^{]+\{[^{}]*\{[^}]*\}\s*\}/g, ''), /opacity/);
  assert.match(touche({ disabled: true }, 'Poursuivre'), / disabled=""/);
});

test('ToucheTable : chaque état a son attribut, et n’en a pas quand la touche n’a pas cet état', () => {
  assert.doesNotMatch(touche({}, 'x'), /aria-/);
  assert.match(touche({ choisie: true }, 'x'), /aria-pressed="true"/);
  assert.match(touche({ choisie: false }, 'x'), /aria-pressed="false"/);
  assert.match(touche({ ouverte: false }, 'x'), /aria-expanded="false"/);
  assert.match(touche({ depensee: true }, 'x'), /class="[^"]*ts-depensee[^"]*"[^>]*aria-pressed="true"/);
  assert.match(touche({ depensee: false }, 'x'), /class="[^"]*ts-depensee[^"]*"[^>]*aria-pressed="false"/);
  assert.match(touche({}, 'x'), /^<button type="button"/);
});

test('ToucheTable : une icône seule a son nom ; la deuxième ligne est dans la touche ; un jet porte sa famille à la place de la variante', () => {
  assert.match(touche({ forme: 'icone', icone: Icone, nom: 'Dés et journal' }), /aria-label="Dés et journal"/);
  assert.match(touche({ precision: 'Personne ne fuit', disabled: true }, 'Poursuivre'), /<span>Poursuivre<\/span><small>Personne ne fuit<\/small>/);
  for (const f of FAMILLES_TABLE) assert.deepEqual(classes(touche({ jet: f, variante: 'principal' }, 'x')), ['ts-touche', 'ts-libelle', 'ts-jet', `ts-fam-${f}`]);
});

test('texte : 14 px au moins partout, et l’écart vide entre deux objets est de 4 px, relief compris', () => {
  const tailles = [...css.matchAll(/font-size:\s*([^;}]+)/g), ...css.matchAll(/font:\s*(?:\d+ )?([^/;]+)\//g)].map((m) => m[1]!);
  assert.ok(tailles.length >= 6);
  for (const t of tailles) assert.ok(px(t) >= 14, t);
  assert.deepEqual([jetons['cible'], jetons['epaisseur'], jetons['ecart-vu'], jetons['ecart-l'], jetons['ecart-h']], ['44px', '3px', '4px', '6px', '8px']);
});

test('ToucheTable : le texte reste à 5 px du bord, la deuxième ligne agrandit la touche', () => {
  const c = classes(touche({ precision: '2d6 + 4', marge: 'etroite' }, 'Esquiver'));
  assert.ok(c.includes('ts-deux'));
  const bord = px(style(c, 'border')!.split(' ')[0]!);
  assert.ok(px(style(c, 'padding-block')!) + bord >= 5);
  assert.ok(px(style(c, 'padding-inline')!) + bord >= 5);
});

test('racine : la palette est sur la classe, le thème y est sombre, une classe de plus s’ajoute', () => {
  assert.equal(rendre(h(RacineTable, { className: 'coquille' }, 'x')), '<div class="ts-racine coquille">x</div>');
  assert.match(css, /\.ts-racine \{[^}]*color-scheme: dark/);
  assert.doesNotMatch(css + palette, /:root|\bbody\b|\bhtml\b/);
});

test('PanneauTable : sur le centre seulement, nommé par son titre, jamais plus large que le centre ; il laisse la colonne de droite (pas modal)', () => {
  const html = rendre(h(PanneauTable, { titre: 'Images', sousTitre: 'Scène 2', place: 'droite', largeur: 480, onFermer() {} }, 'corps'));
  assert.match(html, /^<div class="ts-voile ts-a-droite">/);
  assert.match(html, /role="dialog"/);
  assert.doesNotMatch(html, /aria-modal/);
  const id = html.match(/aria-labelledby="([^"]+)"/)![1]!;
  assert.ok(html.includes(`id="${id}">Images</h2>`));
  assert.match(html, /--ts-largeur:480px/);
  assert.match(html, /<button[^>]*aria-label="Fermer"/);
  assert.match(css, /\.ts-voile \{ position: absolute;/);
  assert.match(css, /\.ts-panneau \{[^}]*width: min\(100%, var\(--ts-largeur, 100%\)\)/);
  assert.doesNotMatch(css, /position: fixed/);
});

test('QuestionTable : une alerte de 600 px, son texte la décrit, les touches de réponse à la fin et pas de croix', () => {
  const html = rendre(h(QuestionTable, { titre: 'Montrer ?', actions: h(ToucheTable, {}, 'Pas encore'), onFermer() {} }, h('p', null, 'Une surprise.')));
  assert.match(html, /role="alertdialog"/);
  assert.match(html, /--ts-largeur:600px/);
  const id = html.match(/aria-describedby="([^"]+)"/)![1]!;
  assert.ok(html.includes(`id="${id}"><p>Une surprise.</p>`));
  assert.match(html, /<div class="ts-actions"><button[^>]*>Pas encore<\/button><\/div><\/div><\/div>$/);
  assert.doesNotMatch(html, /Fermer/);
});

test('planche : elle se rend entière, ou une partie à la fois, et montre chaque variante et chaque état', () => {
  const html = rendre(h(Planche));
  assert.equal((html.match(/<h1>/g) ?? []).length, PARTIES.length);
  assert.equal((rendre(h(Planche, { partie: 1 })).match(/<h1>/g) ?? []).length, 1);
  for (const c of ['ts-principal', 'ts-danger', 'ts-table', 'ts-repere', 'ts-fantome', 'ts-jet', 'ts-depensee', 'ts-appui', 'ts-icone', 'ts-ronde', 'ts-grande', 'ts-serree', 'ts-etroite', 'ts-question', 'ts-a-gauche', 'ts-a-droite'])
    assert.match(html, new RegExp(`class="[^"]*\\b${c}\\b`), c);
  for (const a of ['aria-pressed="true"', 'aria-expanded="true"', 'disabled=""']) assert.ok(html.includes(a), a);
});

test('polices : l’entrée des composants importe la police des plaques, et aucun écran n’embarque la planche', () => {
  const entree = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
  assert.match(entree, /import\s+'@fontsource\/orbitron\/700\.css'/);
  assert.match(entree, /import\s+'\.\/ui\.css'/);
  assert.doesNotMatch(entree, /(from|import)\s+'\.\/planche/);
});
