import type { Fiche } from '../personnages/types.js';

/**
 * The crew of a ship flown by the players (session model § 6.6): its command points, and what each member is worth at each
 * post, computed from the REAL sheet of each character. Pure: the service reads the sheets, and the page does the same with
 * the sheets of its package. The combat sheet carries none of these figures.
 */

/** The posts of a ship, in the order they are shown. */
export const POSTES_VAISSEAU = ['passerelle', 'artillerie', 'ingenierie', 'comms', 'capitaine'] as const;
/** A post of a ship. */
export type PosteVaisseau = (typeof POSTES_VAISSEAU)[number];

type Attribut = 'FOR' | 'DEX' | 'CON' | 'INT' | 'SAG' | 'CHA';
/**
 * What a post rolls: the skill, by the KEYS a catalogue of the characters may give it, and the attributes the best of which is
 * used. The keys belong to the catalogue loaded, never to this code: whoever looks a skill up goes through `cleDeCompetence`.
 */
export interface RegleDePoste { competences: readonly [string, ...string[]]; attributs: readonly Attribut[] }

/** The usual skills, under both families of keys catalogues are written with. A system that names them otherwise gives its own table. */
export const REGLES_DE_POSTE: Readonly<Record<PosteVaisseau, RegleDePoste>> = {
  passerelle: { competences: ['pilotage', 'pilot'], attributs: ['INT', 'DEX'] },
  artillerie: { competences: ['tir', 'shoot'], attributs: ['INT', 'DEX'] },
  ingenierie: { competences: ['reparation', 'fix'], attributs: ['INT'] },
  comms: { competences: ['programmation', 'program'], attributs: ['INT'] },
  capitaine: { competences: ['commandement', 'lead'], attributs: ['CHA'] },
};

/** The key a post's skill bears among those `connues` (a catalogue, or what a sheet has learnt); `null` when it has none of them. */
export const cleDeCompetence = (regle: Pick<RegleDePoste, 'competences'>, connues: ReadonlySet<string>): string | null =>
  regle.competences.find((c) => connues.has(c)) ?? null;
/** The posts whose skill a catalogue does not hold under any key: everyone aboard would read as untrained, which the screens must say. */
export const postesSansCompetence = (connues: ReadonlySet<string>, regles: Readonly<Record<PosteVaisseau, RegleDePoste>> = REGLES_DE_POSTE): { poste: PosteVaisseau; competence: string }[] =>
  POSTES_VAISSEAU.flatMap((poste) => (cleDeCompetence(regles[poste], connues) === null ? [{ poste, competence: regles[poste].competences[0] }] : []));

/** A skill not learnt: -1 to a test on 2d6, -2 to an attack, as the character tool counts them. */
const NON_APPRISE = { test: -1, attaque: -2 } as const;

/** What a member is worth at one post. */
export interface ValeurDePoste {
  /** The key of the skill rolled: the one the sheet learnt it under, else the first the table knows. */
  competence: string;
  /** Its level; `null`: not learnt. An effect that counts the level then counts 0. */
  niveau: number | null;
  attribut: string;
  /** What is added to 2d6: level (or -1), attribute, penalty of the armour on that attribute. */
  test: number;
}
/** What a member is worth aboard, whatever posts he holds: moving him computes nothing again. */
export interface ValeursEquipier {
  /** To hit with a ship's weapon: attack bonus, gunnery (or -2), attribute. */
  toucher: number;
  /** Added to the damage of a ship's weapon. */
  degats: number;
  /** Added to 1d8 when he flies the ship. */
  initiative: number;
  postes: Record<PosteVaisseau, ValeurDePoste>;
}

const nombre = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The figures of a character aboard, from its computed sheet (`mods`, `competences`, `bonus_attaque`, `malus_tests`). */
export function valeursEquipier(fiche: Fiche, regles: Readonly<Record<PosteVaisseau, RegleDePoste>> = REGLES_DE_POSTE): ValeursEquipier {
  const mod = (a: string): number => nombre(fiche.mods?.[a]);
  // The first of the list wins a tie, before the armour is counted: the armour never changes which attribute is rolled.
  const meilleur = (attributs: readonly string[]): string => attributs.reduce((a, b) => (mod(b) > mod(a) ? b : a));
  const apprises = new Map<string, number>((Array.isArray(fiche.competences) ? fiche.competences as { cle: string; niveau?: unknown }[] : [])
    .flatMap((x) => (typeof x.niveau === 'number' ? [[x.cle, x.niveau] as const] : [])));
  const poste = ({ competences, attributs }: RegleDePoste): ValeurDePoste => {
    const competence = cleDeCompetence({ competences }, new Set(apprises.keys())) ?? competences[0];
    const niveau = apprises.get(competence) ?? null;
    const attribut = meilleur(attributs);
    return { competence, niveau, attribut, test: (niveau ?? NON_APPRISE.test) + mod(attribut) + nombre(fiche.malus_tests?.[attribut]) };
  };
  const postes = Object.fromEntries(POSTES_VAISSEAU.map((p) => [p, poste(regles[p])])) as Record<PosteVaisseau, ValeurDePoste>;
  const tir = postes.artillerie;
  return {
    toucher: nombre(fiche.bonus_attaque) + (tir.niveau ?? NON_APPRISE.attaque) + mod(tir.attribut),
    degats: mod(tir.attribut),
    initiative: mod(postes.passerelle.attribut),
    postes,
  };
}

/** Who is aboard, as far as the command points go: the posts held, and whether he has the talent of the starship captain. */
export interface PresenceABord { postes: readonly string[]; capitaine_stellaire?: boolean | undefined }

/**
 * The command points of a players' ship at the start of a round: 5, less one for each member who holds a post (at least one as
 * soon as somebody is aboard), never below 0; and 2 more when a starship captain is at the captain's post. An NPC aboard
 * counts as any member. The talent is SAID by the session (`equipiers`), never guessed from a name.
 */
export function pointsDeCommandement(equipage: readonly PresenceABord[]): number {
  const enPoste = equipage.filter((m) => m.postes.length > 0).length;
  const acteurs = equipage.length === 0 ? 0 : Math.max(1, enPoste);
  const stellaire = equipage.some((m) => m.capitaine_stellaire === true && m.postes.includes('capitaine'));
  return Math.max(0, 5 - acteurs) + (stellaire ? 2 : 0);
}
