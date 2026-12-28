import { useState } from 'react';

import type { Jet } from '../../../../../../src/outils/table/seance/entree';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { ClavierNombre, JetTable, PanneauTable, Portrait, SegmentsTable, ToucheTable } from '../ui';
import { AvisGeste } from './avis';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { direJet, marqueDe, nomDuJet, nomParticipant, portraitDe, presents, signe } from './modele';
import { faconDuJet } from './suite-jet';
import './notes.css';

/** The key of the panel of a cited roll in the registry of the shell. */
export const PANNEAU_JET = 'notes-jet';

const LANCEURS = [{ valeur: 'app', libelle: 'L’app lance' }, { valeur: 'table', libelle: 'À la table' }] as const;

/**
 * A roll the notes ask for: who rolls, then the roll itself, filed in the journal by one command. The threshold is SHOWN beside
 * the total. Asked by a way through, the total also marks that way passed or failed (`suite-jet.ts`), and the panel says it;
 * a roll asked from anywhere else says neither.
 *
 * « À la table » the player rolls real dice: their total is typed, or waited for (the notes keep it in sight until it is said).
 */
export default function PanneauJet({ onFermer }: PropsPanneauSeance) {
  const { acces, preparation, fil } = useSeance();
  const { jet: voulu, lance, tenue, avis } = useMemoireNotes();
  const { ouvert, faireUneFois } = useGestesNotes();
  const [qui, setQui] = useState<string | null>(null);
  const [tous, setTous] = useState(false);
  const [fait, setFait] = useState<{ nom: string; jet: Jet } | null>(null);
  if (!voulu) return <PanneauTable titre="Un jet" largeur={480} onFermer={onFermer}><p className="ts-note-vide">Aucun jet demandé.</p></PanneauTable>;
  const { jet, attente } = voulu;
  const attendu = attente === undefined ? undefined : fil.etat.jets_attente[attente];
  const nom = (cle: string) => nomParticipant(preparation, fil.etat, cle);
  const facon = faconDuJet(jet.sys);
  const issue = facon && typeof fait?.jet.total === 'number' ? marqueDe(fil.etat, facon.element, facon.approche) : null;
  const inscrit = issue === null ? 'Inscrit au journal' : `${issue === 'reussi' ? 'Réussi' : 'Raté'}, inscrit au journal`;

  const inscrire = async (sujet: string, total?: number) => {
    const phrase = `${nom(sujet)}, ${direJet(jet)}`;
    const r = attente !== undefined
      ? await faireUneFois(`${phrase} : ${total}.`, commandeFil('jet_completer', { jet: attente, total }))
      : await faireUneFois(lance === 'app' ? `${phrase}.` : `${phrase} : ${total ?? 'total attendu'}.`, commandeFil('jet_cite', { jet, sujet, lance, ...(total === undefined ? {} : { total }) }));
    // A total said later: there is nothing to show yet, the notes keep the roll in sight.
    if (r && lance === 'table' && total === undefined) return onFermer();
    const lu = r?.entrees[0]?.entree.jets?.[0];
    if (lu) setFait({ nom: nom(sujet), jet: lu });
    else if (r) onFermer();
  };

  const personnes = presents(preparation, fil.etat);
  const montrees = personnes.filter((x) => tous || x.attendu);
  const image = (n: string): string | null => { const media = portraitDe(preparation, n); return media === null ? null : acces.adresseMedia(media); };
  const saisi = attente !== undefined ? attendu?.sujet ?? null : lance === 'table' ? qui : null;
  return (
    <PanneauTable titre={direJet(jet)} sousTitre={fait ? inscrit : saisi ? `${nom(saisi)} : quel total ?` : 'Qui lance ?'} largeur={480} onFermer={onFermer}>
      {fait ? (
        <>
          <ul className="ts-note-lance">
            <JetTable
              famille="comp" titre={fait.nom} detail={nomDuJet(jet)} recent des={(fait.jet.des ?? []).map((d) => ({ valeur: d.valeur, faces: d.faces, garde: d.garde }))}
              bonus={fait.jet.bonus ? [signe(fait.jet.bonus)] : []} total={fait.jet.total ?? 0} dit={`seuil ${jet.seuil}`}
            />
          </ul>
          <div className="ts-actions">
            {attente === undefined && <ToucheTable onClick={() => { setFait(null); setQui(null); }}>Un autre lance</ToucheTable>}
            <ToucheTable onClick={onFermer}>Fermer</ToucheTable>
          </div>
        </>
      ) : saisi ? (
        <>
          <ClavierNombre nom={`Total de ${nom(saisi)}`} de={2} a={21} autre={99} disabled={!ouvert} dit={(n) => `Total ${n}`} onChoisir={(n) => void inscrire(saisi, n)} />
          {attente === undefined && (
            <div className="ts-actions">
              <ToucheTable onClick={() => setQui(null)}>Quelqu’un d’autre</ToucheTable>
              <ToucheTable disabled={!ouvert} onClick={() => void inscrire(saisi)}>Le total plus tard</ToucheTable>
            </div>
          )}
        </>
      ) : attente !== undefined ? <p className="ts-note-vide">Ce jet n’attend plus de total.</p> : (
        <>
          <SegmentsTable nom="Les dés" options={LANCEURS} valeur={lance} large onChange={(l) => tenue.changer({ lance: l })} />
          <div className="ts-note-qui">
            {montrees.map((x) => (
              <ToucheTable key={x.cle} forme="libre" className="ts-note-personne" disabled={!ouvert} onClick={() => (lance === 'app' ? void inscrire(x.cle) : setQui(x.cle))}>
                <Portrait nom={x.nom} src={image(x.nom)} taille="s" /><span>{x.nom}</span>
              </ToucheTable>
            ))}
          </div>
          {montrees.length < personnes.length && <div className="ts-actions"><ToucheTable variante="fantome" onClick={() => setTous(true)}>Quelqu’un d’autre</ToucheTable></div>}
        </>
      )}
      {avis && (avis.echec || fait) && <AvisGeste />}
    </PanneauTable>
  );
}
