// The notes of a scene on the example session, played for real by the engine of the page: what the pure functions work out,
// what each part draws (rendered on the server), and what each gesture WRITES in the thread. The touch itself, the measures and
// the panels in the shell are tried in a browser (`notes-dom.test.ts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { rendreMarkdown } from '../../../../../../src/services/markdown';
import type { AccesSeance, PreparationJouee, ResultatCommandes } from '../donnees/port';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const M = (await vite.ssrLoadModule('./modele.ts')) as typeof import('./modele');
const { memoireDe, allerA } = (await vite.ssrLoadModule('./memoire.ts')) as typeof import('./memoire');
const { gestesDe, commandeFil } = (await vite.ssrLoadModule('./gestes.ts')) as typeof import('./gestes');
const { jetDeFacon, faconDuJet, dernierJetDeFacon } = (await vite.ssrLoadModule('./suite-jet.ts')) as typeof import('./suite-jet');
const T = (await vite.ssrLoadModule('./texte.tsx')) as typeof import('./texte');
const { accesJoue, reprendre, balisesDuServeur, LIENS_EXEMPLE } = (await vite.ssrLoadModule('./essai-notes.ts')) as typeof import('./essai-notes');
const { ContexteCoquille } = (await vite.ssrLoadModule('../coquille/etat.ts')) as typeof import('../coquille/etat');
const { FournisseurSeanceTenue, tenueFixe } = (await vite.ssrLoadModule('../donnees/contexte.tsx')) as typeof import('../donnees/contexte');
const composants = {
  notes: (await vite.ssrLoadModule('./notes.tsx')).default, scenes: (await vite.ssrLoadModule('./panneau-scenes.tsx')).default,
  jet: (await vite.ssrLoadModule('./panneau-jet.tsx')).default, texte: (await vite.ssrLoadModule('./panneau-texte.tsx')).default,
  barre: (await vite.ssrLoadModule('./scene-barre.tsx')).default,
};

const [ILSE, DORIAN] = ['pj.ilse-varn', 'pj.dorian-hale'];
const agirFil = async (a: AccesSeance): Promise<EtatFil> => (await a.lireFil()).etat;
const lancer = (scene: string, mise_en_place: 'tout' | 'sans_ecran' | 'rien' = 'tout') => commandeFil('lancer', { scene, mise_en_place });
/** The example taken away, back at its first scene, what the evening had found and marked being taken back. */
async function auQuai(): Promise<{ acces: AccesSeance; p: PreparationJouee }> {
  const acces = accesJoue(S.paquet, S.bail);
  await reprendre(acces);
  await acces.commander([lancer('quai')]);
  return { acces, p: await acces.lirePreparation() };
}
const scene = (p: PreparationJouee, cle: string) => p.scenes.find((s) => s.cle === cle)!;
const poste = (p: PreparationJouee, s: string, cle: string) => M.lieuxDe(p, scene(p, s)).flatMap((l) => l.postes).find((x) => x.cle === cle)!;

/** A component of the notes, in the state of the shell given, on what the access holds now. */
async function rendre(quoi: keyof typeof composants, acces: AccesSeance, coquille: Partial<{ montrable: boolean; panneau: string }> = {}): Promise<string> {
  const [seance, preparation, fil] = await Promise.all([acces.lireSeance(), acces.lirePreparation(), acces.lireFil()]);
  const etat = { onglet: 'notes', onglets: ['notes'], allerA: () => {}, panneau: coquille.panneau ?? null, ouvrir: () => {}, fermer: () => {}, montrable: coquille.montrable ?? false, rendreMontrable: () => {} };
  return renderToStaticMarkup(h(FournisseurSeanceTenue, { tenue: tenueFixe({ etat: 'ouverte', acces, seance, preparation, fil }) },
    h(ContexteCoquille.Provider, { value: etat as never }, h(composants[quoi], { onFermer: () => {} }))));
}
const mots = (html: string): string => M.texteDuHtml(html);

// ───────────────────────────────────────────────────────────── the two links of a text

test('le balisage des liens est celui que le serveur rend : un jet devient un mot qui lance, une action une touche ; un lien cassé reste cassé', () => {
  assert.match(rendreMarkdown(LIENS_EXEMPLE.jet, { nature: 'section' }), /<span class="lien-seance" data-lien="jet" data-cle="reparation" data-seuil="8">Réparation 8<\/span>/);
  assert.match(rendreMarkdown(LIENS_EXEMPLE.action, { nature: 'section' }), /<span class="lien-seance" data-lien="action" data-cle="declencher-l-alarme">Déclencher l’alarme<\/span>/);
  const html = T.rendreTouches(balisesDuServeur(S.paquet.scenes[0]!.html), true);
  assert.match(html, /<button type="button" class="ts-mot ts-teinte ts-fam-comp" data-lien="jet" data-cle="reparation" data-seuil="8">Réparation 8<\/button>/);
  assert.match(html, /<button type="button" class="ts-touche ts-libelle ts-serree ts-note-action" data-lien="action" data-cle="declencher-l-alarme">Déclencher l’alarme<\/button>/);
  assert.doesNotMatch(html, /lien-seance/);
  // When nothing can be written the keys stay in place, off.
  assert.equal([...T.rendreTouches(balisesDuServeur(S.paquet.scenes[0]!.html), false).matchAll(/<button [^>]* disabled>/g)].length, 3);
  const casse = '<p><span class="lien-casse" tabindex="0" title="raison">Réparation</span></p>';
  assert.equal(T.rendreTouches(casse, true), casse);
});

test('un lien « action: » envoie la commande agir, qui applique les effets préparés ; l’annuler rend l’état d’avant', async () => {
  const { acces } = await auQuai();
  const avant = await agirFil(acces);
  const lu = T.lireTouche({ lien: 'action', cle: 'declencher-l-alarme' }, 'Déclencher l’alarme');
  assert.deepEqual(lu, { genre: 'action', cle: 'declencher-l-alarme', libelle: 'Déclencher l’alarme' });
  const g = gestesDe(acces);
  const r = await g.faireUneFois('Déclencher l’alarme.', commandeFil('agir', { action: 'declencher-l-alarme' }));
  assert.equal(r!.entrees[0]!.entree.sorte, 'table/fil:agir');
  // The one-shot sound leaves as an order of the entry; the rest is state.
  assert.deepEqual(r!.entrees[0]!.entree.ordres?.map((o) => o.genre), ['son']);
  const apres = await agirFil(acces);
  assert.equal(apres.compteurs.mefiance!.valeur, 2);
  assert.equal(apres.ecran.calques.alerte?.genre, 'alerte');
  const { avis } = memoireDe(acces).lire();
  assert.equal(avis!.phrase, 'Déclencher l’alarme.');
  await g.annuler(avis!.cible!, avis!.phrase);
  assert.deepEqual(await agirFil(acces), avant);
  assert.deepEqual([memoireDe(acces).lire().avis!.phrase, memoireDe(acces).lire().avis!.cible], ['Annulé : Déclencher l’alarme.', null]);
});

test('un lien « jet: » lance pour la personne choisie et s’inscrit au journal, seuil compris, sans verdict', async () => {
  const { acces } = await auQuai();
  const lu = T.lireTouche({ lien: 'jet', cle: 'reparation', seuil: '8' }, 'Réparation 8');
  assert.deepEqual(lu, { genre: 'jet', jet: { cle: 'reparation', seuil: 8, libelle: 'Réparation' } });
  assert.ok(lu?.genre === 'jet');
  const r = await gestesDe(acces).faireUneFois('…', commandeFil('jet_cite', { jet: lu.jet, sujet: DORIAN, lance: 'app' }));
  const jet = r!.entrees[0]!.entree.jets![0]!;
  assert.equal(jet.des!.length, 2);
  assert.equal(jet.total, jet.des!.reduce((s, d) => s + d.valeur, 1));
  const { lignes } = await acces.lireJournal({ sorte: 'table/fil:jet_cite' });
  const derniere = lignes.at(-1)!;
  assert.ok(!('illisible' in derniere));
  assert.match(derniere.phrase, /^Dorian Hale, Réparation : \d+ \(seuil 8\)\.$/);
  assert.doesNotMatch(derniere.phrase, /réussi|raté/i);
  // A roll no active tool knows is refused, and the notes say why.
  assert.equal(await gestesDe(acces).faire('…', commandeFil('jet_cite', { jet: { cle: 'inconnu', seuil: 8 }, sujet: DORIAN, lance: 'app' })), null);
  const { avis } = memoireDe(acces).lire();
  assert.equal(avis!.echec, true);
  assert.ok(avis!.phrase.length > 10 && avis!.cible === null);
});

test('un jet lancé à la table attend son total : les notes le gardent en vue, la réponse l’inscrit', async () => {
  const { acces } = await auQuai();
  const g = gestesDe(acces);
  await g.faire('…', commandeFil('jet_cite', { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, sujet: ILSE, lance: 'table' }));
  const [nom] = Object.keys((await agirFil(acces)).jets_attente);
  assert.match(mots(await rendre('notes', acces)), /Ilse Varn lance Persuasion 9 à la table\. Dire le total/);
  memoireDe(acces).changer({ jet: { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, attente: nom! } });
  assert.match(mots(await rendre('jet', acces)), /^Persuasion 9 ?Ilse Varn : quel total \?/);
  await g.faire('…', commandeFil('jet_completer', { jet: nom!, total: 10 }));
  assert.deepEqual((await agirFil(acces)).jets_attente, {});
  assert.match(mots(await rendre('jet', acces)), /Ce jet n’attend plus de total/);
});

// ───────────────────────────────────────────────────────────── the scenes

test('changer de scène : la mise en place est appliquée d’un seul geste, et s’annule d’un seul', async () => {
  const { acces } = await auQuai();
  const avant = await agirFil(acces);
  const g = gestesDe(acces);
  const r = await g.faireUneFois('Scène lancée.', lancer('relais'));
  assert.equal(r!.entrees.length, 1);
  const apres = await agirFil(acces);
  assert.equal(apres.scene, 'relais');
  assert.deepEqual(apres.ecran.vue, { genre: 'image', image: 'relais-kestrel' });
  assert.equal(apres.son.musique?.son, 'tension');
  assert.deepEqual([Object.hasOwn(apres.son.fonds, 'machines-du-relais'), Object.hasOwn(apres.son.fonds, 'ambiance-du-quai')], [true, false]);
  assert.equal(apres.compteurs.air!.par[ILSE], 6);
  await g.annuler(memoireDe(acces).lire().avis!.cible!, '…');
  assert.deepEqual(await agirFil(acces), avant);

  // Without the screen, or without anything: the choice of the GM, not another command.
  await g.faire('…', lancer('relais', 'sans_ecran'));
  const sansEcran = await agirFil(acces);
  assert.deepEqual([sansEcran.scene, sansEcran.ecran.vue, sansEcran.son.musique?.son], ['relais', avant.ecran.vue, 'tension']);
  await g.faire('…', lancer('sillage', 'rien'));
  assert.deepEqual([(await agirFil(acces)).scene, (await agirFil(acces)).son], ['sillage', sansEcran.son]);
});

test('ce qu’une mise en place n’a pas pu faire est dit, sans empêcher la scène d’être lancée', async () => {
  const paquet = structuredClone(S.paquet);
  const action = paquet.elements.find((e) => e.cle === 'mise-en-place-relais')!;
  (action.donnees.effets as unknown[]).unshift({ effet: 'montrer', vue: { genre: 'image', image: 'image-perdue' } });
  const acces = accesJoue(paquet, S.bail);
  await gestesDe(acces).faire('Scène lancée : Le relais Kestrel.', lancer('relais'));
  assert.equal((await agirFil(acces)).scene, 'relais');
  const { avis } = memoireDe(acces).lire();
  assert.deepEqual([avis!.sautes.length, avis!.echec], [1, undefined]);
  assert.match(mots(await rendre('notes', acces)), /Scène lancée : Le relais Kestrel\. ?Sauté : L’image « image-perdue » n’existe pas\./);
});

test('la mise en place se dit avant : image, sons, compteurs ; une surprise que personne n’a vue est à confirmer', async () => {
  const { acces, p } = await auQuai();
  const etat = await agirFil(acces);
  assert.deepEqual(M.direMiseEnPlace(p, etat, scene(p, 'quai')), {
    surprise: null, lignes: ['Image : Plan du quai 9', 'Sons : Theme des confins, Ambiance du quai', 'Compteurs : Méfiance du quai', 'Et 1 autre réglage.'],
  });
  const avecSurprise = structuredClone(p);
  const effets = avecSurprise.elements.find((e) => e.cle === 'mise-en-place-quai')!.donnees.effets as { vue: { image: string } }[];
  effets[0]!.vue.image = 'salle-des-machines';
  const neuf: EtatFil = { ...etat, ecran: { ...etat.ecran, vus: {} } };
  const dit = M.direMiseEnPlace(avecSurprise, neuf, scene(avecSurprise, 'quai'));
  assert.deepEqual([dit.surprise?.titre, dit.lignes[0]], ['La salle des machines', 'Image : surprise, à confirmer']);
  assert.equal(M.direMiseEnPlace(avecSurprise, { ...neuf, ecran: { ...neuf.ecran, vus: { 'salle-des-machines': true } } }, scene(avecSurprise, 'quai')).surprise, null);
});

test('le panneau des scènes : celle en cours se dit, les autres se lancent ou se lisent ; lire une scène n’écrit rien', async () => {
  const { acces } = await auQuai();
  const html = await rendre('scenes', acces);
  assert.match(mots(html), /^La balise muette ?Toucher une scène pour la lire, sans rien changer à la partie/);
  assert.equal([...html.matchAll(/aria-label="Lancer la scène \d, [^"]+"/g)].length, 2);
  assert.match(html, /aria-current="true"[^>]*>.*?Le quai 9.*?En cours/);
  assert.match(await rendre('barre', acces), /Scène 1 en cours<\/span><span class="ts-selecteur-titre">Le quai 9/);
  const versions = (await acces.lireFil()).version;
  allerA(memoireDe(acces), { scene: 'relais', lieu: '~scene', poste: null }, 'quai');
  const lue = mots(await rendre('notes', acces));
  assert.match(lue, /Revenir à la scène en cours : Le quai 9 ?Lancer cette scène ?Scène 2 ?Le relais Kestrel/);
  assert.equal((await acces.lireFil()).version, versions);
});

// ───────────────────────────────────────────────────────────── a place, its two halves

test('texte à lire : la moitié des joueurs porte les textes du moment et du passage, entre guillemets ou non, l’image et ses sons', async () => {
  const { acces, p } = await auQuai();
  assert.deepEqual(M.lieuxDe(p, scene(p, 'quai')).map((l) => [l.cle, l.titre, l.postes.map((x) => x.cle)]), [
    ['arrivee-au-quai', 'L’arrivée', ['chef-de-quai']], ['les-entrepots', 'Les entrepôts', ['grille-des-entrepots']],
    ['~issues', 'La suite', []], ['~a-part', 'À part', ['dette.creancier']],
  ]);
  const arrivee = await rendre('notes', acces);
  assert.match(arrivee, /<div class="ts-lire ts-lire-moitie"><p>Le sas s’ouvre sur un quai presque vide\./);
  assert.match(mots(arrivee), /Osric Tallow ?Chef de quai ?Montrer son portrait/);
  allerA(memoireDe(acces), { scene: 'quai', lieu: 'les-entrepots', poste: null }, 'quai');
  const entrepots = await rendre('notes', acces);
  assert.match(entrepots, /<p>Derrière la grille, des rangées de caisses scellées\.<\/p><p>Une grille à barreaux, verrou magnétique\.<\/p>/);
  // The setting showed the plan: its key says so.
  assert.match(entrepots, /aria-label="À l’écran : Plan du quai 9" aria-pressed="true"/);
  assert.match(entrepots, /ts-vignette ts-surprise|La salle des machines/);
});

test('les façons de faire : ce qui est ouvert d’abord, puis les jets, puis ce qui manque ; une trouvaille ouvre, ou change le seuil', async () => {
  const { acces, p } = await auQuai();
  const grille = poste(p, 'quai', 'grille-des-entrepots');
  const lire = async () => M.faconsTriees(p, await agirFil(acces), grille.element.donnees.approches!, grille.cle).map(({ facon, etat }) => [facon.cle, etat.type, etat.type === 'jet' ? etat.jet.seuil : null]);
  assert.deepEqual(await lire(), [['crocheter', 'jet', 8], ['badge', 'fermee', null], ['forcer', 'fermee', null]]);
  assert.equal(M.etatPoste(p, await agirFil(acces), grille), 'a-venir');
  const g = gestesDe(acces);
  await g.faire('…', commandeFil('trouvaille', { trouvaille: 'badge-d-acces', par: null }));
  await g.faire('…', commandeFil('trouvaille', { trouvaille: 'journal-du-relais', par: null }));
  await g.faire('…', commandeFil('jalon', { suivi: 'ronde', jalon: 'ronde-loin' }));
  assert.deepEqual(await lire(), [['badge', 'libre', null], ['forcer', 'libre', null], ['crocheter', 'jet', 6]]);
  assert.equal(M.etatPoste(p, await agirFil(acces), grille), 'libre');
  allerA(memoireDe(acces), { scene: 'quai', lieu: 'les-entrepots', poste: null }, 'quai');
  assert.match(mots(await rendre('notes', acces)), /Seuil 6 au lieu de 8 : ils ont Journal du relais\./);
  // Someone who gave what they had carries a tick.
  assert.equal(M.aDonne(p, await agirFil(acces), poste(p, 'quai', 'chef-de-quai').element as never), true);
});

test('« Comment l’avoir ? » : chaque piste nomme qui la donne et mène là ; le retour rend la réponse ouverte', async () => {
  const { acces, p } = await auQuai();
  assert.deepEqual(M.commentLAvoir(p, 'badge-d-acces', 'quai'), [
    { qui: 'Chef de quai', facon: 'Le convaincre d’ouvrir', adresse: { scene: 'quai', lieu: 'arrivee-au-quai', poste: 'chef-de-quai' } },
    { qui: 'Chef de quai', facon: 'Payer la taxe de quai', adresse: { scene: 'quai', lieu: 'arrivee-au-quai', poste: 'chef-de-quai' } },
  ]);
  const m = memoireDe(acces);
  allerA(m, { scene: 'quai', lieu: 'les-entrepots', poste: null }, 'quai', { reponse: 'grille-des-entrepots/badge' });
  const ouverte = mots(await rendre('notes', acces));
  assert.match(ouverte, /Badge d’accès\. Ouvre la grille des entrepôts et le sas du relais\. ?Chef de quai : Le convaincre d’ouvrir/);
  assert.match(ouverte, /Quand \?/);
  allerA(m, { scene: 'quai', lieu: 'arrivee-au-quai', poste: 'chef-de-quai' }, 'quai', { retour: { consultee: null, adresse: { scene: 'quai', lieu: 'les-entrepots', poste: null }, reponse: 'grille-des-entrepots/badge' } });
  assert.match(mots(await rendre('notes', acces)), /^Revenir où j’en étais/);
});

const CROCHETER = { element: 'grille-des-entrepots', approche: 'crocheter' };
/** The roll the way « Crocheter le verrou » asks. */
const JET_GRILLE = jetDeFacon({ cle: 'reparation', seuil: 8, libelle: 'Réparation' }, CROCHETER);
const citer = (total?: number, lance: 'app' | 'table' = 'table') => commandeFil('jet_cite', { jet: JET_GRILLE, sujet: DORIAN, lance, ...(total === undefined ? {} : { total }) });
const marqueCrocheter = async (a: AccesSeance) => M.marqueDe(await agirFil(a), CROCHETER.element, CROCHETER.approche);
const annuler = (cible: string) => ({ sorte: 'table/socle:annuler', forme: 1, donnees: { cible } });
const phrases = async (a: AccesSeance, sorte: string): Promise<string[]> => (await neuves(a, sorte)).map((l) => l.phrase);
/** The ids already filed when the test begins: the example evening holds marks and rolls of its own. */
const anciennes = new WeakMap<AccesSeance, Set<string>>();
async function neuves(a: AccesSeance, sorte: string) {
  return (await a.lireJournal({ sorte })).lignes.flatMap((l) => (!('illisible' in l) && l.compte && !anciennes.get(a)?.has(l.entree.id) ? [l] : []));
}
async function aLaGrille(): Promise<AccesSeance> {
  const { acces } = await auQuai();
  allerA(memoireDe(acces), { scene: 'quai', lieu: 'les-entrepots', poste: null }, 'quai');
  anciennes.set(acces, new Set((await acces.lireJournal({})).lignes.flatMap((l) => ('illisible' in l ? [] : [l.entree.id]))));
  return acces;
}

test('une façon à jet n’a ni « Passé » ni « Raté » : seule une façon sans jet se dit faite à la main', async () => {
  const acces = await aLaGrille();
  const avant = await rendre('notes', acces);
  assert.doesNotMatch(avant, />(Passé|Raté)</);
  assert.match(mots(avant), /Si ça rate : Méfiance du quai \+1, alerte\./);
  // « Fouiller les caisses » asks no roll: it keeps its key, and nothing else has one.
  assert.deepEqual([...avant.matchAll(/aria-label="« ([^»]+) » : ce qui est arrivé"/g)].map((m) => m[1]), ['Fouiller les caisses']);
  assert.equal([...avant.matchAll(/>Fait</g)].length, 1);
});

test('le jet d’une façon la marque : le texte à lire chez les joueurs, la conséquence en touche chez le MJ, la phrase au journal', async () => {
  const acces = await aLaGrille();
  await gestesDe(acces).faire('…', citer(7));
  assert.equal(await marqueCrocheter(acces), 'rate');
  assert.equal((await agirFil(acces)).compteurs.mefiance?.valeur, 0, 'the point is the GM’s to add');
  const rate = await rendre('notes', acces);
  assert.match(mots(rate), /Raté : Crocheter le verrou ?Une diode rouge s’allume\./);
  assert.match(rate, /<p class="ts-note-issue">Raté\.<\/p>/);
  assert.match(rate, /<button type="button" class="ts-touche ts-libelle ts-serree">Méfiance du quai \+1<\/button>/);
  assert.deepEqual(await phrases(acces, 'table/fil:marque'), ['La grille des entrepôts, « Crocheter le verrou » : raté.']);
  // The threshold itself passes.
  await gestesDe(acces).faire('…', citer(8));
  assert.equal(await marqueCrocheter(acces), 'reussi');
  const reussi = mots(await rendre('notes', acces));
  assert.match(reussi, /Passé : Crocheter le verrou ?Le verrou cède sans bruit\./);
  assert.doesNotMatch(reussi, /Une diode rouge s’allume/);
});

test('les dés de l’app comptent pareil : passé quand le total atteint le seuil', async () => {
  const acces = await aLaGrille();
  for (let i = 0; i < 4; i += 1) {
    const r = await gestesDe(acces).faire('…', citer(undefined, 'app'));
    const total = r!.entrees[0]!.entree.jets![0]!.total!;
    assert.equal(await marqueCrocheter(acces), total >= 8 ? 'reussi' : 'rate', `${total}`);
  }
});

test('un total dit plus tard marque la façon quand il est dit : le jet garde de quelle façon il vient', async () => {
  const acces = await aLaGrille();
  await gestesDe(acces).faire('…', citer());
  assert.equal(await marqueCrocheter(acces), null);
  const [[nom, attendu]] = Object.entries((await agirFil(acces)).jets_attente);
  assert.deepEqual(faconDuJet(attendu!.jet.sys), CROCHETER);
  await gestesDe(acces).faire('…', commandeFil('jet_completer', { jet: nom!, total: 10 }));
  assert.equal(await marqueCrocheter(acces), 'reussi');
});

test('un ajout après les dés corrige le résultat, un autre choix le remplace, et l’annuler rend celui d’avant', async () => {
  const acces = await aLaGrille();
  const g = gestesDe(acces);
  const jet = await g.faire('…', citer(7));
  const nom = jet!.entrees[0]!.entree.cles![0]!;
  const un = await g.faire('…', commandeFil('jet_completer', { jet: nom, bonus: 1 }));
  assert.equal(await marqueCrocheter(acces), 'reussi');
  const autre = await g.faire('…', { ...commandeFil('jet_completer', { jet: nom, bonus: -1 }), remplace: un!.entrees[0]!.entree.id });
  assert.equal(await marqueCrocheter(acces), 'rate');
  // Taken back, the second choice gives the first one back, and its result.
  await acces.commander([annuler(autre!.entrees[0]!.entree.id)]);
  assert.equal(await marqueCrocheter(acces), 'reussi');
});

test('changer le total d’un jet déjà inscrit change le résultat de l’épreuve, dans les deux sens, et l’annuler rend celui d’avant', async () => {
  const acces = await aLaGrille();
  const g = gestesDe(acces);
  assert.equal(await dernierJetDeFacon(acces, CROCHETER), null);
  assert.doesNotMatch(await rendre('notes', acces), /Changer le total/);
  for (const [avant, apres, lance] of [[7, 12, 'table'], [12, 3, 'table'], [undefined, 2, 'app'], [undefined, 15, 'app']] as const) {
    const jet = (await g.faire('…', citer(avant, lance)))!.entrees[0]!.entree;
    const dit = await marqueCrocheter(acces);
    assert.match(await rendre('notes', acces), />Changer le total</);
    const trouve = await dernierJetDeFacon(acces, CROCHETER);
    assert.deepEqual(trouve, { nom: jet.cles![0], sujet: DORIAN }, 'le dernier jet de cette façon');
    const change = (await g.faire('…', commandeFil('jet_completer', { jet: trouve!.nom, total: apres })))!.entrees[0]!.entree;
    assert.equal(await marqueCrocheter(acces), apres >= 8 ? 'reussi' : 'rate');
    await acces.commander([annuler(change.id)]);
    assert.equal(await marqueCrocheter(acces), dit);
  }
  assert.match((await acces.lireJournal({ sorte: 'table/fil:jet_completer' })).lignes.at(-1)!.phrase, /^Total du jet changé : 15/);
  // A roll that still waits for its total gave no result: the one before is the one that did.
  const dernier = await dernierJetDeFacon(acces, CROCHETER);
  await g.faire('…', citer());
  assert.deepEqual(await dernierJetDeFacon(acces, CROCHETER), dernier);
});

test('annuler le résultat laisse le jet au journal ; annuler le jet reprend les deux ; un nouveau jet remplace le résultat', async () => {
  const acces = await aLaGrille();
  const g = gestesDe(acces);
  const lancerJet = async (total: number) => (await g.faire('…', citer(total)))!.entrees[0]!.entree.id;
  const marques = async () => (await neuves(acces, 'table/fil:marque')).map((l) => l.entree);

  await lancerJet(7);
  await acces.commander([annuler((await marques()).at(-1)!.id)]);
  assert.equal(await marqueCrocheter(acces), null);
  assert.equal((await phrases(acces, 'table/fil:jet_cite')).length, 1);
  // Its result taken back first, the roll is taken back too.
  await acces.commander([annuler((await neuves(acces, 'table/fil:jet_cite')).at(-1)!.entree.id)]);
  assert.equal((await phrases(acces, 'table/fil:jet_cite')).length, 0);

  const rate = await lancerJet(5);
  const reussi = await lancerJet(12);
  assert.equal(await marqueCrocheter(acces), 'reussi');
  await acces.commander([annuler(reussi)]);
  assert.equal(await marqueCrocheter(acces), 'rate');
  await acces.commander([annuler(rate)]);
  assert.equal(await marqueCrocheter(acces), null);

  // Two rolls that say the same: taking the first one back leaves what the second one says.
  const premier = await lancerJet(3);
  await lancerJet(4);
  await acces.commander([annuler(premier)]);
  assert.equal(await marqueCrocheter(acces), 'rate');
});

test('un jet cité dans le texte ne vient d’aucune façon : il ne marque rien', async () => {
  const acces = await aLaGrille();
  const g = gestesDe(acces);
  const r = await g.faire('…', commandeFil('jet_cite', { jet: { cle: 'reparation', seuil: 8, libelle: 'Réparation' }, sujet: DORIAN, lance: 'table', total: 11 }));
  await g.faire('…', commandeFil('jet_completer', { jet: r!.entrees[0]!.entree.cles![0]!, bonus: 1 }));
  assert.deepEqual(await phrases(acces, 'table/fil:marque'), []);
});

test('le rappel d’un seuil atteint, et du suivant ; le dernier est une menace', async () => {
  const { acces, p } = await auQuai();
  const g = gestesDe(acces);
  assert.deepEqual(M.seuilsAtteints(p, await agirFil(acces), scene(p, 'quai')), []);
  await g.faire('…', commandeFil('compteur', { sur: 'mefiance', valeur: 4 }));
  assert.match(mots(await rendre('notes', acces)), /Méfiance du quai 4 : On vous observe\. À 6 : Le quai est bouclé\./);
  await g.faire('…', commandeFil('compteur', { sur: 'mefiance', valeur: 6 }));
  assert.match(await rendre('notes', acces), /ts-encadre-forte/);
});

test('une trouvaille se rend : la dernière entrée qui la donnait est annulée', async () => {
  const { acces } = await auQuai();
  const g = gestesDe(acces);
  await g.faire('…', commandeFil('trouvaille', { trouvaille: 'badge-d-acces', par: null }));
  assert.match(await rendre('notes', acces), /aria-pressed="true"><span class="ts-mots"><span>Badge d’accès<\/span><small>trouvé/);
  await g.rendreTrouvaille('badge-d-acces', 'Badge d’accès');
  assert.deepEqual((await agirFil(acces)).trouvailles, {});
  // Nothing gave it since: it is said, nothing is written.
  const { version } = await acces.lireFil();
  await g.rendreTrouvaille('journal-du-relais', 'Journal du relais');
  assert.equal(memoireDe(acces).lire().avis!.echec, true);
  assert.equal((await acces.lireFil()).version, version);
});

test('tablette montrable : ni la moitié du MJ, ni une touche, ni un nom de lieu ne sont rendus ; une image, seulement si elle est à l’écran', async () => {
  const { acces } = await auQuai();
  allerA(memoireDe(acces), { scene: 'quai', lieu: 'les-entrepots', poste: null }, 'quai');
  const html = await rendre('notes', acces, { montrable: true });
  assert.equal(mots(html), 'Derrière la grille, des rangées de caisses scellées. Une grille à barreaux, verrou magnétique.');
  assert.doesNotMatch(html, /<button|<h[1-6]|alt="[^"]|Pour toi|Badge|Crocheter|entrepôts/);
  assert.equal([...html.matchAll(/<img /g)].length, 1);
  await acces.commander([commandeFil('masquer', {})]);
  assert.doesNotMatch(await rendre('notes', acces, { montrable: true }), /<img /);
  assert.equal(await rendre('barre', acces, { montrable: true }), '');
});

test('une scène sans rien d’écrit le dit ; une scène sans découpe montre son texte entier, touches vivantes', async () => {
  const paquet = structuredClone(S.paquet);
  paquet.elements = paquet.elements.filter((e) => e.section !== 'le-quai-9' && e.section !== null);
  paquet.scenes.find((s) => s.cle === 'relais')!.html = '<p> </p>';
  paquet.elements = paquet.elements.filter((e) => e.section !== 'le-relais-kestrel');
  const acces = accesJoue(paquet, S.bail);
  await acces.commander([lancer('quai', 'rien')]);
  assert.match(await rendre('notes', acces), /ts-note-texte.*data-lien="jet" data-cle="reparation"/);
  await acces.commander([lancer('relais', 'rien')]);
  assert.match(mots(await rendre('notes', acces)), /Pas de note pour cette scène\./);
});

test('chercher : sans accent ni casse, dès deux lettres, la scène en cours d’abord ; les mots des éléments aussi', async () => {
  const { p } = await auQuai();
  assert.deepEqual(M.chercher(p, 'e', 'quai'), []);
  const relais = M.chercher(p, 'RELAIS', 'relais');
  assert.equal(relais[0]!.scene.cle, 'relais');
  assert.ok(new Set(relais.map((x) => x.scene.cle)).size === 3);
  const [diode] = M.chercher(p, 'diode', 'quai');
  assert.deepEqual([diode!.adresse, diode!.mot], [{ scene: 'quai', lieu: 'les-entrepots', poste: 'grille-des-entrepots' }, 'diode']);
  assert.equal(M.chercher(p, 'metal froid', 'quai')[0]!.mot, 'métal froid');
  assert.deepEqual(M.chercher(p, 'declencher-l', 'quai'), [], 'a key is not a word');
});

test('une touche qui rebondit n’envoie qu’une fois ; sans écriture possible, le refus est dit dans la langue du MJ', async () => {
  const { acces } = await auQuai();
  let envois = 0;
  const lent = { ...acces, commander: async (c: readonly CommandeEnvoyee[]): Promise<ResultatCommandes> => { envois += 1; return acces.commander(c); } } as AccesSeance;
  const g = gestesDe(lent);
  const [un, deux] = await Promise.all([g.faireUneFois('…', lancer('relais')), g.faireUneFois('…', lancer('relais'))]);
  assert.deepEqual([envois, un !== null, deux], [1, true, null]);
  const { direEchec } = (await vite.ssrLoadModule('./gestes.ts')) as typeof import('./gestes');
  const { ErreurAcces } = (await vite.ssrLoadModule('../donnees/port.ts')) as typeof import('../donnees/port');
  assert.equal(direEchec(new ErreurAcces('refuse', 'x', { code: 'x', raison: 'Le duel n’est pas fini.' })), 'Le duel n’est pas fini.');
  for (const code of ['seance_perimee', 'seance_emportee', 'partie_verrouillee', 'indisponible', 'invalide', 'introuvable'] as const) assert.doesNotMatch(direEchec(new ErreurAcces(code)), /_|undefined/);
});

test('feuille : aucune couleur écrite, aucun texte sous 14 px, chaque jeton lu existe', () => {
  const css = readFileSync(new URL('./notes.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const connus = readFileSync(new URL('../ui/palette.css', import.meta.url), 'utf8') + readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|color-mix\(|gradient\(|opacity/i);
  for (const [, jeton] of css.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(jeton === '--ts-colonnes' || connus.includes(`${jeton}:`), jeton);
  for (const [, taille] of css.matchAll(/var\(--t-(\d+)\)/g)) assert.ok(Number(taille) >= 14, taille);
});
