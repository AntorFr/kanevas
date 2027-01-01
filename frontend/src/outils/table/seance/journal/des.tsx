import { De, FAMILLES_TABLE, DesLibres, RegieJournal, type FamilleTable, type JetCourt, type JetLibre } from '../ui';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { useJournal, type JournalUtilise } from './crochets';
import { derniersJets, type JetDuJournal } from './lecture';

/** The command of the free dice: a roll of nobody in particular, written in the journal like any other. */
export const lancerLibre = ({ nombre, faces }: JetLibre): CommandeEnvoyee => ({ sorte: 'table/fil:jet_libre', forme: 1, donnees: { formule: `${nombre}d${faces}` } });

const famille = (f: string | undefined): FamilleTable => ((FAMILLES_TABLE as readonly string[]).includes(f ?? '') ? (f as FamilleTable) : 'ident');

/** A roll of the journal, in the words of a card. No verdict: the table knows things the app does not. */
export function jetCourt({ cle, nom, jet, attendu }: JetDuJournal): JetCourt {
  const formule = jet.formule !== undefined && !nom.endsWith(jet.formule) ? jet.formule : undefined;
  const detail = [formule, jet.source === 'table' ? 'à la table' : undefined, jet.seuil === undefined ? undefined : `seuil ${jet.seuil}`].filter(Boolean).join(', ');
  return {
    cle, nom, famille: famille(jet.famille), total: attendu ? '…' : jet.total!, ...(detail ? { detail } : {}),
    ...(jet.des?.length ? { des: jet.des.map((d, i) => <De key={i} faces={d.faces} valeur={d.valeur} taille={40} ecarte={!d.garde} />) } : {}),
  };
}

/** The free dice and the last rolls. When nothing can be written, the dice leave their place to the reason. */
export function JetsMontres({ j, onLancer }: { j: Pick<JournalUtilise, 'journal' | 'fermee'>; onLancer: (jet: JetLibre) => void }) {
  return <RegieJournal jets={derniersJets(j.journal).map(jetCourt)} des={j.fermee === null ? <DesLibres onLancer={onLancer} /> : <p className="ts-suivi-mot">{j.fermee}</p>} />;
}

/** The same, wired: for the column of a screen that has no journal. */
export function JetsDeSeance() {
  const j = useJournal();
  return <JetsMontres j={j} onLancer={(jet) => void j.tenue.jouer([lancerLibre(jet)])} />;
}
