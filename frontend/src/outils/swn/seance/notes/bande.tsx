import { useState } from 'react';

import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { chiffres, hors, type EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import type { PropsBandeNotes } from '../../../table/seance/modules';
import { CaseTable, Reglage } from '../../../table/seance/ui';
import { PortraitDe, useReglerPv } from '../entites/commun';
import { VAISSEAU, etatDe } from '../entites/lecture';
import { memoireDe } from '../entites/memoire';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { ouvrirVaisseau } from '../espace/memoire';
import { naviresDits, personnesDites, type Navire } from './lecture';
import './bande.css';

/** A ship: its name opens its sheet, its hull unfolds what sets it. The figure is the GM's: the band is never shown to the players. */
function CaseNavire({ x, reglee, onRegler }: { x: Navire; reglee: boolean; onRegler: () => void }) {
  const { acces } = useSeance();
  const { allerA } = useCoquille();
  const pv = useReglerPv();
  const e = etatDe<EtatVaisseau>(useMonde(), VAISSEAU, x.cle)!;
  const c = chiffres(e);
  return (
    <div className="ts-bande-case">
      <button type="button" className="ts-bande-qui" aria-label={`Fiche ${deNom(x.nom)}`} onClick={() => { ouvrirVaisseau(acces, x.cle); allerA('vaisseaux'); }}>
        <span className="ts-bande-navire"><PortraitDe personne={x} taille="plein" eteint={hors(e) !== null} /></span>
        <span className="ts-bande-mots"><b>{x.nom}</b><small>sa fiche</small></span>
      </button>
      <CaseTable famille="sante" seule nom={`Coque ${deNom(x.nom)}`} valeur={c.pv} etat={c.pv === 0 ? 'zero' : undefined} geste="régler" ouverte={reglee} onToucher={onRegler} />
      {reglee && <div className="ts-bande-reglage"><span>Coque, sur {c.pv_max}</span><Reglage famille="sante" saisie gris nom={`Points de coque ${deNom(x.nom)}`} valeur={c.pv} maximum={c.pv_max} desactive={!pv.ouvert} onChange={(n) => pv.vaisseau(x.cle, x.nom, c.pv, n)} /></div>}
    </div>
  );
}

function Cases({ mots, deja }: PropsBandeNotes) {
  const monde = useMonde();
  const { acces } = useSeance();
  const { allerA } = useCoquille();
  const [reglee, setReglee] = useState<string | null>(null);
  const gens = personnesDites(monde, mots, deja);
  const navires = monde.pret ? naviresDits(monde, mots) : [];
  if (gens.length + navires.length === 0) return null;
  return (
    <div className="ts-bande" role="group" aria-label="Les personnages et les vaisseaux de cette note">
      {gens.map((x) => (
        <div className="ts-bande-case" key={x.cle}>
          <button type="button" className="ts-bande-qui" aria-label={`Fiche ${deNom(x.nom)}`} onClick={() => { memoireDe(acces).changer({ ouverte: x.cle, jet: null }); allerA('personnages'); }}>
            <PortraitDe personne={x} taille="s" eteint={x.hors} />
            <span className="ts-bande-mots"><b>{x.nom}</b><small>{x.role ?? 'sa fiche'}</small></span>
          </button>
        </div>
      ))}
      {navires.map((x) => <CaseNavire key={x.cle} x={x} reglee={reglee === x.cle} onRegler={() => setReglee(reglee === x.cle ? null : x.cle)} />)}
    </div>
  );
}

/** The foot of « Pour toi »: who the note names, then the players' ships and those it names, one touch from their sheet. */
export default function BandeNotes(props: PropsBandeNotes) {
  return <MondeDeLaSeance><Cases {...props} /></MondeDeLaSeance>;
}
