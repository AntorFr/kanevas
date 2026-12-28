import { z } from 'zod';

import { VUES_PARTICIPANT } from '../../table/seance/entree.js';
import { CAMPS, MEMBRES_MAX } from './pnj.js';
import { MOTIF_CLE_PROFIL } from './profil.js';
import { NATURE_PROFILS, PROFONDEUR_BASE, schemaAjustementsProfil } from './types-profil.js';

/**
 * The genre of element `swn/rencontre` (session model § 7.5): a ground fight as it is prepared, before anyone plays. The
 * episode module `swn/sol` reads it at its birth, and takes the same lines when something enters in the middle of a fight.
 */

/**
 * What the check reads of the catalogue: the two readers of `ContexteVerification` (`src/outils/declaration.ts`), said again
 * here. This file is pure and the page loads it (the sentences of the ground fight): it imports nothing of the declaration,
 * which reaches the services.
 */
interface ContexteVerification {
  existe(nature: string, cle: string): boolean;
  donnees(nature: string, cle: string): Record<string, unknown> | null;
}

/** The genre of element, and its shape. */
export const GENRE_RENCONTRE = 'swn/rencontre';
export const FORME_RENCONTRE = 1;

const cleProfil = z.string().max(64).regex(MOTIF_CLE_PROFIL);
/**
 * One line: a squad (`profil`), which lives as long as the episode, or a named NPC (`pnj`, the key of its profile), who lives
 * as long as the session.
 *
 * - `cle` names the line in its episode: the squad is the participant `<episode>.<cle>`. Three squads of one profile are three
 *   lines, told apart by `nom`.
 * - `arme` is the key of the action the GM finds ready under the finger; the other actions stay at hand.
 * - `entre_au_round`: it is not in the fight at the start. The app proposes it at that round, and brings nobody in alone.
 */
export const schemaLigneRencontre = z.strictObject({
  cle: z.string().max(40).regex(/^[a-z0-9][a-z0-9-]*$/),
  profil: cleProfil.optional(),
  pnj: cleProfil.optional(),
  nom: z.string().trim().min(1).max(200).optional(),
  portrait: z.string().min(1).max(200).optional(),
  nombre: z.int().min(1).max(MEMBRES_MAX).optional(),
  camp: z.enum(CAMPS),
  vue: z.enum(VUES_PARTICIPANT),
  arme: cleProfil.optional(),
  ajustements: schemaAjustementsProfil.optional(),
  entre_au_round: z.int().min(2).max(99).optional(),
}).refine((l) => (l.profil === undefined) !== (l.pnj === undefined), { message: 'exactly one of profil, pnj', path: ['profil'] })
  .refine((l) => l.pnj === undefined || l.nombre === undefined || l.nombre === 1, { message: 'a named NPC is alone', path: ['nombre'] });
/** One line of a prepared fight. */
export type LigneRencontre = z.infer<typeof schemaLigneRencontre>;

const uniques = (cles: readonly (string | undefined)[]): boolean => {
  const dites = cles.filter((c) => c !== undefined);
  return new Set(dites).size === dites.length;
};
/** The data of the element (§ 7.5). A named NPC is there once: two lines would be the same participant. */
export const schemaRencontre = z.strictObject({
  titre: z.string().trim().min(1).max(200),
  lignes: z.array(schemaLigneRencontre).max(20)
    .refine((l) => uniques(l.map((x) => x.cle)), { message: 'two lines have the same key' })
    .refine((l) => uniques(l.map((x) => x.pnj)), { message: 'the same named NPC is there twice' }),
});
/** A prepared fight. */
export type Rencontre = z.infer<typeof schemaRencontre>;

/** A field of a profile, taken from the first one that states it up the chain of its bases. */
function heritee(ctx: ContexteVerification, cle: string, champ: string): unknown {
  let courante: unknown = cle;
  for (let i = 0; i < PROFONDEUR_BASE && typeof courante === 'string'; i += 1) {
    const p = ctx.donnees(NATURE_PROFILS, courante);
    if (p?.[champ] !== undefined) return p[champ];
    courante = p?.base;
  }
  return undefined;
}

/**
 * What the schema cannot see: each profile is in the catalogue, and a squad is no larger than its profile says. The answer is
 * read by whoever prepares the session; it never stops a fight.
 */
export function verifierRencontre(donnees: unknown, ctx: ContexteVerification): string | null {
  const lu = schemaRencontre.safeParse(donnees);
  if (!lu.success) return 'Cette rencontre n\'est pas lisible.';
  for (const l of lu.data.lignes) {
    const cle = (l.profil ?? l.pnj)!;
    const nom = l.nom ?? l.cle;
    if (!ctx.existe(NATURE_PROFILS, cle)) return `« ${nom} » : le profil « ${cle} » n'est pas au catalogue.`;
    const max = (heritee(ctx, cle, 'escouade') as { max?: number } | undefined)?.max;
    if (l.nombre !== undefined && max !== undefined && l.nombre > max) return `« ${nom} » : ce profil va jusqu'à ${max} membres, pas ${l.nombre}.`;
  }
  return null;
}

/** The genre as the tool declares it (`ContributionSeance.genresElement`). There is one shape so far. */
export const genreRencontre = {
  genre: GENRE_RENCONTRE, libelle: 'Combat au sol', forme: FORME_RENCONTRE, schema: schemaRencontre,
  migrer: (donnees: unknown): unknown => donnees,
  verifier: verifierRencontre,
};
