// The `seance` field of a tool declaration (AD-seance-1, session model § 9.2): strict, and checked at registration.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

process.env.NODE_ENV = 'test';
import type { ContributionSeance, DeclarationAide, DeclarationModule } from './declaration.js';
import type { ModuleSeance } from './table/seance/contrat.js';

const { verifierDeclaration } = await import('./declaration.js');

const moduleSeance = (cle: string, role: ModuleSeance['role'], plus: Partial<ModuleSeance> = {}): ModuleSeance => ({
  cle, role, regles: 1, forme: 1, commandes: {}, chemins: [],
  vide: () => ({}), valider: (brut) => ({ etat: brut }), migrer: (etat) => etat, decider: () => ({ entrees: [] }),
  vue: () => ({}), dire: () => '', ...plus,
});
const contribution = (plus: Partial<ContributionSeance> = {}): ContributionSeance => ({
  modules: () => [moduleSeance('jeu/heros', 'entite'),
    moduleSeance('jeu/duel', 'episode', { naitre: () => ({ etat: {}, titre: null, participants: [], deja: [] }) })],
  mesures: [{ nom: 'jeu.coups', libelle: 'Coups portés', unite: 'coup' }],
  genresParticipant: [{ genre: 'jeu/heros', module: 'jeu/heros', libelle: 'Héros' }],
  genresElement: [{ genre: 'jeu/duel', libelle: 'Duel', forme: 1, schema: z.strictObject({ titre: z.string() }), migrer: (d) => d }],
  genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ effet: z.literal('jeu/lumiere'), teinte: z.string() }),
    appliquer: () => ({ ecarts: [] }) }],
  jets: { verifier: () => true, candidats: () => [], preparer: () => ({ des: '2d6', bonus: 0, sys: {} }) },
  lies: () => [], amorcer: () => ({}), reserve: () => [], descendre: () => ({}), contexte: (part) => part,
  proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
  ...plus,
});
const jeu = (seance: unknown): DeclarationModule => ({
  nom: 'jeu', libelle: 'Jeu', reglagesCommuns: {},
  outils: [{ cle: 'jeu/regles', libelle: 'Règles', description: 'd', type: 'aide', portee: 'tous', dependances: [],
    visibiliteParDefaut: { mj: true, joueur: false }, usages: [], reglages: {},
    ecran: { libelle: 'Règles', icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' }, seance } as DeclarationAide],
});
const refus = (seance: unknown, motif: RegExp) => assert.throws(() => verifierDeclaration(jeu(seance)), motif);
/** Refused by the strict zod of the declaration, on the `seance` field itself. */
const refusZod = (seance: unknown) => assert.throws(() => verifierDeclaration(jeu(seance)),
  (e: unknown) => e instanceof z.ZodError && e.issues.every((i) => i.path[2] === 'seance'));

test('verifierDeclaration accepte une contribution de séance complète, et la plus petite', () => {
  verifierDeclaration(jeu(contribution()));
  const { genresEffet: _effets, jets: _jets, ...sans } = contribution();
  verifierDeclaration(jeu(sans));
  verifierDeclaration(jeu({ ...sans, modules: () => [], mesures: [], genresParticipant: [], genresElement: [] }));
  verifierDeclaration(jeu(undefined));
});

test('le zod du champ seance est strict : un membre inconnu, manquant ou du mauvais type arrête l\'inscription', () => {
  refusZod({ ...contribution(), remonter: () => null });
  const { lies: _lies, ...sansLies } = contribution();
  refusZod(sansLies);
  refusZod({ ...contribution(), modules: [] });
  refusZod({ ...contribution(), mesures: [{ nom: 'jeu.coups', libelle: 'Coups' }] });
  refusZod({ ...contribution(), mesures: [{ nom: 'Jeu Coups', libelle: 'Coups', unite: '' }] });
  refusZod({ ...contribution(), genresElement: [{ genre: 'jeu/duel', libelle: 'Duel', forme: 0, schema: z.strictObject({}), migrer: (d: unknown) => d }] });
  refusZod({ ...contribution(), genresElement: [{ genre: 'jeu/duel', libelle: 'Duel', forme: 1, schema: z.object({}), migrer: (d: unknown) => d }] });
  refusZod({ ...contribution(), genresElement: [{ genre: 'jeu/duel', libelle: 'Duel', forme: 1, schema: z.strictObject({}), migrer: (d: unknown) => d, note: 'x' }] });
  refusZod({ ...contribution(), jets: { verifier: () => true } });
  refusZod('oui');
});

test('un module de séance hors contrat arrête l\'inscription : commande de joueur sans verifierJoueur', () => {
  const commandes = { viser: { forme: 1, schema: z.strictObject({ sur: z.string() }), joueur: true as const } };
  refus(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite', { commandes })] }), /needs `verifierJoueur`/);
  verifierDeclaration(jeu(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite', { commandes, verifierJoueur: () => true })] })));
  refus(contribution({ modules: () => [moduleSeance('jeu/heros', 'acteur' as 'entite')] }), /unknown role/);
});

test('un module d\'épisode sans naitre, ou des actions durables hors contrat, arrêtent l\'inscription', () => {
  refus(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite'), moduleSeance('jeu/duel', 'episode')] }), /an episode module needs `naitre`/);
  const perd = { forme: 1, schema: z.strictObject({ type: z.literal('perd'), quoi: z.string() }) };
  verifierDeclaration(jeu(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite', { durables: { perd } })] })));
  refus(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite', { durables: { perd: { forme: 1, schema: z.object({}) } } })] }),
    /durable action perd: its schema must be a strict object/);
});

test('tout nom apporté est celui du module de l\'outil, et n\'est apporté qu\'une fois', () => {
  refus(contribution({ modules: () => [moduleSeance('autre/heros', 'entite')] }), /module autre\/heros is not under jeu\//);
  refus(contribution({ modules: () => [moduleSeance('jeu/heros', 'entite'), moduleSeance('jeu/heros', 'entite')] }), /duplicate module/);
  refus(contribution({ mesures: [{ nom: 'autre.coups', libelle: 'Coups', unite: '' }] }), /measure autre\.coups is not under jeu\./);
  const mesure = { nom: 'jeu.coups', libelle: 'Coups', unite: '' };
  refus(contribution({ mesures: [mesure, mesure] }), /duplicate measure/);
  refus(contribution({ genresParticipant: [{ genre: 'autre/heros', module: 'jeu/heros', libelle: 'Héros' }] }), /kind of participant autre\/heros is not under jeu\//);
  const element = contribution().genresElement[0]!;
  refus(contribution({ genresElement: [element, element] }), /duplicate genre of element/);
  refus(contribution({ genresElement: [{ ...element, genre: 'autre/duel' }] }), /genre of element autre\/duel is not under jeu\//);
});

test('un genre de participant appartient à un module d\'entité de l\'outil', () => {
  refus(contribution({ genresParticipant: [{ genre: 'jeu/heros', module: 'jeu/duel', libelle: 'Héros' }] }), /names no entity module/);
  refus(contribution({ genresParticipant: [{ genre: 'jeu/heros', module: 'jeu/absent', libelle: 'Héros' }] }), /names no entity module/);
});

test('un genre de participant peut dire que les joueurs le jouent ; la marque est « true » ou absente, rien d\'autre', () => {
  const heros = { genre: 'jeu/heros', module: 'jeu/heros', libelle: 'Héros' };
  verifierDeclaration(jeu(contribution({ genresParticipant: [{ ...heros, joueurs: true }] })));
  verifierDeclaration(jeu(contribution({ genresParticipant: [heros] })));
  refus(contribution({ genresParticipant: [{ ...heros, joueurs: false as never }] }), /joueurs/);
  refus(contribution({ genresParticipant: [{ ...heros, joueur: true } as never] }), /joueur/);
});

test('un outil peut dire d\'un participant qu\'il est du côté des joueurs, et relire sa fiche ; ce sont des fonctions ou rien', () => {
  verifierDeclaration(jeu(contribution({ joueurs: () => undefined, rafraichir: () => [] })));
  verifierDeclaration(jeu(contribution()));
  refus(contribution({ joueurs: true as never }), /joueurs/);
  refus(contribution({ rafraichir: [] as never }), /rafraichir/);
});

test('une vue apportée porte la clé de son module, une fois, et publie des données au schéma fermé', () => {
  const vue = { module: 'jeu/plan', reglages: z.strictObject({ lieu: z.string() }), donnees: z.strictObject({ lieu: z.string() }), rendre: () => null, lire: () => null };
  verifierDeclaration(jeu(contribution({ vues: [vue] })));
  refus(contribution({ vues: [vue, vue] }), /duplicate view/);
  refus(contribution({ vues: [{ ...vue, module: 'autre/plan' }] }), /view autre\/plan is not under jeu\//);
  // Open, the schema would let through a field nobody meant for the players.
  refusZod(contribution({ vues: [{ ...vue, donnees: z.object({ lieu: z.string() }) }] }));
  refusZod(contribution({ vues: [{ ...vue, lire: undefined as never }] }));
});

test('un effet apporté porte son propre littéral, et ne reprend pas un nom du socle', () => {
  const appliquer = () => ({ ecarts: [] });
  refus(contribution({ genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ effet: z.literal('jeu/brume') }), appliquer }] }), /does not carry its own literal/);
  refus(contribution({ genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ effet: z.string() }), appliquer }] }), /does not carry its own literal/);
  refus(contribution({ genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ teinte: z.string() }), appliquer }] }), /does not carry its own literal/);
  // A name of the core has no module prefix: the strict zod refuses it before the registration checks.
  refusZod(contribution({ genresEffet: [{ effet: 'montrer', schema: z.strictObject({ effet: z.literal('montrer') }), appliquer }] }));
  refusZod(contribution({ genresElement: [{ ...contribution().genresElement[0]!, genre: 'moment' }] }));
});
