// A report as the server answers it, invented on the names of the example session: every kind of line, on three participants, and
// a server that plays it. For the tests of this folder alone; never imported by a screen.
import type { ChoixReport, LigneReport } from '../../../../../../src/outils/table/seance/contrat';
import { schemaReportEcrire, schemaReportLu, type ReportLu } from '../../../../../../src/outils/table/seance/report';

const champ = (chemin: string, libelle: string, avant: unknown, seance: unknown, fiche: unknown, proposition: 'ecrire' | 'garder' | 'conflit', difference?: number): LigneReport =>
  ({ sorte: 'champ', chemin, libelle, repere: { seance: avant, fiche: avant }, seance, fiche, proposition, ...(difference === undefined ? {} : { difference }) });
/** A line of a ship: nothing of it is chosen in advance. */
const attend = (l: LigneReport): LigneReport => ({ ...l, attend: true });
const action = (n: number, libelle: string, jouable: boolean, statut: 'a_faire' | 'a_defaire' = 'a_faire'): LigneReport =>
  ({ sorte: 'durable', entree: `se.${n}`, n: 1, libelle, statut, action: { type: 'essai' }, jouable });

export const REPORT_ESSAI: ReportLu = schemaReportLu.parse({
  statut: 'close', emportee: null,
  participants: [
    {
      cle: 'pj.ilse-varn', nom: 'Ilse Varn', genre: 'essai/pj', illisible: null, empreinte: '1'.repeat(32),
      lignes: [
        champ('/pv', 'Points de vie', 9, 5, 10, 'conflit', 6), champ('/tension', 'Tension', 1, 2, 1, 'ecrire', 2),
        champ('/objets/2/etat', 'Place de « Clé à impulsion »', 'pret', 'bord', 'pret', 'ecrire'), champ('/effort', 'Effort engagé pour la journée', 0, 1, 1, 'garder'),
        action(11, 'Retirer 2 « Fusée de détresse »', true), action(14, 'Ajouter 80 crédits', true),
        action(12, '« Carnet du relais Kestrel » (nom libre) : à noter à la main sur la fiche', false),
        action(8, 'Annulé dans la séance : « Trousse de soin » +1', true, 'a_defaire'),
      ],
    },
    {
      cle: 'vaisseau.le-colibri', nom: 'Le Colibri', genre: 'essai/vaisseau', illisible: null, empreinte: '2'.repeat(32),
      lignes: [
        champ('/chiffres/ca', 'CA', 15, 17, 15, 'ecrire'), champ('/chiffres/vitesse', 'Vitesse', 3, 4, 2, 'conflit'),
        champ('/armes/lance-de-fortune', 'Arme : Lance de fortune', 'absente', 'Lance de fortune, 2d6, perforant 5', 'absente', 'ecrire'),
        champ('/coque', 'Coque', 20, 13, 20, 'ecrire', 13), champ('/systemes/brouilleur', 'Brouilleur', 'sain', 'desactive', 'sain', 'ecrire'),
      ].map(attend),
    },
    { cle: 'pnj.osric-tallow', nom: 'Osric Tallow', genre: 'essai/pnj', illisible: 'Sa fiche n’est plus là.', empreinte: '3'.repeat(32), lignes: [] },
    { cle: 'pj.dorian-hale', nom: 'Dorian Hale', genre: 'essai/pj', illisible: null, empreinte: '4'.repeat(32), lignes: [] },
    { cle: 'pj.mina-ostrow', nom: 'Mina Ostrow', genre: 'essai/pj', illisible: null, empreinte: '5'.repeat(32), lignes: [] },
  ],
});

const vise = (c: ChoixReport, l: LigneReport): boolean => (c.sorte === 'champ' ? l.sorte === 'champ' && l.chemin === c.chemin : l.sorte === 'durable' && l.entree === c.entree && l.n === c.n);

/** A server that holds this report: a line chosen is no longer proposed, a print that moved is refused, a gesture is played once. */
export function serveurReport(depart: ReportLu = REPORT_ESSAI) {
  let lu = structuredClone(depart);
  const recus: ReturnType<typeof schemaReportEcrire.parse>[] = [];
  const joues = new Set<string>();
  return {
    recus,
    lu: (): ReportLu => lu,
    poser: (plus: Partial<ReportLu>): void => { lu = { ...lu, ...plus }; },
    /** The sheet of a participant changed elsewhere: another print, and another value on the sheet's side of its first line. */
    bouger(cle: string): void {
      lu = { ...lu, participants: lu.participants.map((p) => (p.cle !== cle ? p : {
        ...p, empreinte: 'f'.repeat(32), lignes: p.lignes.map((l, i) => (i === 0 && l.sorte === 'champ' ? { ...l, fiche: 8, difference: 4 } : l)),
      })) };
    },
    repondre(methode: string, corps?: unknown): { statut: number; corps: unknown } {
      if (methode === 'GET') return { statut: 200, corps: lu };
      const lot = schemaReportEcrire.parse(corps);
      if (!joues.has(lot.geste)) {
        const p = lu.participants.find((x) => x.cle === lot.participant)!;
        if (p.empreinte !== lot.empreinte) return { statut: 409, corps: { message: 'La fiche a changé.', code: 'report_perime' } };
        joues.add(lot.geste);
        recus.push(lot);
        lu = { ...lu, participants: lu.participants.map((x) => (x !== p ? x : { ...x, lignes: x.lignes.filter((l) => !lot.choix.some((c) => vise(c, l))) })) };
      }
      return { statut: 200, corps: { entrees: [], versions: {} } };
    },
  };
}
