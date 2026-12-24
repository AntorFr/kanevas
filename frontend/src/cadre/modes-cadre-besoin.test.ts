// kanevas-navigation-univers-cartes-rendu-modes — tester's tests, written from the criterion: the frame's two modes, « Voyage », the nature
// of the galaxy, the frame's root handed to full screen. Expected values are the card's literals.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'vite';
import { creerPleinEcran, type EnvPleinEcran } from '../ui/usePleinEcran.ts';
import { ecrireModeAdresse, modeDeLAdresse, modeCadre, modesCadre, modesDe } from '../outils/swn/galaxie/mode.ts';

const require = createRequire(import.meta.url);
const { createElement } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: join(import.meta.dirname, '..'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const outils = (await vite.ssrLoadModule('./outils/declaration.ts')) as typeof import('../outils/declaration');
const cmodes = (await vite.ssrLoadModule('./outils/swn/galaxie/CommandesModes.tsx')) as typeof import('../outils/swn/galaxie/CommandesModes');
test.after(() => vite.close());

const src = (f: string) => readFileSync(join(import.meta.dirname, '..', f), 'utf8');

test('modesCadre : deux modes au MJ, un au MJ en mode Joueur et au joueur', () => {
  assert.deepEqual(modesCadre(modesDe('mj', false)), ['explorer', 'editer']);
  assert.deepEqual(modesCadre(modesDe('mj', true)), ['explorer']);
  assert.deepEqual(modesCadre(modesDe('joueur', false)), ['explorer']);
  assert.deepEqual(modesCadre(modesDe(null, false)), ['explorer']);
  assert.deepEqual(modesCadre([]), ['explorer']);
});

test('modeCadre : consulter et voyage → explorer, edition → editer', () => {
  assert.equal(modeCadre('consulter'), 'explorer');
  assert.equal(modeCadre('voyage'), 'explorer');
  assert.equal(modeCadre('edition'), 'editer');
});

test('mode.ts : ?mode=joueur → consulter, ?mode=edition → consulter pour un joueur, et l’adresse d’« Explorer » n’a plus de ?mode=', () => {
  const mj = modesDe('mj', false);
  const joueur = modesDe('joueur', false);
  assert.equal(modeDeLAdresse('?mode=joueur', mj), 'consulter');
  assert.equal(modeDeLAdresse('?mode=joueur', joueur), 'consulter');
  assert.equal(modeDeLAdresse('?mode=edition', joueur), 'consulter');
  assert.equal(modeDeLAdresse('?mode=edition', mj), 'edition');
  assert.equal(ecrireModeAdresse('?mode=edition', 'consulter'), '');
  assert.equal(ecrireModeAdresse('', 'edition'), '?mode=edition');
});

test('la nature de swn/galaxie : surface avec une galaxie, documents sans ; les réglages restent documents', () => {
  const q = new URLSearchParams('');
  assert.equal(outils.natureDeOutil({ module: 'swn', outil: 'galaxie', cible: '12' }, q), 'surface');
  assert.equal(outils.natureDeOutil({ module: 'swn', outil: 'galaxie' }, q), 'documents');
  assert.equal(outils.natureHorsCarte({ module: 'swn', outil: 'galaxie', cible: '12' }, q), 'documents');
  assert.equal(outils.natureDeOutil({ module: 'inconnu', outil: 'x', cible: '12' }, q), 'documents');
});

test('les écrans de l’outil : la carte (outil-cible), l’intérieur d’un système et l’adresse d’un astre en nature d’outil, les réglages hors carte', () => {
  assert.match(src('ecrans/outil-cible.tsx'), /nature: natureDeOutil/);
  assert.match(src('ecrans/outil-reglages.tsx'), /nature: natureHorsCarte/);
  assert.match(src('ecrans/outil-interieur.tsx'), /nature: natureDeOutil/); // E-23 is a surface (AD-cartes-rendu-1)
  assert.match(src('ecrans/outil-astre.tsx'), /nature: natureDeOutil/);
});

test('usePleinEcran : basculer reçoit une cible factice (la racine du cadre) et la prend en plein écran natif', () => {
  const appels: string[] = [];
  const cible = { requestFullscreen: () => { appels.push('cible'); } };
  const document = {
    fullscreenEnabled: true, body: { classList: { add() {}, remove() {} } }, documentElement: { scrollHeight: 0 },
    requestFullscreen: () => { appels.push('document'); }, addEventListener() {}, removeEventListener() {},
  };
  const env = { document, window: { scrollY: 0, scrollTo() {} } } as unknown as EnvPleinEcran;
  const p = creerPleinEcran(env);
  p.basculer(cible);
  assert.deepEqual(appels, ['cible']);
});

test('Carte.tsx passe la racine du cadre surface à basculer, et le conteneur de la carte hors cadre', () => {
  const s = src('outils/swn/galaxie/Carte.tsx');
  assert.match(s, /plein\.basculer\(surface\.racine\?\.current \?\? cadre\.current \?\? undefined\)/);
});

test('hors cadre surface, ModesSurface rend « Explorer | Éditer » sur place pour deux modes, rien sous un seul', () => {
  const deux = renderToStaticMarkup(createElement(cmodes.ModesDeLaCarte, { modes: ['consulter', 'voyage', 'edition'], mode: 'consulter', onChoisir: () => {} }));
  assert.match(deux, /Explorer/);
  assert.match(deux, /Éditer/);
  assert.doesNotMatch(deux, /Consulter|Créer \/ modifier/);
  const un = renderToStaticMarkup(createElement(cmodes.ModesDeLaCarte, { modes: ['consulter', 'voyage'], mode: 'consulter', onChoisir: () => {} }));
  assert.equal(un, '');
});

test('« Voyage » : bouton appuyé, bascule consulter ↔ voyage, absent des modes d’édition par l’appelant', () => {
  const vu: string[] = [];
  const c = cmodes.commandeVoyage('consulter', (m) => vu.push(m));
  assert.equal(c.libelle, 'Voyage');
  assert.equal(c.appuye, false);
  c.onChoisir();
  const c2 = cmodes.commandeVoyage('voyage', (m) => vu.push(m));
  assert.equal(c2.appuye, true);
  c2.onChoisir();
  assert.deepEqual(vu, ['voyage', 'consulter']);
  // `Bouton` reads the connection hook, which has no server snapshot: the pressed variant is read in the source.
  assert.match(src('cadre/surface.tsx'), /c\.appuye !== undefined \? 'appuye'/);
  assert.match(src('cadre/surface.tsx'), /aria-pressed=\{c\.appuye\}/);
  assert.match(src('ui/ui.css'), /\.bouton\.appuye\[aria-pressed="true"\]/);
});

test('E-23 reçoit le même ModesSurface et « Voyage » ; CommandesModes ne garde plus l’interrupteur', () => {
  assert.match(src('outils/swn/galaxie/Systeme.tsx'), /ModesDeLaCarte/);
  assert.match(src('outils/swn/galaxie/Systeme.tsx'), /commandeVoyage/);
  assert.doesNotMatch(src('outils/swn/galaxie/CommandesModes.tsx'), /InterrupteurModes|Créer \/ modifier/);
});
