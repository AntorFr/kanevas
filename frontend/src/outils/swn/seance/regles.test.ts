// The rules of the game system as the page registers them: the same as the server's, member by member; and a roll cited in the
// notes played with no server, on the example session made complete (`entites/essai-entites.ts`: every name and figure invented).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { swnSeance } from '../../../../../src/outils/swn/seance/index';
import { reglesSwn } from './regles';

const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const charger = async <T>(chemin: string): Promise<T> => (await vite.ssrLoadModule(chemin)) as T;
const { lireCandidatsJet } = await charger<typeof import('./candidats')>('./candidats.ts');
const { CONTEXTE_ESSAI, accesEssai } = await charger<typeof import('./entites/essai-entites')>('./entites/essai-entites.ts');

const [ILSE, DORIAN, MINA, TEO, COLIBRI] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pj.teo-brandt', 'vaisseau.le-colibri'] as const;
const fil = (nom: string, donnees: Record<string, unknown>) => ({ sorte: `table/fil:${nom}`, forme: 1, donnees });
const lireCatalogue = async () => CONTEXTE_ESSAI;

test('les règles de la page sont celles du serveur, membre à membre', () => {
  const serveur = swnSeance.seance!;
  // The very same objects: a module written twice would play two games.
  const [ici, la] = [reglesSwn.modules(), serveur.modules()];
  assert.deepEqual(ici.map((m) => m.cle), la.map((m) => m.cle));
  ici.forEach((m, i) => assert.equal(m, la[i], m.cle));
  assert.deepEqual(reglesSwn.mesures, serveur.mesures);
  assert.deepEqual(reglesSwn.genresParticipant, serveur.genresParticipant);
  for (const genre of ['swn/pj', 'swn/pnj', 'swn/vaisseau']) for (const etat of [undefined, { camp: 'joueurs' }, { camp: 'adverse' }, { camp: 'neutre' }]) {
    const p = { cle: 'x', genre, etat };
    assert.equal(reglesSwn.joueurs!(p), serveur.joueurs!(p));
  }
  // What the server brings that the page does not know would be missing without a word when it plays alone.
  assert.deepEqual([serveur.genresEffet, reglesSwn.genresEffet], [undefined, undefined]);
  assert.equal(reglesSwn.jets, serveur.jets);
  // The same drawings on the players' screen, published by the same schemas.
  const vues = (l: readonly { module: string; reglages: unknown; donnees: unknown }[] | undefined) => (l ?? []).map((v) => [v.module, v.reglages, v.donnees]);
  assert.deepEqual(vues(reglesSwn.vues), vues(serveur.vues));
  const part = { catalogue: 1 };
  assert.equal(reglesSwn.contexte(part), serveur.contexte(part));
});

test('hors ligne, un jet cité se joue avec les vraies règles : qui peut, les dés, l’attribut choisi avant', async () => {
  const acces = accesEssai(S.paquet, S.bail);
  const { candidats, sans_fiche } = await lireCandidatsJet(acces, 'negoce', lireCatalogue);
  assert.deepEqual([candidats.map((c) => [c.participant, c.bonus]), sans_fiche], [[[TEO, 1], [ILSE, 0], [DORIAN, -1], [MINA, -1]], []]);

  const jet = { cle: 'negoce', seuil: 9, libelle: 'Négoce' };
  const r = await acces.commander([fil('jet_cite', { jet, sujet: TEO, lance: 'app' })]);
  const { entree } = r.entrees[0]!;
  assert.deepEqual([entree.jets![0]!.bonus, entree.jets![0]!.source, entree.jets![0]!.seuil], [1, 'app', 9]);
  const int = candidats[0]!.attributs.find((a) => a.id === 'INT')!;
  const avec = (await acces.commander([fil('jet_cite', { jet, sujet: TEO, lance: 'app', choix: { attribut: int.id } })])).entrees[0]!.entree.jets![0]!;
  assert.deepEqual([avec.bonus, avec.total], [1 + int.mod, avec.des!.reduce((s, d) => s + (d.garde ? d.valeur : 0), 1 + int.mod)]);

  // A ship never rolls, and a skill the loaded catalogue does not have is refused in words.
  await assert.rejects(acces.commander([fil('jet_cite', { jet, sujet: COLIBRI, lance: 'app' })]), { code: 'refuse' });
  await assert.rejects(acces.commander([fil('jet_cite', { jet: { cle: 'pilotage', seuil: 9 }, sujet: TEO, lance: 'app' })]), { code: 'refuse' });
  assert.deepEqual(await lireCandidatsJet(acces, 'pilotage', lireCatalogue), { candidats: [], sans_fiche: [] });
});

test('avec les règles de la page, le journal de la séance d’exemple se lit en phrases et aucun état n’est en alerte', async () => {
  const acces = accesEssai(S.paquet, S.bail);
  const { lignes } = await acces.lireJournal();
  assert.ok(lignes.length > 0);
  for (const l of lignes) assert.ok(!('illisible' in l) && l.phrase !== l.entree.sorte, 'illisible' in l ? 'unreadable' : l.entree.sorte);
  const etats = await acces.lireEtats();
  for (const [espace, d] of Object.entries(etats)) assert.equal(d.alerte ?? null, null, espace);
});
