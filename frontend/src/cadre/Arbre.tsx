import { Link, useLocation } from 'react-router-dom';

import { itemCourant } from '../adresse-univers';
import { useVue } from '../cadre-contexte';
import { lignesArbre, type Ligne } from '../menu';
import { typesActifs, useTypes } from '../types-contexte';
import { Bouton } from '../ui';
import { adresseParametres } from './adresses';

/**
 * The tree of the knowledge base (E-43): « Vue d'ensemble », « Comptes-rendus », then the group « Lore » with the enabled types.
 * Never a sheet under its type (B-162). A column from 760 px, a drawer below (the frame places it).
 */
export function Arbre({ refUnivers, role, onChoix }: { refUnivers: number | string; role: 'mj' | 'joueur' | undefined; onChoix: () => void }) {
  const { pathname } = useLocation();
  const { section, mode } = useVue();
  const lu = useTypes();
  const lignes = lignesArbre(typesActifs(lu.types));
  const fixes = lignes.filter((l) => l.section === undefined);
  const lore = lignes.filter((l) => l.section === 'Lore');
  const suffixe = mode === 'joueur' ? '?mode=joueur' : '';
  const ligne = (l: Ligne) => (
    <Link
      key={l.cle}
      to={l.chemin(refUnivers) + (l.garderMode ? suffixe : '')}
      className="item"
      title={l.libelle}
      aria-current={itemCourant(l, refUnivers, pathname, section, lu.types.map((t) => t.type)) ? 'page' : undefined}
      onClick={onChoix}
    >
      <l.icone size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="tronque">{l.libelle}</span>
    </Link>
  );
  return (
    <nav className="arbre-nav" aria-label="Arbre de la base de connaissance">
      <div className="groupe">{fixes.map(ligne)}</div>
      <div className="groupe">
        <div className="groupe-titre">Lore</div>
        {lu.etat === 'chargement' && (
          <div role="status" aria-label="Chargement des types">
            {[62, 48, 56].map((l) => (
              <span key={l} className="item item-squelette" aria-hidden="true">
                <span className="squelette" style={{ width: `${l}%` }} />
              </span>
            ))}
          </div>
        )}
        {lu.etat === 'erreur' && (
          <div className="lore-etat">
            <p role="alert">Impossible de charger les types.</p>
            <Bouton petit onClick={lu.recharger}>
              Réessayer
            </Bouton>
          </div>
        )}
        {lu.etat === 'ok' && lore.length === 0 && (
          <div className="lore-etat">
            <p>Aucun type de fiche activé.</p>
            {role === 'mj' && mode !== 'joueur' && (
              <Link to={adresseParametres(refUnivers)} className="item" onClick={onChoix}>
                Régler les types
              </Link>
            )}
          </div>
        )}
        {lore.map(ligne)}
      </div>
    </nav>
  );
}
