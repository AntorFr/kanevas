// The choices of the report, without React: what each line offers, what is chosen before the GM touches anything, and the body
// that is sent. The lines come from the tool of the participant (`LigneReport`); nothing here knows a game.
import { VERSION_CHOIX_REPORT, type ChoixReport, type LigneReport } from '../../../../../../src/outils/table/seance/contrat';
import type { ReportParticipant } from '../../../../../../src/outils/table/seance/report';

type LigneChamp = Extract<LigneReport, { sorte: 'champ' }>;
type LigneAction = Extract<LigneReport, { sorte: 'durable' }>;

/** What the GM chose for one line. `plus_tard` is not sent: the line is proposed again next time. */
export type Decision = 'seance' | 'fiche' | 'difference' | 'fait' | 'ecarte' | 'defait' | 'plus_tard';
export interface OptionReport { valeur: Decision; libelle: string }

/** The choices taken, by line (`cleLigne`); a line the GM did not touch has its first choice (`decisionInitiale`). */
export type Decisions = Readonly<Record<string, Decision>>;

/** At most that many choices in one write (`schemaReportEcrire`); the others are proposed again. */
export const MAX_CHOIX = 200;

/**
 * The name of a line for its choice: everything it says. A line that changed is another line, so a choice taken on old values
 * never applies to new ones.
 */
export const cleLigne = (participant: string, l: LigneReport): string => `${participant} ${JSON.stringify(l)}`;

const memes = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Both sides moved to the same value: there is nothing to choose, only to note that it is settled. */
export const estAccordee = (l: LigneReport): boolean => l.sorte === 'champ' && memes(l.seance, l.fiche);
/** What Kanevas does not write by itself (an object under a free name, someone who joins the crew): the GM does it by hand. */
export const estALaMain = (l: LigneReport): boolean => l.sorte === 'durable' && !l.jouable;

/** The words a tool stores as a value, as the GM reads them. A word that is not here is shown as it is. */
const MOTS: Readonly<Record<string, string>> = {
  pret: 'prêt', range: 'rangé', bord: 'laissé à bord', sain: 'en état', desactive: 'désactivé', detruit: 'détruit',
};

/** A value of a field in words: a number, a word, or a list of things with their count. */
export function enClair(v: unknown): string {
  if (v === null || v === undefined || v === '') return 'aucun';
  if (typeof v === 'boolean') return v ? 'oui' : 'non';
  if (typeof v !== 'object') return typeof v === 'string' ? MOTS[v] ?? v : String(v);
  const dits = Object.entries(v).map(([cle, x]) => {
    const { nom, qte } = (typeof x === 'object' && x !== null ? x : {}) as { nom?: unknown; qte?: unknown };
    if (typeof nom === 'string') return typeof qte === 'number' && qte > 1 ? `${qte} ${nom}` : nom;
    return Array.isArray(v) ? enClair(x) : `${cle} ${enClair(x)}`;
  });
  return dits.length === 0 ? 'aucun' : dits.join(', ');
}

/** A side of a field: what it was at the last report, then what it is; one value when it did not move. */
export const direCote = (avant: unknown, maintenant: unknown): string => (memes(avant, maintenant) ? enClair(maintenant) : `${enClair(avant)} → ${enClair(maintenant)}`);

const COURT = 12;
/** « Séance : 5 »: a key says what it writes, when the value is short enough to fit in it. */
const avecValeur = (nom: string, v: unknown): string => { const dit = enClair(v); return dit.length <= COURT ? `${nom} : ${dit}` : nom; };

const optionsChamp = (l: LigneChamp): OptionReport[] => [
  { valeur: 'seance', libelle: avecValeur('Séance', l.seance) },
  { valeur: 'fiche', libelle: avecValeur('Fiche', l.fiche) },
  // A difference that gives one of the two values again is no third choice.
  ...(l.difference === undefined || memes(l.difference, l.seance) || memes(l.difference, l.fiche) ? [] : [{ valeur: 'difference' as const, libelle: avecValeur('Les deux', l.difference) }]),
  { valeur: 'plus_tard', libelle: 'Plus tard' },
];
const optionsAction = (l: LigneAction): OptionReport[] => (l.statut === 'a_defaire'
  ? [{ valeur: 'defait', libelle: l.jouable ? 'Défaire' : 'C’est défait' }, { valeur: 'plus_tard', libelle: 'Plus tard' }]
  : [{ valeur: 'fait', libelle: l.jouable ? 'Reporter' : 'C’est noté' }, { valeur: 'ecarte', libelle: 'Laisser de côté' }, { valeur: 'plus_tard', libelle: 'Plus tard' }]);

/** What the GM may choose for a line; empty when both sides already agree. */
export const optionsDe = (l: LigneReport): OptionReport[] => (estAccordee(l) ? [] : l.sorte === 'champ' ? optionsChamp(l) : optionsAction(l));

/**
 * What a line is worth before anyone touches it: what one side alone changed goes the way it went; a conflict, what is done by
 * hand, and what its tool never chooses in advance (`attend`) wait for the GM.
 */
export function decisionInitiale(l: LigneReport): Decision {
  if (l.attend) return 'plus_tard';
  if (l.sorte === 'champ') return l.proposition === 'conflit' ? 'plus_tard' : l.proposition === 'ecrire' ? 'seance' : 'fiche';
  return !l.jouable ? 'plus_tard' : l.statut === 'a_defaire' ? 'defait' : 'fait';
}

/**
 * What a tick writes: a line nothing chose in advance, and that has one way to go, is ticked or not; `sinon` settles it the other
 * way, so that it is not proposed again. A conflict keeps its choices: a tick would hide that the sheet moved too. `null` for any
 * other line.
 */
export function cocheDe(l: LigneReport): { decision: Decision; sinon: OptionReport } | null {
  if (!l.attend || optionsDe(l).length === 0) return null;
  if (l.sorte === 'champ') return l.proposition === 'ecrire' ? { decision: 'seance', sinon: { valeur: 'fiche', libelle: 'Garder la fiche' } } : null;
  return l.jouable && l.statut === 'a_faire' ? { decision: 'fait', sinon: { valeur: 'ecarte', libelle: 'Laisser de côté' } } : null;
}

/** The choice in force for a line. */
export const decisionDe = (p: Pick<ReportParticipant, 'cle'>, l: LigneReport, decisions: Decisions): Decision => decisions[cleLigne(p.cle, l)] ?? decisionInitiale(l);

/** What is sent for a participant: one choice per line decided, in the order of the lines. */
export const choixDe = (p: Pick<ReportParticipant, 'cle' | 'lignes'>, decisions: Decisions): ChoixReport[] => p.lignes.flatMap((l): ChoixReport[] => {
  const d = decisionDe(p, l, decisions);
  if (d === 'plus_tard') return [];
  return l.sorte === 'champ'
    ? [{ v: VERSION_CHOIX_REPORT, sorte: 'champ', chemin: l.chemin, choix: d as 'seance' }]
    : [{ v: VERSION_CHOIX_REPORT, sorte: 'durable', entree: l.entree, n: l.n, statut: d as 'fait' }];
}).slice(0, MAX_CHOIX);

const lignes = (n: number): string => `${n} ${n > 1 ? 'lignes' : 'ligne'}`;
/** Under the key that writes: how much goes, how much waits. */
export function direEnvoi(total: number, envoyees: number): string {
  const attente = total - envoyees;
  return envoyees === 0 ? 'Rien n’est choisi' : attente === 0 ? lignes(envoyees) : `${lignes(envoyees)}, ${attente} pour plus tard`;
}
