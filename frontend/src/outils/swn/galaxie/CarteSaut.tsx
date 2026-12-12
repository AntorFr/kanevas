import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { Bouton } from '../../../ui';
import CartePortrait from './CartePortrait';
import { typeDeRouteEnMots } from './panneau-logique';
import { cases } from './geo';
import { useInterieur } from './useInterieur';

/** The jump point a card is open on (E-23, AD-apercus-1): what the arrow already knows of the neighbour. */
export interface SautOuvert { q: number; r: number; nom: string; distance: number; type: string | null }

/**
 * The card of a jump point (B-119, P-28): a floating, non-modal panel over the map. Name, portrait of the neighbour, the route in words,
 * « Entrer dans le système » and « Fermer ». Without a reading of the neighbour (404, error) it carries the name and the distance only;
 * a neighbour read with no body says « Aucun astre. » in place of the portrait. Escape is the container's (it closes and gives the focus
 * back to the arrow); a press elsewhere closes it here.
 */
export default function CarteSaut({ coin = 'bd', saut, base, suffixe, adresseVoisin, onFermer, surArrivee }: {
  coin?: 'bd' | 'bg' | 'hd' | 'hg'; saut: SautOuvert; base: string; suffixe: string; adresseVoisin: string; onFermer: (rendreFocus?: boolean) => void;
  /** « Voyage » (E-23): sets this neighbour as the arrival of the journey; absent in the other modes. */
  surArrivee?: (saut: SautOuvert) => void;
}) {
  const racine = useRef<HTMLElement>(null);
  const lecture = useInterieur(base, saut.q, saut.r, suffixe);
  const t = typeDeRouteEnMots(saut.type);
  useEffect(() => {
    const ailleurs = (e: PointerEvent) => {
      const cible = e.target instanceof Element ? e.target : null;
      // A press on an arrow is the arrow's own click (it opens another card or closes this one); the card and its content stay.
      if (cible && (racine.current?.contains(cible) || cible.closest('.cs-sortie'))) return;
      onFermer();
    };
    document.addEventListener('pointerdown', ailleurs);
    return () => document.removeEventListener('pointerdown', ailleurs);
  }, [onFermer]);
  const sansAstre = lecture.etat === 'pret' && lecture.interieur.astres.length === 0;
  return (
    <aside ref={racine} className={`cs-saut cs-saut-${coin}`} aria-label={`Point de saut vers ${saut.nom}`}>
      <h2>{saut.nom}</h2>
      {lecture.etat === 'pret' && (sansAstre ? <p className="gx-note cs-saut-vide">Aucun astre.</p> : <CartePortrait portrait interieur={lecture.interieur} />)}
      {lecture.etat === 'chargement' && <CartePortrait portrait interieur={null} />}
      <p className="cs-saut-route" data-famille={t.famille}>
        <span className="gx-type-route"><span className="gx-pastille-route" aria-hidden="true" />{t.mot}</span>
        <span>{cases(saut.distance)}</span>
      </p>
      <div className="gx-actions">
        {surArrivee && <Bouton onClick={() => surArrivee(saut)}>Choisir comme arrivée</Bouton>}
        <Link className="bouton principal" to={`${adresseVoisin}${saut.q}/${saut.r}${suffixe}`}>Entrer dans le système</Link>
        <Bouton onClick={() => onFermer(true)}>Fermer</Bouton>
      </div>
    </aside>
  );
}
