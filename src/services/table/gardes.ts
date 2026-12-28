import { randomInt } from 'node:crypto';
import { z } from 'zod';

import type { Db } from '../../db/db.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import { modulesActifs } from '../../outils/registre.js';
import type { Bail, StatutSeance } from '../../outils/table/seance/paquet.js';
import { roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { resoudreOutil } from '../outils.js';
import type { Acteur } from '../types.js';

/**
 * What the services of the preparation of a session share (session model § 1, 2, 7, 10): who may prepare, the row of a
 * session, the guards of its version and of its lease, what a tool of the universe contributes, what the play already
 * touched, and how a refused body names its field.
 *
 * It reads `seance_*` and writes nothing. Whether the tool `table/seance` is open to the caller is the door's guard.
 */

/** The refusals of the preparation, as `detail` of the error (the `code` a door answers). They are part of the contract of the doors. */
export const REFUS_PREPARATION = {
  /** `version_lue` is no longer the version of the header: nothing was written. */
  perimee: 'seance_perimee',
  /** A device holds the lease of the session. Raised as a `conflit`: the door answers 423 (`REFUS_EMPORT`). */
  emportee: 'seance_emportee',
  existante: 'seance_existante',
  /** The list of the participants is closed once the session was opened: they enter by the journal. */
  commencee: 'seance_commencee',
  branche: 'branche_non_reglee',
} as const;

const perimee = () => new ErreurService('conflit', 'Cette séance a changé depuis que vous l’avez ouverte.', REFUS_PREPARATION.perimee);

/** The row of a session. */
export interface LigneSeance {
  id: number;
  univers_id: number;
  cle: string;
  titre: string;
  serie: string;
  statut: StatutSeance;
  ouverture: string;
  version: number;
  ouverte_le: string | null;
  close_le: string | null;
}

/** A scenario of a session as stored; `fiche_id` is null once its sheet is gone, `fiche_cle` stays. */
export interface LigneScenario { position: number; fiche_id: number | null; fiche_cle: string | null; prefixe: string }

/**
 * A GM of the universe outside player mode, or `introuvable`: for a player, a GM of another universe, a stranger and a GM
 * who looks as a player, the preparation does not exist (§ 7.2).
 */
export function exigerPreparation(db: Db, acteur: Acteur, universId: number): void {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null || !vueMJ(role, acteur)) throw introuvable();
}

/** The session of this key in this universe, or `introuvable`. No right is checked here. */
export function ligneSeance(db: Db, universId: number, cle: string): LigneSeance {
  const l = db.prepare('SELECT * FROM seance_seances WHERE univers_id = ? AND cle = ?').get(universId, cle) as LigneSeance | undefined;
  if (!l) throw introuvable();
  return l;
}

/** The scenarios of a session, in order. */
export const scenariosDe = (db: Db, seanceId: number): LigneScenario[] =>
  db.prepare('SELECT position, fiche_id, fiche_cle, prefixe FROM seance_scenarios WHERE seance_id = ? ORDER BY position').all(seanceId) as LigneScenario[];

/** The active lease of a session, `null` when none holds it. */
export function bailActif(db: Db, seanceId: number): Bail | null {
  const b = db.prepare(`SELECT plume, appareil, statut, depuis_rang, dernier_n, pris_le, rendu_le FROM seance_baux
    WHERE seance_id = ? AND statut = 'actif'`).get(seanceId) as (Omit<Bail, 'bail'> & { plume: string }) | undefined;
  if (!b) return null;
  const { plume, ...reste } = b;
  return { bail: plume, ...reste };
}

/** Refuses what a session taken away no longer accepts (§ 1.2, § 11.1). */
export function exigerNonEmportee(db: Db, seance: LigneSeance): void {
  if (bailActif(db, seance.id)) {
    throw new ErreurService('conflit', 'Cette séance est emportée sur un appareil : elle ne se modifie pas ici.', REFUS_PREPARATION.emportee);
  }
}

/**
 * The session a GM is about to change: found, not taken away, at the version they read. Call it inside the transaction of
 * the write.
 */
export function seanceAEcrire(db: Db, acteur: Acteur, universId: number, cle: string, versionLue?: number): LigneSeance {
  exigerPreparation(db, acteur, universId);
  const l = ligneSeance(db, universId, cle);
  exigerNonEmportee(db, l);
  if (versionLue !== undefined && versionLue !== l.version) throw perimee();
  return l;
}

/** A tool active in the universe that contributes to the session. */
export interface OutilContribuant { cle: string; dependances: readonly string[]; seance: ContributionSeance }

/** The tools that contribute to the session AND are active in this universe (§ 9.2); none when the universe has no game system. */
export function contributionsActives(db: Db, universId: number): OutilContribuant[] {
  const active = (cle: string): boolean => {
    try {
      return resoudreOutil(db, universId, cle).active;
    } catch (e) {
      if (e instanceof ErreurService && e.code === 'introuvable') return false;
      throw e;
    }
  };
  return modulesActifs().flatMap((m) => m.outils)
    .flatMap((o) => (o.seance && active(o.cle) ? [{ cle: o.cle, dependances: o.dependances, seance: o.seance }] : []));
}

/** What the play already cites of the preparation: keys of elements as the play state names them (prefix included), and keys of scenes. */
export interface DejaJoue { elements: ReadonlySet<string>; scenes: ReadonlySet<string> }

type Objet = Record<string, unknown>;
const objet = (v: unknown): Objet => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : {});
const texte = (v: unknown): string[] => (typeof v === 'string' ? [v] : []);

/**
 * What the state of the thread cites (§ 7.2, § 8.1): the scene in play and those launched, the episodes and their element,
 * the counters that moved, the trackers, the marks, the finds, the notes, what the screen shows. The opening lays every
 * counter at 0 and every mark empty: that is a start, not a use. A state that does not read cites nothing: nothing here
 * throws on it.
 */
export function dejaJoue(db: Db, seanceId: number): DejaJoue {
  const l = db.prepare("SELECT etat FROM seance_etats WHERE seance_id = ? AND espace = 'fil'").get(seanceId) as { etat: string } | undefined;
  const fil = l ? objet(JSON.parse(l.etat)) : {};
  const episodes = Object.values(objet(fil.episodes)).map(objet);
  const ecran = objet(fil.ecran);
  const montre = [ecran.vue, ...Object.values(objet(ecran.calques))].map(objet);
  const compteurs = Object.entries(objet(fil.compteurs)).filter(([, c]) => {
    const { valeur, par } = objet(c);
    return [valeur, ...Object.values(objet(par))].some((v) => typeof v === 'number' && v !== 0);
  });
  return {
    elements: new Set([
      ...episodes.flatMap((e) => texte(e.element)),
      ...compteurs.map(([cle]) => cle),
      ...Object.entries(objet(fil.suivis)).flatMap(([cle, s]) => [cle, ...texte(objet(s).jalon)]),
      ...Object.entries(objet(fil.marques)).flatMap(([cle, approches]) => (Object.keys(objet(approches)).length ? [cle] : [])),
      ...Object.keys(objet(fil.trouvailles)),
      ...montre.flatMap((v) => [...texte(v.sur), ...texte(v.suivi)]),
      ...Object.values(objet(fil.artefacts)).flatMap((a) => Object.values(objet(objet(a).branches)).flatMap((b) => texte(objet(b).compteur))),
    ]),
    scenes: new Set([
      ...texte(fil.scene),
      ...(Array.isArray(fil.scenes_lancees) ? fil.scenes_lancees.flatMap(texte) : []),
      ...episodes.flatMap((e) => texte(e.scene)),
      ...Object.values(objet(fil.notes)).flatMap((n) => texte(objet(n).scene)),
    ]),
  };
}

/** A path of a refused field, as the model writes it: `approches[0].jet.seuil`. */
const chemin = (morceaux: readonly PropertyKey[]): string =>
  morceaux.reduce<string>((s, m) => (typeof m === 'number' ? `${s}[${m}]` : s === '' ? String(m) : `${s}.${String(m)}`), '');

/** What is wrong with a body, in one field and one reason. */
export interface Faute { champ: string; raison: string }

/** The one fault to tell among those of a schema: an unknown field first (a typing mistake hides behind it), else the first. */
export function fauteDe(erreur: z.ZodError): Faute {
  const inconnu = erreur.issues.find((i) => i.code === 'unrecognized_keys');
  if (inconnu) return { champ: chemin([...inconnu.path, inconnu.keys[0]!]), raison: 'champ inconnu' };
  const i = erreur.issues[0]!;
  const absent = i.code === 'invalid_type' && i.message.endsWith('received undefined');
  return { champ: chemin(i.path), raison: absent ? 'champ manquant' : 'valeur refusée' };
}

/** Reads a body with the schema of its door (`portes.ts`); a fault is `invalide`, with the path of its field. */
export function lireCorps<T>(schema: z.ZodType<T>, corps: unknown): T {
  const lu = schema.safeParse(corps);
  if (lu.success) return lu.data;
  const f = fauteDe(lu.error);
  throw new ErreurService('invalide', f.champ === '' ? 'Demande illisible.' : `« ${f.champ} » : ${f.raison}.`, 'demande_invalide', f.champ || undefined);
}

/** A refusal about one field of a body. */
export const refusChamp = (detail: string, champ: string, message: string): ErreurService => new ErreurService('invalide', message, detail, champ);

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
/** A drawn name of ten characters (`MOTIF_NOM_TIRE`): the public id of a participant is always one of these. */
export const nomTire = (): string => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]!).join('');
