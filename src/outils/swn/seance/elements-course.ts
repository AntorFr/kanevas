import { z } from 'zod';

import { analyserDes } from '../personnages/des.js';
import { schemaArmeResolue, schemaAjustementsCombat, schemaBonusCourse, schemaSourceCombat } from './types-combat.js';
import { POSTES } from './vaisseau.js';

/**
 * The element of preparation `swn/course` (session model § 5.5, § 7.5): a whole race as data. Its stages, routes, cards and
 * points are here, its rules are in `course.ts`: another race is written without code.
 */

/** The genre of the element, which is also the key of the module that plays it. */
export const GENRE_COURSE = 'swn/course';
/** The shape of its `donnees`. */
export const FORME_ELEMENT_COURSE = 1;

/** A key that goes into the paths of the deltas and into the public parts. */
const cle = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
const nom = z.string().min(1).max(120);
const texte = z.string().min(1).max(8000);

/**
 * What a card does, as CLOSED codes: the rules read them, never the name nor the text of the card.
 *
 * - `jet`: +n to the race roll of the stage; `ca`: +n to its AC until the end of the stage; `pc`: +n command points;
 * - `reparer`: a repair without a roll;
 * - `brouiller`: another competitor loses n command points, at once when it plays later in the stage, else at the next one;
 * - `mine`: a roll of damage, less the armour, on the ship just behind, or the patrol out of the stage.
 */
export const schemaEffetCarte = z.discriminatedUnion('t', [
  z.strictObject({ t: z.literal('jet'), n: z.int().min(1).max(12) }),
  z.strictObject({ t: z.literal('ca'), n: z.int().min(1).max(12) }),
  z.strictObject({ t: z.literal('pc'), n: z.int().min(1).max(12) }),
  z.strictObject({ t: z.literal('reparer') }),
  z.strictObject({ t: z.literal('brouiller'), n: z.int().min(1).max(12) }),
  z.strictObject({ t: z.literal('mine'), degats: z.string().max(12) }),
]);
/** What a card does. */
export type EffetCarte = z.infer<typeof schemaEffetCarte>;

/** A card picked up in a crate. The draw pile holds `exemplaires` of it, two when nothing is said. */
export const schemaCarte = z.strictObject({ cle, nom, texte, effet: schemaEffetCarte, exemplaires: z.int().min(1).max(20).optional() });
/** A card. */
export type Carte = z.infer<typeof schemaCarte>;
/** How many of each card the pile holds when the element does not say. */
export const EXEMPLAIRES = 2;

/** A route through a stage: what it adds to the race roll, and the total under which the ship hits something (`choc`). */
export const schemaRoute = z.strictObject({ cle, nom: nom.optional(), bonus: z.int(), choc: z.int().min(1).optional() });
/** A route. */
export type Route = z.infer<typeof schemaRoute>;

/**
 * What a stage changes in the rules. Every flag is optional.
 *
 * - `chauffe`: a warm-up lap: its points give the starting order and are counted apart; no crate;
 * - `caisses`: how many crates may be picked up; `depart`: the standing start, where a boosted ship that overtakes is hit;
 * - `rocher`: a rock may be shot, which spares the shock; `aveugle`: −2 to the race roll until the sensors are read;
 * - `eruption`: −2 to every roll at the comms, a disturbance on the players' ships, −2 command points on the others;
 * - `tirs`: added to every roll to hit; `patrouille`: whom two fighters hunt; `double`: the points count twice;
 * - `fin`: no stage, the arrival: nothing is played there.
 */
export const schemaDrapeaux = z.strictObject({
  chauffe: z.literal(true).optional(),
  caisses: z.int().min(1).max(12).optional(),
  depart: z.literal(true).optional(),
  rocher: z.literal(true).optional(),
  aveugle: z.literal(true).optional(),
  eruption: z.literal(true).optional(),
  tirs: z.int().optional(),
  patrouille: z.enum(['deux', 'premier']).optional(),
  double: z.literal(true).optional(),
  fin: z.literal(true).optional(),
});
/** The flags of a stage. */
export type Drapeaux = z.infer<typeof schemaDrapeaux>;

/**
 * A stage. `scene`: the key of the scene that is launched with it; absent, the scene in play stays. `image`: the file the players see
 * behind their ranking; absent, the picture the setting of its scene shows. `lire` is read aloud,
 * `regles` and `infos` are the GM's. `obstacle`: what stands in the way, in words; its presence raises by 4 the shock of a
 * boosted ship.
 */
export const schemaEtape = z.strictObject({
  cle, titre: nom, court: nom.optional(), scene: z.string().min(1).max(64).optional(), image: z.string().min(1).max(200).optional(),
  lire: texte.optional(), regles: texte.optional(), infos: texte.optional(),
  obstacle: nom.optional(),
  drapeaux: schemaDrapeaux.default({}),
  routes: z.array(schemaRoute).max(8),
});
/** A stage. */
export type Etape = z.infer<typeof schemaEtape>;

/**
 * How a ship of the GM flies: what `conduire` proposes. Absent: an ordinary one, which never shoots of its own accord.
 * `favori` does not boost at an obstacle; `champion` shoots at the ship in front, no fighter hunts it, it is never blind;
 * `brute` shoots too.
 */
export const PROFILS_CONDUITE = ['favori', 'champion', 'brute'] as const;

/**
 * A competitor. `source` is a combat sheet, a ship already in the session, or an improvised one (§ 6.6); its figures are
 * COPIED when it is engaged. The race adjusts them for itself.
 *
 * - `a_nous`: the players fly it; absent, it follows the crew of the sheet or the side of the ship.
 * - `bonus_course`: added to each of its race rolls, and to nothing else (§ 5.5).
 * - `reparation`: the level its repairs count, when it is not the one of its crew.
 * - `seul`: alone aboard: a general action takes its whole turn.
 * - `route`: the key of the route it takes of its own accord when the stage has it.
 */
export const schemaConcurrentElement = z.strictObject({
  cle, nom, source: schemaSourceCombat, ajustements: schemaAjustementsCombat.optional(),
  a_nous: z.boolean().optional(), bonus_course: schemaBonusCourse.optional(), reparation: z.int().min(0).optional(),
  seul: z.literal(true).optional(),
  profil: z.enum(PROFILS_CONDUITE).optional(), route: cle.optional(),
});
/** A competitor of the element. */
export type ConcurrentElement = z.infer<typeof schemaConcurrentElement>;

/** The fighters of the patrol: one set of figures for all of them. `toucher` is their bonus to hit. */
export const schemaPatrouille = z.strictObject({
  nom, ca: z.int(), toucher: z.int(),
  arme: schemaArmeResolue.pick({ nom: true, degats: true, perforant: true, traits: true }).partial({ perforant: true, traits: true }),
});

/**
 * The `donnees` of the element. `bareme`: the points of each place, the first first; a place beyond gives 0. `zero_pv`: what a
 * ship at 0 hit points loses when the stage is validated (`points`, as a positive number, never below 0 in all), and the hit
 * points it starts again with.
 */
export const schemaElementCourse = z.strictObject({
  titre: nom,
  bareme: z.array(z.int().min(0)).min(1).max(32),
  zero_pv: z.strictObject({ points: z.int().min(0), pv: z.int().min(1) }),
  patrouille: schemaPatrouille.optional(),
  concurrents: z.array(schemaConcurrentElement).min(1).max(10),
  etapes: z.array(schemaEtape).min(1).max(40),
  cartes: z.array(schemaCarte).max(24),
});
/** A race, as it is prepared. */
export type ElementCourse = z.infer<typeof schemaElementCourse>;

/** The names a competitor cannot bear: what a shot may aim at besides a ship. */
const RESERVES = /^(rocher|patrouille|chasseur-[0-9]+)$/;

/** What the strict schema cannot say of a race: the first fault, in words, or `null`. */
export function verifierElementCourse(donnees: unknown): string | null {
  const d = schemaElementCourse.parse(donnees);
  const double = (quoi: string, cles: readonly string[]): string | null => {
    const k = cles.find((c, i) => cles.indexOf(c) !== i);
    return k === undefined ? null : `${quoi} : la clé « ${k} » sert deux fois`;
  };
  const formule = (f: string): boolean => analyserDes(f) !== null;
  for (const c of d.concurrents) {
    if (RESERVES.test(c.cle)) return `concurrents : la clé « ${c.cle} » est réservée`;
    const poste = c.ajustements?.equipiers?.flatMap((e) => e.postes).find((p) => !(POSTES as readonly string[]).includes(p));
    if (poste !== undefined) return `concurrents : « ${c.nom} » a un poste inconnu, « ${poste} »`;
  }
  for (const e of d.etapes) {
    const faute = double(`étape « ${e.titre} », routes`, e.routes.map((r) => r.cle));
    if (faute) return faute;
    if (!e.drapeaux.fin && e.routes.length === 0) return `étape « ${e.titre} » : il faut au moins une route`;
    if (e.drapeaux.patrouille && !d.patrouille) return `étape « ${e.titre} » : la course n'a pas de patrouille`;
    if (e.drapeaux.caisses !== undefined && (d.cartes.length === 0 || e.drapeaux.chauffe)) return `étape « ${e.titre} » : pas de caisses ${e.drapeaux.chauffe ? 'pendant la chauffe' : 'sans cartes'}`;
  }
  const fin = d.etapes.findIndex((e) => e.drapeaux.fin);
  if (fin >= 0 && fin !== d.etapes.length - 1) return 'étapes : l’arrivée est la dernière';
  const mine = d.cartes.find((c) => c.effet.t === 'mine' && !formule(c.effet.degats));
  if (mine) return `carte « ${mine.nom} » : dégâts illisibles`;
  if (d.patrouille && !formule(d.patrouille.arme.degats)) return 'patrouille : dégâts illisibles';
  return double('concurrents', d.concurrents.map((c) => c.cle)) ?? double('étapes', d.etapes.map((e) => e.cle)) ?? double('cartes', d.cartes.map((c) => c.cle));
}

/** The genre, as the tool declares it (`ContributionSeance.genresElement`). */
export const genreCourse = {
  genre: GENRE_COURSE, libelle: 'Course', forme: FORME_ELEMENT_COURSE, schema: schemaElementCourse,
  migrer: (donnees: unknown): unknown => donnees,
  verifier: verifierElementCourse,
};
