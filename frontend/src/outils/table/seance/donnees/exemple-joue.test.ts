// The example session (`SEANCE_EXEMPLE`) played by the page on the store in memory, from its opening to the four gestures of the
// device: the whole evening goes through the engine, the store and the core.
//
// The modules of the game system are written by other hands: here each one REPLAYS what the example wrote for the gesture (its
// deltas, its rolls, its measures, its public part). So what is tried is everything that is not a rule: the guards of the core on
// each entry, the names and the dice counted, the fold, the filing, the reading back, the journal.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import type { CommandeEnvoyee, EntreeDecidee, Hasard, Lecture, ModuleSeance, Refus } from '../../../../../../src/outils/table/seance/contrat';
import { ANNULABLES_IMPOSES, schemaPartLue, type Entree, type PartPublique } from '../../../../../../src/outils/table/seance/entree';
import { assemblerRegles, type Regles } from '../../../../../../src/outils/table/seance/frontiere';
import { hasardSeme } from '../../../../../../src/outils/table/seance/monde-noyau';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { VUE_ATTENTE } from './depot';
import { depotMemoire, type DepotMemoire } from './depot-memoire';
import { accesMoteur } from './moteur';
import type { AccesSeance } from './port';

type Ligne = { rang: number; entree: Entree; public: PartPublique | null };
const EN_LIGNE = S.paquet.journal.entrees as Ligne[];
const SUR_APPAREIL = S.suite.gestes.flatMap((g) => g.lignes) as Ligne[];
const TOUT = [...EN_LIGNE, ...SUR_APPAREIL];
const lue = (l: LigneJournal) => { assert.ok(!('illisible' in l)); return l; };

/** The entries one gesture wrote: the mother the command became, and what the core or the module wrote with it. */
function gestes(lots: readonly CommandeEnvoyee[][], lignes: readonly Ligne[]): { commandes: CommandeEnvoyee[]; lignes: Ligne[] }[] {
  let i = 0;
  return lots.map((commandes) => {
    const debut = i;
    i += 1;
    while (i < lignes.length && lignes[i]!.entree.cause === lignes[debut]!.entree.id && lignes[i]!.entree.sorte === 'table/socle:participant_ajouter') i += 1;
    assert.equal(lignes[debut]!.entree.sorte, commandes[0]!.sorte);
    return { commandes, lignes: lignes.slice(debut, i) };
  });
}

/**
 * The deltas as the core folds them: a value goes into an object that is there. The example sometimes writes straight under a key
 * nothing laid yet (`/marques/<sheet>/<mark>`); the delta is then laid one level higher, with what it holds.
 */
function pliables(ecarts: Entree['ecarts'], etat: (espace: string) => unknown): Entree['ecarts'] {
  const poses = new Set<string>();
  return ecarts.map((e) => {
    if (e.g !== 'valeur' || e.apres === undefined) return e;
    const segments = e.chemin.split('/').slice(1);
    let ici = etat(e.espace);
    for (let i = 0; i < segments.length - 1; i += 1) {
      ici = (ici as Record<string, unknown> | undefined)?.[segments[i]!];
      const chemin = `/${segments.slice(0, i + 1).join('/')}`;
      if (ici !== undefined || poses.has(e.espace + chemin)) continue;
      poses.add(e.espace + chemin);
      return { ...e, chemin, apres: segments.slice(i + 1).reduceRight<unknown>((v, k) => ({ [k]: v }), e.apres) };
    }
    return e;
  });
}

/** The world that replays: `suivant` says which gesture is about to be played. */
function rejeu() {
  let courant: Ligne[] = [];
  let noms: string[] = [];
  const autres = hasardSeme(9);
  const chance: Hasard = {
    reel: () => { const d = des.shift(); if (!d) throw new Error('The gesture asks for a die the example did not write.'); return (d.valeur - 0.5) / d.faces; },
    cle: () => noms.shift() ?? autres.cle(),
  };
  let des: { faces: number; valeur: number }[] = [];
  const decider = (l: Pick<Lecture, 'etat'>, hasard: Hasard, imposes: Readonly<Record<string, string | undefined>> = {}): { entrees: EntreeDecidee[] } | { refus: Refus } => ({
    entrees: courant.map(({ entree, public: part }) => {
      const { v: _v, id: _id, le: _le, acteur: _acteur, vues: _vues, cles, ou, ...reste } = entree;
      for (const _ of (entree.jets ?? []).flatMap((j) => j.des ?? [])) hasard.reel();
      for (const _ of cles ?? []) hasard.cle();
      return {
        ...reste, ecarts: pliables(entree.ecarts, (espace) => l.etat(espace)), annulable: (imposes[entree.sorte.split(':')[1]!] ?? entree.annulable) as Entree['annulable'],
        ...(ou?.repere === undefined ? {} : { ou: { repere: ou.repere } }), ...(part && 'table' in part ? { public: { table: part.table, ...(part.soi ? { soi: part.soi } : {}) } } : {}),
      } as EntreeDecidee;
    }),
  });

  const moduleDe = (espace: string): string => S.suite.etats[espace]!.module;
  const role = (cle: string): ModuleSeance['role'] => (cle === 'table/fil' ? 'fil' : ['swn/pj', 'swn/pnj', 'swn/vaisseau'].includes(cle) ? 'entite' : 'episode');
  const nes = new Map(TOUT.flatMap(({ entree: e }) => (e.sorte === 'table/socle:participant_ajouter' ? [[JSON.stringify(e.donnees.amorce), (e.ecarts[1] as { apres: unknown }).apres]] : [])));
  /** A module opens what the example shows another one writing. */
  const cheminsDe = (cle: string): ModuleSeance['chemins'] => TOUT.flatMap(({ entree }) => {
    const [auteur = ''] = entree.sorte.split(':');
    return entree.ecarts.filter((e) => e.chemin !== '' && moduleDe(e.espace) === cle && auteur !== cle)
      .map((e) => (auteur === 'table/socle' ? { chemin: e.chemin, g: e.g, mj: true as const } : { chemin: e.chemin, g: e.g, par: role(auteur) }));
  });
  const module = (cle: string): ModuleSeance => ({
    cle, role: role(cle), regles: 1, forme: 1, chemins: cheminsDe(cle),
    commandes: Object.fromEntries(TOUT.map((l) => l.entree.sorte.split(':')).filter(([m]) => m === cle)
      .map(([, nom]) => [nom!, { forme: 1, schema: z.looseObject({}), public: { table: schemaPartLue.nullable(), soi: schemaPartLue } }])),
    vide: (amorce) => nes.get(JSON.stringify(amorce)) ?? null,
    valider: (etat) => ({ etat }), migrer: (etat) => etat, decider: (l, _c, h) => decider(l, h), vue: () => null, dire: (d) => d.modele,
    naitre: () => {
      const [mere, ...filles] = courant;
      const [ligne, etat] = mere!.entree.ecarts as { apres: unknown }[];
      return {
        etat: etat!.apres, titre: (ligne!.apres as { titre: string }).titre, deja: [],
        participants: filles.map(({ entree: { donnees: d } }) => ({ cle: d.cle, module: d.genre, genre: d.genre, nom: d.nom, amorce: d.amorce, portee: d.portee, source: d.source }) as never),
      };
    },
  });
  const modules = S.paquet.modules.map((m) => m.cle).filter((cle) => cle !== 'table/socle' && cle !== 'table/fil');
  const regles: Regles = assemblerRegles({
    fil: module('table/fil'), socle: { decider: (l, _c, h) => decider(l, h, ANNULABLES_IMPOSES) }, element: (cle) => S.paquet.elements.find((e) => e.cle === cle),
    outils: [{
      modules: modules.map(module), genresParticipant: modules.filter((m) => role(m) === 'entite').map((m) => ({ genre: m, module: m })), systeme: null,
      mesures: [...new Set(TOUT.flatMap((l) => (l.entree.mesures ?? []).map((x) => x.nom)))].map((nom) => ({ nom })),
    }],
  });
  return {
    regles, chance, le: () => courant[0]!.entree.le,
    suivant(lignes: Ligne[]) {
      courant = lignes;
      des = lignes.flatMap((l) => (l.entree.jets ?? []).flatMap((j) => j.des ?? []));
      noms = lignes.flatMap((l, i) => {
        const siens = [...(l.entree.cles ?? []), ...(l.public ? [l.public.ref] : [])];
        // The example names the shapes of an episode alone; the core gives everyone born in it a name there.
        const manque = i === 0 && l.entree.sorte === 'table/socle:episode_creer' ? lignes.length - 1 - siens.length : 0;
        return [...siens, ...Array.from({ length: Math.max(0, manque) }, () => autres.cle())];
      });
    },
  };
}

function jouerSur(paquet: Paquet, bail: typeof S.bail): { acces: AccesSeance; depot: DepotMemoire; jouer(g: { commandes: CommandeEnvoyee[]; lignes: Ligne[] }): Promise<void> } {
  const monde = rejeu();
  const depot = depotMemoire({ univers: S.univers, paquet, bail });
  const acces = accesMoteur({ depot, hasard: monde.chance, maintenant: monde.le, monter: () => ({ regles: monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  return {
    acces, depot,
    async jouer(g) {
      monde.suivant(g.lignes);
      const r = await acces.commander(g.commandes);
      assert.deepEqual(r.entrees.map((e) => [e.rang, e.entree.id, e.entree.sorte]), g.lignes.map((l) => [l.rang, l.entree.id, l.entree.sorte]));
      assert.deepEqual(r.entrees.map((e) => e.public), g.lignes.map((l) => l.public));
    },
  };
}
/** What the example leaves out of the thread: the names, in an episode, of those the table sees by their face. */
const sansAliasEnPlus = (fil: EtatFil, exemple: EtatFil): EtatFil => ({
  ...fil, episodes: Object.fromEntries(Object.entries(fil.episodes).map(([cle, e]) => [cle, { ...e, alias: Object.fromEntries(Object.entries(e.alias).filter(([qui]) => Object.hasOwn(exemple.episodes[cle]!.alias, qui))) }])),
});

/** Replacing an entry folds again the states IT wrote, so their version moves: the example counts only what the new entry writes. */
const reprisesDe = (espace: string): number => EN_LIGNE.filter(({ entree: e }) => {
  const remplacee = EN_LIGNE.find((l) => l.entree.id === e.remplace)?.entree;
  return remplacee?.ecarts.some((x) => x.espace === espace) === true && !e.ecarts.some((x) => x.espace === espace);
}).length;

test('la séance d’exemple se joue en mémoire de bout en bout : la soirée du site, puis les gestes de l’appareil', async () => {
  // The evening, from a session where nothing was played, under the pen of the site so that the entries bear their names.
  const vide: Paquet = { ...S.paquet, etats: {}, journal: { dernier_rang: 0, entrees: [] } };
  const soiree = jouerSur(vide, { ...S.bail, bail: 'srv', depuis_rang: 0 });
  for (const g of gestes(S.commandes, EN_LIGNE)) await soiree.jouer(g);
  const etats = await soiree.acces.lireEtats();
  assert.deepEqual(Object.keys(etats).sort(), Object.keys(S.paquet.etats).sort());
  for (const [espace, attendu] of Object.entries(S.paquet.etats)) {
    const lu = etats[espace]!;
    const etat = espace === 'fil' ? sansAliasEnPlus(lu.etat as EtatFil, attendu.etat as EtatFil) : lu.etat;
    assert.deepEqual({ module: lu.module, version: lu.version, etat }, { module: attendu.module, version: attendu.version + reprisesDe(espace), etat: attendu.etat }, espace);
  }
  const { lignes } = await soiree.acces.lireJournal();
  assert.deepEqual(lignes.map((l) => [l.rang, lue(l).compte, lue(l).pourquoi]), S.lignes.map((l) => [l.rang, lue(l).compte, lue(l).pourquoi]));

  // Taken away as the example says it is, then its four gestures.
  const table = jouerSur(S.paquet, S.bail);
  for (const [i, g] of gestes(S.suite.commandes, SUR_APPAREIL).entries()) {
    await table.jouer(g);
    for (const [espace, attendu] of Object.entries(S.suite.gestes[i]!.etats)) assert.deepEqual(JSON.parse(table.depot.contenu().etats[espace]!), attendu, espace);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(table.depot.contenu().etats).map(([e, t]) => [e, JSON.parse(t)])), S.suite.etats);
  const { bail, entete, univers } = await table.acces.lireSeance();
  assert.deepEqual({ bail, entete, univers }, { bail: { ...S.bail, dernier_n: 4 }, entete: S.paquet.seance, univers: S.univers });
  assert.deepEqual(table.depot.aRemonter().map((e) => e.n), [1, 2, 3, 4]);
});

test('la préparation du paquet se lit telle quelle : scènes, sons, éléments, affichages, manques', async () => {
  const { acces } = jouerSur(S.paquet, S.bail);
  const p = await acces.lirePreparation();
  assert.deepEqual([p.scenes, p.elements, p.participants, p.reserve, p.manques], [S.paquet.scenes, S.paquet.elements, S.paquet.participants, S.paquet.reserve, S.paquet.manques]);
  assert.deepEqual(p.artefacts.map((a) => Object.keys(a)), [['cle', 'manifeste', 'contenu']]);
  const [affichage] = S.paquet.artefacts;
  assert.equal(acces.adresseArtefact(affichage!.cle, 'images/fond clair.png'), `/_app/artefacts/${affichage!.media}/images/fond%20clair.png`);
  assert.equal(acces.adresseMedia(S.paquet.medias[0]!.sha256), `/_app/medias/${S.paquet.medias[0]!.sha256}`);
  assert.equal((await acces.lireFil()).module, 'table/fil');
});
