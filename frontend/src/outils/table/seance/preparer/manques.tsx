import { CircleCheck, RefreshCw } from 'lucide-react';

import type { Manque } from '../../../../../../src/outils/table/seance/paquet';
import { Alerte, Bouton, VideIcone } from '../../../../ui';
import { elementDuManque, sceneDuManque } from './composition';
import { useGeste, usePage } from './contexte';
import { remedeDe, type OuReparer } from './textes';

const LIEUX: Readonly<Record<Exclude<OuReparer, null>, { onglet: string; libelle: string }>> = {
  deroule: { onglet: 'deroule', libelle: 'Aller au déroulé' },
  participants: { onglet: 'participants', libelle: 'Aller aux participants' },
  elements: { onglet: 'elements', libelle: 'Aller aux éléments' },
  affichages: { onglet: 'affichages', libelle: 'Aller aux affichages animés' },
};

/** What would keep from playing: each missing thing, where it is, what to do about it, and the way there. */
export function Manques() {
  const { acces, lecture, poserManques } = usePage();
  const geste = useGeste();
  const { seance, preparation: { manques, elements, scenes } } = lecture;

  /** The nearest place to repair: the element that cites it when one does, else the part of the page its remedy names. */
  function chemin(m: Manque): { requete: Record<string, string>; libelle: string } | null {
    const { ou } = remedeDe(m.quoi);
    const element = elementDuManque(m, elements);
    if (element && ou === 'elements') return { requete: { onglet: 'elements', element: element.cle }, libelle: 'Ouvrir l’élément' };
    // Cited by the text or the section of a scene, not by an element: it is repaired on the sheet of its scenario.
    if (ou === 'elements' && sceneDuManque(m, scenes)) return { requete: { onglet: 'deroule' }, libelle: 'Voir la scène' };
    return ou === null ? null : { requete: { onglet: LIEUX[ou].onglet }, libelle: LIEUX[ou].libelle };
  }

  return (
    <section className="sp-section" aria-labelledby="sp-manques">
      <div className="sp-section-tete">
        <h2 id="sp-manques">Ce qui manque</h2>
        <Bouton petit icone={RefreshCw} enCours={geste.enCours} onClick={() => void geste.faire(async () => { poserManques(await acces.lireManques(seance.cle)); }, 'Préparation vérifiée')}>Vérifier à nouveau</Bouton>
      </div>
      {geste.erreur && <Alerte>{geste.erreur}</Alerte>}
      {manques.length === 0 ? <VideIcone icone={CircleCheck}><p>Rien ne manque : la séance peut se jouer.</p></VideIcone> : (
        <ul className="sp-liste sp-manques">
          {manques.map((m) => <LigneManque key={`${m.quoi} ${m.cle} ${m.ou}`} manque={m} chemin={chemin(m)} />)}
        </ul>
      )}
    </section>
  );
}

function LigneManque({ manque: m, chemin }: { manque: Manque; chemin: { requete: Record<string, string>; libelle: string } | null }) {
  const { aller } = usePage();
  const { nom, remede } = remedeDe(m.quoi);
  return (
    <li data-manque={m.quoi}>
      <div className="sp-manque">
        <p className="sp-manque-quoi"><b>{nom}</b> <code>{m.cle}</code></p>
        {m.ou !== '' && <p className="sp-manque-ou">{m.ou.charAt(0).toUpperCase() + m.ou.slice(1)}</p>}
        <p className="sp-manque-remede">{remede}</p>
      </div>
      {chemin && <Bouton petit onClick={() => aller(chemin.requete)}>{chemin.libelle}</Bouton>}
    </li>
  );
}
