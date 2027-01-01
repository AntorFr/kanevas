import { z } from 'zod';

import { schemaCleParticipant, VUES_PARTICIPANT } from '../../table/seance/entree.js';
import { analyserDes } from '../personnages/des.js';
import { schemaAjustementsCombat, schemaArmeSaisie, schemaSourceCombat } from './types-combat.js';
import { CAMPS_VAISSEAU, POSTES } from './vaisseau.js';

/**
 * The element of preparation `swn/engagement` (session model § 7.5): a space fight as it is prepared. A line is ONE ship: where
 * it comes from (`source`, § 6.6), and nothing of its own but what THIS encounter adjusts. No figure of a hull is here.
 */

/** The genre of the element. The module that plays it is `swn/espace`. */
export const GENRE_ENGAGEMENT = 'swn/engagement';
/** The shape of its `donnees`. */
export const FORME_ELEMENT_ENGAGEMENT = 1;

/** The key of a line: it ends the key of the participant born of it. */
const cle = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
const nom = z.string().min(1).max(200);

/** How many of its own turns a fighter stays; absent, no limit. */
const duree = z.int().min(1).max(99).optional();

/**
 * A line. `pc`, `competence`, `bonus`, `initiative` and `equipiers` are the adjustments of the encounter
 * (`schemaAjustementsCombat`). `absent_si`: the key of a counter; once it is no longer at zero, the app PROPOSES to leave the
 * ship out (the one that was sabotaged in its hangar), and never does it alone.
 */
export const schemaLigneEngagement = z.strictObject({
  cle, source: schemaSourceCombat, nom: nom.optional(), portrait: z.string().min(1).optional(),
  camp: z.enum(CAMPS_VAISSEAU), vue: z.enum(VUES_PARTICIPANT).default('portrait'), duree,
  absent_si: z.string().min(1).max(64).optional(), ...schemaAjustementsCombat.shape,
});
/** A ship of an engagement. */
export type LigneEngagement = z.infer<typeof schemaLigneEngagement>;

/**
 * A weapon of an installation: `bonus` is its bonus to hit; absent, that of a crew of skill 1. `esquive` (§ 5.4 « Arme à
 * esquiver »): present, the weapon is one to DODGE, with no roll to hit; the pilot aimed at rolls against this difficulty. Only
 * an installation carries one, never a ship.
 */
export const schemaArmeInstallation = schemaArmeSaisie.extend({ bonus: z.int().optional(), esquive: z.int().optional() });
/**
 * An installation (a gun on the ground, a turret): it plays at its turn and shoots, but it has neither hull, nor command
 * points, nor engines: nobody flees it, and what it takes is the GM's to say. The players' screen does not show it.
 */
export const schemaInstallation = z.strictObject({
  cle, nom, camp: z.enum(CAMPS_VAISSEAU).default('ennemi'), duree, initiative: z.int().optional(), armes: z.array(schemaArmeInstallation).min(1).max(16),
});
/** An installation of an engagement. */
export type InstallationEngagement = z.infer<typeof schemaInstallation>;

/** The `donnees` of the element. */
export const schemaElementEngagement = z.strictObject({
  titre: nom,
  lignes: z.array(schemaLigneEngagement).max(24),
  installations: z.array(schemaInstallation).max(12).default([]),
});
/** A space fight, as it is prepared. */
export type ElementEngagement = z.infer<typeof schemaElementEngagement>;

const double = (cles: readonly string[]): string | undefined => cles.find((c, i) => cles.indexOf(c) !== i);

/** What the strict schema cannot say of a line: the first fault, in words, or `null`. Shared with a ship added in play. */
export function verifierLigneEngagement(l: Pick<LigneEngagement, 'equipiers' | 'source'>, dit: string): string | null {
  const postes = (l.equipiers ?? []).flatMap((e) => e.postes);
  const inconnu = postes.find((p) => !(POSTES as readonly string[]).includes(p));
  if (inconnu !== undefined) return `${dit} : poste inconnu, « ${inconnu} »`;
  const deux = double(postes);
  if (deux !== undefined) return `${dit} : le poste « ${deux} » a deux titulaires`;
  const deuxFois = double((l.equipiers ?? []).map((e) => e.participant));
  if (deuxFois !== undefined) return `${dit} : « ${deuxFois} » est deux fois à bord`;
  if ('participant' in l.source && !schemaCleParticipant.safeParse(l.source.participant).success) return `${dit} : participant illisible`;
  return null;
}

/** What the strict schema cannot say of an engagement: the first fault, in words, or `null`. */
export function verifierElementEngagement(donnees: unknown): string | null {
  const d = schemaElementEngagement.parse(donnees);
  const deux = double([...d.lignes, ...d.installations].map((x) => x.cle));
  if (deux !== undefined) return `la clé « ${deux} » sert deux fois`;
  for (const l of d.lignes) {
    const faute = verifierLigneEngagement(l, `ligne « ${l.cle} »`);
    if (faute !== null) return faute;
  }
  const membres = d.lignes.flatMap((l) => (l.equipiers ?? []).map((e) => e.participant));
  const partage = double(membres);
  if (partage !== undefined) return `« ${partage} » est à bord de deux vaisseaux`;
  const repris = double(d.lignes.flatMap((l) => ('participant' in l.source ? [l.source.participant] : [])));
  if (repris !== undefined) return `« ${repris} » est sur deux lignes`;
  for (const i of d.installations) {
    const arme = i.armes.find((a) => analyserDes(a.degats) === null);
    if (arme !== undefined) return `installation « ${i.cle} » : dégâts illisibles pour « ${arme.nom} »`;
    const cleArme = double(i.armes.map((a) => a.cle));
    if (cleArme !== undefined) return `installation « ${i.cle} » : la clé d'arme « ${cleArme} » sert deux fois`;
  }
  return null;
}

/** The keys of the lines that may become participants of the episode, for the length of their keys (`clesEpisodeTropLongues`). */
export const lignesNeesDe = (d: ElementEngagement): string[] => d.lignes.filter((l) => !('participant' in l.source)).map((l) => l.cle);

/** The genre, as the tool declares it (`ContributionSeance.genresElement`). */
export const genreEngagement = {
  genre: GENRE_ENGAGEMENT, libelle: 'Combat spatial', forme: FORME_ELEMENT_ENGAGEMENT, schema: schemaElementEngagement,
  migrer: (donnees: unknown): unknown => donnees,
  verifier: verifierElementEngagement,
};
