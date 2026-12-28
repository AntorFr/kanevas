import { z } from 'zod';

import { GENRES_ECART, schemaEcart, schemaEspace, type GenreEcart } from './ecarts.js';
import {
  MOTIF_ID_ENTREE, MOTIF_SORTE,
  type ActeurEntree, type Dit, type Entree, type Ou, type PartLue, type VueParticipant,
} from './entree.js';

/**
 * The contract of a session module (session model § 5.1) and of the gestures on an episode (§ 5.2).
 *
 * A module is PURE: no database, no clock, no hidden chance. The same file runs on the server and in the page of the app.
 * The contract holds for the three roles: the thread (`fil`), an entity, an episode.
 */

/** The three roles a session module may have (§ 5.1): the thread of the session, an entity, an episode. */
export const ROLES_MODULE = ['fil', 'entite', 'episode'] as const;
/** The role of a session module (§ 5.1). */
export type RoleModule = (typeof ROLES_MODULE)[number];

/** The key of a session module (§ 5.1): `<tool module>/<name>`, the part of a kind before the colon. */
export const MOTIF_CLE_MODULE = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/;
/** The name of a command (§ 3.1): the part of a kind after the colon. */
export const MOTIF_NOM_COMMANDE = /^[a-z][a-z0-9_]*$/;

/**
 * A session module (§ 5.1): the pure rules that own ONE kind of state document. `E` is its state, `C` the context its
 * tool hands it (resolved catalogue, settings).
 *
 * - `vide` makes the starting state from a start (`amorce`): thread and entity; an improvised episode starts from it too.
 * - `naitre` (episode) reads the prepared element and returns its state AND its participants.
 * - `valider` is the owner's check of a document after a fold; `migrer` brings an older shape to `forme`.
 * - `decider` turns an accepted command into entries, with a COUNTED chance; it never writes.
 * - `verifierJoueur` is required as soon as one command is `joueur`.
 * - `participants`, `vues` (episode): who is in, and how the table sees each of them.
 * - `vue` is what the table sees: BUILT, never the GM's state minus fields. `vuePour` is what a player sees in addition,
 *   for the participants they hold.
 * - `publie`: named public data, with a schema, that a display may follow (§ 7.7, § 8.2).
 * - `dire` makes the sentence of the journal, the same on the screen and for an agent (§ 3.8).
 * - `propositions`: what the app suggests and never applies alone.
 */
export interface ModuleSeance<E = unknown, C = unknown> {
  cle: string;
  role: RoleModule;
  /** Rules version, written in every entry. */
  regles: number;
  /** State shape version. */
  forme: number;
  commandes: Record<string, DefCommande>;
  /** What others may write in this state. */
  chemins: CheminOuvert[];
  vide(amorce: unknown, ctx: C): E;
  naitre?(l: Lecture<C>, element: ElementLu | null, hasard: Hasard): Naissance<E>;
  valider(brut: unknown, ctx: C): { etat: E } | { erreur: { chemin: string; raison: string } };
  migrer(etat: unknown, deForme: number): E;
  decider(l: Lecture<C>, c: Commande, hasard: Hasard): Decision;
  verifierJoueur?(l: Lecture<C>, c: Commande, tenus: readonly string[]): boolean;
  participants?(etat: E): string[];
  vues?(etat: E): Record<string, VueParticipant>;
  vue(etat: E, l: Lecture<C>): unknown;
  vuePour?(etat: E, l: Lecture<C>, tenus: readonly string[]): unknown;
  publie?: Record<string, DonneePubliee<E, C>>;
  dire(dit: Dit, noms: Noms): string;
  propositions?(l: Lecture<C>, espace: string): Proposition[];
}

/**
 * One named public datum of a module (§ 5.1 `publie`, § 7.7): made to be shown, checked against its schema before it
 * takes its place in what the players' screen receives. Never a path in the GM's state.
 */
export interface DonneePubliee<E = unknown, C = unknown> {
  schema: z.ZodType;
  lire(etat: E, l: Lecture<C>): unknown;
}

/**
 * The definition of one command of a module (§ 5.1). `schema` is strict; a field that names a participant is a
 * `refParticipant()`. `joueur`: a player may send it, for a participant they hold (`acteur.pour`); such a command carries
 * NO field of arbitration (§ 10.3). `public`: strict schemas of the two public parts; without it the entry has none.
 * `anciennes`: readers of older shapes of `donnees`, to READ old entries; nothing is ever rewritten.
 */
export interface DefCommande {
  forme: number;
  schema: z.ZodObject;
  joueur?: true;
  public?: { table?: z.ZodType; soi?: z.ZodType };
  anciennes?: Record<number, (donnees: unknown) => unknown>;
}

/**
 * A path of a state that its owner opens to others (§ 5.1): to a ROLE (`par`), never to a list of modules, and for one
 * kind of delta. `*` stands for one segment. `mj: true` also opens it to `table/socle:corriger`.
 */
export interface CheminOuvert {
  chemin: string;
  g: GenreEcart;
  mj?: true;
  par?: RoleModule;
}

/**
 * A command as a module decides it (§ 5.1): the kind, the shape of its data, the data already checked by the command's
 * schema, who acts, where, and the space aimed at when the module owns several (an entity, an episode).
 */
export interface Commande {
  sorte: string;
  forme: number;
  donnees: Record<string, unknown>;
  acteur: ActeurEntree;
  ou: Ou;
  espace?: string;
}

/** A participant as a module may read it (§ 5.1 `Lecture.participant`): never its durable sheet. */
export interface ParticipantLu { genre: string; nom: string; pid: string; portee: string }

/**
 * An element of preparation as a module reads it (§ 5.1, § 7.2): already migrated to the shape the module reads. `section`
 * is the key of the scene that carries it, `null` when it has none.
 */
export interface ElementLu {
  cle: string;
  genre: string;
  forme: number;
  section: string | null;
  position: number;
  donnees: Record<string, unknown>;
}

/**
 * What a module may read when it decides (§ 5.1): the folded states by space, the prepared elements, the participants,
 * and the context of its game system. Read only; the same on the server and in the page.
 */
export interface Lecture<C = unknown> {
  etat<T>(espace: string): T | undefined;
  espaces(prefixe: string): string[];
  element(cle: string): ElementLu | undefined;
  participant(cle: string): ParticipantLu | undefined;
  /** Resolved catalogue, settings: handed by the tool's contribution. */
  systeme: C;
}

/**
 * The counted chance (§ 5.1): `reel()` is in [0, 1), the shape the pure dice functions take; `cle()` draws a random name
 * for something born in play. The core counts the calls: the dice written in `jets` must equal the calls of `reel()`,
 * and the names drawn go to `cles`. At a control replay both give back what the entry recorded.
 */
export interface Hasard {
  reel(): number;
  cle(): string;
}

/**
 * What an episode returns at its birth (§ 5.1, § 5.2): its starting state, the participants that are born with it (each
 * with the start its entity module turns into a state), and `deja`, the keys of those already in the session.
 */
export interface Naissance<E = unknown> {
  etat: E;
  participants: { cle: string; module: string; genre: string; nom: string; amorce: unknown }[];
  deja: string[];
}

/**
 * An entry as a module decides it (§ 5.1): the entry without `v`, `id`, `le`, `acteur`, `cles` nor `vues`, which the core
 * lays. It carries its two public parts, to which the core gives their `ref`. The first entry of a decision is the mother;
 * the core makes the following ones its daughters (`cause`) unless they already name a mother.
 */
export type EntreeDecidee = Omit<Entree, 'v' | 'id' | 'le' | 'acteur' | 'cles' | 'vues'> & {
  public?: { table?: PartLue | null; soi?: Record<string, PartLue> };
};

/** A refusal of play (§ 5.1): a code, a reason for the GM, and the field at fault when there is one. */
export interface Refus { code: string; raison: string; champ?: string }

/**
 * What `decider` returns (§ 5.1): one or several entries and, possibly, commands for OTHER modules (`suites`, decided one
 * after the other on the state already folded, depth two at most, § 3.5); or a refusal.
 */
export type Decision = { entrees: EntreeDecidee[]; suites?: Commande[] } | { refus: Refus };

/**
 * What the app suggests without applying it (§ 5.1): a function of the state, nothing stored. The GM taps, and it is an
 * ordinary command.
 */
export interface Proposition {
  cle: string;
  dit: Dit;
  commande: { sorte: string; forme: number; donnees: Record<string, unknown> };
}

/**
 * The names `dire` needs (§ 3.8): by the reference the data of the sentence carry. For the GM's journal the reference is
 * a participant key; for a public part it is what the table sees (a `pid`, an episode alias). A reference with no name is
 * left out: `dire` then words it without a name.
 */
export type Noms = Readonly<Record<string, string>>;

/**
 * The value of a field that names a participant (§ 5.1, § 10.3). A GM sends the participant key. A player sends a `pid` or
 * an episode alias, which the core translates into the key BEFORE the module sees it; an internal key sent by a player is
 * refused. A module therefore always reads a participant key.
 */
export type RefParticipant = string;

const refs = new WeakSet<object>();
/**
 * The zod of a field that names a participant (§ 5.1): every command schema uses it for such a field, so that the core can
 * find and translate them. Wrap it only with `.optional()`, `.nullable()`, an array or a record: a `.describe()` or a
 * `.meta()` would make another instance, which the core would no longer recognise.
 */
export function refParticipant(): z.ZodString {
  const s = z.string().min(1).max(64);
  refs.add(s);
  return s;
}
/** Whether this zod instance was made by `refParticipant()` (§ 10.3): the core walks a command schema with it. */
export const estRefParticipant = (schema: unknown): boolean =>
  typeof schema === 'object' && schema !== null && refs.has(schema);

/**
 * The faults of code the core raises when a decision crosses a border (§ 5.1, step 4): a delta outside what the owner
 * opened, an undeclared measure, a public part that fails its schema, a die rolled and not written. Never a refusal of play.
 */
export const FAUTES_DE_CODE = ['ecart_interdit', 'mesure_inconnue', 'public_invalide', 'hasard_cache'] as const;
/** One fault of code of the command cycle (§ 5.1). */
export type FauteDeCode = (typeof FAUTES_DE_CODE)[number];

/**
 * The one code every refusal of a player's command returns (§ 10.3): no reason, no field, since a detailed refusal would
 * say what exists.
 */
export const REFUS_JOUEUR = 'refuse';
/** Refusal of an undo whose every delta is already reset (§ 3.4). */
export const REFUS_DEJA_REMISE = 'deja_remise';
/** Refusal of an undo or a reset that reaches an entry older than the base of the fold (§ 3.4). */
export const REFUS_ENTREE_TROP_ANCIENNE = 'entree_trop_ancienne';

/** A batch of a player holds ten commands at most (§ 5.1, § 10.3). */
export const MAX_COMMANDES_JOUEUR = 10;
/** A batch of a GM, and a composed gesture, hold a hundred commands at most (§ 11.5). */
export const MAX_COMMANDES_LOT = 100;
/** `suites` go two levels deep at most (§ 3.5). */
export const PROFONDEUR_SUITES = 2;

/**
 * A command as it is SENT (§ 11.5, § 3.4 `geste`): the kind, the shape, the data; `pour` is the participant acted for,
 * which the core copies to `acteur.pour`. The account, the role and the door are never sent: the door sets them.
 */
export const schemaCommandeEnvoyee = z.strictObject({
  sorte: z.string().max(128).regex(MOTIF_SORTE),
  forme: z.int().min(1),
  donnees: z.record(z.string(), z.unknown()),
  pour: z.string().min(1).max(64).optional(),
});
/** A command as a screen or the app sends it (§ 11.5). */
export type CommandeEnvoyee = z.infer<typeof schemaCommandeEnvoyee>;

/**
 * The data of the six kinds of the core that change WHAT COUNTS (§ 3.4). None carries a delta but `corriger` and `migrer`.
 *
 * - `annuler { cible }`: the target and its daughters no longer count.
 * - `retablir { cible }`: undoes an undo; the target is an `annuler` entry.
 * - `remettre { espaces, repere }`: what was written in these spaces since the entry that carries `ou.repere` no longer counts.
 * - `corriger { espace, chemin, delta | valeur }`: changes one field by hand; the path must be open with `mj: true`.
 * - `migrer { espace, de, vers }`: lays the document in its new shape and resets the base of the fold (§ 3.6).
 * - `geste { commandes }`: plays several commands of different modules as ONE gesture (§ 3.5).
 */
export const schemasCeQuiCompte = {
  annuler: z.strictObject({ cible: z.string().min(1) }),
  retablir: z.strictObject({ cible: z.string().min(1) }),
  remettre: z.strictObject({ espaces: z.array(schemaEspace).min(1), repere: z.string().min(1) }),
  corriger: z.strictObject({
    espace: schemaEspace,
    chemin: z.string().regex(/^(\/[^/]+)+$/),
    delta: z.int().optional(),
    valeur: z.unknown().optional(),
  }).refine((d) => Object.hasOwn(d, 'delta') !== Object.hasOwn(d, 'valeur'), { message: 'exactly one of delta, valeur' }),
  migrer: z.strictObject({ espace: schemaEspace, de: z.int().min(1), vers: z.int().min(1) }),
  geste: z.strictObject({ commandes: z.array(schemaCommandeEnvoyee).min(1).max(MAX_COMMANDES_LOT) }),
} as const;

/**
 * The data of `table/socle:episode_creer` (§ 5.2): open a PREPARED episode (`element` is the key of its element of
 * preparation, which `naitre` reads), or improvise one (a title, possibly a scene; empty state, composed afterwards).
 * `cle` is the key of the episode: the one of its element, or a drawn name (`e-…`); played anew, `<key>.2`.
 */
export const schemaEpisodeCreer = z.union([
  z.strictObject({ cle: z.string().min(1).max(64), module: z.string().regex(MOTIF_CLE_MODULE), element: z.string().min(1) }),
  z.strictObject({
    cle: z.string().min(1).max(64), module: z.string().regex(MOTIF_CLE_MODULE),
    titre: z.string().min(1).max(200), scene: z.string().min(1).max(64).optional(),
  }),
]);
/** The data that create an episode, prepared or improvised (§ 5.2). */
export type EpisodeCreer = z.infer<typeof schemaEpisodeCreer>;

/** The status of an episode in the thread (§ 5.2, § 8.1 `/episodes/<key>/statut`). */
export const STATUTS_EPISODE = ['en_cours', 'fini'] as const;
/** The status of an episode: running, or finished (its journal stays) (§ 5.2). */
export type StatutEpisode = (typeof STATUTS_EPISODE)[number];

/**
 * What became of a durable action (§ 4.4, column `seance_durables.statut`): to do, done, set aside; `a_defaire` when it was
 * done and its entry no longer counts, then `defait`.
 */
export const STATUTS_DURABLE = ['a_faire', 'fait', 'ecarte', 'a_defaire', 'defait'] as const;
/** The status of a durable action (§ 4.4). */
export type StatutDurable = (typeof STATUTS_DURABLE)[number];

/** A durable action waiting at the report (§ 4.4): the entry that carries it, its number in that entry, and its status. */
export const schemaDurableAReporter = z.strictObject({
  entree: z.string().regex(MOTIF_ID_ENTREE),
  n: z.int().min(1),
  forme: z.int().min(1),
  action: z.record(z.string(), z.unknown()),
  statut: z.enum(STATUTS_DURABLE),
  resultat: z.record(z.string(), z.unknown()).nullable(),
});

/**
 * A participant handed to its tool for the report (§ 4.5, § 9.2 `proposerReport`): its key and kind, its durable source,
 * the space and the state of its entity in the session (with its two markers per field, `/reperes`), and the durable
 * actions of the entries that still count.
 */
export const schemaParticipantAReporter = z.strictObject({
  cle: z.string().min(1).max(64),
  genre: z.string().min(1).max(64),
  source: z.string().min(1).max(200),
  espace: schemaEspace,
  etat: z.unknown(),
  durables: z.array(schemaDurableAReporter),
});
/** A participant and what the report needs of it (§ 4.5). */
export type ParticipantAReporter = z.infer<typeof schemaParticipantAReporter>;

/** What the report proposes for one field (§ 4.5, the table of four rows). */
export const PROPOSITIONS_REPORT = ['rien', 'ecrire', 'garder', 'conflit'] as const;
/** What the GM may choose for one field (§ 4.5): the session's value, the sheet's, or the difference applied to the sheet. */
export const CHOIX_CHAMP_REPORT = ['seance', 'fiche', 'difference'] as const;

/**
 * One line of the report (§ 4.5, § 4.4).
 *
 * - `champ`: a reportable field. `repere` is what the session and the sheet were worth at the last marker; `seance` and
 *   `fiche` what they are worth now; `proposition` follows from which side moved; `difference` is the value the third
 *   choice of a conflict would write.
 * - `durable`: a durable action. `jouable` says the tool can play it itself; otherwise the GM does it by hand or sets it aside.
 *
 * `libelle` is the text the GM reads.
 */
export const schemaLigneReport = z.discriminatedUnion('sorte', [
  z.strictObject({
    sorte: z.literal('champ'),
    chemin: z.string().regex(/^(\/[^/]+)+$/),
    libelle: z.string().min(1).max(200),
    repere: z.strictObject({ seance: z.unknown(), fiche: z.unknown() }),
    seance: z.unknown(),
    fiche: z.unknown(),
    proposition: z.enum(PROPOSITIONS_REPORT),
    difference: z.unknown().optional(),
  }),
  z.strictObject({
    sorte: z.literal('durable'),
    entree: z.string().regex(MOTIF_ID_ENTREE),
    n: z.int().min(1),
    libelle: z.string().min(1).max(200),
    statut: z.enum(STATUTS_DURABLE),
    action: z.record(z.string(), z.unknown()),
    jouable: z.boolean(),
  }),
]);
/** One line the report shows the GM (§ 4.5). */
export type LigneReport = z.infer<typeof schemaLigneReport>;

/** The GM's choice for one line of the report (§ 4.5): a value for a field; for a durable action, what became of it. */
export const schemaChoixReport = z.discriminatedUnion('sorte', [
  z.strictObject({ sorte: z.literal('champ'), chemin: z.string().regex(/^(\/[^/]+)+$/), choix: z.enum(CHOIX_CHAMP_REPORT) }),
  z.strictObject({
    sorte: z.literal('durable'), entree: z.string().regex(MOTIF_ID_ENTREE), n: z.int().min(1),
    statut: z.enum(['fait', 'ecarte', 'defait']),
  }),
]);
/** One choice of the GM at the report (§ 4.5). */
export type ChoixReport = z.infer<typeof schemaChoixReport>;

/**
 * What `reporter` returns once the sheet is written (§ 4.5): the deltas the entry `table/socle:reporter` carries (they move
 * the two markers of each field reported) and what became of each durable action. The sheet, the rows of
 * `seance_durables` and that entry are ONE transaction: if one fails, nothing is written.
 */
export const schemaResultatReport = z.strictObject({
  ecarts: z.array(schemaEcart),
  durables: z.array(z.strictObject({
    entree: z.string().regex(MOTIF_ID_ENTREE),
    n: z.int().min(1),
    statut: z.enum(STATUTS_DURABLE),
    resultat: z.record(z.string(), z.unknown()).nullable(),
  })),
});
/** The outcome of a report for one participant (§ 4.5). */
export type ResultatReport = z.infer<typeof schemaResultatReport>;

const estStrict = (s: unknown): boolean => s instanceof z.ZodObject && s._zod.def.catchall instanceof z.ZodNever;
const estFonction = (v: unknown): boolean => typeof v === 'function';
const estVersion = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 1;

/**
 * The faults of a module against this contract, one line each; empty when it holds (§ 5.1, § 9.2: checked at startup).
 * It checks what a type cannot: the key and the command names fit the pattern of a kind, every command schema is strict,
 * a `joueur` command comes with `verifierJoueur`, an open path names a kind of delta and a role.
 */
export function verifierModuleSeance(module: ModuleSeance): string[] {
  const m = module as unknown as Record<string, unknown>;
  const fautes: string[] = [];
  const cle = typeof m.cle === 'string' ? m.cle : '?';
  const dire = (texte: string) => fautes.push(`${cle}: ${texte}`);
  if (typeof m.cle !== 'string' || !MOTIF_CLE_MODULE.test(m.cle)) dire('invalid module key');
  if (!(ROLES_MODULE as readonly unknown[]).includes(m.role)) dire('unknown role');
  if (!estVersion(m.regles)) dire('`regles` must be an integer from 1');
  if (!estVersion(m.forme)) dire('`forme` must be an integer from 1');
  for (const nom of ['vide', 'valider', 'migrer', 'decider', 'vue', 'dire']) {
    if (!estFonction(m[nom])) dire(`missing function \`${nom}\``);
  }
  for (const nom of ['naitre', 'verifierJoueur', 'participants', 'vues', 'vuePour', 'propositions']) {
    if (m[nom] !== undefined && !estFonction(m[nom])) dire(`\`${nom}\` must be a function`);
  }
  const commandes = (m.commandes !== null && typeof m.commandes === 'object' ? m.commandes : null) as Record<string, DefCommande> | null;
  if (!commandes) dire('missing `commandes`');
  let joueur = false;
  for (const [nom, def] of Object.entries(commandes ?? {})) {
    if (!MOTIF_NOM_COMMANDE.test(nom)) dire(`invalid command name « ${nom} »`);
    if (!estVersion(def.forme)) dire(`command ${nom}: \`forme\` must be an integer from 1`);
    if (!estStrict(def.schema)) dire(`command ${nom}: its schema must be a strict object`);
    if (def.joueur !== undefined && def.joueur !== true) dire(`command ${nom}: \`joueur\` is true or absent`);
    if (def.joueur === true) joueur = true;
    for (const part of ['table', 'soi'] as const) {
      const schema = def.public?.[part];
      if (schema !== undefined && !(schema instanceof z.ZodType)) dire(`command ${nom}: public part \`${part}\` must be a zod schema`);
    }
    for (const [forme, lire] of Object.entries(def.anciennes ?? {})) {
      if (!/^[1-9][0-9]*$/.test(forme) || Number(forme) >= def.forme || !estFonction(lire)) dire(`command ${nom}: invalid older shape « ${forme} »`);
    }
  }
  if (joueur && !estFonction(m.verifierJoueur)) dire('a `joueur` command needs `verifierJoueur`');
  if (!Array.isArray(m.chemins)) dire('missing `chemins`');
  for (const c of (Array.isArray(m.chemins) ? m.chemins : []) as CheminOuvert[]) {
    if (typeof c.chemin !== 'string' || !/^(\/[^/]+)+$/.test(c.chemin)) dire(`invalid open path « ${String(c.chemin)} »`);
    if (!(GENRES_ECART as readonly unknown[]).includes(c.g)) dire(`open path ${String(c.chemin)}: unknown kind of delta`);
    if (c.par !== undefined && !(ROLES_MODULE as readonly unknown[]).includes(c.par)) dire(`open path ${String(c.chemin)}: unknown role`);
    if (c.mj !== undefined && c.mj !== true) dire(`open path ${String(c.chemin)}: \`mj\` is true or absent`);
  }
  for (const [nom, d] of Object.entries((m.publie ?? {}) as Record<string, DonneePubliee>)) {
    if (!MOTIF_NOM_COMMANDE.test(nom) || !(d.schema instanceof z.ZodType) || !estFonction(d.lire)) dire(`invalid published datum « ${nom} »`);
  }
  return fautes;
}
