import type { Lecture } from '../../table/seance/contrat.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { testCompetence, type Catalogue, type Entree, type Fiche } from '../personnages/index.js';
import { ATTRS } from '../personnages/indexation.js';
import { CLE_PJ, ficheDeSeance, partsAttribut, type ContextePj, type EtatPj } from './pj.js';

/**
 * The rolls cited in a text (session model § 7.6): `ContributionSeance.jets` of the tool `swn/seance`.
 *
 * The key of a cited roll is the key of a SKILL OF THE CATALOGUE LOADED. No key is written here: one the catalogue does not
 * have is refused (`jet_inconnu`) and shows among what a preparation lacks. The saving throws and the other rolls of a sheet are
 * not cited: they are the command `swn/pj:jet`.
 *
 * Only the characters of the players roll, never a ship nor an NPC. The attribute is chosen BEFORE the dice (`choix.attribut` of
 * `table/fil:jet_cite`): what is prepared counts the level (−1 without training) and the attribute, and the total falls once.
 * Without a choice the level counts alone. The threshold is shown; nothing here says passed or failed.
 *
 * Pure: the same object serves the server and the page of the app.
 */

/** Someone who may roll, with what the game master compares before choosing. */
export interface CandidatJet {
  participant: string;
  nom: string;
  /** The level of the skill, −1 without training. The attribute is not in it. */
  bonus: number;
  /** Whether the character has learnt the skill. */
  forme: boolean;
  /** The dice thrown, of which two are kept: 2, or more with a talent that always applies. */
  des: number;
  /** What each attribute would add, the armour's penalty counted, in the order of the sheet. */
  attributs: { id: string; mod: number }[];
}
/** Who may make a roll, the strongest first; `sans_fiche`: the characters whose sheet cannot be computed, whose dice are thrown at the table. */
export interface CandidatsJet { candidats: CandidatJet[]; sans_fiche: { participant: string; nom: string }[] }

const competenceDe = (cle: string, ctx: unknown): Entree | undefined => {
  const catalogue = (ctx as Partial<ContextePj> | null | undefined)?.personnages?.catalogue as Partial<Catalogue> | undefined;
  return catalogue?.natures?.competences?.find((c) => c.cle === cle);
};
const acquise = (fiche: Fiche, cle: string): boolean => fiche.competences.some((c: { cle: string }) => c.cle === cle);

/** The sheet of a character in play, `null` when its history no longer computes: no figure is made up for it. */
function ficheLisible(l: Lecture<ContextePj>, participant: string): Fiche | null {
  const etat = l.etat<EtatPj>(`entite:${participant}`);
  if (!etat) return null;
  const fiche = ficheDeSeance(etat, l.systeme);
  // A history the tool could not follow still gives a sheet, of zeros and with no score: it would read as « untrained, +0 ».
  return Array.isArray(fiche.attributs) && fiche.attributs.length > 0 ? fiche : null;
}

/**
 * Who may make the roll `cle`, the strongest first: the level, then the number of dice, then the order of the evening. Someone
 * who left is out, and so is a character who has not learnt a psychic skill: it cannot be used untrained.
 */
export function candidatsJet(l: Lecture<unknown>, cle: string): CandidatsJet {
  const lu = l as Lecture<ContextePj>;
  const competence = competenceDe(cle, lu.systeme);
  const out: CandidatsJet = { candidats: [], sans_fiche: [] };
  if (!competence) return out;
  for (const [participant, p] of Object.entries(lu.etat<EtatFil>('fil')?.participants ?? {})) {
    if (p.genre !== CLE_PJ || p.retire || p.sorti !== null) continue;
    const fiche = ficheLisible(lu, participant);
    if (!fiche) { out.sans_fiche.push({ participant, nom: p.nom }); continue; }
    const forme = acquise(fiche, cle);
    if (!forme && competence.donnees?.psychique) continue;
    const { bonus, des } = testNu(fiche, cle);
    out.candidats.push({
      participant, nom: p.nom, bonus, forme, des,
      attributs: ATTRS.map((id) => ({ id, mod: (partsAttribut(fiche, id) ?? []).reduce((s, b) => s + b.valeur, 0) })),
    });
  }
  // The sort is stable: two equals stay in the order of the evening.
  out.candidats.sort((a, b) => b.bonus - a.bonus || b.des - a.des);
  return out;
}

/** The test of a skill before its attribute, by the Characters tool itself: no second formula of the level nor of the dice. */
function testNu(fiche: Fiche, cle: string): { bonus: number; des: number; options: string[]; relancable: boolean } {
  const r = testCompetence(fiche, cle, ATTRS[0], [], () => 0);
  return { bonus: r.bonus[0]!.valeur, des: r.des.length, options: r.options, relancable: r.relancable };
}

/** The rolls of the game system, as the tool declares them on the server and the page registers them. */
export const jetsSwn = {
  verifier: (cle: string, ctx: unknown): boolean => competenceDe(cle, ctx) !== undefined,
  candidats: (l: Lecture<unknown>, cle: string): { participant: string; bonus: number }[] =>
    candidatsJet(l, cle).candidats.map(({ participant, bonus }) => ({ participant, bonus })),
  /** Asked for a candidate only: the core refuses any other before. */
  preparer(l: Lecture<unknown>, cle: string, sujet: string, choix?: Record<string, string>): { des: string; garder?: { n: number; sens: 'haut' | 'bas' }; bonus: number; sys: Record<string, unknown> } | { refus: string } {
    const lu = l as Lecture<ContextePj>;
    const competence = competenceDe(cle, lu.systeme);
    const fiche = ficheLisible(lu, sujet);
    if (!competence || !fiche) throw new Error(`swn/seance: « ${sujet} » cannot roll « ${cle} ».`);
    const { bonus, des, options, relancable } = testNu(fiche, cle);
    const attribut = choix?.attribut ?? null;
    const parts = attribut === null ? [] : partsAttribut(fiche, attribut);
    if (parts === null || Object.keys(choix ?? {}).some((c) => c !== 'attribut')) return { refus: 'Cette caractéristique n’existe pas.' };
    return {
      des: `${des}d6`, ...(des > 2 ? { garder: { n: 2, sens: 'haut' as const } } : {}), bonus: parts.reduce((s, p) => s + p.valeur, bonus),
      // `attribut: null`: none was chosen, whatever the text suggested.
      sys: { competence: cle, bonus: [{ nom: competence.nom, valeur: bonus }, ...parts], options, relancable, attribut },
    };
  },
};
