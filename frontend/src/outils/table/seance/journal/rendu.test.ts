// The journal, the panel « Dés et journal » and the banner, rendered on the server on the example session: what is always in
// sight, what an undone line keeps, what each key says, and what a turned tablet never holds. The store is tried in `tenue.test.ts`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { JOURNAL_VIDE, aAnnuler, allonger, estDite, jetsDe, lieuDeScene, type Journal, type LigneDite } from './lecture';
import type { JournalUtilise } from './crochets';
import type { Bandeau, TenueJournal } from './tenue';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { JournalMontre } = (await vite.ssrLoadModule('./journal.tsx')) as typeof import('./journal');
const { PanneauJournalMontre } = (await vite.ssrLoadModule('./panneau.tsx')) as typeof import('./panneau');
const { default: BandeauDeSeance, BandeauMontre, bandeauDit, jetDuBandeau } = (await vite.ssrLoadModule('./bandeau.tsx')) as typeof import('./bandeau');
const { JetsMontres, lancerLibre } = (await vite.ssrLoadModule('./des.tsx')) as typeof import('./des');
const { ContexteCoquille } = (await vite.ssrLoadModule('../coquille/etat.ts')) as typeof import('../coquille/etat');
const { FournisseurSeanceTenue, tenueFixe } = (await vite.ssrLoadModule('../donnees/contexte.tsx')) as typeof import('../donnees/contexte');
const { seanceDuPaquet } = (await vite.ssrLoadModule('../coquille/acces-essai.ts')) as typeof import('../coquille/acces-essai');
test.after(() => vite.close());

const rien = (): void => {};
const EXEMPLE = allonger(JOURNAL_VIDE, S.lignes);
const lieu = lieuDeScene(Object.fromEntries(S.paquet.scenes.map((s) => [s.cle, s.titre])));
const utilise = (journal: Journal, de: Partial<JournalUtilise> = {}): JournalUtilise => ({
  journal, pret: true, enRetard: false, bandeau: null, occupe: false, vus: 0, tenue: { jouer: async () => true } as unknown as TenueJournal, fermee: null, dernier: aAnnuler(journal), lieu, ...de,
});
const journal = (j: JournalUtilise, plus = {}): string => rendre(h(JournalMontre, { j, onAnnuler: rien, onRetablir: rien, ...plus }));
const fil = S.lignes.filter((l): l is LigneDite => estDite(l) && l.entree.sorte === 'table/fil:noter');
/** The last undo of the example that still counts, and what it undid. */
const undo = [...S.lignes].reverse().find((l): l is LigneDite => estDite(l) && l.compte && l.entree.sorte === 'table/socle:annuler')!;
const defaite = S.lignes.find((l): l is LigneDite => estDite(l) && l.entree.id === undo.entree.cible)!;
const PARTIELLE = allonger(JOURNAL_VIDE, S.lignes.filter((l) => l.rang <= undo.rang));

test('le journal est là même vide ; plein, il range par scène, la dernière d’abord, et propose les lignes d’avant', () => {
  const vide = journal(utilise(JOURNAL_VIDE));
  assert.match(vide, /Journal/);
  assert.match(vide, /Rien encore\./);
  assert.match(vide, /<button[^>]*disabled=""[^>]*ts-suivi-annuler[^>]*>.*Rien à annuler\./);
  const plein = journal(utilise(EXEMPLE));
  assert.match(plein, /<h3 class="ts-journal-round">Soirée 1 · Le sillage<\/h3>/);
  assert.ok(plein.indexOf('Le sillage</h3>') < plein.indexOf('Le quai 9</h3>'));
  const long = allonger(JOURNAL_VIDE, Array.from({ length: 130 }, (_, i) => ({ ...fil[0]!, rang: i + 1, entree: { ...fil[0]!.entree, id: `b3.${i + 1}` } })));
  assert.match(journal(utilise(long)), /Voir les lignes d’avant \(30\)/);
});

test('une ligne annulée reste au journal, barrée, sans menu ; la ligne de l’annulation porte « Rétablir »', () => {
  const html = journal(utilise(PARTIELLE));
  assert.ok(html.includes(`<s>${defaite.phrase}</s></b><span class="ts-entree-detail">Annulée</span>`), 'the undone line stays, struck out');
  const premiere = html.slice(html.indexOf('<li'), html.indexOf('</li>'));
  assert.ok(premiere.includes(undo.phrase) && premiere.includes('Rétablir'));
  assert.doesNotMatch(premiere, /Menu :/);
});

test('la touche « Annuler » nomme ce qu’elle défait, ou dit pourquoi elle ne le peut pas ; sans écriture, aucune touche ne s’offre', () => {
  const j = allonger(JOURNAL_VIDE, fil.map((l, i) => ({ ...l, rang: i + 1 })));
  const html = journal(utilise(j));
  const vise = aAnnuler(j);
  assert.ok(html.includes(`<span class="ts-suivi-vise">${vise.phrase}</span>`));
  assert.ok(html.includes(`aria-label="Annuler : ${vise.phrase}"`));
  const jamais = journal(utilise(j, { dernier: { id: 'b3.9', phrase: 'La séance est close.', raison: 'Ce geste ne s’annule pas.' } }));
  assert.match(jamais, /<button[^>]*disabled=""[^>]*ts-suivi-annuler[^>]*>.*La séance est close\.<\/span>Ce geste ne s’annule pas\./);
  const fermee = journal(utilise(PARTIELLE, { fermee: 'Connexion perdue' }));
  assert.doesNotMatch(fermee, /Menu :|Rétablir<|Annuler l’action/);
  assert.match(fermee, /Connexion perdue/);
  assert.match(journal(utilise(j, { enRetard: true })), /il est peut-être en retard/);
});

test('un combat range le journal par round et y ajoute ses mots, sans perdre « Rétablir »', () => {
  const html = journal(utilise(PARTIELLE), {
    lieu: () => 'Round 2', habiller: () => ({ acteur: { nom: 'Rhea', camp: 'ennemi' }, suite: 'À régler' }), attente: [{ cle: 'a', titre: 'Dégâts à appliquer' }],
  });
  assert.match(html, /<h3 class="ts-journal-round">À régler<\/h3>.*Dégâts à appliquer.*<h3 class="ts-journal-round">Round 2<\/h3>/s);
  assert.match(html, /ts-acteur-ennemi">Rhea/);
  assert.match(html, /À régler<button[^>]*>.*Rétablir/s);
});

test('le panneau « Dés et journal » : les dés libres, cinq derniers jets au plus, le journal entier à côté', () => {
  const html = rendre(h(PanneauJournalMontre, { j: utilise(EXEMPLE), onFermer: rien }));
  assert.match(html, /role="dialog".*Dés et journal/s);
  for (const f of [4, 6, 8, 10, 12, 20]) assert.ok(html.includes(`aria-label="Lancer un d${f}"`));
  assert.ok(html.includes('aria-label="Lancer 2 d6"'));
  assert.equal([...html.matchAll(/class="ts-jet-court /g)].length, 5);
  assert.match(html, /ts-journal-file/);
  assert.doesNotMatch(html, /ts-principal/);
  assert.deepEqual(lancerLibre({ nombre: 2, faces: 6 }), { sorte: 'table/fil:jet_libre', forme: 1, donnees: { formule: '2d6' } });
  const ferme = rendre(h(JetsMontres, { j: utilise(EXEMPLE, { fermee: 'Connexion perdue' }), onLancer: rien }));
  assert.doesNotMatch(ferme, /Lancer un d/);
  assert.match(ferme, /Connexion perdue/);
});

const bandeau = (b: Bandeau | null, plus = {}): string => rendre(h(BandeauMontre, { bandeau: b, occupe: false, onAnnuler: rien, onRetablir: rien, onFermer: rien, ...plus }));
const visee = { id: 'b3.1', phrase: 'Note.', raison: null };

test('le bandeau : « Annuler » après un geste, « Rétablir » après une annulation, la raison après un échec', () => {
  assert.equal(bandeau(null), '');
  const fait = bandeau({ genre: 'fait', visee, phrase: 'Méfiance du quai : +1.', ligne: fil[0]! });
  assert.match(fait, /role="status".*Méfiance du quai : \+1\..*Annuler<\/button>/s);
  assert.match(fait, /ts-suite-barre/);
  assert.match(bandeau({ genre: 'annule', visee, phrase: 'Annulé.', ligne: undo }), /Rétablir<\/button>/);
  assert.match(bandeau({ genre: 'annule', visee: { ...visee, raison: 'Un autre geste a changé la même chose.' }, phrase: 'Annulé.', ligne: undo }), /disabled="".*Rétablir<\/span><small>Un autre geste/s);
  const echec = bandeau({ genre: 'echec', phrase: 'Rien n’a été écrit.' });
  assert.match(echec, /role="alert".*Rien n’a été écrit\./s);
  assert.doesNotMatch(echec, /Annuler|Rétablir/);
});

test('le dernier jet : qui, pour quoi et le total, avec « Annuler », sans verdict', () => {
  const jet = S.lignes.find((l): l is LigneDite => estDite(l) && l.entree.sorte === 'table/fil:jet_libre')!;
  const b: Bandeau = { genre: 'fait', visee, phrase: jet.phrase, ligne: jet };
  const html = bandeau(b, { jet: jetDuBandeau(EXEMPLE, b) });
  assert.match(html, /Dernier jet.*Dorian Hale, 1d20.*<b class="ts-jet-total">14<\/b>.*Annuler<\/button>/s);
  assert.doesNotMatch(html, /réussi|raté|ts-jet-verdict/i);
});

test('un jet complété dit le jet et son total entier, jamais « Jet complété »', () => {
  const plus = S.lignes.find((l): l is LigneDite => estDite(l) && l.compte && l.entree.sorte === 'table/fil:jet_completer')!;
  const mere = S.lignes.find((l): l is LigneDite => estDite(l) && l.entree.id === plus.entree.cause)!;
  const b: Bandeau = { genre: 'fait', visee, phrase: 'Jet complété : 11.', ligne: plus };
  const jet = jetDuBandeau(EXEMPLE, b)!;
  assert.deepEqual([jet.jet.total, jet.nom.startsWith('Mina Ostrow')], [plus.entree.jets![0]!.total, true]);
  assert.equal(jet.nom, jetsDe(mere)[0]!.nom);
  const html = bandeau(b, { jet });
  assert.ok(html.includes(jet.nom) && html.includes(`<b class="ts-jet-total">${plus.entree.jets![0]!.total}</b>`));
  assert.doesNotMatch(html, /complété/);
  assert.equal(jetDuBandeau(EXEMPLE, { genre: 'fait', visee, phrase: 'Note.', ligne: fil[0]! }), null);
});

test('pas de message là où un journal est à l’écran, sauf ce qui n’a pas été écrit ; un autre panneau posé dessus le fait revenir', () => {
  const fait: Bandeau = { genre: 'fait', visee, phrase: 'Note.', ligne: fil[0]! };
  const echec: Bandeau = { genre: 'echec', phrase: 'Rien n’a été écrit.' };
  assert.deepEqual([bandeauDit(null, 0, null), bandeauDit(fait, 0, null), bandeauDit(fait, 0, 'regie-sons')], [false, true, true]);
  assert.deepEqual([bandeauDit(fait, 1, null), bandeauDit(fait, 1, 'journal'), bandeauDit(fait, 1, 'regie-sons')], [false, false, true]);
  assert.deepEqual([bandeauDit(echec, 1, null), bandeauDit(echec, 1, 'journal')], [true, true]);
});

test('tablette montrée aux joueurs : rien du bandeau n’est dans la page', () => {
  const montrer = (montrable: boolean): string => {
    const tenue = tenueFixe({ etat: 'ouverte', ...seanceDuPaquet(S.paquet) });
    const etat = { onglet: 'notes' as const, onglets: ['notes' as const], allerA: rien, panneau: null, ouvrir: rien, fermer: rien, montrable, rendreMontrable: rien };
    return rendre(h(FournisseurSeanceTenue, { tenue, children: h(ContexteCoquille.Provider, { value: etat }, h(BandeauDeSeance)) }));
  };
  // Nothing was just done in either: what is tried is that the wired banner mounts, and draws nothing of its own.
  assert.equal(montrer(true), '');
  assert.equal(montrer(false), '');
});

test('la feuille du journal ne nomme aucune couleur, et ne lit que des noms de la palette ou du site', () => {
  const css = readFileSync(new URL('./journal.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const connus = readFileSync(new URL('../ui/palette.css', import.meta.url), 'utf8') + readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8') + readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|color-mix)\(/i);
  for (const [, nom] of css.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(connus.includes(`${nom}:`), nom);
});
