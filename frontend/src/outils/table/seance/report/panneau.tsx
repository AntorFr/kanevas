import { CircleAlert, CircleCheck, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { LigneReport } from '../../../../../../src/outils/table/seance/contrat';
import type { ReportParticipant } from '../../../../../../src/outils/table/seance/report';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useEtatAcces, useSeance } from '../donnees/contexte';
import { accesReportHttp } from '../donnees/report';
import { BlocTable, Coche, PanneauTable, PastilleTable, SegmentsTable, ToucheTable } from '../ui';
import { choixDe, cleLigne, cocheDe, decisionDe, direCote, direEnvoi, enClair, estALaMain, optionsDe, type Decision, type Decisions } from './choix';
import { tenirReport, type EtatReport } from './tenue';
import './report.css';

/** What a line says under its name: both sides of a field, or what becomes of an action set aside. */
function detailDe(l: LigneReport, decision: Decision): ReactNode {
  if (l.sorte === 'durable') return decision === 'ecarte' ? 'La fiche ne changera pas, et cette ligne ne sera plus proposée.' : null;
  if (optionsDe(l).length === 0) return `Déjà pareil des deux côtés : ${enClair(l.seance)}`;
  return `Séance : ${direCote(l.repere.seance, l.seance)} · Fiche : ${direCote(l.repere.fiche, l.fiche)}`;
}

function LigneMontree({ l, decision, ferme, onChoisir }: { l: LigneReport; decision: Decision; ferme: boolean; onChoisir: (d: Decision) => void }) {
  const options = optionsDe(l);
  const detail = detailDe(l, decision);
  const coche = cocheDe(l);
  return (
    <li className="ts-report-ligne">
      <div className="ts-report-dit">
        <span>{l.libelle}</span>
        {detail && <small>{detail}</small>}
        {l.sorte === 'champ' && l.proposition === 'conflit' && decision === 'plus_tard' && <small className="ts-report-conflit">Les deux ont changé : à vous de choisir.</small>}
      </div>
      {coche && (
        <div className="ts-report-coche">
          <Coche nom={`${l.libelle} : reporter`} cochee={decision === coche.decision} disabled={ferme} onChange={(oui) => onChoisir(oui ? coche.decision : 'plus_tard')}>Reporter</Coche>
          <ToucheTable marge="serree" nom={`${l.libelle} : ${coche.sinon.libelle.toLowerCase()}`} choisie={decision === coche.sinon.valeur} disabled={ferme} onClick={() => onChoisir(decision === coche.sinon.valeur ? 'plus_tard' : coche.sinon.valeur)}>{coche.sinon.libelle}</ToucheTable>
        </div>
      )}
      {!coche && options.length > 0 && <SegmentsTable nom={`${l.libelle} : que garder ?`} options={options} valeur={decision} disabled={ferme} onChange={onChoisir} />}
    </li>
  );
}

function Participant({ p, etat, decisions, ferme, premier, onChoisir, onEcrire }: {
  p: ReportParticipant; etat: EtatReport; decisions: Decisions;
  /** Why nothing can be written, `null` when it can. */
  ferme: string | null;
  /** The first who has something to write: his key is the full one, the only one of the panel. */
  premier: boolean;
  onChoisir: (cle: string, d: Decision) => void;
  onEcrire: () => void;
}) {
  const montrer = (lignes: LigneReport[]) => (
    <ul className="ts-report-lignes">
      {lignes.map((l) => {
        const cle = cleLigne(p.cle, l);
        return <LigneMontree key={cle} l={l} decision={decisionDe(p, l, decisions)} ferme={ferme !== null || etat.ecrit !== null} onChoisir={(d) => onChoisir(cle, d)} />;
      })}
    </ul>
  );
  const seules = p.lignes.filter((l) => !estALaMain(l));
  const main = p.lignes.filter(estALaMain);
  const envoyees = choixDe(p, decisions).length;
  return (
    <BlocTable famille="ident" titre={p.nom} outils={p.illisible === null ? <PastilleTable>{p.lignes.length} à régler</PastilleTable> : undefined}>
      <div className="ts-report-bloc">
        {p.illisible !== null && <p className="ts-report-mot">{p.illisible} Rien ne peut lui être reporté pour l’instant.</p>}
        {seules.length > 0 && montrer(seules)}
        {main.length > 0 && (
          <section className="ts-report-main" aria-label={`${p.nom} : à la main`}>
            <h3>À la main</h3>
            <p className="ts-report-mot">Ces lignes ne se reportent pas toutes seules : un objet au nom libre, par exemple, n’est dans aucun catalogue. Écrivez-les vous-même sur la fiche, puis choisissez « C’est noté ».</p>
            {montrer(main)}
          </section>
        )}
        {p.illisible === null && (
          <div className="ts-actions">
            <ToucheTable variante={premier ? 'principal' : undefined} nom={`Écrire sur la fiche de ${p.nom}`} precision={etat.ecrit === p.cle ? 'Un instant' : ferme ?? direEnvoi(p.lignes.length, envoyees)} disabled={ferme !== null || etat.ecrit !== null || envoyees === 0} onClick={onEcrire}>
              Écrire sur la fiche
            </ToucheTable>
          </div>
        )}
      </div>
    </BlocTable>
  );
}

const noms = (liste: readonly string[]): string => (liste.length < 2 ? liste.join('') : `${liste.slice(0, -1).join(', ')} et ${liste.at(-1)}`);

/**
 * The panel « Report »: what the session gives back to the sheets, one block per participant, each written by its own key. Open
 * or closed, the session proposes the same; closing it reports nothing by itself.
 */
export default function PanneauReport({ onFermer }: PropsPanneauSeance) {
  const { seance } = useSeance();
  const lien = useEtatAcces();
  const enLigne = lien.mode === 'serveur';
  const { univers, entete: { cle } } = seance;
  const tenue = useMemo(() => tenirReport(accesReportHttp(univers, cle)), [univers, cle]);
  const etat = useSyncExternalStore(tenue.abonner, tenue.etat, tenue.etat);
  const [decisions, setDecisions] = useState<Decisions>({});
  // A lease taken or given back changes what can be reported: read again.
  const bail = seance.bail?.bail ?? null;
  useEffect(() => { if (enLigne) void tenue.relire(); }, [tenue, enLigne, bail]);

  const { lu, avis } = etat;
  const ferme = lien.mode === 'serveur' && lien.connexion === 'perdue' ? 'Connexion perdue' : null;
  const aRegler = lu?.participants.filter((p) => p.lignes.length > 0 || p.illisible !== null) ?? [];
  const calmes = lu?.participants.filter((p) => !aRegler.includes(p)) ?? [];
  const premier = aRegler.find((p) => choixDe(p, decisions).length > 0)?.cle;
  let corps: ReactNode;
  if (!enLigne) corps = <p className="ts-report-mot">Le report se fait sur le site, une fois la séance revenue de cet appareil. Rien n’est perdu : ce que la soirée a changé l’attend.</p>;
  else if (lu === null) corps = etat.echec === null ? <p className="ts-report-mot" role="status">Lecture des fiches…</p> : null;
  else if (lu.emportee !== null) corps = <p className="ts-report-mot">La séance est emportée sur « {lu.emportee} ». Le report se fera quand elle sera revenue.</p>;
  else {
    corps = (
      <>
        {aRegler.length === 0 && <p className="ts-report-mot">Rien à reporter : les fiches disent déjà la même chose que la séance.</p>}
        {aRegler.map((p) => (
          <Participant
            key={p.cle} p={p} etat={etat} decisions={decisions} ferme={ferme} premier={p.cle === premier}
            onChoisir={(ligne, d) => setDecisions((x) => ({ ...x, [ligne]: d }))} onEcrire={() => void tenue.ecrire(p, choixDe(p, decisions))}
          />
        ))}
        {aRegler.length > 0 && calmes.length > 0 && <p className="ts-report-mot">Rien à reporter pour {noms(calmes.map((p) => p.nom))}.</p>}
      </>
    );
  }
  return (
    <PanneauTable titre="Report sur les fiches" sousTitre="Ce que la séance a changé. Un report écrit ne s’annule pas depuis le journal." largeur={940} onFermer={onFermer}>
      {avis && (
        <p className={`ts-report-avis${avis.echec ? ' ts-report-echec' : ''}`} role={avis.echec ? 'alert' : 'status'}>
          {avis.echec ? <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" /> : <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" />}{avis.phrase}
        </p>
      )}
      {enLigne && etat.echec !== null && (
        <div className="ts-report-avis ts-report-echec" role="alert">
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" /><span>{etat.echec}</span>
          <ToucheTable icone={RotateCw} marge="serree" onClick={() => void tenue.relire()}>Réessayer</ToucheTable>
        </div>
      )}
      {corps}
    </PanneauTable>
  );
}
