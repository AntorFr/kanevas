import { CircleCheck, GitBranch } from 'lucide-react';
import { useState } from 'react';

import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
import { Alerte, Bouton, Pastille } from '../../../../ui';
import type { JournalAnnexe } from '../donnees/entourage';
import { useGeste, usePage } from './contexte';
import { moment } from './textes';

/** What a device played and that could not join the session: read it back, take over by hand what is worth keeping, then settle it. */
export function APart() {
  const { lecture: { aPart } } = usePage();
  return (
    <section className="sp-section" aria-labelledby="sp-a-part">
      <div className="sp-section-tete"><h2 id="sp-a-part">Joué à part</h2></div>
      <p className="sp-aide">Un appareil a joué de son côté pendant que la séance avançait ici. Rien n’en est mêlé à la séance : relisez, reprenez à la main ce qui compte, puis réglez.</p>
      <ul className="sp-liste sp-branches">{aPart.map((j) => <Branche key={j.id} journal={j} />)}</ul>
    </section>
  );
}

function Branche({ journal: j }: { journal: JournalAnnexe }) {
  const { entourage, lecture: { seance }, relire } = usePage();
  const [lignes, setLignes] = useState<LigneJournal[] | null>(null);
  const [suite, setSuite] = useState<number | null>(null);
  const lire = useGeste();
  const regler = useGeste();
  const suivre = (apres?: number): void => void lire.faire(async () => {
    const page = await entourage.lireAPart(seance.cle, j.id, apres);
    setLignes((avant) => [...(apres === undefined ? [] : avant ?? []), ...page.lignes]);
    setSuite(page.suite);
  });
  return (
    <li>
      <GitBranch size={16} strokeWidth={1.75} aria-hidden="true" />
      <div className="sp-scene">
        <span className="sp-nom">Reçu le {moment(j.cree_le)}<small>{j.dernier_rang === 1 ? '1 geste' : `${j.dernier_rang} gestes`}</small></span>
        {lignes && (
          <ol className="sp-journal">
            {lignes.map((l) => <li key={l.rang}>{'illisible' in l ? `Geste illisible : ${l.refus}` : l.phrase}</li>)}
            {lignes.length === 0 && <li>Aucun geste.</li>}
          </ol>
        )}
        {(lire.erreur ?? regler.erreur) && <Alerte>{lire.erreur ?? regler.erreur}</Alerte>}
        <span className="sp-comptes">
          {lignes === null && <Bouton petit variante="fantome" enCours={lire.enCours} onClick={() => suivre()}>Lire ce qui a été joué</Bouton>}
          {suite !== null && <Bouton petit variante="fantome" enCours={lire.enCours} onClick={() => suivre(suite)}>Voir la suite</Bouton>}
        </span>
      </div>
      {j.regle_le && <Pastille sens="neutre" icone={CircleCheck}>Réglé</Pastille>}
      <Bouton petit ecrit enCours={regler.enCours} onClick={() => void regler.faire(async () => { await entourage.reglerAPart(seance.cle, j.id, !j.regle_le); await relire(); }, j.regle_le ? 'À régler de nouveau' : 'Réglé')}>{j.regle_le ? 'Rouvrir' : 'Régler'}</Bouton>
    </li>
  );
}
