import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useChemin, useUniversId } from './adresse';
import { choisirUnivers, surDemandeOuverture } from './fil';
import { Panneau, useDisponibilite } from './panneau';
import './assistant.css';

const TELEPHONE = '(max-width: 759px)';

/** The slot the top bar poses (AD-menu-5): watched on the document, absent on a broadcast or outside a universe. */
function useEmplacement(): HTMLElement | null {
  const [noeud, setNoeud] = useState<HTMLElement | null>(() => document.getElementById('assistant-bouton'));
  useEffect(() => {
    const lire = () => setNoeud(document.getElementById('assistant-bouton'));
    lire();
    const obs = new MutationObserver(lire);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  return noeud;
}

/**
 * The button (portalled into the top bar's slot) and its panel button and its panel, on every screen of a universe the account has a role in.
 * No role (the instance admin, Teo before being added): 404 on the availability route, no button.
 */
export function Assistant() {
  const chemin = useChemin();
  const universId = useUniversId(chemin);
  const [dispo, relire] = useDisponibilite(universId);
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);
  const emplacement = useEmplacement();

  useEffect(() => {
    choisirUnivers(universId);
    setOuvert(false);
  }, [universId]);

  useEffect(() => surDemandeOuverture(() => setOuvert(true)), []);

  // E-30, the table display, has no chrome at all: no floating button either.
  const present = universId !== null && dispo.k !== 'absent' && !/\/affichage\/?$/.test(chemin);
  useEffect(() => {
    document.body.classList.toggle('asst-present', present);
    document.body.classList.toggle('asst-ouvert', present && ouvert);
    return () => document.body.classList.remove('asst-present', 'asst-ouvert');
  }, [present, ouvert]);

  const fermer = () => {
    setOuvert(false);
    emplacement?.querySelector('button')?.focus();
  };

  useEffect(() => {
    if (!ouvert) return;
    champ.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer();
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [ouvert]);

  if (!present || universId === null) return null;
  return (
    <>
      {emplacement &&
        createPortal(
          <button
            type="button"
            className="bouton-icone"
            title="Demander à Kanevas"
            aria-expanded={ouvert}
            onClick={() => (ouvert ? fermer() : setOuvert(true))}
          >
            <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="asst-bouton-texte">Demander à Kanevas</span>
          </button>,
          emplacement,
        )}
      {ouvert && (
        <Panneau
          universId={universId}
          dispo={dispo}
          relireDispo={relire}
          fermer={fermer}
          surOuverture={() => window.matchMedia(TELEPHONE).matches && setOuvert(false)}
          champ={champ}
        />
      )}
    </>
  );
}
