import type { Db } from '../../db/db.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import type { Seance } from '../../outils/table/seance/appliquer.js';
import { estLue } from '../../outils/table/seance/compter.js';
import type { ChoixReport, LigneReport, ParticipantAReporter, ResultatReport } from '../../outils/table/seance/contrat.js';
import { MODULE_SOCLE, type PorteActeur } from '../../outils/table/seance/entree.js';
import { REFUS_REPORT, schemaReportEcrire, type ReportLu, type ReportParticipant } from '../../outils/table/seance/report.js';
import type { LotReponse } from '../../outils/table/seance/portes.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { empreinte as empreinteDe } from '../empreintes.js';
import { ErreurService } from '../erreurs.js';
import type { Acteur } from '../types.js';
import type { Moteur } from './etats.js';
import { bailActif, contributionsActives, exigerPreparation, ligneSeance, lireCorps } from './gardes.js';
import { jouerDedans, lireSeance, type Annonce } from './jouer.js';
import { journalDeSeance, lireDurables, poserDurable } from './journal.js';

/**
 * The report (session model § 4.4, § 4.5): what a session proposes to give back to the durable sheets, and the GM's choices
 * written on ONE sheet at a time.
 *
 * The core knows no sheet: the tool of the participant proposes the lines and writes them (`proposerReport`, `reporter`). What
 * is held here is that the sheet, the fate of each durable action and the entry `table/socle:reporter` are ONE transaction: if
 * one fails, nothing is written. A gesture sent again is answered again, and writes no sheet twice.
 *
 * Online only: while a device holds the session nothing is proposed, and the writing is refused (`seance_emportee`). A closed
 * session is reported like an open one on the screen; a token, or an agent, reports a closed session only (`seance_non_close`).
 */

type Outils = readonly ContributionSeance[];
const outilsDe = (db: Db, universId: number, outils?: Outils): Outils => outils ?? contributionsActives(db, universId).map((o) => o.seance);

interface Reportable { p: ParticipantAReporter; nom: string; outil: ContributionSeance | undefined }

/** The participants of a session with what their tool needs (`ParticipantAReporter`), in the order they came in. */
function reportables(db: Db, seanceId: number, s: Seance, outils: Outils): Reportable[] {
  const fil = s.etats.fil?.etat as EtatFil | undefined;
  const journal = journalDeSeance(db, seanceId);
  const actions = new Map(s.journal.filter(estLue).flatMap((l) => (l.entree.durables ?? []).map((d) => [`${l.entree.id}/${d.n}`, d] as const)));
  const durables = journal ? lireDurables(db, journal.id, s.journal) : [];
  return Object.entries(fil?.participants ?? {}).flatMap(([cle, { nom, genre, source, retire }]): Reportable[] => {
    const espace = `entite:${cle}`;
    const etat = s.etats[espace]?.etat;
    if (retire || etat === undefined || etat === null) return [];
    return [{
      nom, outil: outils.find((o) => o.genresParticipant.some((g) => g.genre === genre)),
      p: {
        cle, genre, source: source?.cle ?? null, espace, etat,
        // An action whose entry was undone before it was reported is nothing to do; what is already done goes too, with what became of it.
        durables: durables.filter((d) => d.participant === cle && (d.compte || d.statut === 'a_defaire')).map(({ entree, n, statut, resultat }) => {
          const { forme, action } = actions.get(`${entree}/${n}`)!;
          return { entree, n, forme, action, statut, resultat: resultat as Record<string, unknown> | null };
        }),
      },
    }];
  });
}

/** What is shown: a field that moved on neither side is not a line, nor an action already done or set aside. */
const aMontrer = (l: LigneReport): boolean => (l.sorte === 'champ' ? l.proposition !== 'rien' : l.statut === 'a_faire' || l.statut === 'a_defaire');

function reportDe(db: Db, acteur: Acteur, universId: number, { p, nom, outil }: Reportable): ReportParticipant {
  let illisible: string | null = null;
  let lignes: LigneReport[] = [];
  try {
    lignes = outil?.proposerReport(db, acteur, universId, p).filter(aMontrer) ?? [];
  } catch (e) {
    // One sheet that is gone must not keep the others from being reported.
    if (!(e instanceof ErreurService)) throw e;
    illisible = e.code === 'introuvable' ? 'Sa fiche n’est plus là.' : e.message;
  }
  return { cle: p.cle, nom, genre: p.genre, illisible, empreinte: empreinteDe({ lignes, illisible }), lignes };
}

/** What the session proposes to give back (`GET …/report`), for a GM outside player mode. It writes nothing. */
export function lireReport(db: Db, acteur: Acteur, universId: number, cle: string, outils?: Outils): ReportLu {
  exigerPreparation(db, acteur, universId);
  const seance = ligneSeance(db, universId, cle);
  const bail = bailActif(db, seance.id);
  if (bail) return { statut: seance.statut, emportee: bail.appareil || 'un appareil', participants: [] };
  const actifs = outilsDe(db, universId, outils);
  return { statut: seance.statut, emportee: null, participants: reportables(db, seance.id, lireSeance(db, seance), actifs).map((r) => reportDe(db, acteur, universId, r)) };
}

/** What goes with a write. */
export interface OptionsReport {
  /** The door, written in the entry. The screen's when absent. */
  porte?: PorteActeur;
  /** Told once the report is written; not for a gesture that was only answered again. */
  annoncer?(a: Annonce): void;
  /** The tools, in a test; those active in the universe when absent. */
  outils?: Outils;
}

/** Holds a tool to what was asked: every action chosen, at the status chosen, and no other. */
function tenir(choix: readonly ChoixReport[], r: ResultatReport): void {
  const dit = (d: { entree: string; n: number; statut: string }): string => `${d.entree}/${d.n} ${d.statut}`;
  const attendus = choix.flatMap((c) => (c.sorte === 'durable' ? [dit(c)] : [])).sort();
  if (JSON.stringify(r.durables.map(dit).sort()) !== JSON.stringify(attendus)) throw new Error('A tool answered a report with other actions than those chosen.');
}

/**
 * Writes the choices of the GM for one participant (`PUT …/report`): its sheet, the fate of its durable actions and the entry
 * `table/socle:reporter`, in one transaction. `corps` is the body AS RECEIVED.
 *
 * `report_perime`: what was chosen no longer answers what the sheet and the session say; nothing is written, read again.
 */
export function ecrireReport(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, corps: unknown, options: OptionsReport = {}): LotReponse {
  exigerPreparation(db, acteur, universId);
  const seance = ligneSeance(db, universId, cle);
  const { geste, participant, empreinte, choix } = lireCorps(schemaReportEcrire, corps);
  const outils = outilsDe(db, universId, options.outils);
  let resultat: ResultatReport | undefined;
  // The sheet is written where the core asks for what its commands read outside: after the gesture already played was answered,
  // the lease and the status were checked, and inside the transaction that files the entry.
  const avecReport: Moteur = {
    ...moteur,
    apport: (_db, _acteur, ligne, lue) => {
      if (options.porte === 'jeton' && ligne.statut !== 'close') {
        throw new ErreurService('conflit', 'Par un jeton ou un agent, seule une séance close se reporte.', REFUS_REPORT.nonClose);
      }
      const r = reportables(db, ligne.id, lue, outils).find((x) => x.p.cle === participant);
      if (!r?.outil) throw new ErreurService('invalide', 'Ce participant n’est pas dans la séance.', REFUS_REPORT.inconnu, 'participant');
      if (reportDe(db, acteur, universId, r).empreinte !== empreinte) {
        throw new ErreurService('conflit', 'La fiche ou la séance a changé depuis que vous avez lu ce report.', REFUS_REPORT.perime);
      }
      for (const c of choix) {
        if (c.sorte === 'champ') continue;
        const statut = r.p.durables.find((d) => d.entree === c.entree && d.n === c.n)?.statut;
        if (statut !== (c.statut === 'defait' ? 'a_defaire' : 'a_faire')) {
          throw new ErreurService('invalide', 'Ce choix ne correspond à aucune ligne du report.', REFUS_REPORT.choix, `${c.entree}/${c.n}`);
        }
      }
      resultat = r.outil.reporter(db, acteur, universId, r.p, choix);
      tenir(choix, resultat);
      return resultat;
    },
  };
  const lot = { geste, commandes: [{ sorte: `${MODULE_SOCLE}:reporter`, forme: 1, donnees: { participant, choix } }] };
  const { reponse, annonce } = db.transaction(() => {
    const joue = jouerDedans(db, avecReport, acteur, universId, cle, lot, { porte: options.porte, reporter: true });
    const journal = resultat && resultat.durables.length > 0 ? journalDeSeance(db, seance.id) : undefined;
    if (journal) for (const d of resultat!.durables) poserDurable(db, journal.id, d, d.statut, d.resultat, moteur.maintenant?.() ?? new Date().toISOString());
    return joue;
  }).immediate();
  if (annonce) options.annoncer?.(annonce);
  // Whoever is not a GM was already refused: the answer is the one of a GM.
  return reponse as LotReponse;
}
