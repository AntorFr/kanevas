import type {
  Commande, DefCommande, Decision, ElementLu, EntreeDecidee, FauteDeCode, Hasard, Lecture, ModuleSeance, RoleModule,
} from './contrat.js';
import { cheminCorrespond, type Ecart } from './ecarts.js';
import { MODULE_FIL, schemaPartLue, type PartPublique } from './entree.js';
import { desInscrits } from './hasard.js';
import { contient } from './joueur.js';
import type { EtatPaquet } from './paquet.js';
import type { ParticipantAjouter } from './types-socle.js';
import type { EtatFil } from './types-fil.js';

/**
 * The border a decision crosses (session model § 5.1, step 4): what a module returned is checked against what the owners of
 * the states opened and against what its tool declared. A breach is a FAULT OF CODE, thrown, never a refusal of play:
 * nothing is written, and the one who wrote the module has something to repair.
 */

/**
 * The faults of the contract, and one more: a decision that is not made as an entry must be (an entry of another module, an
 * unknown field, data its own command refuses…).
 */
export type CodeFaute = FauteDeCode | 'decision_invalide';

/** A module broke its contract: which one, how, and the detail for whoever repairs it. Never shown to a player. */
export class FauteModule extends Error {
  constructor(readonly code: CodeFaute, readonly module: string, detail: string) {
    super(`${module}: ${code}: ${detail}`);
    this.name = 'FauteModule';
  }
}

/** What the core hands the decider of its own kinds, on top of what any module reads (§ 3.7, § 4.2). */
export interface LectureSocle extends Lecture<undefined> {
  /** The hour of the command, given by the caller: an evening is dated with it. */
  le: string;
  /** What the caller read outside for this command: the starts of an opening, a sheet read again, the outcome of a report. */
  apport: unknown;
  /** The deltas that bring one participant in: its line in the thread, then its document, made by its entity module. */
  naissance(p: ParticipantAjouter, hasard: Hasard): Ecart[];
  /** The deltas that create the thread itself, from the start of its module. */
  naissanceFil(amorce: unknown): Ecart[];
}

/**
 * Who decides the kinds of `table/socle` that are ordinary decisions on the thread: opening, evenings, closing, the
 * participants who leave or stay, the end of an episode, refresh, report. The other kinds need the journal or the
 * modules themselves and are decided in `appliquer.ts`.
 */
export interface DecideurSocle { decider(l: LectureSocle, c: Commande, hasard: Hasard): Decision }

/** The rules a session plays by: what the active tools bring, gathered once by the caller. */
export interface Regles {
  modules: ReadonlyMap<string, ModuleSeance>;
  /** The entity module of each kind of participant. */
  genres: ReadonlyMap<string, string>;
  /** The measures each module may write: those its tool declares (§ 3.8). */
  mesures: ReadonlyMap<string, ReadonlySet<string>>;
  /** The context of the game system, as the tool of this module built it. */
  systeme(module: string): unknown;
  element(cle: string): ElementLu | undefined;
  socle?: DecideurSocle | undefined;
}

/** What one tool brings, as its `ContributionSeance` gives it, with the context already built. */
export interface ApportOutil {
  modules: readonly ModuleSeance[];
  mesures: readonly { nom: string }[];
  genresParticipant: readonly { genre: string; module: string }[];
  systeme: unknown;
}

/** Gathers the rules of a session from the module of the thread and from what each active tool brings (§ 9.2). */
export function assemblerRegles(d: {
  fil: ModuleSeance; socle?: DecideurSocle; outils: readonly ApportOutil[]; element?: (cle: string) => ElementLu | undefined;
}): Regles {
  const modules = new Map<string, ModuleSeance>([[d.fil.cle, d.fil]]);
  const genres = new Map<string, string>();
  const mesures = new Map<string, ReadonlySet<string>>();
  const systemes = new Map<string, unknown>();
  for (const o of d.outils) {
    const noms = new Set(o.mesures.map((m) => m.nom));
    for (const m of o.modules) {
      if (modules.has(m.cle)) throw new Error(`Two session modules are named ${m.cle}.`);
      modules.set(m.cle, m);
      mesures.set(m.cle, noms);
      systemes.set(m.cle, o.systeme);
    }
    for (const g of o.genresParticipant) {
      if (genres.has(g.genre)) throw new Error(`Two tools bring the kind of participant ${g.genre}.`);
      genres.set(g.genre, g.module);
    }
  }
  return { modules, genres, mesures, systeme: (m) => systemes.get(m), element: d.element ?? (() => undefined), socle: d.socle };
}

/** The state documents of a session, by space. A document whose `etat` is `null` does not exist: its creation was undone. */
export type Etats = Readonly<Record<string, EtatPaquet>>;

/** The document of a space, if it exists. */
export const documentDe = (etats: Etats, espace: string): EtatPaquet | undefined => {
  const doc = Object.hasOwn(etats, espace) ? etats[espace] : undefined;
  return doc && doc.etat !== null ? doc : undefined;
};

/** Where a decision is judged from. */
export interface Frontiere {
  regles: Regles;
  etats: Etats;
  fil: EtatFil | undefined;
  /** The module that decides, and its role. */
  module: string;
  role: RoleModule;
  /** Whether a text is the id of an entry of this journal. */
  estEntree(id: string): boolean;
}

/**
 * Whether a module may write this delta (§ 5.1): in its own states, or by a path the owner opened to its ROLE, same kind.
 * It may lay a whole document of its own again, never take it away: only an undone creation makes a space disappear.
 */
export function ecartPermis(f: Frontiere, e: Ecart): boolean {
  const doc = documentDe(f.etats, e.espace);
  if (!doc) return false;
  if (doc.module === f.module) return e.chemin !== '' || (e.g === 'valeur' && e.apres !== undefined && e.apres !== null);
  const proprietaire = f.regles.modules.get(doc.module);
  return proprietaire?.chemins.some((c) => c.par === f.role && c.g === e.g && cheminCorrespond(c.chemin, e.chemin)) ?? false;
}

/** The parts of the thread the core writes (§ 3.7). */
const FIL_DU_SOCLE = ['soirees', 'participants', 'episodes'];
/** What ending an episode takes off the players' screen: a layer, on the screen or on the one kept. It never lays one. */
const CALQUE_ECRAN = /^\/ecran\/(garde\/)?calques\/[^/]+$/;

/**
 * Whether the core may write this delta for one of its own kinds: its share of the thread; for the end of an episode, a layer
 * taken off the players' screen; a document that is born; a path
 * its owner opened to the GM; for a refresh and a report, the entity of a participant the command names (§ 4.3, § 4.5).
 */
export function ecartPermisAuSocle(f: Frontiere, commande: string, vises: readonly string[], e: Ecart): boolean {
  const doc = documentDe(f.etats, e.espace);
  if (e.chemin === '') return !doc && e.g === 'valeur' && e.apres !== undefined;
  if (e.espace === 'fil') {
    return FIL_DU_SOCLE.includes(e.chemin.split('/')[1]!) || (commande === 'episode_clore' && e.g === 'valeur' && e.apres === undefined && CALQUE_ECRAN.test(e.chemin));
  }
  if (!doc) return false;
  if (commande === 'rafraichir' || commande === 'reporter') return vises.some((cle) => e.espace === `entite:${cle}`);
  return f.regles.modules.get(doc.module)?.chemins.some((c) => c.mj === true && c.g === e.g && cheminCorrespond(c.chemin, e.chemin)) ?? false;
}

const issue = (e: { issues: { path: PropertyKey[]; message: string }[] }): string =>
  e.issues.slice(0, 3).map((i) => `/${i.path.join('/')} ${i.message}`).join(' ; ');

/**
 * Checks one entry a module decided (§ 5.1, step 4): it is of this module, its data pass its own command, each delta is
 * permitted, each measure declared, each durable action declared by the entity module of its participant.
 */
export function garderEntree(f: Frontiere, d: EntreeDecidee, permis: (e: Ecart) => boolean = (e) => ecartPermis(f, e)): void {
  const faute = (code: CodeFaute, detail: string): never => { throw new FauteModule(code, f.module, `${d.sorte}: ${detail}`); };
  for (const e of d.ecarts) if (!permis(e)) faute('ecart_interdit', `${e.g} ${e.espace} ${e.chemin}`);
  const declarees = f.regles.mesures.get(f.module);
  for (const m of d.mesures ?? []) {
    if (!declarees?.has(m.nom)) faute('mesure_inconnue', m.nom);
    if (m.ecart !== undefined && d.ecarts[m.ecart]?.g !== 'nombre') faute('mesure_inconnue', `${m.nom} counts the delta ${m.ecart}, which adds to no number`);
  }
  const numeros = new Set<number>();
  for (const a of d.durables ?? []) {
    const genre = f.fil?.participants[a.participant]?.genre;
    const module = genre === undefined ? undefined : f.regles.modules.get(f.regles.genres.get(genre) ?? '');
    const type = a.action.type;
    const def = typeof type === 'string' && module?.durables && Object.hasOwn(module.durables, type) ? module.durables[type] : undefined;
    if (!def) faute('durable_invalide', `« ${String(type)} » is not declared for ${a.participant}`);
    if (a.forme !== def!.forme) faute('durable_invalide', `« ${String(type)} » is written at shape ${a.forme}, not ${def!.forme}`);
    const lu = def!.schema.safeParse(a.action);
    if (!lu.success) faute('durable_invalide', `« ${String(type)} »: ${issue(lu.error)}`);
    if (numeros.has(a.n)) faute('durable_invalide', `two actions have the number ${a.n}`);
    numeros.add(a.n);
  }
}

/** Checks that an entry is of the module that decided it, at the shape and the rules this module has today. */
export function garderSorte(f: Frontiere, d: EntreeDecidee): DefCommande {
  const faute = (detail: string): never => { throw new FauteModule('decision_invalide', f.module, `${String(d.sorte)}: ${detail}`); };
  const module = f.regles.modules.get(f.module)!;
  const [cle, nom = ''] = String(d.sorte).split(':');
  const def = cle === f.module && Object.hasOwn(module.commandes, nom) ? module.commandes[nom] : undefined;
  if (!def) return faute('not a command of this module');
  if (d.forme !== def.forme || d.regles !== module.regles) faute(`shape ${def.forme} and rules ${module.regles} expected`);
  const lu = def.schema.safeParse(d.donnees);
  if (!lu.success) faute(`its data: ${issue(lu.error)}`);
  return def;
}

/** Checks that every number drawn is a die written (§ 5.1): otherwise some chance would be hidden from the journal. */
export function garderDes(f: Frontiere, entrees: readonly EntreeDecidee[], tires: number): void {
  const inscrits = entrees.reduce((n, d) => n + desInscrits(d.jets).length, 0);
  if (inscrits !== tires) throw new FauteModule('hasard_cache', f.module, `${tires} numbers drawn, ${inscrits} dice written`);
}

/**
 * The public part of an entry, ready to be stored (§ 3.2), or `null` when only the GM reads it. Each part passes the schema
 * the command declares, WHOLE (`{ modele, donnees }`), and what is stored is what the schema gave back: a field it does
 * not know never leaves. Without a declaration nothing may go out.
 *
 * One rule no module can break by mistake: no part holds an internal name (the key of a participant, a space, the id of an
 * entry). The two rules on the roll of an opponent and on the amount lost stay with the modules (`schemaJetPublic`).
 */
export function partPublique(f: Frontiere, d: EntreeDecidee, def: DefCommande, ref: () => string): PartPublique | null {
  const faute = (detail: string): never => { throw new FauteModule('public_invalide', f.module, `${d.sorte}: ${detail}`); };
  const interne = (t: string): boolean =>
    (f.fil !== undefined && Object.hasOwn(f.fil.participants, t)) || (t !== 'fil' && Object.hasOwn(f.etats, t)) || f.estEntree(t);
  const lire = (part: unknown, qui: 'table' | 'soi') => {
    const schema = def.public?.[qui];
    if (!schema) return faute(`no public part \`${qui}\` is declared`);
    const lu = schema.safeParse(part);
    if (!lu.success) return faute(`${qui}: ${issue(lu.error)}`);
    const forme = schemaPartLue.safeParse(lu.data);
    if (!forme.success) return faute(`${qui}: ${issue(forme.error)}`);
    if (contient(forme.data, interne)) faute(`${qui}: an internal name would leave`);
    return forme.data;
  };
  const table = d.public?.table ? lire(d.public.table, 'table') : null;
  const soi = Object.entries(d.public?.soi ?? {}).map(([cle, part]) => {
    if (!f.fil || !Object.hasOwn(f.fil.participants, cle)) faute(`soi: ${cle} is not a participant`);
    return [cle, lire(part, 'soi')] as const;
  });
  if (table === null && soi.length === 0) return null;
  return { v: 1, ref: ref(), table, ...(soi.length > 0 ? { soi: Object.fromEntries(soi) } : {}) };
}

/** The module that owns a space (§ 4.1), as the thread names it; `undefined` when the thread does not know this space. */
export function moduleDeLEspace(regles: Regles, etats: Etats, espace: string): string | undefined {
  if (espace === 'fil') return MODULE_FIL;
  const fil = documentDe(etats, 'fil')?.etat as Partial<EtatFil> | undefined;
  const [sorte, cle] = [espace.slice(0, espace.indexOf(':')), espace.slice(espace.indexOf(':') + 1)];
  if (sorte === 'episode') return fil?.episodes && Object.hasOwn(fil.episodes, cle) ? fil.episodes[cle]!.module : undefined;
  if (sorte !== 'entite' || !fil?.participants || !Object.hasOwn(fil.participants, cle)) return undefined;
  return regles.genres.get(fil.participants[cle]!.genre);
}
