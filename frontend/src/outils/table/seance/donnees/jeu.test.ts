// The game of a package: the rules, the view and the words the engine of the page is handed, made from the package alone.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import { ILSE, PLAN, outilEssai, partieFil, preparationEssai } from '../../../../../../src/outils/table/seance/exemples/monde-fil';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { schemaVueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { OutilSeance, ReglesOutil } from '../modules';
import { depotMemoire } from './depot-memoire';
import { BAIL_COMMUN, paquetCommun } from './essai-commun';
import { monterJeu } from './jeu';
import { accesMoteur } from './moteur';
import type { Changement } from './port';

const lue = <T extends { rang: number }>(l: T) => { assert.ok(!('illisible' in l)); return l as T & { phrase: string; entree: { sorte: string } }; };

/** The invented tool as a tool registers on the page: its pure rules behind a lazy import, its context made from its share. */
function outilDePage(): { outil: OutilSeance; demandes: () => number } {
  let demandes = 0;
  const o = outilEssai();
  // The hero of the invented world says nothing of its gestures: here it words the one this test plays.
  const modules = (o.modules as ModuleSeance[]).map((m): ModuleSeance => (m.cle !== 'essai/heros' ? m : {
    ...m,
    decider: (l, c, h) => {
      const r = m.decider(l, c, h);
      return 'entrees' in r ? { ...r, entrees: r.entrees.map((e) => ({ ...e, dit: { modele: 'essai.heros.vie', donnees: {} } })) } : r;
    },
    dire: (dit) => (dit.modele === 'essai.heros.vie' ? 'Un héros est blessé.' : dit.modele),
  }));
  const regles: ReglesOutil = {
    modules: () => modules,
    mesures: [{ nom: 'essai.perdus', libelle: 'Perdus', unite: '' }],
    genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', libelle: 'Héros', joueurs: true }, { genre: 'essai/figurant', module: 'essai/figurant', libelle: 'Figurant' }],
    jets: o.jets!, genresEffet: [...o.genresEffet!], vues: o.vues!,
    contexte: (part) => ({ nom: 'essai', part }),
  };
  return { outil: { outil: 'essai/outil', modules: {}, regles: async () => { demandes += 1; return regles; } }, demandes: () => demandes };
}

/** A session of the invented world, open with its four characters, taken away with the preparation of the example. */
function paquetEssai(contributions: Paquet['contributions']): Paquet {
  return {
    ...paquetCommun(partieFil().seance), elements: preparationEssai().elements as Paquet['elements'],
    scenes: S.paquet.scenes, artefacts: S.paquet.artefacts, fichiers: S.paquet.fichiers, medias: S.paquet.medias, contributions,
  };
}

test('un outil est pris quand le paquet porte sa part et qu’il a inscrit ses règles ; son contexte vient de cette part', async () => {
  const { outil, demandes } = outilDePage();
  const jeu = await monterJeu(paquetEssai({ 'essai/outil': { catalogue: 3 } }), [outil]);
  assert.deepEqual([...jeu.regles.modules.keys()].sort(), ['essai/duel', 'essai/figurant', 'essai/heros', 'table/fil']);
  assert.deepEqual(jeu.regles.systeme('essai/heros'), { nom: 'essai', part: { catalogue: 3 } });
  assert.equal(jeu.regles.genres.get('essai/heros'), 'essai/heros');
  assert.deepEqual([...jeu.regles.mesures.get('essai/heros')!], ['essai.perdus']);
  assert.equal(demandes(), 1);

  // Without its share in the package, its rules are not even requested; without rules, it brings nothing.
  const sansPart = await monterJeu(paquetEssai({}), [outil]);
  assert.deepEqual([...sansPart.regles.modules.keys()], ['table/fil']);
  assert.equal(demandes(), 1);
  const sansRegles = await monterJeu(paquetEssai({ 'essai/outil': {} }), [{ outil: 'essai/outil', modules: {} }]);
  assert.deepEqual([...sansRegles.regles.modules.keys()], ['table/fil']);
});

test('la page joue sur ce jeu : un geste d’un module de l’outil, une image montrée dont le fichier vient du paquet, les phrases du journal', async () => {
  const { outil } = outilDePage();
  const paquet = paquetEssai({ 'essai/outil': {} });
  const depot = depotMemoire({ univers: 7, paquet, bail: BAIL_COMMUN });
  const acces = accesMoteur({ depot, monter: (p) => monterJeu(p, [outil]) });

  const blessure = await acces.commander([{ sorte: 'essai/heros:vie', forme: 1, donnees: { delta: -2 }, espace: `entite:${ILSE}` }]);
  assert.deepEqual(blessure.entrees.map((e) => e.entree.sorte), ['essai/heros:vie']);
  assert.equal(((await acces.lireEtats([`entite:${ILSE}`]))[`entite:${ILSE}`]!.etat as { vie: number }).vie, 8);

  const image = paquet.scenes[0]!.fichiers[0]!;
  await acces.commander([{ sorte: 'table/fil:montrer', forme: 1, donnees: { vue: { genre: 'image', image: image.cle } } }]);
  const { vue } = await acces.lireVue();
  assert.ok(schemaVueTable.safeParse(vue).success);
  assert.equal(vue.vue.genre, 'image');
  const jeton = (vue.vue as { media: string }).media;
  assert.notEqual(jeton, image.media, 'the view names a token, never the print of the file');
  assert.equal(acces.adresseMediaVue(jeton), depot.adresseMedia(image.media!));

  // The words of the journal: those of the thread and of the core, and those the module of the tool says itself.
  const { lignes } = await acces.lireJournal();
  const phrases = Object.fromEntries(lignes.map((l) => [lue(l).entree.sorte, lue(l).phrase]));
  assert.match(phrases['table/socle:ouvrir']!, /^La séance est ouverte/);
  assert.match(phrases['table/fil:montrer']!, /montré/);
  assert.equal(phrases['essai/heros:vie'], 'Un héros est blessé.');
});

test('le dessin d’un outil suit le MJ en direct dans l’app : les joueurs reçoivent sa part publique, et rien n’est rangé', async () => {
  const { outil } = outilDePage();
  const depot = depotMemoire({ univers: 7, paquet: paquetEssai({ 'essai/outil': {} }), bail: BAIL_COMMUN });
  const acces = accesMoteur({ depot, monter: (p) => monterJeu(p, [outil]) });
  const changements: Changement[] = [];
  acces.suivre((c) => changements.push(c));
  const recue = () => { const v = depot.montree()!.vue.vue; return v.genre === 'outil' ? v.donnees : v.genre; };
  await acces.montrerEnDirect(PLAN, { lieu: 'pont' });
  assert.deepEqual(changements, [], 'nothing of it is on the screen');

  await acces.commander([{ sorte: 'table/fil:montrer', forme: 1, donnees: { vue: { genre: 'outil', module: PLAN, reglages: { lieu: 'cale' } } } }]);
  assert.deepEqual(recue(), { lieu: 'cale' });
  const ranges = [depot.aRemonter().length, JSON.stringify(await acces.lireEtats())];
  changements.length = 0;
  await acces.montrerEnDirect(PLAN, { lieu: 'soute', note: 'la trappe' });
  assert.deepEqual(recue(), { lieu: 'soute' });
  assert.ok(!JSON.stringify(depot.montree()).includes('trappe'));
  assert.deepEqual((await acces.lireVue()).vue, depot.montree()!.vue);
  assert.deepEqual(changements, [{ versions: {}, seance: false, preparation: false, vue: true }]);
  assert.deepEqual([depot.aRemonter().length, JSON.stringify(await acces.lireEtats())], ranges);
  await acces.commander([{ sorte: 'table/fil:masquer', forme: 1, donnees: {} }]);
  assert.equal(recue(), 'rien');
});

test('la page inscrit les règles du système : la séance d’exemple a tous ses modules', async () => {
  const jeu = await monterJeu(S.paquet);
  assert.deepEqual([...jeu.regles.modules.keys()].sort(), ['swn/course', 'swn/espace', 'swn/pj', 'swn/pnj', 'swn/sol', 'swn/vaisseau', 'table/fil']);
});

test('la séance d’exemple se lit sans les règles du système : ce que le paquet nomme par clé a son fichier, portraits compris', async () => {
  const jeu = await monterJeu(S.paquet, []);
  assert.deepEqual([...jeu.regles.modules.keys()], ['table/fil']);
  const depot = depotMemoire({ univers: S.univers, paquet: S.paquet, bail: S.bail });
  const acces = accesMoteur({ depot, monter: (p) => monterJeu(p, []) });
  assert.equal((await acces.lireSeance()).entete.cle, S.paquet.seance.cle);
  assert.ok(schemaVueTable.safeParse((await acces.lireVue()).vue).success);

  // A file no scene lists is found by its key since the package names its files.
  const horsScene = S.paquet.fichiers.find((f) => !S.paquet.scenes.some((s) => s.fichiers.some((x) => x.cle === f.cle)))!;
  await acces.commander([{ sorte: 'table/fil:montrer', forme: 1, donnees: { vue: { genre: 'image', image: horsScene.cle } } }]);
  const { vue } = await acces.lireVue();
  assert.equal(acces.adresseMediaVue((vue.vue as { media: string }).media), depot.adresseMedia(horsScene.media));
  // The journal of the evening reads to its end: a line of a module nobody registered is shown by its kind.
  const { lignes } = await acces.lireJournal();
  assert.ok(lignes.length > 0);
  for (const l of lignes) assert.equal(typeof lue(l).phrase, 'string');
});
