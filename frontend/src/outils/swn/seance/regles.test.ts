// The rules of the game system as the page registers them: the same as the server's, member by member; and a roll cited in the
// notes played with no server, on the example session made complete (`entites/essai-entites.ts`: every name and figure invented).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { swnSeance } from '../../../../../src/outils/swn/seance/index';
import type { Bail } from '../../../../../src/outils/table/seance/paquet';
import type { AccesSeance } from '../../table/seance/donnees/port';

const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
test.after(() => vite.close());
const charger = async <T>(chemin: string): Promise<T> => (await vite.ssrLoadModule(chemin)) as T;
const { reglesSwn } = await charger<typeof import('./regles')>('./regles.ts');
const { lireCandidatsJet } = await charger<typeof import('./candidats')>('./candidats.ts');
const { CONTEXTE_ESSAI, paquetEssai } = await charger<typeof import('./entites/essai-entites')>('./entites/essai-entites.ts');
const { depotMemoire } = await charger<typeof import('../../table/seance/donnees/depot-memoire')>('../../table/seance/donnees/depot-memoire.ts');
const { monterJeu } = await charger<typeof import('../../table/seance/donnees/jeu')>('../../table/seance/donnees/jeu.ts');
const { accesMoteur } = await charger<typeof import('../../table/seance/donnees/moteur')>('../../table/seance/donnees/moteur.ts');

const [ILSE, DORIAN, MINA, TEO, COLIBRI] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pj.teo-brandt', 'vaisseau.le-colibri'] as const;
/** The access of the page on the complete package, with the rules the page registers. */
const ouvrir = (bail: Bail = S.bail): AccesSeance => accesMoteur({
  depot: depotMemoire({ univers: 1, paquet: paquetEssai(S.paquet), bail }),
  monter: (p) => monterJeu(p, [{ outil: 'swn/seance', modules: {}, regles: async () => reglesSwn }]),
});
const fil = (nom: string, donnees: Record<string, unknown>) => ({ sorte: `table/fil:${nom}`, forme: 1, donnees });
const lireCatalogue = async () => CONTEXTE_ESSAI;

test('les règles de la page sont celles du serveur, membre à membre', () => {
  const serveur = swnSeance.seance!;
  // The page has its own load of the same files: the modules are compared by what they say of themselves.
  const deModule = (m: ReturnType<typeof reglesSwn.modules>[number]) => ({ cle: m.cle, role: m.role, regles: m.regles, forme: m.forme, commandes: Object.keys(m.commandes), chemins: m.chemins });
  assert.deepEqual(reglesSwn.modules().map(deModule), serveur.modules().map(deModule));
  assert.deepEqual(reglesSwn.mesures, serveur.mesures);
  assert.deepEqual(reglesSwn.genresParticipant, serveur.genresParticipant);
  for (const genre of ['swn/pj', 'swn/pnj', 'swn/vaisseau']) for (const etat of [undefined, { camp: 'joueurs' }, { camp: 'adverse' }, { camp: 'neutre' }]) {
    const p = { cle: 'x', genre, etat };
    assert.equal(reglesSwn.joueurs!(p), serveur.joueurs!(p));
  }
  // What the server brings that the page does not know would be missing without a word when it plays alone.
  assert.deepEqual([serveur.genresEffet, reglesSwn.genresEffet], [undefined, undefined]);
  const part = { catalogue: 1 };
  assert.equal(reglesSwn.contexte(part), serveur.contexte(part));
});

test('hors ligne, un jet cité se joue avec les vraies règles : qui peut, les dés, l’attribut après', async () => {
  const acces = ouvrir();
  const { candidats, sans_fiche } = await lireCandidatsJet(acces, 'negoce', lireCatalogue);
  assert.deepEqual([candidats.map((c) => [c.participant, c.bonus]), sans_fiche], [[[TEO, 1], [ILSE, 0], [DORIAN, -1], [MINA, -1]], []]);

  const jet = { cle: 'negoce', seuil: 9, libelle: 'Négoce' };
  const r = await acces.commander([fil('jet_cite', { jet, sujet: TEO, lance: 'app' })]);
  const { entree } = r.entrees[0]!;
  assert.deepEqual([entree.jets![0]!.bonus, entree.jets![0]!.source, entree.jets![0]!.seuil], [1, 'app', 9]);
  const int = candidats[0]!.attributs.find((a) => a.id === 'INT')!;
  const suite = await acces.commander([fil('jet_completer', { jet: entree.cles![0], bonus: int.mod, sys: { attribut: int.id } })]);
  assert.equal(suite.entrees[0]!.entree.cause, entree.id);

  // A ship never rolls, and a skill the loaded catalogue does not have is refused in words.
  await assert.rejects(acces.commander([fil('jet_cite', { jet, sujet: COLIBRI, lance: 'app' })]), { code: 'refuse' });
  await assert.rejects(acces.commander([fil('jet_cite', { jet: { cle: 'pilotage', seuil: 9 }, sujet: TEO, lance: 'app' })]), { code: 'refuse' });
  assert.deepEqual(await lireCandidatsJet(acces, 'pilotage', lireCatalogue), { candidats: [], sans_fiche: [] });
});

test('avec les règles de la page, le journal de la séance d’exemple se lit en phrases et aucun état n’est en alerte', async () => {
  const acces = ouvrir();
  const { lignes } = await acces.lireJournal();
  assert.ok(lignes.length > 0);
  for (const l of lignes) assert.ok(!('illisible' in l) && l.phrase !== l.entree.sorte, 'illisible' in l ? 'unreadable' : l.entree.sorte);
  const etats = await acces.lireEtats();
  for (const [espace, d] of Object.entries(etats)) assert.equal(d.alerte ?? null, null, espace);
});
