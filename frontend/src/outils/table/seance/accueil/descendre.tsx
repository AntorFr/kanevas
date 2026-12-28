import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { AccesAccueil, Descente, SeanceOfferte } from '../donnees/accueil';
import { refusDuPont } from '../donnees/contrat';
import { PanneauTable, ToucheTable } from '../ui';
import { descenteDite, refusDit } from './mots';

/** What the site offers: `null` while it is asked, or the code that kept it from answering. */
export type Offre = { seances: readonly SeanceOfferte[] } | { refus: string } | null;

/** The sessions of the site this device does not hold: a touch brings one down. One download at a time. */
export function PanneauDescendre({ offre, descente, onDescendre, onRedemander, onFermer }: {
  offre: Offre;
  descente: Descente | null;
  onDescendre: (s: SeanceOfferte) => void;
  onRedemander: () => void;
  onFermer: () => void;
}) {
  const enCours = descente !== null && !descente.fini;
  return (
    <PanneauTable titre="Descendre une séance" sousTitre="Sa préparation, ses images et ses sons viennent sur cet appareil. Rien ne change sur le site." place="droite" largeur={560} onFermer={onFermer}>
      {offre === null && <p className="ts-accueil-mot" role="status">Le site cherche ses séances…</p>}
      {offre !== null && 'refus' in offre && (
        <div className="ts-accueil-avis" role="alert"><span>La liste n’est pas venue : {refusDit(offre.refus)}</span><ToucheTable marge="serree" onClick={onRedemander}>Réessayer</ToucheTable></div>
      )}
      {offre !== null && 'seances' in offre && (offre.seances.length === 0
        ? <p className="ts-accueil-mot">Toutes les séances du site sont déjà sur cet appareil.</p>
        : (
          <ul className="ts-accueil-offre">
            {offre.seances.map((s) => {
              const elle = enCours && descente.seance === s.seance && descente.univers === s.univers;
              return (
                <li key={`${s.univers}.${s.seance}`}>
                  <span>{s.serie !== '' && <span className="ts-accueil-serie">{s.serie}</span>}<b className="ts-accueil-nom">{s.titre}</b></span>
                  <ToucheTable icone={Download} marge="serree" disabled={enCours} nom={`Descendre : ${s.titre}`} onClick={() => onDescendre(s)}>{elle ? 'En cours' : 'Descendre'}</ToucheTable>
                </li>
              );
            })}
          </ul>
        ))}
      {enCours && <p className="ts-accueil-mot" role="status">{descenteDite(descente)}</p>}
    </PanneauTable>
  );
}

/** The same, wired: it asks the site when it opens. */
export function Descendre({ acces, descente, onFermer }: { acces: AccesAccueil; descente: Descente | null; onFermer: () => void }) {
  const [offre, setOffre] = useState<Offre>(null);
  const [fois, setFois] = useState(0);
  useEffect(() => {
    let la = true;
    setOffre(null);
    acces.offertes().then((seances) => { if (la) setOffre({ seances }); }, (e: unknown) => { if (la) setOffre({ refus: refusDuPont(e) ?? 'echec' }); });
    return () => { la = false; };
  }, [acces, fois]);
  return <PanneauDescendre offre={offre} descente={descente} onDescendre={(s) => void acces.descendre(s)} onRedemander={() => setFois((n) => n + 1)} onFermer={onFermer} />;
}
