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
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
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

/**
 * The entries one gesture wrote: the mother the command became, and what the core or the module wrote with it, at the same hour. A
 * gesture that names its cause in the one before it is the next command, not a daughter.
 */
function gestes(lots: readonly CommandeEnvoyee[][], lignes: readonly Ligne[]): { commandes: CommandeEnvoyee[]; lignes: Ligne[] }[] {
  let i = 0;
  return lots.map((commandes, n) => {
    const debut = i;
    i += 1;
    while (i < lignes.length && lignes[i]!.entree.cause === lignes[debut]!.entree.id && lignes[i]!.entree.le === lignes[debut]!.entree.le && lignes[i]!.entree.sorte !== lots[n + 1]?.[0]!.sorte) i += 1;
    assert.equal(lignes[debut]!.entree.sorte, commandes[0]!.sorte);
    return { commandes, lignes: lignes.slice(debut, i) };
  });
}

/** The world that replays: `suivant` says which gesture is about to be played. */
function rejeu() {
  let courant: Ligne[] = [];
  let noms: string[] = [];
  const chance: Hasard = {
    reel: () => { const d = des.shift(); if (!d) throw new Error('The gesture asks for a die the example did not write.'); return (d.valeur - 0.5) / d.faces; },
    cle: () => { const nom = noms.shift(); if (!nom) throw new Error('The gesture asks for a name the example did not write.'); return nom; },
  };
  let des: { faces: number; valeur: number }[] = [];
  const decider = (_l: Pick<Lecture, 'etat'>, hasard: Hasard, imposes: Readonly<Record<string, string | undefined>> = {}): { entrees: EntreeDecidee[] } | { refus: Refus } => ({
    entrees: courant.map(({ entree, public: part }) => {
      const { v: _v, id: _id, le: _le, acteur: _acteur, vues: _vues, cause, cles, ou, ...reste } = entree;
      for (const _ of (entree.jets ?? []).flatMap((j) => j.des ?? [])) hasard.reel();
      for (const _ of cles ?? []) hasard.cle();
      return {
        // The core names the mother of a daughter: a module never does.
        ...reste, ...(cause === undefined || cause === courant[0]!.entree.id ? {} : { cause }), annulable: (imposes[entree.sorte.split(':')[1]!] ?? entree.annulable) as Entree['annulable'],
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
      .map((e) => (entree.sorte === 'table/socle:episode_creer' ? { chemin: e.chemin, g: e.g, par: 'episode' as const } : auteur === 'table/socle' ? { chemin: e.chemin, g: e.g, mj: true as const } : { chemin: e.chemin, g: e.g, par: role(auteur) }));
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
      const reglages = mere!.entree.ecarts.slice(2);
      return {
        etat: etat!.apres, ...(reglages.length > 0 ? { ecarts: reglages } : {}), titre: (ligne!.apres as { titre: string }).titre,
        // Those the episode takes in without giving them birth: the names of its row that no daughter bears.
        deja: Object.keys((ligne!.apres as { alias: Record<string, string> }).alias).filter((cle) => !filles.some((f) => f.entree.donnees.cle === cle)),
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
      noms = lignes.flatMap((l) => [...(l.entree.cles ?? []), ...(l.public ? [l.public.ref] : [])]);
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
test('la séance d’exemple se joue en mémoire de bout en bout : la soirée du site, puis les gestes de l’appareil', async () => {
  // The evening, from a session where nothing was played, under the pen of the site so that the entries bear their names.
  const vide: Paquet = { ...S.paquet, etats: {}, journal: { dernier_rang: 0, entrees: [] } };
  const soiree = jouerSur(vide, { ...S.bail, bail: 'srv', depuis_rang: 0 });
  for (const g of gestes(S.commandes, EN_LIGNE)) await soiree.jouer(g);
  const etats = await soiree.acces.lireEtats();
  assert.deepEqual(Object.keys(etats).sort(), Object.keys(S.paquet.etats).sort());
  for (const [espace, attendu] of Object.entries(S.paquet.etats)) {
    const lu = etats[espace]!;
    assert.deepEqual({ module: lu.module, version: lu.version, etat: lu.etat }, { module: attendu.module, version: attendu.version, etat: attendu.etat }, espace);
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
  assert.deepEqual([p.scenes, p.elements, p.reserve, p.manques], [S.paquet.scenes, S.paquet.elements, S.paquet.reserve, S.paquet.manques]);
  const media = (cle: string) => S.paquet.fichiers.find((f) => f.cle === cle)!.media;
  assert.deepEqual(p.participants, S.paquet.participants.map((x) => ({ ...x, portrait: x.cle.endsWith('.gardes') ? null : media(`portrait-${x.cle.split('.')[1]!}`) })), 'chacun son portrait, l’escouade sans');
  assert.deepEqual(p.fiches, { 'osric-tallow': { portrait: media('portrait-osric-tallow') } }, 'le portrait d’une fiche citée ; son nom n’est pas dans le paquet');
  // A package made before `portraits` still reads: everyone without a picture.
  const { portraits: _p, ...ancien } = S.paquet;
  const avant = await jouerSur(ancien, S.bail).acces.lirePreparation();
  assert.deepEqual([avant.participants.every((x) => x.portrait === null), avant.fiches], [true, {}]);
  assert.deepEqual(p.artefacts.map((a) => Object.keys(a)), [['cle', 'manifeste', 'contenu']]);
  const [affichage] = S.paquet.artefacts;
  assert.equal(acces.adresseArtefact(affichage!.cle, 'images/fond clair.png'), `/_app/artefacts/${affichage!.media}/images/fond%20clair.png`);
  assert.equal(acces.adresseMedia(S.paquet.medias[0]!.sha256), `/_app/medias/${S.paquet.medias[0]!.sha256}`);
  assert.equal((await acces.lireFil()).module, 'table/fil');
});
