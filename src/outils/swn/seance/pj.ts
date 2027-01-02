import { z } from 'zod';

import {
  analyserDes, attaque, calculer, initiative, lancer, sauvegarde, testCompetence,
  type Catalogue, type De, type Fiche, type Histoire, type Jeu, type LigneEquipement, type Reglages,
} from '../personnages/index.js';
import { MOTIF_FORMULE, MOTIF_NOM_TIRE, schemaJetPublic, schemaPid, type Dit, type Durable, type Jet, type Mesure, type PartLue } from '../../table/seance/entree.js';
import type { Ecart, EcartNombre } from '../../table/seance/ecarts.js';
import type { CheminOuvert, Commande, Decision, DefCommande, EntreeDecidee, Hasard, Lecture, ModuleSeance, Noms } from '../../table/seance/contrat.js';
import type { EtatFil } from '../../table/seance/types-fil.js';

/**
 * The entity `swn/pj`: a player character in the session of play (session model § 4.1, § 4.4, § 5.1, § 5.3).
 *
 * The state holds the history of the character, frozen, and what the session changes. Nothing the rules compute is stored but
 * the BOUNDS the fold reads (`derive`): the sheet shown in session is computed again by the Characters tool (`calculer`),
 * never retouched, and there is no second formula of an AC, of a bonus to hit or of hit points here.
 *
 * Pure: the same file decides on the server and in the page of the app.
 */

/** The key of the module and of its genre of participant. */
export const CLE_PJ = 'swn/pj';
/** The three places of an object (§ 4.1): ready, stowed, left aboard. */
export const LIEUX = ['pret', 'range', 'bord'] as const;
/** The place of an object. */
export type Lieu = (typeof LIEUX)[number];

/**
 * The measures this entity writes, to declare in the contribution of the tool. They go by pairs so that their sum is the
 * difference of the state: what was given back minus what was lost.
 */
export const MESURES_PJ = [
  { nom: 'swn.pv_perdus', libelle: 'PV perdus', unite: 'PV' },
  { nom: 'swn.pv_rendus', libelle: 'PV rendus', unite: 'PV' },
  { nom: 'swn.effort_engage', libelle: 'Effort engagé', unite: 'points' },
  { nom: 'swn.effort_rendu', libelle: 'Effort rendu', unite: 'points' },
] as const;

/** What the tool hands the module (`Lecture.systeme`): the resolved catalogue of the characters and their settings. */
export interface ContextePj { personnages: { catalogue: Catalogue; reglages: Reglages } }

// ───────────────────────────────────────────────────────────── the start and the state

/** A line of the inventory: the number of a line of the sheet (« 7 »), or a line born in session (`s-<drawn name>`). */
const MOTIF_LIGNE = /^([1-9][0-9]*|s-[a-z0-9]{8,16})$/;
const estDeSeance = (ligne: string): boolean => ligne.startsWith('s-');
const lieu = z.enum(LIEUX);
const quantite = z.int().min(1).max(9999);

const schemaSourcePj = z.strictObject({
  outil: z.literal('swn/personnages'), cle: z.string(), id: z.int(), version: z.int(), version_jeu: z.int(), catalogue: z.string(), reglages: z.string(),
});
const schemaHistoire = z.record(z.string(), z.unknown());

/**
 * The start of a character (§ 4.2), as the adaptor reads it from the durable sheet. `jeu` is the state of play AS STORED: the
 * tool removes from it any value equal to its default, and `vide` unfolds them all.
 */
export const schemaAmorcePj = z.strictObject({
  source: schemaSourcePj, histoire: schemaHistoire, xp: z.int(), credits: z.int(), libre: z.boolean(),
  jeu: z.record(z.string(), z.unknown()),
});
/** The start of a character (§ 4.2). */
export type AmorcePj = Omit<z.infer<typeof schemaAmorcePj>, 'histoire' | 'jeu'> & { histoire: Histoire; jeu: Jeu };

/** A line of `stock` for a line of the sheet: a DIFFERENCE with the sheet, never a quantity (§ 4.1). */
const schemaStockFiche = z.strictObject({ delta: z.int() });
/** A line of `stock` born in session: its whole quantity, and an object of the catalogue (`id`) or a free name (`nom`). */
const schemaStockSeance = z.strictObject({ id: z.string().optional(), nom: z.string().optional(), qte: z.int().min(0), lieu });

/**
 * The state of a character in session, shape 1 (§ 4.1).
 *
 * - `derive`: the numbers the fold reads as bounds, laid by the module when the history changes. `charges` is the maximum of
 *   the lines that have charges, `stock.<n>.plancher` the opposite of the quantity of the sheet, `credits_plancher` the
 *   opposite of its credits.
 * - `jeu`: the shape `Jeu` of the tool with every value EXPLICIT. A line of the sheet says its place here (`etat`); a line born
 *   in session says it in `stock` (`lieu`) and has a row here only when it has charges.
 * - `scene_effort`: the scene for which the Effort « of the scene » is committed; `null` when it is not known.
 * - `usages`: the scene in which each « once per scene » ability was used.
 * - `reperes`: per path of a field the report compares, what the session and the sheet were worth at the last meeting.
 *
 * The maxima are NOT checked against the current values: undoing an earlier entry, or refreshing a sheet, may leave more
 * than the maximum for a moment, and a document that fails its check would block that undo.
 */
export const schemaEtatPj = z.strictObject({
  source: schemaSourcePj,
  histoire: schemaHistoire,
  xp: z.int(), credits: z.int(), libre: z.boolean(),
  derive: z.strictObject({
    pv_max: z.int().min(0), effort_max: z.int().min(0), tension_max: z.int().min(0), credits_plancher: z.int(),
    charges: z.record(z.string().regex(MOTIF_LIGNE), z.int().min(1)),
    stock: z.record(z.string().regex(MOTIF_LIGNE), z.strictObject({ plancher: z.int().max(0) })),
  }),
  jeu: z.strictObject({
    pv_actuels: z.int().min(0), tension: z.int().min(0),
    effort_engage: z.strictObject({ scene: z.int().min(0), jour: z.int().min(0) }),
    lignes: z.record(z.string().regex(MOTIF_LIGNE), z.strictObject({ etat: lieu.optional(), charges_restantes: z.int().min(0).optional() })),
  }),
  scene_effort: z.string().nullable(),
  stock: z.record(z.string().regex(MOTIF_LIGNE), z.union([schemaStockFiche, schemaStockSeance])),
  credits_delta: z.int(),
  usages: z.record(z.string(), z.strictObject({ scene: z.string().nullable() })),
  reperes: z.record(z.string(), z.strictObject({ seance: z.union([z.int(), z.string()]), fiche: z.union([z.int(), z.string()]) })),
});
/** The state of a character in session (§ 4.1). */
export type EtatPj = Omit<z.infer<typeof schemaEtatPj>, 'histoire'> & { histoire: Histoire };

const catalogueDuContexte = (ctx: ContextePj): ContextePj['personnages'] => {
  // A missing catalogue would give a sheet full of silent zeros: it is a fault of assembly, and it says so.
  if (!ctx?.personnages?.catalogue) throw new Error(`${CLE_PJ}: the context carries no resolved catalogue of characters.`);
  return ctx.personnages;
};
const lignesDe = (histoire: Histoire): LigneEquipement[] => histoire.equipement ?? [];
const qteFiche = (l: LigneEquipement): number => l.qte || 1;
const objetDe = (catalogue: Catalogue, id: string) => (catalogue.natures.equipement ?? []).find((o) => o.cle === id);

/** What the sheet is worth when it meets the session: the bounds, and every value of play made explicit. */
function deplier(a: AmorcePj, ctx: ContextePj): Pick<EtatPj, 'derive' | 'jeu'> {
  const { catalogue, reglages } = catalogueDuContexte(ctx);
  const { fiche, erreurs } = calculer({ ...a.histoire, xp: a.xp, credits: a.credits, libre: a.libre }, catalogue, reglages, a.jeu);
  if (!fiche.pv) throw new Error(`${CLE_PJ}: this history cannot be computed (${erreurs[0] ?? 'no sheet'}).`);
  const calculees = new Map<string, { etat: Lieu; charges: { max: number; restantes: number } | null }>(
    (fiche.equipement as { ligne: number; etat: Lieu; charges: { max: number; restantes: number } | null; inconnu: boolean }[])
      .filter((l) => !l.inconnu).map((l) => [String(l.ligne), l]));
  const lignes: EtatPj['jeu']['lignes'] = {};
  const charges: Record<string, number> = {};
  const stock: EtatPj['derive']['stock'] = {};
  for (const l of lignesDe(a.histoire)) {
    const cle = String(l.ligne);
    // An object the catalogue no longer has takes no part in the session's sheet, but stays in the inventory.
    const c = calculees.get(cle);
    lignes[cle] = { etat: c?.etat ?? 'range', ...(c?.charges ? { charges_restantes: c.charges.restantes } : {}) };
    if (c?.charges) charges[cle] = c.charges.max;
    stock[cle] = { plancher: -qteFiche(l) };
  }
  return {
    derive: { pv_max: fiche.pv.max, effort_max: fiche.effort.max, tension_max: fiche.tension.max ?? 0, credits_plancher: 0 - a.credits, charges, stock },
    jeu: { pv_actuels: fiche.pv.actuels, tension: fiche.tension.actuelle, effort_engage: { ...fiche.effort.engage }, lignes },
  };
}

/** The marks of a set of fields: at a start, the session and the sheet are worth the same. */
function reperesDe(jeu: EtatPj['jeu'], garder: (chemin: string) => boolean = () => true): EtatPj['reperes'] {
  const champs: [string, number | string | undefined][] = [
    ['/jeu/pv_actuels', jeu.pv_actuels], ['/jeu/tension', jeu.tension],
    ['/jeu/effort_engage/scene', jeu.effort_engage.scene], ['/jeu/effort_engage/jour', jeu.effort_engage.jour],
    ...Object.entries(jeu.lignes).flatMap(([n, l]): [string, number | string | undefined][] => [[`/jeu/lignes/${n}/etat`, l.etat], [`/jeu/lignes/${n}/charges_restantes`, l.charges_restantes]]),
  ];
  return Object.fromEntries(champs.flatMap(([c, v]) => (v !== undefined && garder(c) ? [[c, { seance: v, fiche: v }]] : [])));
}

const lireAmorce = (brut: unknown): AmorcePj => schemaAmorcePj.parse(brut) as unknown as AmorcePj;

function vide(brut: unknown, ctx: ContextePj): EtatPj {
  const a = lireAmorce(brut);
  const { derive, jeu } = deplier(a, ctx);
  return {
    source: a.source, histoire: a.histoire, xp: a.xp, credits: a.credits, libre: a.libre, derive, jeu, scene_effort: null,
    stock: Object.fromEntries(Object.keys(derive.stock).map((n) => [n, { delta: 0 }])),
    credits_delta: 0, usages: {}, reperes: reperesDe(jeu),
  };
}

const jeton = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1');

/**
 * The deltas that bring a FRESH reading of the sheet into the state (§ 4.3, `table/socle:rafraichir`): history, experience,
 * credits, versions and bounds, and a place for each NEW line of the sheet. What the session changed is never touched: hit
 * points, Effort, places and differences of stock stay, so two objects bought between two evenings add to « one less ».
 */
export function ecartsRafraichir(espace: string, etat: EtatPj, amorce: unknown, ctx: ContextePj): Ecart[] {
  const a = lireAmorce(amorce);
  const { derive, jeu } = deplier(a, ctx);
  const deSeance = Object.fromEntries(Object.entries(etat.derive.charges).filter(([n]) => estDeSeance(n)));
  const pose = (chemin: string, avant: unknown, apres: unknown): Ecart[] =>
    (JSON.stringify(avant) === JSON.stringify(apres) ? [] : [{ espace, chemin, g: 'valeur', ...(avant === undefined ? {} : { avant }), apres }]);
  const neuves = Object.keys(jeu.lignes).filter((n) => etat.stock[n] === undefined);
  const chargees = Object.keys(jeu.lignes).filter((n) => !neuves.includes(n) && jeu.lignes[n]!.charges_restantes !== undefined && etat.jeu.lignes[n]?.charges_restantes === undefined);
  const reperes = reperesDe(jeu, (c) => neuves.some((n) => c.startsWith(`/jeu/lignes/${n}/`)) || chargees.some((n) => c === `/jeu/lignes/${n}/charges_restantes`));
  return [
    ...pose('/source', etat.source, a.source), ...pose('/histoire', etat.histoire, a.histoire),
    ...pose('/xp', etat.xp, a.xp), ...pose('/credits', etat.credits, a.credits), ...pose('/libre', etat.libre, a.libre),
    ...pose('/derive', etat.derive, { ...derive, charges: { ...derive.charges, ...deSeance } }),
    ...neuves.flatMap((n) => [...pose(`/stock/${n}`, undefined, { delta: 0 }), ...pose(`/jeu/lignes/${n}`, etat.jeu.lignes[n], jeu.lignes[n])]),
    ...chargees.flatMap((n) => pose(`/jeu/lignes/${n}/charges_restantes`, undefined, jeu.lignes[n]!.charges_restantes)),
    ...Object.entries(reperes).flatMap(([c, r]) => pose(`/reperes/${jeton(c)}`, etat.reperes[c], r)),
  ];
}

// ───────────────────────────────────────────────────────────── what is read of a state

/** How many of a line are left: the sheet's quantity and the difference, or the quantity of a line born in session. */
export function resteDe(etat: EtatPj, ligne: string): number | null {
  const s = etat.stock[ligne];
  if (s === undefined) return null;
  if ('qte' in s) return s.qte;
  const l = lignesDe(etat.histoire).find((x) => String(x.ligne) === ligne);
  return l ? Math.max(0, qteFiche(l) + s.delta) : null;
}

/** One object of the inventory in session. `reste: 0` is a line of the sheet that ran out: it stays, greyed. */
export interface ObjetPj {
  ligne: string; id: string | null; nom: string; qte: number; lieu: Lieu;
  /** Born in session: the sheet does not have it yet. */
  de_seance: boolean;
  charges: { restantes: number; max: number } | null;
}

/** One line of the inventory, `null` when the character has no such line. */
export function objetDeLigne(etat: EtatPj, ligne: string, ctx: ContextePj): ObjetPj | null {
  const qte = resteDe(etat, ligne);
  if (qte === null) return null;
  const { catalogue } = catalogueDuContexte(ctx);
  const s = etat.stock[ligne]!;
  const l = 'qte' in s ? s : lignesDe(etat.histoire).find((x) => String(x.ligne) === ligne)!;
  const j = etat.jeu.lignes[ligne];
  const max = etat.derive.charges[ligne];
  return {
    ligne, id: l.id ?? null, nom: l.nom ?? (l.id === undefined ? ligne : objetDe(catalogue, l.id)?.nom ?? l.id), qte,
    lieu: 'qte' in s ? s.lieu : j?.etat ?? 'range', de_seance: 'qte' in s,
    charges: max === undefined || j?.charges_restantes === undefined ? null : { restantes: Math.min(max, j.charges_restantes), max },
  };
}

/**
 * The inventory in three places (§ 4.4): the lines of the sheet in its order, then those born in session. A line of the sheet
 * with none left stays; one born in session goes away.
 */
export function inventaireDe(etat: EtatPj, ctx: ContextePj): Record<Lieu, ObjetPj[]> {
  const out: Record<Lieu, ObjetPj[]> = { pret: [], range: [], bord: [] };
  const lignes = [...lignesDe(etat.histoire).map((l) => String(l.ligne)), ...Object.keys(etat.stock).filter(estDeSeance).sort()];
  for (const n of lignes) {
    const o = objetDeLigne(etat, n, ctx);
    if (o && !(o.de_seance && o.qte === 0)) out[o.lieu].push(o);
  }
  return out;
}

/**
 * The sheet of the character AS IT IS IN SESSION (§ 4.1), computed by the Characters tool from the frozen history and the state
 * of play: AC, bonuses to hit, weapons, encumbrance. A line with none left is not worn nor carried; an object found in session
 * counts when the catalogue has it. An object with a free name is only in the inventory: no rule can read it.
 */
export function ficheDeSeance(etat: EtatPj, ctx: ContextePj): Fiche {
  const { catalogue, reglages } = catalogueDuContexte(ctx);
  const equipement: LigneEquipement[] = lignesDe(etat.histoire).flatMap((l) => {
    const qte = resteDe(etat, String(l.ligne)) ?? qteFiche(l);
    return qte > 0 ? [{ ...l, qte }] : [];
  });
  const lignes: Record<string, { etat?: string; charges_restantes?: number }> = { ...etat.jeu.lignes };
  for (const [n, s] of Object.entries(etat.stock)) {
    if (!('qte' in s) || s.id === undefined || s.qte === 0) continue;
    // The tool only ever uses the number of a line as a name.
    equipement.push({ ligne: n as unknown as number, id: s.id, qte: s.qte, ...(s.nom === undefined ? {} : { nom: s.nom }) });
    lignes[n] = { ...lignes[n], etat: s.lieu };
  }
  const histoire = { ...etat.histoire, equipement, xp: etat.xp, credits: etat.credits + etat.credits_delta, libre: etat.libre };
  return calculer(histoire, catalogue, reglages, { ...etat.jeu, lignes }).fiche;
}

/** A weapon of a sheet by its name (a weapon with several modes has one per mode), or by the key of its object. */
export const armeDe = (fiche: Fiche, ref: string): Record<string, unknown> | undefined => {
  const armes = (fiche.armes ?? []) as Record<string, unknown>[];
  return armes.find((a) => a.nom === ref) ?? armes.find((a) => a.id === ref);
};

// ───────────────────────────────────────────────────────────── the deltas, for this module and for the episodes

/** The bounds of the hit points: the maximum is read in the document when it folds, never frozen in the entry. */
export const BORNES_PV: EcartNombre['bornes'] = [0, { chemin: '/derive/pv_max' }];
/** The bounds of the system strain. */
export const BORNES_TENSION: EcartNombre['bornes'] = [0, { chemin: '/derive/tension_max' }];
/** The bounds of each of the two Efforts; that their SUM stays within the maximum is refused at the decision (`effortLibre`). */
export const BORNES_EFFORT: EcartNombre['bornes'] = [0, { chemin: '/derive/effort_max' }];
/** The Effort a character may still commit. */
export const effortLibre = (etat: EtatPj): number => Math.max(0, etat.derive.effort_max - etat.jeu.effort_engage.scene - etat.jeu.effort_engage.jour);

const nombre = (espace: string, chemin: string, delta: number, bornes: EcartNombre['bornes']): Ecart => ({ espace, chemin, g: 'nombre', delta, bornes });
const valeur = (espace: string, chemin: string, avant: unknown, apres?: unknown): Ecart =>
  ({ espace, chemin, g: 'valeur', ...(avant === undefined ? {} : { avant }), ...(apres === undefined ? {} : { apres }) });

/** The delta that changes how many of a line are left, whichever kind of line it is (a grenade thrown in a fight). */
export const ecartStock = (espace: string, ligne: string, delta: number): Ecart => (estDeSeance(ligne)
  ? nombre(espace, `/stock/${ligne}/qte`, delta, [0, null])
  : nombre(espace, `/stock/${ligne}/delta`, delta, [{ chemin: `/derive/stock/${ligne}/plancher` }, null]));

const refLigne = (ligne: string): string | number => (estDeSeance(ligne) ? ligne : Number(ligne));
const participantDe = (espace: string): string => espace.slice('entite:'.length);
const durable = (espace: string, action: Record<string, unknown>): Durable => ({ n: 1, participant: participantDe(espace), forme: 1, action });
/** The durable action of an object used up (§ 4.4), to carry on the entry that takes it from the stock. */
export const durableConsommer = (espace: string, ligne: string, n: number): Durable => durable(espace, { type: 'consommer', ligne: refLigne(ligne), n });

// ───────────────────────────────────────────────────────────── the commands

const nonNul = z.int().min(-9999).max(9999).refine((n) => n !== 0, { message: 'zero changes nothing' });
const ligne = z.string().regex(MOTIF_LIGNE);
const duree = z.enum(['scene', 'jour']);
const cleCatalogue = z.string().min(1).max(200);
const objet = { id: cleCatalogue.optional(), nom: z.string().trim().min(1).max(120).optional() };
const unObjet = (o: { id?: unknown; nom?: unknown }): boolean => (o.id === undefined) !== (o.nom === undefined);

/** What a class gives once per scene, by the code the catalogue marks it with: its key in the state, and what it does. */
export const CAPACITES: readonly { code: string; cle: string; nom: string; texte: string }[] = [
  { code: 'relance_competence', cle: 'relance-competence', nom: 'Relancer une compétence', texte: 'Raté ? Le jet se relance.' },
  { code: 'rate_touche', cle: 'rate-touche', nom: 'Toucher quand même', texte: 'Ratée ? L’attaque touche.' },
];
/** The name of an ability as the journal says it: the one its command brought, else the one of its class. A key is never read by anyone. */
const nomCapacite = (d: { capacite: string; nom?: string }): string | undefined => d.nom ?? CAPACITES.find((c) => c.cle === d.capacite)?.nom;
const nomDeCapacite = z.string().trim().min(1).max(200).optional();

/** The kinds of roll of a sheet. */
export const GENRES_JET_PJ = ['competence', 'attribut', 'sauvegarde', 'initiative', 'attaque'] as const;

const part = <M extends string, S extends z.ZodRawShape>(modele: M, donnees: S) => z.strictObject({ modele: z.literal(modele), donnees: z.strictObject(donnees) });
const partObjet = part('swn.pj.objet', { geste: z.enum(['deplace', 'quantite', 'ajoute', 'retire']), nom: z.string(), delta: z.int(), reste: z.int(), lieu });
const partEffort = part('swn.pj.effort', { duree, delta: z.int(), engage: z.int() });

const commandes: Record<string, DefCommande> = {
  pv: {
    forme: 1, schema: z.strictObject({ delta: nonNul }), joueur: true,
    // The table sees that somebody is hit, never by how much; the amount is for the one who holds the character.
    public: { table: part('swn.pj.touche', { qui: schemaPid }), soi: part('swn.pj.pv', { delta: z.int(), reste: z.int() }) },
  },
  tension: { forme: 1, schema: z.strictObject({ delta: nonNul }), joueur: true, public: { soi: part('swn.pj.tension', { delta: z.int(), reste: z.int() }) } },
  effort: { forme: 1, schema: z.strictObject({ duree, delta: nonNul }), joueur: true, public: { soi: partEffort } },
  effort_rendre: { forme: 1, schema: z.strictObject({ duree }), joueur: true, public: { soi: partEffort } },
  usage: {
    forme: 1, schema: z.strictObject({ capacite: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/), nom: nomDeCapacite, fait: z.boolean() }), joueur: true,
    public: { soi: part('swn.pj.usage', { capacite: z.string(), nom: nomDeCapacite, fait: z.boolean() }) },
  },
  charges: { forme: 1, schema: z.strictObject({ ligne, delta: nonNul }), joueur: true, public: { soi: part('swn.pj.charges', { nom: z.string(), delta: z.int(), reste: z.int() }) } },
  objet_deplacer: { forme: 1, schema: z.strictObject({ ligne, vers: lieu, n: quantite.optional() }), joueur: true, public: { soi: partObjet } },
  objet_quantite: { forme: 1, schema: z.strictObject({ ligne, delta: nonNul }), joueur: true, public: { soi: partObjet } },
  objet_ajouter: { forme: 1, schema: z.strictObject({ ...objet, qte: quantite, lieu }).refine(unObjet, { message: 'exactly one of id, nom' }), public: { soi: partObjet } },
  objet_retirer: { forme: 1, schema: z.strictObject({ ligne }), public: { soi: partObjet } },
  credits: { forme: 1, schema: z.strictObject({ delta: z.int().min(-1e9).max(1e9).refine((n) => n !== 0, { message: 'zero changes nothing' }) }), public: { soi: part('swn.pj.credits', { delta: z.int(), reste: z.int() }) } },
  jet: {
    forme: 1, joueur: true,
    schema: z.strictObject({
      genre: z.enum(GENRES_JET_PJ),
      competence: cleCatalogue.optional(), attribut: z.string().max(8).optional(), sauvegarde: z.string().max(32).optional(), arme: cleCatalogue.optional(),
      options: z.array(cleCatalogue).max(16).optional(),
      /** Rolled on the table and told: the total as it was said, nothing is added to it. */
      total: z.int().min(-999).max(999).optional(),
    }),
    public: { table: part('swn.pj.jet', { qui: schemaPid, genre: z.enum(GENRES_JET_PJ), quoi: z.string().nullable(), jets: z.array(schemaJetPublic) }) },
  },
  /**
   * The attribute of a skill roll, chosen once its dice are seen: `jet` is the name drawn by that roll, on the same character. The
   * module works out what it adds, and the journal then shows the whole total (`jetComplet`). A roll takes ONE attribute: to change
   * it, the command carries `remplace` with the entry of the first choice. The game master's alone: a player cannot replace an
   * entry, and would add a second one.
   */
  jet_completer: {
    forme: 1, schema: z.strictObject({ jet: z.string().regex(MOTIF_NOM_TIRE), attribut: z.string().min(1).max(8) }),
    suit: { champ: 'jet', sortes: [`${CLE_PJ}:jet`] },
  },
};

/** What others may write (§ 5.1): any episode, never a named module. `/scene_effort` goes with the Effort of the scene. */
const chemins: CheminOuvert[] = [
  { chemin: '/jeu/pv_actuels', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/jeu/effort_engage/scene', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/jeu/effort_engage/jour', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/jeu/tension', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/jeu/lignes/*/charges_restantes', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/stock/*/delta', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/stock/*/qte', g: 'nombre', mj: true, par: 'episode' },
  { chemin: '/scene_effort', g: 'valeur', par: 'episode' },
];

const refLigneDurable = z.union([z.int().min(1), z.string().regex(/^s-[a-z0-9]{8,16}$/)]);
/**
 * The durable actions (§ 4.4), played on the sheet at the report. `ligne` is the number of a line of the sheet, or the name of
 * one born in session: `ajouter` always names the line it fills, and `deplacer` the one it opens (`nouvelle`), so that the
 * report can follow a line born in session to the line of the sheet it becomes.
 */
const durables = {
  consommer: { forme: 1, schema: z.strictObject({ type: z.literal('consommer'), ligne: refLigneDurable, n: quantite }) },
  ajouter: { forme: 1, schema: z.strictObject({ type: z.literal('ajouter'), ligne: refLigneDurable, ...objet, qte: quantite, lieu }).refine(unObjet, { message: 'exactly one of id, nom' }) },
  retirer: { forme: 1, schema: z.strictObject({ type: z.literal('retirer'), ligne: refLigneDurable }) },
  deplacer: { forme: 1, schema: z.strictObject({ type: z.literal('deplacer'), ligne: refLigneDurable, vers: lieu, n: quantite, nouvelle: refLigneDurable.optional() }) },
  credits: { forme: 1, schema: z.strictObject({ type: z.literal('credits'), delta: z.int() }) },
};

// ───────────────────────────────────────────────────────────── the decisions

const refus = (code: string, raison: string, champ?: string): Decision => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });
const serrer = (v: number, bas: number, haut: number): number => Math.min(haut, Math.max(bas, v));
const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

/** The two measures of a value that goes down and up: what it REALLY moved by, never what was asked. */
const mesureDe = (perte: string, gain: string, reel: number, cible: string, ecart: number): Mesure[] =>
  (reel === 0 ? [] : [{ nom: reel < 0 ? perte : gain, valeur: Math.abs(reel), cible, ecart }]);

/** One roll of the tool as the journal keeps it: every die, with its faces. */
function jetInscrit(cle: string, sujet: string, source: Jet['source'], r: { des: De[]; faces: number; total: number | null; bonus: number }, plus: Partial<Jet> = {}): Jet {
  const formule = `${r.des.length}d${r.faces}${r.bonus === 0 ? '' : r.bonus > 0 ? `+${r.bonus}` : r.bonus}`;
  return {
    cle, ...(MOTIF_FORMULE.test(formule) ? { formule } : {}), des: r.des.map((d) => ({ faces: r.faces, valeur: d.valeur, garde: d.garde })),
    bonus: r.bonus, total: r.total, source, sujet, ...plus,
  };
}

/**
 * What an attribute adds to a test, by share: its modifier, and the penalty the armour puts on it. The two are those of
 * `testCompetence`, which counts them when the attribute is known before the dice. `null` for an attribute the sheet does not have.
 */
export function partsAttribut(fiche: Fiche, attribut: string): { nom: string; valeur: number }[] | null {
  if (!Object.hasOwn(fiche.mods ?? {}, attribut)) return null;
  const malus = Number(fiche.malus_tests?.[attribut]) || 0;
  return [{ nom: attribut, valeur: Number(fiche.mods[attribut]) || 0 }, ...(malus === 0 ? [] : [{ nom: 'armure', valeur: malus }])];
}

const NOMS_SAUVEGARDE: Record<string, string> = { physique: 'physique', evasion: 'évasion', mentale: 'mentale' };
const somme = (bonus: readonly { valeur: number }[]): number => bonus.reduce((s, b) => s + b.valeur, 0);

/** The rolls of a command `jet`, or a refusal. With `total`, the roll was made on the table and nothing is drawn. */
function jeter(fiche: Fiche, catalogue: Catalogue, c: Commande, sujet: string, hasard: Hasard): { quoi: string | null; jets: Jet[] } | Decision {
  const d = c.donnees as { genre: (typeof GENRES_JET_PJ)[number]; competence?: string; attribut?: string; sauvegarde?: string; arme?: string; options?: string[]; total?: number };
  const reel = () => hasard.reel();
  const source = c.acteur.porte === 'app' ? 'app' : 'serveur';
  const famille = d.genre;
  const dit = (cle: string, quoi: string | null, plus: Partial<Jet> = {}) =>
    ({ quoi, jets: [{ cle, des: null, total: d.total!, source: 'table' as const, sujet, famille, ...plus }] });
  // A sheet the tool cannot compute (a catalogue without its level progression) has no figure: none is made up, the total said holds it.
  if (d.total === undefined && !fiche.pv) return refus('fiche_non_calculee', 'La fiche de ce personnage ne se calcule pas : dire le total lancé à la table.', 'total');
  if (d.attribut !== undefined && fiche.mods?.[d.attribut] === undefined) return refus('attribut_inconnu', 'Cette caractéristique n\'existe pas.', 'attribut');

  if (d.genre === 'competence') {
    // No skill named: any skill the character never learnt, which the tool counts at −1.
    const connue = d.competence === undefined ? undefined : (catalogue.natures.competences ?? []).find((x) => x.cle === d.competence);
    if (d.competence !== undefined && !connue) return refus('competence_inconnue', 'Cette compétence n\'est pas au catalogue.', 'competence');
    const quoi = connue?.nom ?? null;
    const sys = { ...(connue ? { competence: connue.cle } : {}), ...(d.attribut === undefined ? {} : { attribut: d.attribut }) };
    if (d.total !== undefined) return dit('competence', quoi, { sys });
    // The attribute may be chosen once the dice are seen: its share and the armour's are then left out of the total.
    const r = testCompetence(fiche, connue?.cle ?? '', d.attribut ?? 'FOR', d.options ?? [], reel);
    const bonus = d.attribut === undefined ? r.bonus.slice(0, 1) : r.bonus;
    const total = r.total - somme(r.bonus) + somme(bonus);
    return { quoi, jets: [jetInscrit('competence', sujet, source, { des: r.des, faces: 6, total, bonus: somme(bonus) }, { famille, sys: { ...sys, bonus, options: r.options, relancable: r.relancable } })] };
  }
  if (d.genre === 'attribut') {
    if (d.attribut === undefined) return refus('attribut_manquant', 'Dire quelle caractéristique est testée.', 'attribut');
    const sys = { attribut: d.attribut };
    if (d.total !== undefined) return dit('attribut', d.attribut, { sys });
    const des = lancer(2, 6, reel).map((v) => ({ valeur: v, garde: true }));
    const bonus = Number(fiche.mods[d.attribut]) + (Number(fiche.malus_tests?.[d.attribut]) || 0);
    return { quoi: d.attribut, jets: [jetInscrit('attribut', sujet, source, { des, faces: 6, total: somme(des) + bonus, bonus }, { famille, sys })] };
  }
  if (d.genre === 'sauvegarde') {
    const score = d.sauvegarde === undefined ? undefined : fiche.sauvegardes?.[d.sauvegarde];
    if (typeof score !== 'number') return refus('sauvegarde_inconnue', 'Dire quelle sauvegarde est lancée : physique, évasion ou mentale.', 'sauvegarde');
    const plus = { seuil: score, sys: { sauvegarde: d.sauvegarde } };
    const quoi = NOMS_SAUVEGARDE[d.sauvegarde!] ?? d.sauvegarde!;
    if (d.total !== undefined) return dit('sauvegarde', quoi, plus);
    const r = sauvegarde(fiche, d.sauvegarde!, reel);
    return { quoi, jets: [jetInscrit('sauvegarde', sujet, source, { ...r, bonus: 0 }, { famille, ...plus })] };
  }
  if (d.genre === 'initiative') {
    if (d.total !== undefined) return dit('initiative', null);
    const r = initiative(fiche, reel);
    return { quoi: null, jets: [jetInscrit('initiative', sujet, source, { ...r, bonus: somme(r.bonus) }, { famille })] };
  }
  const arme = d.arme === undefined ? undefined : armeDe(fiche, d.arme);
  if (!arme) return refus('arme_inconnue', 'Cette arme n\'est pas dans l\'équipement à portée du personnage.', 'arme');
  const quoi = String(arme.nom);
  const sys = { arme: arme.id, mode: arme.nom };
  if (d.total !== undefined) return dit('toucher', quoi, { sys });
  if (!analyserDes(String(arme.degats))) return refus('arme_sans_degats', 'Les dégâts de cette arme ne sont pas une formule de dés.', 'arme');
  const r = attaque(fiche, arme, reel);
  return {
    quoi,
    jets: [
      ...(r.des.length > 0 ? [jetInscrit('toucher', sujet, source, { ...r, bonus: somme(r.bonus) }, { famille, sys })] : []),
      ...(r.degats ? [jetInscrit('degats', sujet, source, r.degats, { famille, sys })] : []),
    ],
  };
}

function decider(l: Lecture<ContextePj>, c: Commande, hasard: Hasard): Decision {
  const espace = c.espace!;
  const etat = l.etat<EtatPj>(espace);
  const qui = participantDe(espace);
  const pid = l.participant(qui)?.pid;
  if (!etat || pid === undefined) return refus('participant_inconnu', 'Ce personnage n\'est pas dans la séance.');
  const scene = l.etat<EtatFil>('fil')?.scene ?? null;
  const d = c.donnees as Record<string, never> & { delta: number; duree: 'scene' | 'jour'; ligne: string; vers: Lieu; lieu: Lieu; n?: number; qte: number; id?: string; nom?: string; capacite: string; fait: boolean };

  /** One entry: the sentence of the game master names the character by its key, the one of the player does not name it. */
  const une = (e: Partial<EntreeDecidee>, modele: string, donnees: Record<string, unknown>, parts: { table?: PartLue; soi?: Record<string, unknown> } = {}): Decision => ({
    entrees: [{
      sorte: c.sorte, forme: c.forme, regles: 1, donnees: c.donnees, ecarts: [], annulable: 'toujours',
      dit: { modele, donnees: { qui, ...donnees } },
      ...(parts.table || parts.soi ? { public: { table: parts.table ?? null, ...(parts.soi ? { soi: { [qui]: { modele, donnees: parts.soi } } } : {}) } } : {}),
      ...(c.remplace === undefined ? {} : { remplace: c.remplace }), ...(c.cause === undefined ? {} : { cause: c.cause }), ...e,
    }],
  });
  /** An addition whose real effect may be smaller than what was asked. */
  const compte = (avant: number, bas: number, haut: number) => {
    // A value already above its maximum (a sheet refreshed lower) comes back into its bounds, as the fold does.
    const reste = serrer(avant + d.delta, bas, haut);
    return { reel: reste - avant, reste, dit: { delta: reste - avant, reste, ...(reste - avant === d.delta ? {} : { demande: d.delta }) } };
  };
  const mesures = (m: Mesure[]) => (m.length === 0 ? {} : { mesures: m });
  const unObjetDe = (n: string): ObjetPj | null => objetDeLigne(etat, n, l.systeme);
  const ligneInconnue = () => refus('ligne_inconnue', 'Le personnage n\'a pas cet objet.', 'ligne');
  const pasAssez = (o: ObjetPj) => refus('stock_insuffisant', o.qte === 0 ? `Il ne reste plus de « ${o.nom} ».` : `Il ne reste que ${o.qte} « ${o.nom} ».`, 'delta');
  const surObjet = (e: Partial<EntreeDecidee>, donnees: Record<string, unknown>) => une(e, 'swn.pj.objet', donnees, { soi: donnees });

  switch (c.sorte.slice(c.sorte.indexOf(':') + 1)) {
    case 'pv': {
      const r = compte(etat.jeu.pv_actuels, 0, etat.derive.pv_max);
      return une(
        { ecarts: [nombre(espace, '/jeu/pv_actuels', d.delta, BORNES_PV)], ...mesures(mesureDe('swn.pv_perdus', 'swn.pv_rendus', r.reel, qui, 0)) },
        'swn.pj.pv', r.dit,
        { ...(r.reel < 0 ? { table: { modele: 'swn.pj.touche', donnees: { qui: pid } } } : {}), soi: { delta: r.reel, reste: r.reste } },
      );
    }
    case 'tension': {
      const r = compte(etat.jeu.tension, 0, etat.derive.tension_max);
      return une({ ecarts: [nombre(espace, '/jeu/tension', d.delta, BORNES_TENSION)] }, 'swn.pj.tension', r.dit, { soi: { delta: r.reel, reste: r.reste } });
    }
    case 'effort': {
      const avant = etat.jeu.effort_engage[d.duree];
      if (d.delta > effortLibre(etat)) return refus('effort_insuffisant', `Il ne reste que ${effortLibre(etat)} point(s) d'Effort.`, 'delta');
      if (avant + d.delta < 0) return refus('effort_non_engage', `Seulement ${avant} point(s) d'Effort à rendre.`, 'delta');
      const donnees = { duree: d.duree, delta: d.delta, engage: avant + d.delta };
      return une({
        ecarts: [
          nombre(espace, `/jeu/effort_engage/${d.duree}`, d.delta, BORNES_EFFORT),
          ...(d.duree === 'scene' && d.delta > 0 && etat.scene_effort !== scene ? [valeur(espace, '/scene_effort', etat.scene_effort, scene)] : []),
        ],
        ...mesures(mesureDe('swn.effort_rendu', 'swn.effort_engage', d.delta, qui, 0)),
      }, 'swn.pj.effort', donnees, { soi: donnees });
    }
    case 'effort_rendre': {
      const avant = etat.jeu.effort_engage[d.duree];
      if (avant === 0) return refus('effort_non_engage', 'Aucun Effort à rendre.', 'duree');
      const donnees = { duree: d.duree, delta: -avant, engage: 0 };
      return une({
        ecarts: [
          nombre(espace, `/jeu/effort_engage/${d.duree}`, -avant, BORNES_EFFORT),
          ...(d.duree === 'scene' && etat.scene_effort !== null ? [valeur(espace, '/scene_effort', etat.scene_effort, null)] : []),
        ],
        ...mesures(mesureDe('swn.effort_rendu', 'swn.effort_engage', -avant, qui, 0)),
      }, 'swn.pj.effort', donnees, { soi: donnees });
    }
    case 'usage': {
      const deja = etat.usages[d.capacite];
      const faite = deja !== undefined && deja.scene === scene;
      if (d.fait && faite) return refus('usage_deja_fait', 'Cette capacité a déjà servi dans cette scène.', 'capacite');
      if (!d.fait && deja === undefined) return refus('usage_pas_fait', 'Cette capacité n\'a pas servi.', 'capacite');
      const nom = nomCapacite(d);
      const donnees = { capacite: d.capacite, ...(nom === undefined ? {} : { nom }), fait: d.fait };
      return une({ ecarts: [valeur(espace, `/usages/${d.capacite}`, deja, d.fait ? { scene } : undefined)] }, 'swn.pj.usage', donnees, { soi: donnees });
    }
    case 'charges': {
      const o = unObjetDe(d.ligne);
      if (!o) return ligneInconnue();
      if (!o.charges) return refus('sans_charges', `« ${o.nom} » n'a pas de charges.`, 'ligne');
      const r = compte(etat.jeu.lignes[d.ligne]!.charges_restantes!, 0, o.charges.max);
      return une({ ecarts: [nombre(espace, `/jeu/lignes/${d.ligne}/charges_restantes`, d.delta, [0, { chemin: `/derive/charges/${d.ligne}` }])] },
        'swn.pj.charges', { nom: o.nom, ...r.dit }, { soi: { nom: o.nom, delta: r.reel, reste: r.reste } });
    }
    case 'objet_deplacer': {
      const o = unObjetDe(d.ligne);
      if (!o) return ligneInconnue();
      if (o.qte === 0) return pasAssez(o);
      if (o.lieu === d.vers) return refus('deja_la', `« ${o.nom} » est déjà à cette place.`, 'vers');
      const n = Math.min(d.n ?? o.qte, o.qte);
      const donnees = { geste: 'deplace', nom: o.nom, delta: n, reste: o.qte, lieu: d.vers };
      if (n === o.qte) {
        // The place of a line of the sheet is a field the report compares; the one of a line born in session is not.
        return surObjet(o.de_seance
          ? { ecarts: [valeur(espace, `/stock/${d.ligne}/lieu`, o.lieu, d.vers)], durables: [durable(espace, { type: 'deplacer', ligne: d.ligne, vers: d.vers, n })] }
          : { ecarts: [valeur(espace, `/jeu/lignes/${d.ligne}/etat`, o.lieu, d.vers)] }, donnees);
      }
      const nouvelle = `s-${hasard.cle()}`;
      return surObjet({
        ecarts: [ecartStock(espace, d.ligne, -n), ...naissanceLigne(espace, nouvelle, { ...(o.id === null ? { nom: o.nom } : { id: o.id }), qte: n, lieu: d.vers }, o.charges)],
        durables: [durable(espace, { type: 'deplacer', ligne: refLigne(d.ligne), vers: d.vers, n, nouvelle })],
      }, donnees);
    }
    case 'objet_quantite': {
      const o = unObjetDe(d.ligne);
      if (!o) return ligneInconnue();
      if (o.qte + d.delta < 0) return pasAssez(o);
      return surObjet({
        ecarts: [ecartStock(espace, d.ligne, d.delta)],
        durables: [d.delta < 0 ? durableConsommer(espace, d.ligne, -d.delta)
          : durable(espace, { type: 'ajouter', ligne: refLigne(d.ligne), ...(o.id === null ? { nom: o.nom } : { id: o.id }), qte: d.delta, lieu: o.lieu })],
      }, { geste: 'quantite', nom: o.nom, delta: d.delta, reste: o.qte + d.delta, lieu: o.lieu });
    }
    case 'objet_ajouter': {
      const connu = d.id === undefined ? undefined : objetDe(catalogueDuContexte(l.systeme).catalogue, d.id);
      if (d.id !== undefined && !connu) return refus('objet_inconnu', 'Cet objet n\'est pas au catalogue : lui donner un nom libre.', 'id');
      const nouvelle = `s-${hasard.cle()}`;
      const quoi = d.id === undefined ? { nom: d.nom! } : { id: d.id };
      const max = Number(connu?.donnees?.charges);
      return surObjet({
        ecarts: naissanceLigne(espace, nouvelle, { ...quoi, qte: d.qte, lieu: d.lieu }, Number.isInteger(max) && max > 0 ? { restantes: max, max } : null),
        durables: [durable(espace, { type: 'ajouter', ligne: nouvelle, ...quoi, qte: d.qte, lieu: d.lieu })],
      }, { geste: 'ajoute', nom: connu?.nom ?? d.nom!, delta: d.qte, reste: d.qte, lieu: d.lieu });
    }
    case 'objet_retirer': {
      const o = unObjetDe(d.ligne);
      if (!o) return ligneInconnue();
      if (o.qte === 0 && !o.de_seance) return pasAssez(o);
      return surObjet({
        ecarts: o.de_seance
          ? [
            valeur(espace, `/stock/${d.ligne}`, etat.stock[d.ligne]),
            ...(etat.jeu.lignes[d.ligne] ? [valeur(espace, `/jeu/lignes/${d.ligne}`, etat.jeu.lignes[d.ligne])] : []),
            ...(etat.derive.charges[d.ligne] === undefined ? [] : [valeur(espace, `/derive/charges/${d.ligne}`, etat.derive.charges[d.ligne])]),
          ]
          : [ecartStock(espace, d.ligne, -o.qte)],
        durables: [durable(espace, { type: 'retirer', ligne: refLigne(d.ligne) })],
      }, { geste: 'retire', nom: o.nom, delta: -o.qte, reste: 0, lieu: o.lieu });
    }
    case 'credits': {
      const avant = etat.credits + etat.credits_delta;
      if (avant + d.delta < 0) return refus('credits_insuffisants', `Il n'a que ${avant} crédits.`, 'delta');
      const donnees = { delta: d.delta, reste: avant + d.delta };
      return une({
        ecarts: [nombre(espace, '/credits_delta', d.delta, [{ chemin: '/derive/credits_plancher' }, null])], durables: [durable(espace, { type: 'credits', delta: d.delta })],
      }, 'swn.pj.credits', donnees, { soi: donnees });
    }
    case 'jet': {
      const r = jeter(ficheDeSeance(etat, l.systeme), l.systeme.personnages.catalogue, c, qui, hasard);
      if (!('jets' in r)) return r;
      const genre = c.donnees.genre as string;
      const totaux = r.jets.map((j) => ({ cle: j.cle, total: j.total ?? null }));
      // The roll a player makes is made in front of everyone. One the game master makes for a character may be secret: it stays with them.
      const table = c.acteur.role !== 'joueur' ? undefined : {
        modele: 'swn.pj.jet',
        donnees: { qui: pid, genre, quoi: r.quoi, jets: r.jets.map((j) => ({ famille: j.cle, des: j.des ?? null, total: j.total ?? null, source: j.source, sujet: pid })) },
      };
      // A skill rolled without its attribute is completed later: the name drawn here is how the attribute finds this roll.
      if (genre === 'competence' && c.donnees.attribut === undefined && c.donnees.total === undefined) hasard.cle();
      return une({ jets: r.jets }, 'swn.pj.jet', { genre, quoi: r.quoi, jets: totaux }, table ? { table } : {});
    }
    case 'jet_completer': {
      // The core found the roll by its drawn name (`suit`): without it, no roll that still counts waits for an attribute.
      if (c.cause === undefined) return refus('jet_inconnu', 'Ce jet n\'attend pas de caractéristique.', 'jet');
      const attribut = c.donnees.attribut as string;
      const parts = partsAttribut(ficheDeSeance(etat, l.systeme), attribut);
      if (parts === null) return refus('attribut_inconnu', 'Cette caractéristique n\'existe pas.', 'attribut');
      const bonus = somme(parts);
      // `bonus_attribut` beside the `bonus` of the roll: `sys` is merged by key, and the share of the skill must stay.
      return une({ jets: [{ cle: 'complement', bonus, source: 'table', sujet: qui, sys: { attribut, bonus_attribut: parts } }] }, 'swn.pj.jet_complete', { attribut, bonus });
    }
    default: return refus('commande_inconnue', 'Cette commande n\'existe pas.');
  }
}

/** The deltas that open a line born in session, with its charges when the object has some. */
function naissanceLigne(espace: string, nom: string, s: z.infer<typeof schemaStockSeance>, charges: { restantes: number; max: number } | null): Ecart[] {
  return [
    valeur(espace, `/stock/${nom}`, undefined, s),
    ...(charges ? [valeur(espace, `/derive/charges/${nom}`, undefined, charges.max), valeur(espace, `/jeu/lignes/${nom}`, undefined, { charges_restantes: charges.restantes })] : []),
  ];
}

// ───────────────────────────────────────────────────────────── what is shown and said

/** What the one who holds the character sees of it in session (`vuePour`): the figures of the moment and the inventory. */
export interface VuePj {
  nom: string;
  pv: { actuels: number; max: number }; tension: { actuelle: number; max: number };
  effort: { scene: number; jour: number; max: number; libres: number };
  ca: number; credits: number;
  usages: string[];
  inventaire: Record<Lieu, ObjetPj[]>;
}

const NOMS_LIEU: Record<Lieu, string> = { pret: 'prêt', range: 'rangé', bord: 'laissé à bord' };
const nomDuJet = (genre: string, quoi: string | null): string => {
  if (genre === 'competence') return quoi === null ? 'jet de compétence non apprise' : `jet de ${quoi}`;
  if (genre === 'attribut') return `jet de ${quoi}`;
  if (genre === 'attaque') return `attaque « ${quoi} »`;
  return quoi === null ? genre : `${genre} ${quoi}`;
};
const points = (n: number): string => `${n} point${n > 1 ? 's' : ''}`;

/** The sentence of an entry (§ 3.8). Without a name (the player's own part), it only states what changed. */
function dire(dit: Dit, noms: Noms): string {
  const d = dit.donnees as Record<string, never> & { qui?: string; delta: number; demande?: number; reste: number; duree: string; engage: number; nom: string; geste: string; lieu: Lieu; capacite: string; fait: boolean; genre: string; quoi: string | null; jets: { cle?: string; famille?: string; total: number | null }[]; n: number };
  const qui = d.qui === undefined ? undefined : noms[d.qui];
  const tete = qui === undefined ? '' : `${qui} : `;
  const phrase = (corps: string): string => { const t = `${tete}${corps}.`; return t[0]!.toUpperCase() + t.slice(1); };
  const demande = d.demande === undefined ? '' : ` (${signe(d.demande)} demandés)`;
  switch (dit.modele) {
    case 'swn.pj.touche': return `${qui ?? 'Quelqu’un'} perd des PV.`;
    case 'swn.pj.pv': return phrase(`${d.delta === 0 ? 'aucun PV changé' : `${signe(d.delta)} PV`}${demande}, reste ${d.reste}`);
    case 'swn.pj.tension': return phrase(`${d.delta === 0 ? 'tension inchangée' : `${signe(d.delta)} de tension`}${demande}, total ${d.reste}`);
    case 'swn.pj.effort': {
      const pour = d.duree === 'scene' ? 'pour la scène' : 'pour la journée';
      const n = points(Math.abs(d.delta));
      if (qui !== undefined) return `${qui} ${d.delta > 0 ? 'engage' : 'reprend'} ${n} d’Effort ${pour}.`;
      return `Effort : ${n} ${d.delta > 0 ? 'engagé' : 'rendu'}${Math.abs(d.delta) > 1 ? 's' : ''} ${pour}, ${d.engage} en jeu.`;
    }
    case 'swn.pj.effort_a_rendre': return phrase(`rendre ${points(d.n)} d’Effort, la scène a changé`);
    case 'swn.pj.usage': {
      const nom = nomCapacite(d);
      return phrase(`${nom === undefined ? 'capacité' : `« ${nom} »,`} ${d.fait ? 'utilisée pour cette scène' : 'de nouveau disponible'}`);
    }
    case 'swn.pj.charges': return phrase(`${d.nom}, ${signe(d.delta)} charge${Math.abs(d.delta) > 1 ? 's' : ''}${demande}, reste ${d.reste}`);
    case 'swn.pj.objet': {
      if (d.geste === 'deplace') return phrase(`${d.nom}${d.delta < d.reste || d.delta > 1 ? ` (${d.delta})` : ''}, ${NOMS_LIEU[d.lieu]}`);
      if (d.geste === 'ajoute') return phrase(`${d.nom}${d.delta > 1 ? ` (${d.delta})` : ''} ajouté à l’équipement, ${NOMS_LIEU[d.lieu]}`);
      if (d.geste === 'retire') return phrase(`${d.nom} retiré de l’équipement`);
      return phrase(`${d.nom} ${signe(d.delta)}, reste ${d.reste}`);
    }
    case 'swn.pj.credits': return phrase(`${signe(d.delta)} crédits, total ${d.reste}`);
    case 'swn.pj.jet': {
      const totaux = d.jets.map((j) => `${(j.cle ?? j.famille) === 'degats' ? 'dégâts ' : ''}${j.total ?? '?'}`).join(', ');
      return phrase(`${nomDuJet(d.genre, d.quoi)}, ${totaux}`);
    }
    case 'swn.pj.jet_complete': return phrase(`${dit.donnees.attribut as string} compté dans le jet, ${signe(dit.donnees.bonus as number)}`);
    default: return phrase(dit.modele);
  }
}

/** The module of a player character (§ 5.1). */
export const modulePj: ModuleSeance<EtatPj, ContextePj> = {
  cle: CLE_PJ, role: 'entite', regles: 1, forme: 1,
  commandes, chemins, durables,
  vide,
  valider: (brut) => {
    const r = schemaEtatPj.safeParse(brut);
    if (r.success) return { etat: r.data as unknown as EtatPj };
    const i = r.error.issues[0]!;
    return { erreur: { chemin: `/${i.path.join('/')}`, raison: i.message } };
  },
  migrer: (etat) => etat as EtatPj,
  decider,
  verifierJoueur: (_l, c, tenus) => c.acteur.pour !== undefined && tenus.includes(c.acteur.pour) && c.espace === `entite:${c.acteur.pour}`,
  // Nothing of a character's figures is shown to the table: what it sees comes from the thread and from the episodes.
  vue: () => null,
  vuePour: (etat, l, tenus): VuePj | null => {
    const cle = tenus.find((k) => l.etat<EtatPj>(`entite:${k}`)?.source?.id === etat.source.id && l.participant(k)?.genre === CLE_PJ);
    if (cle === undefined) return null;
    const scene = l.etat<EtatFil>('fil')?.scene ?? null;
    return {
      nom: l.participant(cle)!.nom,
      pv: { actuels: etat.jeu.pv_actuels, max: etat.derive.pv_max }, tension: { actuelle: etat.jeu.tension, max: etat.derive.tension_max },
      effort: { ...etat.jeu.effort_engage, max: etat.derive.effort_max, libres: effortLibre(etat) },
      ca: ficheDeSeance(etat, l.systeme).ca, credits: etat.credits + etat.credits_delta,
      usages: Object.entries(etat.usages).filter(([, u]) => u.scene === scene).map(([k]) => k).sort(),
      inventaire: inventaireDe(etat, l.systeme),
    };
  },
  dire,
  // The Effort of the scene does not come back alone: it is offered as soon as the scene in play is another one.
  propositions: (l, espace) => {
    const etat = l.etat<EtatPj>(espace);
    const scene = l.etat<EtatFil>('fil')?.scene ?? null;
    if (!etat || scene === null || etat.jeu.effort_engage.scene === 0 || etat.scene_effort === scene) return [];
    const qui = participantDe(espace);
    return [{
      cle: 'effort_rendre', dit: { modele: 'swn.pj.effort_a_rendre', donnees: { qui, n: etat.jeu.effort_engage.scene } },
      commande: { sorte: `${CLE_PJ}:effort_rendre`, forme: 1, donnees: { duree: 'scene' }, espace, pour: qui },
    }];
  },
};
