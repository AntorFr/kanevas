import { z } from 'zod';

import { REFUS_CLE_TROP_LONGUE, schemaResultatReport, type Commande, type Decision, type Lecture, type Refus } from './contrat.js';
import { de, poser, retirerOrdreDe, type OutilFil } from './effets.js';
import { lireChemin, schemaEcart, type Ecart } from './ecarts.js';
import { ANNULABLES_IMPOSES, CLE_PARTICIPANT_MAX, MODULE_SOCLE, schemaCleParticipant, type Annulable } from './entree.js';
import type { DecideurSocle, LectureSocle } from './frontiere.js';
import type { AmorceFil } from './fil.js';
import type { EtatFil, ParticipantFil } from './types-fil.js';
import { schemaParticipantAjouter } from './types-socle.js';

/**
 * The kinds of the core that are ordinary decisions on the thread (session model § 3.7): opening, evenings, closing, the
 * participants who leave or stay, the end of an episode, refresh, report. The eight others need the journal or the modules
 * and are decided by the cycle itself (`appliquer.ts`).
 *
 * What only the caller can read (the sheets, the base) comes in `LectureSocle.apport`. An `apport` that does not have the
 * shape said here is a fault of the caller: it is thrown, never a refusal of play.
 */

/** `apport` of `ouvrir` (§ 4.2): who opens the session, as `participant_ajouter` would bring them, one by one. */
export const schemaApportOuvrir = z.array(schemaParticipantAjouter);
/** `apport` of `rafraichir` (§ 4.3): the deltas that bring the sheets read again into the entities. */
export const schemaApportRafraichir = z.array(schemaEcart);
/** `apport` of `reporter` (§ 4.5): what the tool answered once the sheet was written. */
export const schemaApportReporter = schemaResultatReport;

/** Whether a delta would change nothing in this state: the same value already there, or a difference of zero. */
function sansEffet(etat: unknown, e: Ecart): boolean {
  if (e.g === 'nombre') return e.delta === 0;
  if (e.g !== 'valeur') return false;
  const la = lireChemin(etat, e.chemin);
  return JSON.stringify(la ?? null) === JSON.stringify(e.apres ?? null) && (la === undefined) === (e.apres === undefined);
}

/**
 * The `apport` of `rafraichir` (§ 4.3), made from the sheets the caller read again: `fraiches` gives, by participant key,
 * what `amorcer` of its tool returns TODAY. Each tool turns the fresh start of its participant into deltas
 * (`ContributionSeance.rafraichir`), with its own context (`contexte`, by kind of participant). A participant whose tool
 * provides no such function, or that has no state, writes nothing; a delta that changes nothing is left out, so that sheets
 * that did not move give an empty list, which the command refuses (`rien_de_neuf`).
 */
export function ecartsRafraichir(
  l: Pick<Lecture<unknown>, 'etat' | 'participant'>, outils: readonly Pick<OutilFil, 'genresParticipant' | 'rafraichir'>[],
  contexte: (genre: string) => unknown, fraiches: Readonly<Record<string, unknown>>,
): Ecart[] {
  return Object.entries(fraiches).flatMap(([cle, amorce]) => {
    const genre = l.participant(cle)?.genre;
    const espace = `entite:${cle}`;
    const etat = l.etat(espace);
    const outil = genre === undefined ? undefined : outils.find((o) => o.genresParticipant.some((g) => g.genre === genre));
    if (genre === undefined || etat === undefined || !outil?.rafraichir) return [];
    return outil.rafraichir({ cle, genre, espace, etat, amorce }, contexte(genre)).filter((e) => !sansEffet(etat, e));
  });
}

/** An entry carries 64 drawn names at most: the salt of the session, then one per participant. */
const MAX_OUVERTURE = 63;

/**
 * The start of a participant taken out of a squad (`participant_garder { cle, membre }`, § 4.1): the entity module of the
 * squad receives it in `vide` and makes the state of ONE member of it.
 */
export interface AmorceMembre { membre: string; escouade: string; etat: unknown }

const refus = (code: string, raison: string, champ?: string): { refus: Refus } => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });

function lireApport<T>(schema: z.ZodType<T>, commande: string, apport: unknown): T {
  const lu = schema.safeParse(apport);
  if (lu.success) return lu.data;
  const i = lu.error.issues[0]!;
  throw new Error(`${MODULE_SOCLE}:${commande} needs what its caller read: /${i.path.join('/')} ${i.message}`);
}

function ouvrir(l: LectureSocle, hasard: { reel(): number; cle(): string }): { ecarts: Ecart[]; donnees: Record<string, unknown> } | { refus: Refus } {
  const participants = lireApport(schemaApportOuvrir, 'ouvrir', l.apport);
  if (participants.length > MAX_OUVERTURE) return refus('trop_de_participants', `Une séance s’ouvre avec ${MAX_OUVERTURE} participants au plus.`);
  const vus = new Set<string>();
  for (const p of participants) {
    if (vus.has(p.cle)) throw new Error(`${MODULE_SOCLE}:ouvrir: « ${p.cle} » is there twice.`);
    if (p.portee === 'episode') throw new Error(`${MODULE_SOCLE}:ouvrir: « ${p.cle} » belongs to an episode, and none is open yet.`);
    vus.add(p.cle);
  }
  const amorce: AmorceFil = { sel: hasard.cle(), participants: participants.map((p) => ({ cle: p.cle, genre: p.genre })) };
  return { ecarts: [...l.naissanceFil(amorce), ...participants.flatMap((p) => l.naissance(p, hasard))], donnees: { participants: participants.length } };
}

/** The evening that is open, if one is. */
const soireeOuverte = (fil: EtatFil): string | undefined => Object.entries(fil.soirees).find(([, s]) => s.fermee_le === null)?.[0];

function garder(l: LectureSocle, fil: EtatFil, c: Commande, hasard: { reel(): number; cle(): string }): { ecarts: Ecart[]; donnees: Record<string, unknown>; annulable: Annulable } | { refus: Refus } {
  const { cle, membre } = c.donnees as { cle: string; membre?: string };
  const qui = fil.participants[cle]!;
  if (membre === undefined) {
    if (qui.portee === 'seance') return refus('deja_garde', `${qui.nom} est déjà dans la séance, hors de tout épisode.`, 'cle');
    return { ecarts: [poser(`/participants/${cle}/portee`, 'seance'), poser(`/participants/${cle}/episode`, null)], donnees: { cle, nom: qui.nom }, annulable: 'toujours' };
  }
  const nouveau = `${cle}.${membre}`;
  if (nouveau.length > CLE_PARTICIPANT_MAX) return refus(REFUS_CLE_TROP_LONGUE, `« ${nouveau} » est trop long pour une clé de participant.`, 'membre');
  if (!schemaCleParticipant.safeParse(nouveau).success) return refus('membre_invalide', `« ${membre} » n’est pas la clé d’un membre.`, 'membre');
  if (de(fil.participants, nouveau) !== undefined) return refus('participant_existe', `« ${nouveau} » est déjà dans la séance.`, 'membre');
  const nom = `${qui.nom} (${membre})`.slice(0, 200);
  const amorce: AmorceMembre = { membre, escouade: cle, etat: l.etat(`entite:${cle}`) };
  return {
    ecarts: l.naissance({ cle: nouveau, genre: qui.genre, nom, portee: 'seance', source: null, amorce }, hasard),
    // Its document is born here: like any participant added, it is taken back only while nothing was played with it.
    donnees: { cle, nouveau, membre, nom }, annulable: 'dernier',
  };
}

/** The decider of the core the rules of a session carry (`Regles.socle`). */
export const decideurSocle: DecideurSocle = {
  decider(l, c, hasard): Decision {
    const nom = c.sorte.slice(MODULE_SOCLE.length + 1);
    const ecrire = (d: { ecarts: Ecart[]; donnees: Record<string, unknown>; annulable?: Annulable } | { refus: Refus }): Decision => ('refus' in d ? d : {
      entrees: [{
        sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, ecarts: d.ecarts, dit: { modele: `socle.${nom}`, donnees: d.donnees },
        annulable: (ANNULABLES_IMPOSES as Partial<Record<string, Annulable>>)[nom] ?? d.annulable ?? 'toujours',
      }],
    });
    if (nom === 'ouvrir') return ecrire(ouvrir(l, hasard));

    const fil = l.etat<EtatFil>('fil')!;
    const participant = (cle: string): ParticipantFil => fil.participants[cle]!;
    switch (nom) {
      case 'soiree_ouvrir': {
        const deja = soireeOuverte(fil);
        if (deja !== undefined) return refus('soiree_deja_ouverte', `La soirée ${deja} est déjà commencée.`);
        const n = Math.max(0, ...Object.keys(fil.soirees).map(Number)) + 1;
        return ecrire({ ecarts: [poser(`/soirees/${n}`, { ouverte_le: l.le, fermee_le: null })], donnees: { soiree: n }, annulable: 'dernier' });
      }
      case 'soiree_fermer': {
        const n = soireeOuverte(fil);
        if (n === undefined) return refus('aucune_soiree', 'Aucune soirée n’est commencée.');
        return ecrire({ ecarts: [poser(`/soirees/${n}/fermee_le`, l.le)], donnees: { soiree: Number(n) }, annulable: 'dernier' });
      }
      // The status of the session is a column the service writes with this entry: undoing the entry would not move it.
      case 'clore': {
        const n = soireeOuverte(fil);
        return ecrire({ ecarts: n === undefined ? [] : [poser(`/soirees/${n}/fermee_le`, l.le)], donnees: n === undefined ? {} : { soiree: Number(n) }, annulable: 'jamais' });
      }
      case 'rouvrir': return ecrire({ ecarts: [], donnees: {}, annulable: 'jamais' });
      case 'participant_retirer': {
        const cle = c.donnees.cle as string;
        if (participant(cle).retire) return refus('deja_retire', `${participant(cle).nom} est déjà retiré de la séance.`, 'cle');
        return ecrire({ ecarts: [poser(`/participants/${cle}/retire`, true)], donnees: { cle, nom: participant(cle).nom } });
      }
      case 'participant_sortir': {
        const { cle, motif } = c.donnees as { cle: string; motif: string };
        const qui = participant(cle);
        if (qui.retire) return refus('deja_retire', `${qui.nom} est retiré de la séance.`, 'cle');
        if (qui.sorti?.motif === motif) return refus('deja_sorti', `${qui.nom} est déjà sorti du jeu (${motif}).`, 'cle');
        return ecrire({ ecarts: [poser(`/participants/${cle}/sorti`, { motif })], donnees: { cle, nom: qui.nom, motif } });
      }
      case 'participant_garder': return ecrire(garder(l, fil, c, hasard));
      case 'episode_clore': {
        const cle = c.donnees.cle as string;
        const episode = fil.episodes[cle]!;
        if (episode.statut === 'fini') return refus('episode_fini', 'Cet épisode est déjà fini.', 'cle');
        return ecrire({ ecarts: [poser(`/episodes/${cle}/statut`, 'fini'), ...retirerOrdreDe(fil, cle)], donnees: { cle, titre: episode.titre } });
      }
      case 'rafraichir': {
        const ecarts = lireApport(schemaApportRafraichir, 'rafraichir', l.apport);
        if (ecarts.length === 0) return refus('rien_de_neuf', 'Les fiches n’ont pas changé.');
        return ecrire({ ecarts, donnees: { participants: [...new Set(c.donnees.participants as string[])] } });
      }
      case 'reporter': {
        const { ecarts, durables } = lireApport(schemaApportReporter, 'reporter', l.apport);
        const cle = c.donnees.participant as string;
        return ecrire({ ecarts, donnees: { participant: cle, nom: participant(cle).nom, durables: durables.length } });
      }
      default: throw new Error(`${c.sorte} is not decided here.`);
    }
  },
};
