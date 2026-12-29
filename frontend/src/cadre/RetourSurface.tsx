import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import { choisirRetour, idxCourant, idxDeLaSurface, retourDeEntree } from './retour';

/**
 * « Retour à <la surface> » of the documents bar (AD-annexe-5): there only when the entry carries `location.state.retour`, which
 * `quitterSurface` / `ouvrirFiche` write. Back one entry when the previous one is the surface, else the surface's address.
 */
export function RetourSurface() {
  const location = useLocation();
  const navigate = useNavigate();
  const retour = retourDeEntree(location.state, location.pathname);
  if (!retour) return null;
  const libelle = `Retour à ${retour.libelle}`;
  const choisir = () => {
    const c = choisirRetour(retour, idxCourant(), idxDeLaSurface(retour.cle));
    if (c.type === 'arriere') navigate(-1);
    else navigate(c.adresse);
  };
  return (
    <button type="button" className="bouton neutre retour-surface" aria-label={libelle} title={libelle} onClick={choisir}>
      <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
      <span className="lib-retour-long">{libelle}</span>
      <span className="lib-retour-court" aria-hidden="true">Retour</span>
    </button>
  );
}
